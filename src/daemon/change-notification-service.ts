import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { chmodSync, existsSync, openSync, readFileSync, readdirSync, renameSync, closeSync, writeSync, fsyncSync, linkSync, unlinkSync } from 'node:fs';
import { basename, join } from 'node:path';
import { ensureDir } from '../utils/atomic.js';
import { randomString } from '../utils/random.js';
import { withFileLockSync } from '../utils/lock.js';
import { DurableChangeNotificationReceiver, durableAtomicWriteSync, notificationPayload, type DurableNotificationSink, type ReceiverTrust, type SignedChangeNotification } from '../workflow/change-notification-receiver.js';

export interface ChangeNotificationServiceConfig { root:string; nikaInbox:string; trust:ReceiverTrust; signingKey:string; durableAcceptanceAuthorityPath?:string; now?:()=>number; faults?:{afterDaemonReceipt?():void}; }
interface DurableAcceptance {schema:'nika.durable-change-acceptance.v1';deliveryId:string;deliveryDigest:string;eventId:string;noticeDigest:string;acceptedAt:number;pendingBirthtimeMs:number;pendingMtimeMs:number;createdAt:number;expiresAt:number;effectReceiptIds:string[];proof:string;}
export interface InboxPublicationFaults { duringTempWrite?():void; afterTempFsync?():void; afterPublish?():void; writeChunk?(fd:number,bytes:Buffer,offset:number,length:number):number; }
function digest(s:string):string{return createHash('sha256').update(s).digest('hex');}
function sign(key:string,id:string,text:string):string{return createHmac('sha256',key).update(`${id}:sam:nika:${text}`).digest('hex');}
function acceptanceTuple(p:DurableAcceptance):string{return`${p.deliveryId}\n${p.deliveryDigest}\n${p.eventId}\n${p.noticeDigest}\n${p.acceptedAt}\n${p.pendingBirthtimeMs}\n${p.pendingMtimeMs}\n${p.createdAt}\n${p.expiresAt}\n${p.effectReceiptIds.join('\n')}`;}
function writeAll(fd:number,bytes:Buffer,start:number,end:number,writer:(fd:number,bytes:Buffer,offset:number,length:number)=>number=writeSync):void{let offset=start;while(offset<end){const written=writer(fd,bytes,offset,end-offset);if(!Number.isSafeInteger(written)||written<=0||written>end-offset)throw new Error('durable inbox short write made no progress');offset+=written;}}

export class DurableNikaInboxSink implements DurableNotificationSink {
  private readonly lockDir:string;
  constructor(private inbox:string,private signingKey:string,private now:()=>number=Date.now,private faults:InboxPublicationFaults={}){if(!signingKey)throw new Error('bus signing key required');this.lockDir=join(inbox,'.change-notification-lock');ensureDir(inbox);ensureDir(this.lockDir);}
  accept(deliveryId:string,text:string):{receiptId:string}{return withFileLockSync(this.lockDir,()=>{
    const filename=`1-${deliveryId}.json`,path=join(this.inbox,filename);
    const tempNamespace=digest(deliveryId),tempPattern=new RegExp(`^\\.delivery-${tempNamespace}-[a-z0-9]{8}\\.tmp$`);let cleaned=false;for(const name of readdirSync(this.inbox)){if(tempPattern.test(name)){unlinkSync(join(this.inbox,name));cleaned=true;}}if(cleaned){const dfd=openSync(this.inbox,'r');try{fsyncSync(dfd);}finally{closeSync(dfd);}}
    if(existsSync(path)){let prior:string;try{prior=readFileSync(path,'utf8');const msg=JSON.parse(prior) as {id?:string;text?:string};if(msg.id!==deliveryId||msg.text!==text)throw new Error('delivery ID conflict');return{receiptId:`nika-inbox:${deliveryId}:${digest(prior)}`};}catch(err){throw new Error(`existing delivery is invalid and was not overwritten: ${err instanceof Error?err.message:String(err)}`);}}
    const timestamp=new Date(this.now()).toISOString().replace(/\.\d{3}Z$/,'.000Z');
    const body=JSON.stringify({id:deliveryId,from:'sam',to:'nika',priority:'high',timestamp,text,reply_to:null,sig:sign(this.signingKey,deliveryId,text)}),temp=join(this.inbox,`.delivery-${tempNamespace}-${randomString(8)}.tmp`);
    try{const fd=openSync(temp,'wx',0o600);try{const bytes=Buffer.from(body),cut=Math.max(1,Math.floor(bytes.length/2)),writer=this.faults.writeChunk;writeAll(fd,bytes,0,cut,writer);this.faults.duringTempWrite?.();writeAll(fd,bytes,cut,bytes.length,writer);fsyncSync(fd);this.faults.afterTempFsync?.();}finally{closeSync(fd);}try{linkSync(temp,path);}catch(err){if((err as NodeJS.ErrnoException).code!=='EEXIST')throw err;const prior=readFileSync(path,'utf8'),msg=JSON.parse(prior) as {id?:string;text?:string};if(msg.id!==deliveryId||msg.text!==text)throw new Error('delivery ID conflict');return{receiptId:`nika-inbox:${deliveryId}:${digest(prior)}`};}chmodSync(path,0o600);const dfd=openSync(this.inbox,'r');try{fsyncSync(dfd);}finally{closeSync(dfd);}this.faults.afterPublish?.();}finally{if(existsSync(temp))unlinkSync(temp);}
    return{receiptId:`nika-inbox:${deliveryId}:${digest(body)}`};
  });}
}

