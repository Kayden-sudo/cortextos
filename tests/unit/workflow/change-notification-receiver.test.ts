import { describe, it, expect } from "vitest";
import { createHash, createHmac, generateKeyPairSync, sign } from "node:crypto";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  writeSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";
import {
  DurableChangeNotificationReceiver,
  notificationPayload,
  type DurableNotificationSink,
  type SignedChangeNotification,
} from "../../../src/workflow/change-notification-receiver.js";
import {
  ChangeNotificationService,
  DurableNikaInboxSink,
} from "../../../src/daemon/change-notification-service.js";
const pair = () => generateKeyPairSync("ed25519");
describe("daemon-owned durable change notification receiver", () => {
  it("delivers every allowlisted signed kind durably at most once", () => {
    const x = fixture();
    for (const kind of [
      "register",
      "create",
      "push",
      "pull_request",
      "merge",
    ] as const) {
      const e = make(kind, x.g.privateKey, x.r.privateKey, 100);
      expect(x.rx.receive(e).state).toBe("delivered");
      expect(x.rx.receive(e).state).toBe("delivered");
    }
    expect(x.out).toHaveLength(5);
    expect(x.rx.health()).toMatchObject({ pending: 0, delivered: 5 });
  });
  it("blocks forged, stale, cross-action, one-signer, hidden path, and changed replay", () => {
    const x = fixture(),
      other = pair(),
      good = make("push", x.g.privateKey, x.r.privateKey, 100);
    expect(() =>
      x.rx.receive({
        ...good,
        gatewaySignature: sign(
          null,
          Buffer.from(notificationPayload(good)),
          other.privateKey,
        ).toString("base64url"),
      }),
    ).toThrow(/gateway/);
    expect(() =>
      x.rx.receive(make("push", x.g.privateKey, x.r.privateKey, -400000)),
    ).toThrow(/stale/);
    expect(() => x.rx.receive({ ...good, kind: "merge" })).toThrow(
      /authentication/,
    );
    expect(() =>
      x.rx.receive(make("push", x.g.privateKey, x.g.privateKey, 100)),
    ).toThrow(/review/);
    expect(() =>
      x.rx.receive(
        make("push", x.g.privateKey, x.r.privateKey, 100, ["hidden/../secret"]),
      ),
    ).toThrow();
    x.rx.receive(good);
    expect(() =>
      x.rx.receive(
        make(
          "push",
          x.g.privateKey,
          x.r.privateKey,
          100,
          ["src/other.ts"],
          good.eventId,
        ),
      ),
    ).toThrow(/changed payload/);
  });
  it("requires the exact raw V11 discriminator before persistence or effect", () => {
    const x = fixture(), good = make("pull_request", x.g.privateKey, x.r.privateKey, 100);
    for (const invalid of [
      (({ schema: _schema, ...rest }) => rest)(good),
      { ...good, schema: "nika.signed-change-notification.v10" },
      { ...good, schema: 11 },
    ]) expect(() => x.rx.receive(invalid as SignedChangeNotification)).toThrow(/V11 schema invalid/);
    expect(() => x.rx.receive({ schema: "nika.signed-change-notification.v11", notification: good } as unknown as SignedChangeNotification)).toThrow(/event kind invalid/);
    expect(x.out).toHaveLength(0);
    expect(x.rx.health()).toMatchObject({ pending: 0, delivered: 0 });
    expect(x.rx.receive(good).state).toBe("delivered");
    expect(x.out).toHaveLength(1);
  });
  it("persists pending before delivery and reconstructs retry after restart", () => {
    const dir = mkdtempSync(join(tmpdir(), "notify-")),
      g = pair(),
      r = pair(),
      trust = keys(g, r);
    let calls = 0;
    const unavailable: DurableNotificationSink = {
      accept() {
        calls++;
        throw new Error("Nika unavailable");
      },
    };
    const first = new DurableChangeNotificationReceiver(
      join(dir, "state.json"),
      trust,
      unavailable,
      () => 100,
    );
    expect(() =>
      first.receive(make("push", g.privateKey, r.privateKey, 100)),
    ).toThrow(/unavailable/);
    expect(first.health().pending).toBe(1);
    const receipts: string[] = [];
    const restored = new DurableChangeNotificationReceiver(
      join(dir, "state.json"),
      trust,
      {
        accept(id) {
          receipts.push(id);
          return { receiptId: `accepted:${id}` };
        },
      },
      () => 101,
    );
    expect(restored.retryPending()[0]).toMatchObject({
      state: "delivered",
      receiptId: expect.stringMatching(/^accepted:/),
    });
    expect(calls).toBe(1);
    expect(receipts).toHaveLength(1);
  });
  it("retries crash-after-accept with deterministic idempotent sink receipt", () => {
    const dir = mkdtempSync(join(tmpdir(), "notify-")),
      g = pair(),
      r = pair(),
      inbox = join(dir, "inbox"),
      sink = new DurableNikaInboxSink(inbox, "signing-key", () => 100);
    const rx = new DurableChangeNotificationReceiver(
        join(dir, "state.json"),
        keys(g, r),
        sink,
        () => 100,
      ),
      e = make("create", g.privateKey, r.privateKey, 100);
    const receipt = rx.receive(e);
    expect(existsSync(join(inbox, `1-${receipt.deliveryId}.json`))).toBe(true);
    const body = readFileSync(
      join(inbox, `1-${receipt.deliveryId}.json`),
      "utf8",
    );
    expect(
      sink.accept(receipt.deliveryId, JSON.parse(body).text).receiptId,
    ).toBe(receipt.receiptId);
  });
  it("daemon lifecycle restores inflight input and exposes health/receipt readback", () => {
    const dir = mkdtempSync(join(tmpdir(), "notify-service-")),
      g = pair(),
      r = pair(),
      svc = new ChangeNotificationService({
        root: join(dir, "receiver"),
        nikaInbox: join(dir, "nika"),
        trust: keys(g, r),
        signingKey: "signing-key",
        now: () => 100,
      });
    const e = make("pull_request", g.privateKey, r.privateKey, 100);
    writeFileSync(
      join(dir, "receiver", "inflight", "event.json"),
      JSON.stringify(e),
    );
    svc.start(60_000);
    expect(svc.health()).toMatchObject({
      running: true,
      pending: 0,
      delivered: 1,
    });
    expect(svc.receipt(e.eventId)?.state).toBe("delivered");
    svc.stop();
    expect(svc.health().running).toBe(false);
  });
  it("authenticates durable acceptedAt proof for an inflight split while ordinary stale ingress stays strict", () => {
    const dir=mkdtempSync(join(tmpdir(),"notify-durable-proof-")),root=join(dir,"receiver"),g=pair(),r=pair(),authority=join(dir,"authority"),secret="durable-authority-secret",event=make("pull_request",g.privateKey,r.privateKey,100,["src/proof.ts"],"evt-durable-proof"),file=`change-${event.eventId}.json`,receiptIds=["1".repeat(64),"2".repeat(64)],proof={schema:"nika.durable-change-acceptance.v1" as const,deliveryId:"fc9d4010-9429-11f1-90c6-ae463c0b0e9a",deliveryDigest:"3".repeat(64),eventId:event.eventId,noticeDigest:createHash("sha256").update(notificationPayload(event)).digest("hex"),acceptedAt:100,pendingBirthtimeMs:100,pendingMtimeMs:100,createdAt:event.createdAt,expiresAt:event.expiresAt,effectReceiptIds:receiptIds,proof:""};
    writeFileSync(authority,secret,{mode:0o600});proof.proof=createHmac("sha256",secret).update(`${proof.deliveryId}\n${proof.deliveryDigest}\n${proof.eventId}\n${proof.noticeDigest}\n${proof.acceptedAt}\n${proof.pendingBirthtimeMs}\n${proof.pendingMtimeMs}\n${proof.createdAt}\n${proof.expiresAt}\n${proof.effectReceiptIds.join("\n")}`).digest("hex");
    const cfg={root,nikaInbox:join(dir,"nika"),trust:keys(g,r),signingKey:"signing-key",durableAcceptanceAuthorityPath:authority,now:()=>2000};
    mkdirSync(join(root,"inflight"),{recursive:true});mkdirSync(join(root,"incoming"),{recursive:true});writeFileSync(join(root,"inflight",file),JSON.stringify(event));writeFileSync(join(root,"incoming",`${file}.acceptance`),JSON.stringify(proof));
    const svc=new ChangeNotificationService(cfg);svc.poll();expect(svc.receipt(event.eventId)?.state).toBe("delivered");expect(readdirSync(join(dir,"nika")).filter(x=>x.startsWith("1-")).length).toBe(1);svc.poll();expect(readdirSync(join(dir,"nika")).filter(x=>x.startsWith("1-")).length).toBe(1);
    const stale=make("pull_request",g.privateKey,r.privateKey,100,["src/stale.ts"],"evt-stale-no-proof");writeFileSync(join(root,"incoming",`change-${stale.eventId}.json`),JSON.stringify(stale));svc.poll();expect(svc.receipt(stale.eventId)).toBeUndefined();expect(readFileSync(join(root,"receipts",`change-${stale.eventId}.json.error.json`),"utf8")).toContain("stale");
    const forged=make("pull_request",g.privateKey,r.privateKey,100,["src/forged.ts"],"evt-forged-proof"),forgedFile=`change-${forged.eventId}.json`,bad={...proof,eventId:forged.eventId,noticeDigest:createHash("sha256").update(notificationPayload(forged)).digest("hex")};writeFileSync(join(root,"incoming",forgedFile),JSON.stringify(forged));writeFileSync(join(root,"incoming",`${forgedFile}.acceptance`),JSON.stringify(bad));svc.poll();expect(svc.receipt(forged.eventId)).toBeUndefined();expect(readFileSync(join(root,"receipts",`${forgedFile}.error.json`),"utf8")).toContain("authentication");
  });
  it("fails closed on delivery conflict and never overwrites the winner", () => {
    const dir = mkdtempSync(join(tmpdir(), "notify-")),
      sink = new DurableNikaInboxSink(dir, "signing-key", () => 100);
    sink.accept("same", "winner");
    expect(() => sink.accept("same", "attacker")).toThrow(/conflict/);
    expect(
      JSON.parse(readFileSync(join(dir, "1-same.json"), "utf8")).text,
    ).toBe("winner");
  });
  it("never overwrites a corrupt pre-existing final and requires signing", () => {
    const dir = mkdtempSync(join(tmpdir(), "notify-partial-")),
      sink = new DurableNikaInboxSink(dir, "signing-key", () => 100),
      path = join(dir, "1-delivery.json");
    writeFileSync(path, "{");
    expect(() => sink.accept("delivery", "safe")).toThrow(
      /invalid.*not overwritten/,
    );
    expect(readFileSync(path, "utf8")).toBe("{");
    expect(() => new DurableNikaInboxSink(join(dir, "unsigned"), "")).toThrow(
      /signing key required/,
    );
  });
  it("recovers temp-write and pre-publication crashes with final absent", () => {
    for (const point of ["duringTempWrite", "afterTempFsync"] as const) {
      const dir = mkdtempSync(join(tmpdir(), `notify-${point}-`)),
        faulty = new DurableNikaInboxSink(dir, "signing-key", () => 100, {
          [point]() {
            throw new Error(`kill ${point}`);
          },
        });
      expect(() => faulty.accept("delivery", "safe")).toThrow(/kill/);
      expect(existsSync(join(dir, "1-delivery.json"))).toBe(false);
      const receipt = new DurableNikaInboxSink(
        dir,
        "signing-key",
        () => 100,
      ).accept("delivery", "safe");
      expect(receipt.receiptId).toMatch(/^nika-inbox:/);
      expect(
        JSON.parse(readFileSync(join(dir, "1-delivery.json"), "utf8")),
      ).toMatchObject({
        id: "delivery",
        text: "safe",
        sig: expect.any(String),
      });
    }
  });
  it("writes exact bytes through repeated short writes and fails closed on zero progress", () => {
    const dir = mkdtempSync(join(tmpdir(), "notify-short-write-"));
    let calls = 0;
    const short = new DurableNikaInboxSink(dir, "signing-key", () => 100, {
      writeChunk(fd, bytes, offset, length) {
        calls++;
        return writeSync(fd, bytes, offset, Math.min(length, (calls % 3) + 1));
      },
    });
    const receipt = short.accept("short", "exact-body");
    const body = readFileSync(join(dir, "1-short.json"), "utf8");
    expect(calls).toBeGreaterThan(2);
    expect(JSON.parse(body)).toMatchObject({ id: "short", text: "exact-body", sig: expect.any(String) });
    expect(receipt.receiptId).toBe(`nika-inbox:short:${createHash("sha256").update(body).digest("hex")}`);
    const zeroDir = mkdtempSync(join(tmpdir(), "notify-zero-write-"));
    expect(() => new DurableNikaInboxSink(zeroDir, "signing-key", () => 100, { writeChunk() { return 0; } }).accept("zero", "blocked")).toThrow(/no progress/);
    expect(existsSync(join(zeroDir, "1-zero.json"))).toBe(false);
    expect(new DurableNikaInboxSink(zeroDir, "signing-key", () => 100).accept("zero", "blocked").receiptId).toMatch(/^nika-inbox:/);
  });
  it("reuses one valid winner after publish-before-finalize crash", () => {
    const dir = mkdtempSync(join(tmpdir(), "notify-published-")),
      faulty = new DurableNikaInboxSink(dir, "signing-key", () => 100, {
        afterPublish() {
          throw new Error("kill published");
        },
      });
    expect(() => faulty.accept("delivery", "safe")).toThrow(/kill published/);
    const before = readFileSync(join(dir, "1-delivery.json"), "utf8"),
      receipt = new DurableNikaInboxSink(dir, "signing-key", () => 200).accept(
        "delivery",
        "safe",
      );
    expect(readFileSync(join(dir, "1-delivery.json"), "utf8")).toBe(before);
    expect(receipt.receiptId).toBe(
      `nika-inbox:delivery:${createHash("sha256").update(before).digest("hex")}`,
    );
  });
  it("reconstructs each receiver crash window without duplicate acceptance", () => {
    const dir = mkdtempSync(join(tmpdir(), "notify-faults-")),
      g = pair(),
      r = pair(),
      trust = keys(g, r),
      accepted: string[] = [];
    const sink = {
      accept(id: string) {
        if (!accepted.includes(id)) accepted.push(id);
        return { receiptId: `ok:${id}` };
      },
    };
    const pendingEvent = make(
        "merge",
        g.privateKey,
        r.privateKey,
        100,
        ["src/a.ts"],
        "evt-pending",
      ),
      pending = new DurableChangeNotificationReceiver(
        join(dir, "pending.json"),
        trust,
        sink,
        () => 100,
        {
          afterPendingPersist() {
            throw new Error("crash pending");
          },
        },
      );
    expect(() => pending.receive(pendingEvent)).toThrow(/crash pending/);
    expect(
      new DurableChangeNotificationReceiver(
        join(dir, "pending.json"),
        trust,
        sink,
        () => 100,
      ).retryPending()[0].state,
    ).toBe("delivered");
    const acceptEvent = make(
        "merge",
        g.privateKey,
        r.privateKey,
        100,
        ["src/a.ts"],
        "evt-accept",
      ),
      afterAccept = new DurableChangeNotificationReceiver(
        join(dir, "accept.json"),
        trust,
        sink,
        () => 100,
        {
          afterSinkAccept() {
            throw new Error("crash accepted");
          },
        },
      );
    expect(() => afterAccept.receive(acceptEvent)).toThrow(/crash accepted/);
    expect(
      new DurableChangeNotificationReceiver(
        join(dir, "accept.json"),
        trust,
        sink,
        () => 100,
      ).retryPending()[0].state,
    ).toBe("delivered");
    const finalEvent = make(
        "merge",
        g.privateKey,
        r.privateKey,
        100,
        ["src/a.ts"],
        "evt-final",
      ),
      afterFinalize = new DurableChangeNotificationReceiver(
        join(dir, "final.json"),
        trust,
        sink,
        () => 100,
        {
          afterFinalize() {
            throw new Error("crash final");
          },
        },
      );
    expect(() => afterFinalize.receive(finalEvent)).toThrow(/crash final/);
    expect(
      new DurableChangeNotificationReceiver(
        join(dir, "final.json"),
        trust,
        sink,
        () => 100,
      ).receiptFor("evt-final")?.state,
    ).toBe("delivered");
    expect(new Set(accepted).size).toBe(3);
  });
  it("reconstructs after durable daemon receipt before inflight rename", () => {
    const dir = mkdtempSync(join(tmpdir(), "notify-daemon-fault-")),
      root = join(dir, "receiver"),
      g = pair(),
      r = pair(),
      event = make(
        "create",
        g.privateKey,
        r.privateKey,
        100,
        ["src/a.ts"],
        "evt-daemon",
      ),
      cfg = {
        root,
        nikaInbox: join(dir, "nika"),
        trust: keys(g, r),
        signingKey: "signing-key",
        now: () => 100,
      };
    const first = new ChangeNotificationService({
      ...cfg,
      faults: {
        afterDaemonReceipt() {
          throw new Error("crash daemon receipt");
        },
      },
    });
    writeFileSync(join(root, "incoming", "event.json"), JSON.stringify(event));
    first.poll();
    expect(first.receipt(event.eventId)?.state).toBe("delivered");
    const restarted = new ChangeNotificationService(cfg);
    restarted.poll();
    expect(restarted.receipt(event.eventId)?.state).toBe("delivered");
    expect(
      readFileSync(
        join(
          dir,
          "nika",
          `1-${restarted.receipt(event.eventId)!.deliveryId}.json`,
        ),
        "utf8",
      ),
    ).toContain("evt-daemon");
  });
  it("survives all six real SIGKILL boundaries with distinct recovery processes", async () => {
    const g = pair(),
      r = pair(),
      helperDir = mkdtempSync(join(tmpdir(), "notify-kill-")),
      helper = join(helperDir, "kill.mjs"),
      source = resolve("src/workflow/change-notification-receiver.ts"),
      service = resolve("src/daemon/change-notification-service.ts");
    writeFileSync(
      helper,
      `import{readFileSync}from'node:fs';import{join}from'node:path';const p=JSON.parse(readFileSync(process.argv[2],'utf8')),mode=process.argv[3],cfg={...p.cfg,now:()=>100};const{DurableChangeNotificationReceiver}=await import(p.source),{DurableNikaInboxSink,ChangeNotificationService}=await import(p.service);const kill=()=>process.kill(process.pid,'SIGKILL');if(mode==='temp'||mode==='tempfsync'){new DurableNikaInboxSink(cfg.nikaInbox,cfg.signingKey,()=>100,mode==='temp'?{duringTempWrite:kill}:{afterTempFsync:kill}).accept('sink-delivery','sink-text');}else if(mode==='recover-sink'){const receipt=new DurableNikaInboxSink(cfg.nikaInbox,cfg.signingKey,()=>100).accept('sink-delivery','sink-text');process.stdout.write(JSON.stringify({receipt,deliveryId:'sink-delivery'}));}else if(mode==='daemon'){new ChangeNotificationService({...cfg,faults:{afterDaemonReceipt:kill}}).poll();}else if(mode==='recover-daemon'){const s=new ChangeNotificationService(cfg);s.poll();process.stdout.write(JSON.stringify({health:s.health(),receipt:s.receipt(p.event.eventId)}));}else{const faults=mode==='pending'?{afterPendingPersist:kill}:mode==='accept'?{afterSinkAccept:kill}:mode==='finalize'?{afterFinalize:kill}:{};const sink=new DurableNikaInboxSink(cfg.nikaInbox,cfg.signingKey,()=>100),rx=new DurableChangeNotificationReceiver(join(cfg.root,'state.json'),cfg.trust,sink,()=>100,faults);if(mode==='recover'){rx.retryPending();process.stdout.write(JSON.stringify({health:rx.health(),receipt:rx.receiptFor(p.event.eventId)}));}else rx.receive(p.event);}`,
    );
    const run = (params: string, mode: string) =>
      new Promise<{
        code: number | null;
        signal: NodeJS.Signals | null;
        stdout: string;
      }>((done) => {
        const c = spawn(
          process.execPath,
          ["--import", "tsx", helper, params, mode],
          { cwd: process.cwd() },
        );
        let stdout = "";
        c.stdout.on("data", (d) => (stdout += d));
        c.on("close", (code, signal) => done({ code, signal, stdout }));
      });
    for (const point of [
      "temp",
      "tempfsync",
      "pending",
      "accept",
      "finalize",
      "daemon",
    ] as const) {
      const dir = mkdtempSync(join(tmpdir(), `notify-kill-${point}-`)),
        root = join(dir, "receiver"),
        event = make(
          "push",
          g.privateKey,
          r.privateKey,
          100,
          ["src/a.ts"],
          `evt-${point}`,
        ),
        cfg = {
          root,
          nikaInbox: join(dir, "nika"),
          trust: keys(g, r),
          signingKey: "signing-key",
        },
        sinkNamespace = createHash("sha256").update("sink-delivery").digest("hex"),
        overlapNamespace = createHash("sha256").update("sink-delivery.other").digest("hex"),
        matchingTemp = new RegExp(`^\\.delivery-${sinkNamespace}-[a-z0-9]{8}\\.tmp$`);
      mkdirSync(join(root, "incoming"), { recursive: true });
      mkdirSync(cfg.nikaInbox, { recursive: true });
      if (point === "temp" || point === "tempfsync") {
        writeFileSync(join(cfg.nikaInbox, ".unrelated.keep.tmp"), "keep");
        writeFileSync(join(cfg.nikaInbox, `.delivery-${overlapNamespace}-aaaaaaaa.tmp`), "overlap");
        writeFileSync(join(cfg.nikaInbox, `.delivery-${sinkNamespace}-short.tmp`), "lookalike");
      }
      if (point === "daemon")
        writeFileSync(
          join(root, "incoming", "event.json"),
          JSON.stringify(event),
        );
      const params = join(dir, "params.json");
      writeFileSync(params, JSON.stringify({ source, service, cfg, event }));
      const killed = await run(params, point);
      expect(killed.signal).toBe("SIGKILL");
      let killedPrefix: string | undefined;
      if (point === "temp") {
        const orphanNames = readdirSync(cfg.nikaInbox).filter(
          (name) => matchingTemp.test(name),
        );
        expect(orphanNames).toHaveLength(1);
        killedPrefix = readFileSync(join(cfg.nikaInbox, orphanNames[0]), "utf8");
        expect(killedPrefix.length).toBeGreaterThan(0);
        expect(() => JSON.parse(killedPrefix!)).toThrow();
        expect(existsSync(join(cfg.nikaInbox, "1-sink-delivery.json"))).toBe(false);
      }
      const recoveryMode =
          point === "daemon"
            ? "recover-daemon"
            : point === "temp" || point === "tempfsync"
              ? "recover-sink"
              : "recover",
        recovered = await run(params, recoveryMode);
      expect(recovered.code).toBe(0);
      const readback = JSON.parse(recovered.stdout),
        delivery = readback.deliveryId ?? readback.receipt.deliveryId,
        body = readFileSync(join(dir, "nika", `1-${delivery}.json`), "utf8"),
        names = readdirSync(join(dir, "nika"));
      expect(JSON.parse(body)).toMatchObject({
        id: delivery,
        sig: expect.any(String),
      });
      if (killedPrefix !== undefined) {
        expect(Buffer.byteLength(killedPrefix)).toBe(Math.floor(Buffer.byteLength(body) / 2));
        expect(body.startsWith(killedPrefix)).toBe(true);
      }
      if (readback.health)
        expect(readback.health).toMatchObject({ pending: 0, delivered: 1 });
      expect(names.filter((x) => x === `1-${delivery}.json`)).toHaveLength(1);
      if (point === "temp" || point === "tempfsync") {
        expect(
          names.filter(
            (name) => matchingTemp.test(name),
          ),
        ).toHaveLength(0);
        expect(
          readFileSync(join(cfg.nikaInbox, ".unrelated.keep.tmp"), "utf8"),
        ).toBe("keep");
        expect(readFileSync(join(cfg.nikaInbox, `.delivery-${overlapNamespace}-aaaaaaaa.tmp`), "utf8")).toBe("overlap");
        expect(readFileSync(join(cfg.nikaInbox, `.delivery-${sinkNamespace}-short.tmp`), "utf8")).toBe("lookalike");
      }
    }
  });
  it("serializes two processes so one same-event delivery wins", async () => {
    const dir = mkdtempSync(join(tmpdir(), "notify-race-")),
      g = pair(),
      r = pair(),
      event = make("push", g.privateKey, r.privateKey, 100),
      params = join(dir, "params.json"),
      helper = join(dir, "race.mjs"),
      out = join(dir, "deliveries");
    writeFileSync(
      params,
      JSON.stringify({
        state: join(dir, "state.json"),
        trust: keys(g, r),
        event,
        out,
        source: resolve("src/workflow/change-notification-receiver.ts"),
      }),
    );
    writeFileSync(
      helper,
      `import{readFileSync,appendFileSync}from'node:fs';const p=JSON.parse(readFileSync(process.argv[2],'utf8'));const{DurableChangeNotificationReceiver}=await import(p.source);const rx=new DurableChangeNotificationReceiver(p.state,p.trust,{accept(id){appendFileSync(p.out,id+'\\n');return{receiptId:'ok:'+id}}},()=>100);process.stdout.write(JSON.stringify(rx.receive(p.event)));`,
    );
    const run = () =>
      new Promise<{ code: number | null; stdout: string }>((done) => {
        const c = spawn(process.execPath, ["--import", "tsx", helper, params], {
          cwd: process.cwd(),
        });
        let stdout = "";
        c.stdout.on("data", (d) => (stdout += d));
        c.on("close", (code) => done({ code, stdout }));
      });
    const [a, b] = await Promise.all([run(), run()]);
    expect(a.code).toBe(0);
    expect(b.code).toBe(0);
    expect(readFileSync(out, "utf8").trim().split("\n")).toHaveLength(1);
    expect(JSON.parse(a.stdout).deliveryId).toBe(
      JSON.parse(b.stdout).deliveryId,
    );
  });
  it("rejects reordered older payload after a durable winner", () => {
    const x = fixture(),
      newer = make(
        "push",
        x.g.privateKey,
        x.r.privateKey,
        100,
        ["src/a.ts"],
        "evt-order",
      );
    x.rx.receive(newer);
    expect(() =>
      x.rx.receive(
        make(
          "push",
          x.g.privateKey,
          x.r.privateKey,
          99,
          ["src/b.ts"],
          "evt-order",
        ),
      ),
    ).toThrow(/changed payload/);
  });
});
function fixture() {
  const dir = mkdtempSync(join(tmpdir(), "notify-")),
    g = pair(),
    r = pair(),
    out: string[] = [];
  return {
    g,
    r,
    out,
    rx: new DurableChangeNotificationReceiver(
      join(dir, "state.json"),
      keys(g, r),
      {
        accept(id, text) {
          out.push(text);
          return { receiptId: `ok:${id}` };
        },
      },
      () => 100,
    ),
  };
}
function keys(g: ReturnType<typeof pair>, r: ReturnType<typeof pair>) {
  return {
    gatewayKeyId: "gateway-v1",
    gatewayPublicKey: g.publicKey
      .export({ type: "spki", format: "pem" })
      .toString(),
    reviewKeyId: "review-v1",
    reviewPublicKey: r.publicKey
      .export({ type: "spki", format: "pem" })
      .toString(),
  };
}
function make(
  kind: SignedChangeNotification["kind"],
  g: any,
  r: any,
  createdAt = 100,
  paths = ["src/a.ts"],
  eventId = `evt-${kind}`,
): SignedChangeNotification {
  const e = {
    schema: "nika.signed-change-notification.v11" as const,
    eventId,
    kind,
    repository: "Kayden-sudo/nika-brain",
    actor: "synthetic-cto",
    baseSha: "a".repeat(40),
    headSha: "b".repeat(40),
    diffSha256: "c".repeat(64),
    changedPaths: paths,
    createdAt,
    expiresAt: createdAt + 1000,
    gatewayKeyId: "gateway-v1",
    reviewKeyId: "review-v1",
    gatewaySignature: "",
    reviewSignature: "",
  };
  const p = Buffer.from(notificationPayload(e));
  return {
    ...e,
    gatewaySignature: sign(null, p, g).toString("base64url"),
    reviewSignature: sign(null, p, r).toString("base64url"),
  };
}
