import { createHash, createPublicKey, verify } from 'node:crypto';
import { closeSync, existsSync, fsyncSync, openSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ensureDir } from '../utils/atomic.js';
import { randomString } from '../utils/random.js';
import { withFileLockSync } from '../utils/lock.js';

export type ChangeNotificationKind = 'register' | 'create' | 'push' | 'pull_request' | 'merge';
export interface SignedChangeNotification {
  schema: 'nika.signed-change-notification.v11';
  eventId: string; kind: ChangeNotificationKind; repository: string; actor: string;
  baseSha: string; headSha: string; diffSha256: string; changedPaths: string[];
  createdAt: number; expiresAt: number; gatewayKeyId: string; reviewKeyId: string;
  gatewaySignature: string; reviewSignature: string;
}
export interface ReceiverTrust { gatewayKeyId: string; gatewayPublicKey: string; reviewKeyId: string; reviewPublicKey: string; }
export interface DurableNotificationSink { accept(deliveryId: string, text: string): { receiptId: string }; }
interface Entry { digest: string; state: 'pending' | 'delivered'; deliveryId: string; text: string; receiptId?: string; updatedAt: number; }
interface ReceiverState { version: 2; revision: number; events: Record<string, Entry>; }
export interface ReceiverReceipt { eventId: string; digest: string; deliveryId: string; state: Entry['state']; receiptId?: string; }
export interface ReceiverHealth { ok: true; revision: number; pending: number; delivered: number; statePath: string; }
export interface ReceiverFaults { afterPendingPersist?():void; afterSinkAccept?():void; afterFinalize?():void; }
const SHA=/^[0-9a-f]{40}$/; const SHA256=/^[0-9a-f]{64}$/; const ID=/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const REPO=/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const PATH=/^(?!\/)(?!.*(?:^|\/)\.\.?(?:\/|$))[A-Za-z0-9._@+-]+(?:\/[A-Za-z0-9._@+-]+)*$/;
const FORBIDDEN=/(cortextos|\/root\/|\.env|secret|token|password|api[_-]?key|telegram|chat[_-]?id|@[A-Za-z0-9_]+|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/i;
function stable(v: unknown): string { if(Array.isArray(v))return `[${v.map(stable).join(',')}]`; if(v&&typeof v==='object')return `{${Object.entries(v as Record<string,unknown>).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>`${JSON.stringify(k)}:${stable(x)}`).join(',')}}`; return JSON.stringify(v); }
export function notificationPayload(e: SignedChangeNotification): string { const {gatewaySignature,reviewSignature,...p}=e; return stable(p); }
function fingerprint(pem:string):string{return createHash('sha256').update(createPublicKey(pem).export({type:'spki',format:'der'})).digest('hex');}
function assert(c:unknown,m:string):asserts c{if(!c)throw new Error(m);}
export function durableAtomicWriteSync(path:string,data:string):void{const dir=dirname(path);ensureDir(dir);const temp=join(dir,`.${randomString(12)}.tmp`);let fd:number|undefined;try{fd=openSync(temp,'wx',0o600);writeFileSync(fd,data);fsyncSync(fd);closeSync(fd);fd=undefined;renameSync(temp,path);const dfd=openSync(dir,'r');try{fsyncSync(dfd);}finally{closeSync(dfd);}}finally{if(fd!==undefined)closeSync(fd);}}

export class DurableChangeNotificationReceiver {
  private readonly lockDir: string;
  constructor(private statePath:string, private trust:ReceiverTrust, private sink:DurableNotificationSink, private now:()=>number=Date.now,private faults:ReceiverFaults={}){
    assert(trust.gatewayKeyId!==trust.reviewKeyId,'authority key IDs must differ');
    assert(fingerprint(trust.gatewayPublicKey)!==fingerprint(trust.reviewPublicKey),'authority keys must differ');
    this.lockDir=dirname(statePath); ensureDir(this.lockDir);
  }
  receive(event:SignedChangeNotification,validationTime?:number):ReceiverReceipt{
    const {digest,text,deliveryId}=this.validate(event,validationTime);
    return withFileLockSync(this.lockDir,()=>{
      let state=this.read(); const prior=state.events[event.eventId];
      if(prior){assert(prior.digest===digest,'event replay with changed payload denied'); if(prior.state==='delivered')return this.receipt(event.eventId,prior);}
      else { state.events[event.eventId]={digest,state:'pending',deliveryId,text,updatedAt:this.now()}; state=this.write(state);this.faults.afterPendingPersist?.(); }
      // Sink acceptance MUST be durable and idempotent for deliveryId. A crash
      // after acceptance but before the second state write safely retries it.
      const accepted=this.sink.accept(deliveryId,text);
      this.faults.afterSinkAccept?.();
      state=this.read(); const current=state.events[event.eventId];
      assert(current?.digest===digest&&current.deliveryId===deliveryId,'receiver CAS conflict');
      current.state='delivered'; current.receiptId=accepted.receiptId; current.updatedAt=this.now();
      this.write(state);this.faults.afterFinalize?.(); return this.receipt(event.eventId,current);
    });
  }
  retryPending():ReceiverReceipt[]{
    const ids=withFileLockSync(this.lockDir,()=>Object.entries(this.read().events).filter(([,e])=>e.state==='pending').map(([id])=>id));
    return ids.map(id=>this.retryOne(id));
  }
  health():ReceiverHealth{return withFileLockSync(this.lockDir,()=>{const s=this.read(),v=Object.values(s.events);return{ok:true,revision:s.revision,pending:v.filter(x=>x.state==='pending').length,delivered:v.filter(x=>x.state==='delivered').length,statePath:this.statePath};});}
  receiptFor(eventId:string):ReceiverReceipt|undefined{return withFileLockSync(this.lockDir,()=>{const e=this.read().events[eventId];return e?this.receipt(eventId,e):undefined;});}
  private retryOne(eventId:string):ReceiverReceipt{return withFileLockSync(this.lockDir,()=>{const state=this.read(),e=state.events[eventId];assert(e?.state==='pending','pending event missing');const accepted=this.sink.accept(e.deliveryId,e.text);e.state='delivered';e.receiptId=accepted.receiptId;e.updatedAt=this.now();this.write(state);return this.receipt(eventId,e);});}
  private validate(event:SignedChangeNotification,validationTime?:number):{digest:string;text:string;deliveryId:string}{
    assert(event?.schema==='nika.signed-change-notification.v11','V11 schema invalid');
    assert(ID.test(event.eventId),'event ID invalid'); assert(['register','create','push','pull_request','merge'].includes(event.kind),'event kind invalid');
    assert(REPO.test(event.repository)&&ID.test(event.actor),'public identity invalid'); assert(SHA.test(event.baseSha)&&SHA.test(event.headSha)&&SHA256.test(event.diffSha256),'Git identity invalid');
    assert(event.changedPaths.length>0&&event.changedPaths.every(p=>PATH.test(p)),'changed paths invalid'); assert(!FORBIDDEN.test(JSON.stringify(event)),'secret, PII, or cortextOS material denied');
    const checkedAt=validationTime??this.now();assert(Number.isSafeInteger(checkedAt)&&event.createdAt<=checkedAt&&event.expiresAt>checkedAt&&event.expiresAt-event.createdAt<=300000,'event stale or expiry invalid');
    assert(event.gatewayKeyId===this.trust.gatewayKeyId&&event.reviewKeyId===this.trust.reviewKeyId,'authority key substitution denied');
    const payload=Buffer.from(notificationPayload(event));
    assert(verify(null,payload,this.trust.gatewayPublicKey,Buffer.from(event.gatewaySignature,'base64url')),'gateway authentication failed');
    assert(verify(null,payload,this.trust.reviewPublicKey,Buffer.from(event.reviewSignature,'base64url')),'review authentication failed');
    const digest=createHash('sha256').update(payload).digest('hex'); const deliveryId=`change-${event.eventId}-${digest.slice(0,16)}`;
    const text=`CHANGE_NOTIFICATION kind=${event.kind} event=${event.eventId} repo=${event.repository} actor=${event.actor} base=${event.baseSha} head=${event.headSha} diff=${event.diffSha256} paths=${[...event.changedPaths].sort().join(',')}`;
    return{digest,text,deliveryId};
  }
  private receipt(eventId:string,e:Entry):ReceiverReceipt{return{eventId,digest:e.digest,deliveryId:e.deliveryId,state:e.state,...(e.receiptId?{receiptId:e.receiptId}:{})};}
  private read():ReceiverState{if(!existsSync(this.statePath))return{version:2,revision:0,events:{}};const s=JSON.parse(readFileSync(this.statePath,'utf8')) as ReceiverState;assert(s.version===2&&Number.isSafeInteger(s.revision)&&s.events&&typeof s.events==='object','receiver state invalid');return s;}
  private write(state:ReceiverState):ReceiverState{state.revision++;durableAtomicWriteSync(this.statePath,JSON.stringify(state));return state;}
}