export class ChangeNotificationService {
  readonly receiver:DurableChangeNotificationReceiver;
  private timer:NodeJS.Timeout|undefined;
  private readonly incoming:string; private readonly inflight:string; private readonly receipts:string;
  constructor(private cfg:ChangeNotificationServiceConfig){
    this.incoming=join(cfg.root,'incoming');this.inflight=join(cfg.root,'inflight');this.receipts=join(cfg.root,'receipts');
    for(const d of [cfg.root,this.incoming,this.inflight,this.receipts])ensureDir(d);
    this.receiver=new DurableChangeNotificationReceiver(join(cfg.root,'state.json'),cfg.trust,new DurableNikaInboxSink(cfg.nikaInbox,cfg.signingKey,cfg.now),cfg.now);
  }
  start(intervalMs=1000):void{if(this.timer)return;this.receiver.retryPending();this.poll();this.timer=setInterval(()=>this.poll(),intervalMs);this.timer.unref();}
  stop():void{if(this.timer)clearInterval(this.timer);this.timer=undefined;}
  private durableAcceptance(file:string,event:SignedChangeNotification):{acceptedAt:number;path:string}|undefined{const candidates=[`${file}.acceptance`,join(this.incoming,`${basename(file)}.acceptance`)];const proofPath=candidates.find(existsSync);if(!proofPath)return undefined;if(!this.cfg.durableAcceptanceAuthorityPath)throw new Error('durable acceptance authority unavailable');const p=JSON.parse(readFileSync(proofPath,'utf8')) as DurableAcceptance;const integers=[p.acceptedAt,p.pendingBirthtimeMs,p.pendingMtimeMs,p.createdAt,p.expiresAt];if(p.schema!=='nika.durable-change-acceptance.v1'||p.eventId!==event.eventId||p.noticeDigest!==digest(notificationPayload(event))||p.createdAt!==event.createdAt||p.expiresAt!==event.expiresAt||!integers.every(Number.isSafeInteger)||p.acceptedAt!==p.pendingBirthtimeMs||p.acceptedAt!==p.pendingMtimeMs||p.acceptedAt<event.createdAt||p.acceptedAt>=event.expiresAt||!Array.isArray(p.effectReceiptIds)||p.effectReceiptIds.length!==2||p.effectReceiptIds.some(x=>!(/^[0-9a-f]{64}$/).test(x)))throw new Error('durable acceptance proof invalid');const expected=createHmac('sha256',readFileSync(this.cfg.durableAcceptanceAuthorityPath)).update(acceptanceTuple(p)).digest('hex');if(typeof p.proof!=='string'||p.proof.length!==expected.length||!timingSafeEqual(Buffer.from(p.proof),Buffer.from(expected)))throw new Error('durable acceptance authentication failed');return{acceptedAt:p.acceptedAt,path:proofPath};}
  poll():void{
    for(const source of [this.inflight,this.incoming])for(const file of readdirSync(source).filter(x=>x.endsWith('.json')).sort()){
      let path=join(source,file);if(source===this.incoming){const target=join(this.inflight,file);try{renameSync(path,target);}catch{continue;}path=target;}
      try{const event=JSON.parse(readFileSync(path,'utf8')) as SignedChangeNotification,acceptance=this.durableAcceptance(path,event);const receipt=this.receiver.receive(event,acceptance?.acceptedAt);durableAtomicWriteSync(join(this.receipts,`${event.eventId}.json`),JSON.stringify(receipt));this.cfg.faults?.afterDaemonReceipt?.();renameSync(path,join(this.receipts,`${basename(file)}.accepted`));if(acceptance)renameSync(acceptance.path,join(this.receipts,`${basename(file)}.acceptance.accepted`));const errorPath=join(this.receipts,`${basename(file)}.error.json`);if(existsSync(errorPath))unlinkSync(errorPath);const dfd=openSync(this.receipts,'r');try{fsyncSync(dfd);}finally{closeSync(dfd);}}catch(err){durableAtomicWriteSync(join(this.receipts,`${basename(file)}.error.json`),JSON.stringify({error:err instanceof Error?err.message:String(err)}));}
    }
  }
  health(){return{running:Boolean(this.timer),...this.receiver.health()};}
  receipt(eventId:string){return this.receiver.receiptFor(eventId);}
}
