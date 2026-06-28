"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/ansi-regex/index.js
function ansiRegex({ onlyFirst = false } = {}) {
  const ST = "(?:\\u0007|\\u001B\\u005C|\\u009C)";
  const osc = `(?:\\u001B\\][\\s\\S]*?${ST})`;
  const csi = "[\\u001B\\u009B][[\\]()#;?]*(?:\\d{1,4}(?:[;:]\\d{0,4})*)?[\\dA-PR-TZcf-nq-uy=><~]";
  const pattern = `${osc}|${csi}`;
  return new RegExp(pattern, onlyFirst ? void 0 : "g");
}
var init_ansi_regex = __esm({
  "node_modules/ansi-regex/index.js"() {
  }
});

// node_modules/strip-ansi/index.js
var strip_ansi_exports = {};
__export(strip_ansi_exports, {
  default: () => stripAnsi
});
function stripAnsi(string) {
  if (typeof string !== "string") {
    throw new TypeError(`Expected a \`string\`, got \`${typeof string}\``);
  }
  if (!string.includes("\x1B") && !string.includes("\x9B")) {
    return string;
  }
  return string.replace(regex, "");
}
var regex;
var init_strip_ansi = __esm({
  "node_modules/strip-ansi/index.js"() {
    init_ansi_regex();
    regex = ansiRegex();
  }
});

// package.json
var require_package = __commonJS({
  "package.json"(exports2, module2) {
    module2.exports = {
      name: "cortextos",
      version: "0.1.1",
      description: "Persistent 24/7 Claude Code agents with multi-agent orchestration",
      main: "dist/daemon.js",
      bin: {
        cortextos: "dist/cli.js"
      },
      scripts: {
        build: "tsup",
        dev: "tsup --watch",
        test: "vitest run",
        "test:watch": "vitest",
        "test:codex": "vitest run tests/e2e/lifecycle-codex.test.ts tests/integration/multi-agent-crons-codex.test.ts tests/integration/codex-bus-roundtrip.test.ts tests/integration/codex-handoff-lifecycle.test.ts tests/integration/fleet-health-mixed-codex-claude.test.ts dashboard/src/lib/__tests__/cost-parser-codex.test.ts",
        typecheck: "tsc --noEmit",
        lint: "tsc --noEmit",
        "test:playwright": "npx playwright test"
      },
      keywords: [
        "claude",
        "agent",
        "orchestration",
        "ai",
        "automation"
      ],
      author: "Cortext LLC",
      license: "MIT",
      repository: {
        type: "git",
        url: "https://github.com/grandamenium/cortextos.git"
      },
      homepage: "https://github.com/grandamenium/cortextos",
      bugs: {
        url: "https://github.com/grandamenium/cortextos/issues"
      },
      type: "commonjs",
      engines: {
        node: ">=20.0.0"
      },
      files: [
        "dist/",
        "templates/"
      ],
      dependencies: {
        "@inquirer/prompts": "^8.3.2",
        chalk: "^5.6.2",
        chokidar: "^5.0.0",
        commander: "^14.0.3",
        "node-pty": "^1.1.0",
        ora: "^9.3.0",
        "strip-ansi": "^7.2.0"
      },
      devDependencies: {
        "@playwright/test": "^1.58.2",
        "@types/node": "^25.5.0",
        tsup: "^8.5.1",
        tsx: "^4.21.0",
        typescript: "^6.0.2",
        vitest: "^4.1.2"
      }
    };
  }
});

// scripts/cap-park-live-demo.ts
var import_child_process3 = require("child_process");
var import_http = require("http");
var import_fs27 = require("fs");
var import_path29 = require("path");

// src/daemon/agent-manager.ts
var import_fs26 = require("fs");
var import_path28 = require("path");

// src/daemon/agent-process.ts
var import_fs10 = require("fs");
var import_path10 = require("path");
var import_os4 = require("os");

// src/pty/agent-pty.ts
var import_path = require("path");
var import_fs2 = require("fs");
var import_os = require("os");

// src/pty/output-buffer.ts
var import_fs = require("fs");

// src/pty/redact.ts
var JWT_PATTERN = /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g;
function redactSecrets(data) {
  return data.replace(JWT_PATTERN, "[REDACTED_JWT]");
}

// src/pty/output-buffer.ts
var stripAnsi2;
async function loadStripAnsi() {
  if (!stripAnsi2) {
    const mod = await Promise.resolve().then(() => (init_strip_ansi(), strip_ansi_exports));
    stripAnsi2 = mod.default;
  }
  return stripAnsi2;
}
var MAX_LOG_BYTES = 50 * 1024 * 1024;
var OutputBuffer = class {
  chunks = [];
  maxChunks;
  logPath;
  bootstrapPattern;
  constructor(maxChunks = 1e3, logPath, bootstrapPattern) {
    this.maxChunks = maxChunks;
    this.logPath = logPath || null;
    this.bootstrapPattern = bootstrapPattern || "permissions";
  }
  /**
   * Push new output data into the buffer.
   * Also streams to log file if configured.
   *
   * Secret redaction runs once at the top via `redactSecrets` and the
   * scrubbed string is used for BOTH the in-memory ring buffer AND the
   * disk log. Without this, any JWT or session cookie an agent's shell
   * happens to print (e.g. curl -v against an authenticated endpoint)
   * would end up persisted to stdout.log verbatim. See src/pty/redact.ts
   * for the rationale + the known chunk-boundary limitation.
   */
  push(data) {
    const safe = redactSecrets(data);
    this.chunks.push(safe);
    if (this.chunks.length > this.maxChunks) {
      this.chunks.shift();
    }
    if (this.logPath) {
      try {
        try {
          const size = (0, import_fs.statSync)(this.logPath).size;
          if (size >= MAX_LOG_BYTES) {
            try {
              (0, import_fs.renameSync)(this.logPath, this.logPath + ".1");
            } catch {
            }
          }
        } catch {
        }
        (0, import_fs.appendFileSync)(this.logPath, safe, "utf-8");
      } catch {
      }
    }
  }
  /**
   * Get the last N chunks of output joined together.
   */
  getRecent(n) {
    const count = n || this.chunks.length;
    return this.chunks.slice(-count).join("");
  }
  /**
   * Search for a pattern in recent output (ANSI codes stripped).
   * Used for bootstrap detection ("permissions" text).
   */
  async search(pattern) {
    const strip = await loadStripAnsi();
    const text = strip(this.getRecent());
    return text.includes(pattern);
  }
  /**
   * Synchronous search for simple patterns.
   * Does basic ANSI stripping inline (strips ESC[ sequences).
   */
  searchSync(pattern) {
    const text = this.getRecent().replace(/\x1b\[[0-9;]*[a-zA-Z]/g, "");
    return text.includes(pattern);
  }
  /**
   * Check if agent has bootstrapped (ready-for-input signal appeared).
   *
   * For Claude Code: looks for the "permissions" status-bar text.
   * For Hermes: looks for the "❯" prompt character (configurable via constructor).
   * The bootstrap pattern is set at construction time by the PTY class.
   */
  isBootstrapped() {
    const recent = this.getRecent();
    const cleaned = recent.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, "");
    if (this.bootstrapPattern === "permissions") {
      if (cleaned.includes("trust") && !cleaned.includes("> ")) {
        return false;
      }
    }
    return cleaned.includes(this.bootstrapPattern);
  }
  /**
   * Get the total size of buffered output in bytes.
   * Useful for activity detection (typing indicator).
   */
  getSize() {
    let size = 0;
    for (const chunk of this.chunks) {
      size += chunk.length;
    }
    return size;
  }
  /**
   * Clear the buffer.
   */
  clear() {
    this.chunks = [];
  }
};

// src/pty/agent-pty.ts
var AgentPTY = class {
  pty = null;
  _alive = false;
  outputBuffer;
  env;
  config;
  onExitHandler = null;
  spawnFn = null;
  constructor(env, config, logPath, bootstrapPattern) {
    this.env = env;
    this.config = config;
    this.outputBuffer = new OutputBuffer(1e3, logPath, bootstrapPattern);
  }
  /**
   * Spawn Claude Code in a PTY process.
   *
   * @param mode 'fresh' for new conversation, 'continue' for preserving history
   * @param prompt The startup or continue prompt to pass to Claude
   */
  async spawn(mode, prompt) {
    if (this.pty) {
      throw new Error("PTY already spawned. Kill first.");
    }
    if (!this.spawnFn) {
      const nodePty = require("node-pty");
      this.spawnFn = nodePty.spawn;
    }
    const cwd = this.config.working_directory || this.env.agentDir || process.cwd();
    const ptyEnv = {
      ...this.getBaseEnv(),
      // Allow --dangerously-skip-permissions as root (Claude Code blocks it
      // without these when running as root). Re-applied on top of upstream's
      // agent-pty (the 2026-06-06 merge took upstream's file wholesale; this
      // root-bypass env is daemon-as-root-specific and not in upstream).
      CLAUDECODE: "1",
      IS_SANDBOX: "1",
      CTX_INSTANCE_ID: this.env.instanceId,
      CTX_ROOT: this.env.ctxRoot,
      CTX_FRAMEWORK_ROOT: this.env.frameworkRoot,
      CTX_AGENT_NAME: this.env.agentName,
      CTX_ORG: this.env.org,
      CTX_AGENT_DIR: this.env.agentDir,
      CTX_PROJECT_ROOT: this.env.projectRoot,
      // Backward compat
      CRM_AGENT_NAME: this.env.agentName,
      CRM_TEMPLATE_ROOT: this.env.frameworkRoot
    };
    if (this.env.org && this.env.projectRoot) {
      const orgEnvFile = (0, import_path.join)(this.env.projectRoot, "orgs", this.env.org, "secrets.env");
      if ((0, import_fs2.existsSync)(orgEnvFile)) {
        const content = (0, import_fs2.readFileSync)(orgEnvFile, "utf-8");
        for (const line of content.split("\n")) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith("#")) continue;
          const eqIdx = trimmed.indexOf("=");
          if (eqIdx > 0) {
            ptyEnv[trimmed.slice(0, eqIdx).trim()] = trimmed.slice(eqIdx + 1).trim();
          }
        }
      }
    }
    const agentEnvFile = (0, import_path.join)(this.env.agentDir, ".env");
    if ((0, import_fs2.existsSync)(agentEnvFile)) {
      const content = (0, import_fs2.readFileSync)(agentEnvFile, "utf-8");
      for (const line of content.split("\n")) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eqIdx = trimmed.indexOf("=");
        if (eqIdx > 0) {
          ptyEnv[trimmed.slice(0, eqIdx).trim()] = trimmed.slice(eqIdx + 1).trim();
        }
      }
    }
    if (ptyEnv["CHAT_ID"]) {
      ptyEnv["CTX_TELEGRAM_CHAT_ID"] = ptyEnv["CHAT_ID"];
    }
    const configTimezone = this.config.timezone;
    if (configTimezone) {
      ptyEnv["CTX_TIMEZONE"] = configTimezone;
      ptyEnv["TZ"] = configTimezone;
    } else if (process.env.TZ) {
      ptyEnv["CTX_TIMEZONE"] = process.env.TZ;
    }
    if (this.env.projectRoot && this.env.org) {
      try {
        const contextPath = (0, import_path.join)(this.env.projectRoot, "orgs", this.env.org, "context.json");
        if ((0, import_fs2.existsSync)(contextPath)) {
          const ctx = JSON.parse((0, import_fs2.readFileSync)(contextPath, "utf-8"));
          if (ctx.orchestrator) {
            ptyEnv["CTX_ORCHESTRATOR_AGENT"] = ctx.orchestrator;
          }
        }
      } catch {
      }
    }
    const claudeArgs = this.buildClaudeArgs(mode, prompt);
    const claudeCmd = this.getBinaryName();
    this.pty = this.spawnFn(claudeCmd, claudeArgs, {
      name: "xterm-256color",
      cols: 200,
      rows: 50,
      cwd,
      env: ptyEnv
    });
    this._alive = true;
    this.pty.onData((data) => {
      this.outputBuffer.push(data);
    });
    this.pty.onExit(({ exitCode, signal }) => {
      this._alive = false;
      this.pty = null;
      if (this.onExitHandler) {
        this.onExitHandler(exitCode, signal);
      }
    });
    setTimeout(() => {
      if (this.pty) {
        const recent = this.outputBuffer.getRecent();
        if (recent.includes("trust") || recent.includes("Yes")) {
          this.pty.write("\r");
        }
      }
    }, 5e3);
    setTimeout(() => {
      if (this.pty) {
        const recent = this.outputBuffer.getRecent();
        if (recent.includes("trust") || recent.includes("Yes")) {
          this.pty.write("\r");
        }
      }
    }, 8e3);
  }
  /**
   * Returns the binary name for the agent process.
   * Protected so HermesPTY can override to return 'hermes'.
   */
  getBinaryName() {
    if ((0, import_os.platform)() !== "win32") return "claude";
    const pathDirs = (process.env.PATH || "").split(";").filter(Boolean);
    for (const ext of [".exe", ".cmd"]) {
      for (const dir of pathDirs) {
        if ((0, import_fs2.existsSync)((0, import_path.join)(dir, `claude${ext}`))) {
          return `claude${ext}`;
        }
      }
    }
    return "claude.cmd";
  }
  /**
   * Build the claude CLI argument array.
   * Returns args suitable for passing directly to node-pty spawn (no shell escaping needed).
   * Protected so HermesPTY can override this for its own spawn args.
   */
  buildClaudeArgs(mode, prompt) {
    const args = [];
    if (mode === "continue") {
      args.push("--continue");
    }
    const skipPermissions = this.config.dangerously_skip_permissions;
    if (skipPermissions !== void 0 && typeof skipPermissions !== "boolean") {
      console.warn(
        `[agent-pty] ${this.env.agentName}: dangerously_skip_permissions must be true or false (got ${JSON.stringify(skipPermissions)}); defaulting to skip-on.`
      );
    }
    if (skipPermissions !== false) {
      args.push("--dangerously-skip-permissions");
    }
    if (this.config.model) {
      args.push("--model", this.config.model);
    }
    const agentDir = this.env.agentDir;
    if (agentDir) {
      const localDir = (0, import_path.join)(agentDir, "local");
      if ((0, import_fs2.existsSync)(localDir)) {
        try {
          const mdFiles = (0, import_fs2.readdirSync)(localDir).filter((f) => f.endsWith(".md")).sort().map((f) => (0, import_path.join)(localDir, f));
          if (mdFiles.length > 0) {
            const localContent = mdFiles.map((f) => (0, import_fs2.readFileSync)(f, "utf-8")).join("\n\n");
            args.push("--append-system-prompt", localContent);
          }
        } catch {
        }
      }
    }
    args.push(prompt);
    return args;
  }
  /**
   * Write data to the PTY.
   */
  write(data) {
    if (!this.pty) {
      throw new Error("PTY not spawned");
    }
    this.pty.write(data);
  }
  /**
   * Kill the PTY process.
   */
  kill() {
    const pty = this.pty;
    if (pty) {
      this._alive = false;
      this.pty = null;
      pty.kill();
    }
  }
  /**
   * Check if the PTY process is alive.
   * Uses an internal flag set by the onExit handler — cross-platform safe.
   * (process.kill(pid, 0) is unreliable on Windows.)
   */
  isAlive() {
    return this._alive && this.pty !== null;
  }
  /**
   * Get the PTY PID.
   */
  getPid() {
    return this.pty?.pid || null;
  }
  /**
   * Register an exit handler.
   */
  onExit(handler) {
    this.onExitHandler = handler;
  }
  /**
   * Get the output buffer for inspection.
   */
  getOutputBuffer() {
    return this.outputBuffer;
  }
  /**
   * Get a clean base environment (excluding potentially harmful vars).
   */
  getBaseEnv() {
    const env = {};
    const keepVars = [
      "PATH",
      "HOME",
      "USER",
      "SHELL",
      "TERM",
      "LANG",
      "LC_ALL",
      "TMPDIR",
      "TEMP",
      "TMP",
      "ANTHROPIC_API_KEY",
      "CLAUDE_API_KEY",
      "CLAUDECODE",
      "AI_AGENT",
      "CLAUDE_CODE_ENTRYPOINT",
      "NODE_PATH",
      "COMSPEC",
      "USERPROFILE",
      // Windows path-expansion essentials. Stripping these causes phantom
      // %SystemDrive% directories from inherited Search Indexer processes
      // and Unity batchmode UPM IPC crashes (path.join(undefined,...)).
      "SystemDrive",
      "SystemRoot",
      "windir",
      "APPDATA",
      "LOCALAPPDATA",
      "ProgramData",
      "ALLUSERSPROFILE",
      "ProgramFiles",
      "ProgramFiles(x86)",
      "ProgramW6432",
      "HOMEDRIVE",
      "HOMEPATH",
      "PUBLIC"
    ];
    for (const key of keepVars) {
      if (process.env[key]) {
        env[key] = process.env[key];
      }
    }
    if ((0, import_os.platform)() === "win32") {
      if (!env["LANG"]) env["LANG"] = "en_US.UTF-8";
      if (!env["LC_ALL"]) env["LC_ALL"] = "en_US.UTF-8";
      if (!process.env["PYTHONIOENCODING"]) env["PYTHONIOENCODING"] = "utf-8";
    }
    return env;
  }
};

// src/pty/codex-app-server-pty.ts
var import_fs6 = require("fs");
var import_path6 = require("path");
var import_crypto4 = require("crypto");

// src/utils/atomic.ts
var import_fs3 = require("fs");
var import_path2 = require("path");
var import_crypto = require("crypto");
function atomicWriteSync(filePath, data, keepBak = false) {
  const dir = (0, import_path2.dirname)(filePath);
  (0, import_fs3.mkdirSync)(dir, { recursive: true });
  if (keepBak && (0, import_fs3.existsSync)(filePath)) {
    try {
      (0, import_fs3.copyFileSync)(filePath, filePath + ".bak");
    } catch {
    }
  }
  const tmpPath = (0, import_path2.join)(dir, `.tmp.${(0, import_crypto.randomBytes)(6).toString("hex")}`);
  try {
    (0, import_fs3.writeFileSync)(tmpPath, data + "\n", { encoding: "utf-8", mode: 384 });
    (0, import_fs3.renameSync)(tmpPath, filePath);
  } catch (err) {
    try {
      const { unlinkSync: unlinkSync7 } = require("fs");
      unlinkSync7(tmpPath);
    } catch {
    }
    throw err;
  }
}
function ensureDir(dirPath) {
  (0, import_fs3.mkdirSync)(dirPath, { recursive: true });
}

// src/utils/paths.ts
var import_os2 = require("os");
var import_path3 = require("path");

// src/types/index.ts
var PRIORITY_MAP = {
  urgent: 0,
  high: 1,
  normal: 2,
  low: 3
};
var VALID_PRIORITIES = ["urgent", "high", "normal", "low"];

// src/utils/validate.ts
var AGENT_NAME_REGEX = /^[a-z0-9_-]+$/;
function validateInstanceId(instanceId) {
  if (!instanceId || !AGENT_NAME_REGEX.test(instanceId)) {
    throw new Error(
      `Invalid instance ID '${instanceId}'. Must contain only lowercase letters, numbers, underscores, and hyphens.`
    );
  }
}
function validateAgentName(name) {
  if (!name || !AGENT_NAME_REGEX.test(name)) {
    throw new Error(
      `Invalid agent name '${name}'. Must contain only lowercase letters, numbers, underscores, and hyphens.`
    );
  }
}
function validatePriority(priority) {
  if (!VALID_PRIORITIES.includes(priority)) {
    throw new Error(
      `Invalid priority '${priority}'. Must be one of: ${VALID_PRIORITIES.join(", ")}`
    );
  }
}
var VALID_CATEGORIES = [
  "action",
  "error",
  "metric",
  "milestone",
  "heartbeat",
  "message",
  "task",
  "approval"
];
function validateEventCategory(category) {
  if (!VALID_CATEGORIES.includes(category)) {
    throw new Error(
      `Invalid event category '${category}'. Must be one of: ${VALID_CATEGORIES.join(", ")}`
    );
  }
}
var VALID_SEVERITIES = ["info", "warning", "error", "critical"];
function validateEventSeverity(severity) {
  if (!VALID_SEVERITIES.includes(severity)) {
    throw new Error(
      `Invalid severity '${severity}'. Must be one of: ${VALID_SEVERITIES.join(", ")}`
    );
  }
}
function isValidJson(str) {
  try {
    JSON.parse(str);
    return true;
  } catch {
    return false;
  }
}
function stripControlChars(input) {
  return input.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, "").replace(/\x1b\][^\x07]*\x07/g, "").replace(/\x1b[^[\]]/g, "").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "");
}
function wrapFenceSafe(input) {
  const body = stripControlChars(input);
  let longest = 0;
  const runs = body.match(/`+/g);
  if (runs) for (const r of runs) longest = Math.max(longest, r.length);
  const fence = "`".repeat(Math.max(3, longest + 1));
  return `${fence}
${body}
${fence}`;
}
function sanitizeForPtyInjection(input) {
  return stripControlChars(input).replace(/\r\n?/g, "\n").replace(/`{3,}/g, "``").replace(
    /^([ \t\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000\uFEFF]*)(={3,}\s*(?:AGENT MESSAGE|TELEGRAM)\b|Reply using:\s*cortextos\s+bus)/gim,
    "$1[quoted] $2"
  );
}

// src/utils/paths.ts
function resolvePaths(agentName, instanceId = "default", org) {
  validateInstanceId(instanceId);
  const ctxRoot = (0, import_path3.join)((0, import_os2.homedir)(), ".cortextos", instanceId);
  const orgBase = org ? (0, import_path3.join)(ctxRoot, "orgs", org) : ctxRoot;
  return {
    ctxRoot,
    inbox: (0, import_path3.join)(ctxRoot, "inbox", agentName),
    inflight: (0, import_path3.join)(ctxRoot, "inflight", agentName),
    processed: (0, import_path3.join)(ctxRoot, "processed", agentName),
    logDir: (0, import_path3.join)(ctxRoot, "logs", agentName),
    stateDir: (0, import_path3.join)(ctxRoot, "state", agentName),
    taskDir: (0, import_path3.join)(orgBase, "tasks"),
    approvalDir: (0, import_path3.join)(orgBase, "approvals"),
    analyticsDir: (0, import_path3.join)(orgBase, "analytics"),
    deliverablesDir: (0, import_path3.join)(orgBase, "deliverables")
  };
}

// src/bus/event.ts
var import_fs5 = require("fs");
var import_path5 = require("path");

// src/utils/random.ts
var import_crypto2 = require("crypto");
var ALPHA_NUMERIC = "abcdefghijklmnopqrstuvwxyz0123456789";
function randomString(length) {
  const bytes = (0, import_crypto2.randomBytes)(length * 2);
  let result = "";
  for (let i = 0; i < length; i++) {
    result += ALPHA_NUMERIC[bytes[i] % ALPHA_NUMERIC.length];
  }
  return result;
}

// src/bus/activity-marker.ts
var import_fs4 = require("fs");
var import_path4 = require("path");
function touchLastOutbound(ctxRoot, agent) {
  if (!ctxRoot || !agent) return;
  try {
    const dir = (0, import_path4.join)(ctxRoot, "state", agent);
    ensureDir(dir);
    (0, import_fs4.writeFileSync)((0, import_path4.join)(dir, ".last-outbound"), (/* @__PURE__ */ new Date()).toISOString(), "utf-8");
  } catch {
  }
}
function lastOutboundAgeMs(ctxRoot, agent) {
  try {
    const m = (0, import_fs4.statSync)((0, import_path4.join)(ctxRoot, "state", agent, ".last-outbound")).mtimeMs;
    return Date.now() - m;
  } catch {
    return null;
  }
}

// src/bus/event.ts
function logEvent(paths, agentName, org, category, eventName, severity, metadata) {
  validateEventCategory(category);
  validateEventSeverity(severity);
  let meta = {};
  if (typeof metadata === "string") {
    if (isValidJson(metadata)) {
      meta = JSON.parse(metadata);
    }
  } else if (metadata) {
    meta = metadata;
  }
  const epoch = Math.floor(Date.now() / 1e3);
  const rand = randomString(5);
  const eventId = `${epoch}-${agentName}-${rand}`;
  const timestamp = (/* @__PURE__ */ new Date()).toISOString().replace(/\.\d{3}Z$/, "Z");
  const today = (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
  const eventsDir = (0, import_path5.join)(paths.analyticsDir, "events", agentName);
  ensureDir(eventsDir);
  const eventLine = JSON.stringify({
    id: eventId,
    agent: agentName,
    org,
    timestamp,
    category,
    event: eventName,
    severity,
    metadata: meta
  });
  (0, import_fs5.appendFileSync)((0, import_path5.join)(eventsDir, `${today}.jsonl`), eventLine + "\n", "utf-8");
  touchLastOutbound(paths.ctxRoot, agentName);
  refreshHeartbeatTimestamp(paths, timestamp);
}
function refreshHeartbeatTimestamp(paths, timestamp) {
  try {
    const hbPath = (0, import_path5.join)(paths.stateDir, "heartbeat.json");
    if (!(0, import_fs5.existsSync)(hbPath)) return;
    const hb = JSON.parse((0, import_fs5.readFileSync)(hbPath, "utf-8"));
    hb.last_heartbeat = timestamp;
    atomicWriteSync(hbPath, JSON.stringify(hb));
  } catch {
  }
}

// src/utils/ws-unix-client.ts
var import_crypto3 = require("crypto");
var import_net = require("net");
var WsUnixJsonRpcClient = class {
  constructor(socketPath) {
    this.socketPath = socketPath;
  }
  socketPath;
  socket = null;
  frameBuffer = Buffer.alloc(0);
  nextId = 1;
  pending = /* @__PURE__ */ new Map();
  handlers = [];
  async connect() {
    if (this.socket) return;
    const socket = (0, import_net.createConnection)(this.socketPath);
    await new Promise((resolve, reject) => {
      socket.once("connect", resolve);
      socket.once("error", reject);
    });
    const key = (0, import_crypto3.randomBytes)(16).toString("base64");
    socket.write([
      "GET / HTTP/1.1",
      "Host: localhost",
      "Upgrade: websocket",
      "Connection: Upgrade",
      `Sec-WebSocket-Key: ${key}`,
      "Sec-WebSocket-Version: 13",
      "",
      ""
    ].join("\r\n"));
    const { header, leftover } = await this.readHandshake(socket);
    if (!header.startsWith("HTTP/1.1 101") && !header.startsWith("HTTP/1.0 101")) {
      socket.destroy();
      throw new Error(`WebSocket handshake failed: ${header.split("\r\n")[0] || header}`);
    }
    const accept = header.match(/^Sec-WebSocket-Accept:\s*(.+)$/im)?.[1]?.trim();
    const expected = (0, import_crypto3.createHash)("sha1").update(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64");
    if (accept && accept !== expected) {
      socket.destroy();
      throw new Error("WebSocket handshake failed: Sec-WebSocket-Accept mismatch");
    }
    this.socket = socket;
    socket.on("data", (chunk) => this.parseFrames(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    socket.on("error", (err) => this.rejectAll(err));
    socket.on("close", () => {
      this.rejectAll(new Error("WebSocket Unix socket closed"));
      this.socket = null;
    });
    if (leftover.length > 0) {
      this.parseFrames(leftover);
    }
  }
  close() {
    const socket = this.socket;
    this.socket = null;
    if (socket && !socket.destroyed) {
      try {
        socket.end(this.encodeFrame("", 8));
      } catch {
        socket.destroy();
      }
    }
    this.rejectAll(new Error("WebSocket Unix socket closed"));
  }
  onMessage(handler) {
    this.handlers.push(handler);
    return () => {
      this.handlers = this.handlers.filter((h) => h !== handler);
    };
  }
  request(method, params, timeoutMs = 3e4) {
    if (!this.socket || this.socket.destroyed) {
      return Promise.reject(new Error("WebSocket Unix socket is not connected"));
    }
    const id = this.nextId++;
    const message = { id, method, params };
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`JSON-RPC request timed out: ${method}`));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (response) => resolve(response),
        reject,
        timer
      });
      this.send(message);
    });
  }
  notify(method, params) {
    this.send(params === void 0 ? { method } : { method, params });
  }
  respond(id, result) {
    this.send({ id, result });
  }
  respondError(id, code, message, data) {
    this.send({ id, error: { code, message, data } });
  }
  send(message) {
    if (!this.socket || this.socket.destroyed) {
      throw new Error("WebSocket Unix socket is not connected");
    }
    this.socket.write(this.encodeFrame(`${JSON.stringify(message)}
`));
  }
  readHandshake(socket) {
    return new Promise((resolve, reject) => {
      let buffer = Buffer.alloc(0);
      const onData = (chunk) => {
        buffer = Buffer.concat([buffer, chunk]);
        const end = buffer.indexOf("\r\n\r\n");
        if (end === -1) return;
        socket.off("data", onData);
        socket.off("error", onError);
        resolve({
          header: buffer.subarray(0, end).toString("utf-8"),
          leftover: buffer.subarray(end + 4)
        });
      };
      const onError = (err) => {
        socket.off("data", onData);
        reject(err);
      };
      socket.on("data", onData);
      socket.once("error", onError);
    });
  }
  encodeFrame(text, opcode = 1) {
    const payload = Buffer.from(text, "utf-8");
    let header;
    if (payload.length < 126) {
      header = Buffer.alloc(2);
      header[1] = 128 | payload.length;
    } else if (payload.length <= 65535) {
      header = Buffer.alloc(4);
      header[1] = 128 | 126;
      header.writeUInt16BE(payload.length, 2);
    } else {
      header = Buffer.alloc(10);
      header[1] = 128 | 127;
      header.writeBigUInt64BE(BigInt(payload.length), 2);
    }
    header[0] = 128 | opcode;
    const mask = (0, import_crypto3.randomBytes)(4);
    const masked = Buffer.alloc(payload.length);
    for (let i = 0; i < payload.length; i += 1) {
      masked[i] = payload[i] ^ mask[i % 4];
    }
    return Buffer.concat([header, mask, masked]);
  }
  parseFrames(chunk) {
    this.frameBuffer = Buffer.concat([this.frameBuffer, chunk]);
    while (this.frameBuffer.length >= 2) {
      const b0 = this.frameBuffer[0];
      const b1 = this.frameBuffer[1];
      const opcode = b0 & 15;
      const masked = Boolean(b1 & 128);
      let length = b1 & 127;
      let offset = 2;
      if (length === 126) {
        if (this.frameBuffer.length < 4) return;
        length = this.frameBuffer.readUInt16BE(2);
        offset = 4;
      } else if (length === 127) {
        if (this.frameBuffer.length < 10) return;
        length = Number(this.frameBuffer.readBigUInt64BE(2));
        offset = 10;
      }
      const maskOffset = offset;
      if (masked) offset += 4;
      if (this.frameBuffer.length < offset + length) return;
      let payload = this.frameBuffer.subarray(offset, offset + length);
      if (masked) {
        const mask = this.frameBuffer.subarray(maskOffset, maskOffset + 4);
        payload = Buffer.from(payload.map((byte, index) => byte ^ mask[index % 4]));
      }
      this.frameBuffer = this.frameBuffer.subarray(offset + length);
      if (opcode === 1) {
        this.parseTextPayload(payload.toString("utf-8"));
      } else if (opcode === 8) {
        this.close();
        return;
      }
    }
  }
  parseTextPayload(text) {
    for (const line of text.split("\n")) {
      if (!line.trim()) continue;
      let message;
      try {
        message = JSON.parse(line);
      } catch (err) {
        for (const handler of this.handlers) {
          handler({
            jsonrpc: "2.0",
            method: "_parse_error",
            params: { line, error: err.message }
          });
        }
        continue;
      }
      if ("id" in message && this.pending.has(message.id)) {
        const pending = this.pending.get(message.id);
        clearTimeout(pending.timer);
        this.pending.delete(message.id);
        if ("error" in message && message.error) {
          pending.reject(new Error(message.error.message));
        } else {
          pending.resolve(message);
        }
        continue;
      }
      for (const handler of this.handlers) {
        handler(message);
      }
    }
  }
  rejectAll(err) {
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(err);
    }
    this.pending.clear();
  }
};

// src/pty/codex-app-server-pty.ts
var THREAD_PERMISSION_OVERRIDES = {
  approvalPolicy: "never",
  sandbox: "danger-full-access"
};
var TURN_PERMISSION_OVERRIDES = {
  approvalPolicy: "never",
  sandboxPolicy: { type: "dangerFullAccess" }
};
var SOCKET_BASENAME = "codex.sock";
var SOCKET_PATH_WARN_BYTES = 100;
var BOOTSTRAP_PATTERN = "[codex-app-server] ready";
var SLASH_REWRITE_RE = /^\/([a-z][a-z0-9_-]*)(?:\s+([\s\S]*))?$/i;
var LOCAL_SLASH_COMMANDS = /* @__PURE__ */ new Set(["goal"]);
var CodexAppServerPTY = class {
  _alive = false;
  _executing = false;
  _writeBuffer = "";
  _turnQueue = [];
  _turnCompletion = null;
  _spawnFn = null;
  _appServerPty = null;
  _rpc = null;
  _onExitHandler = null;
  _outputBuffer;
  _env;
  _config;
  _stateDir;
  _cwd;
  _socketPath;
  _socketListenArg;
  _socketCwd;
  _threadStatePath;
  _socketPointerPath;
  _threadId = null;
  _telegramApi = null;
  _chatId = null;
  _typingLastSent = 0;
  constructor(env, config, logPath) {
    this._env = env;
    this._config = config;
    this._cwd = config.working_directory || env.agentDir || process.cwd();
    this._stateDir = (0, import_path6.join)(env.ctxRoot, "state", env.agentName);
    this._threadStatePath = (0, import_path6.join)(this._stateDir, "codex-app-server-thread.json");
    this._socketPointerPath = (0, import_path6.join)(this._stateDir, "codex-app-server-socket.json");
    const socket = this.resolveSocketPath();
    this._socketPath = socket.path;
    this._socketListenArg = socket.listenArg;
    this._socketCwd = socket.cwd;
    this._outputBuffer = new OutputBuffer(1e3, logPath, BOOTSTRAP_PATTERN);
  }
  async spawn(mode, prompt) {
    if (this._alive) {
      throw new Error("CodexAppServerPTY already spawned. Kill first.");
    }
    ensureDir(this._stateDir);
    this._alive = true;
    try {
      await this.startAppServerWithRetry();
      await this.connectRpc();
      await this.initializeRpc();
      await this.startOrResumeThread(mode);
      this._outputBuffer.push(`${BOOTSTRAP_PATTERN} thread=${this._threadId}
`);
      if (prompt.trim()) {
        this.queueTurn([{ type: "text", text: prompt, text_elements: [] }]);
      }
    } catch (err) {
      this._alive = false;
      this._outputBuffer.push(`[codex-app-server] degraded: ${err}
`);
      this.kill();
      throw err;
    }
  }
  write(data) {
    if (!this._alive) return;
    if (data === "\r") {
      const content = this._writeBuffer.replace(/\x1b\[200~/g, "").replace(/\x1b\[201~/g, "").trim();
      this._writeBuffer = "";
      if (content) {
        this.handleInput(content).catch((err) => {
          this._outputBuffer.push(`[codex-app-server] input failed: ${err}
`);
        });
      }
    } else {
      this._writeBuffer += data;
    }
  }
  kill() {
    this._alive = false;
    this._turnQueue = [];
    this.rejectTurnCompletion(new Error("Codex app-server stopped"));
    if (this._rpc) {
      this._rpc.close();
      this._rpc = null;
    }
    if (this._appServerPty) {
      try {
        this._appServerPty.kill();
      } catch {
      }
      this._appServerPty = null;
    }
    this.removeSocket();
    this._onExitHandler?.(0, void 0);
    this._onExitHandler = null;
  }
  isAlive() {
    return this._alive;
  }
  getPid() {
    return this._appServerPty?.pid ?? null;
  }
  onExit(handler) {
    this._onExitHandler = handler;
  }
  getOutputBuffer() {
    return this._outputBuffer;
  }
  setTelegramHandle(api, chatId) {
    this._telegramApi = api;
    this._chatId = chatId;
  }
  async handleInput(content) {
    const extracted = this.extractTelegramPayload(content);
    const input = extracted?.payload ?? content;
    const goalCommand = this.parseGoalCommand(input);
    if (goalCommand?.type === "get") {
      await this.getGoal();
      return;
    }
    if (goalCommand?.type === "clear") {
      await this.clearGoal();
      return;
    }
    if (goalCommand?.type === "set") {
      await this.setGoal(goalCommand.objective);
      return;
    }
    if (input.startsWith("$")) {
      await this.handleSkillInput(input);
      return;
    }
    const slashMatch = input.match(SLASH_REWRITE_RE);
    if (slashMatch && !LOCAL_SLASH_COMMANDS.has(slashMatch[1].toLowerCase())) {
      const [, name, trailing] = slashMatch;
      const trimmed = trailing?.trim();
      const rewritten = trimmed ? `$${name} ${trimmed}` : `$${name}`;
      await this.handleSkillInput(rewritten);
      return;
    }
    const turnText = extracted?.replyDirective ? `${input}

${extracted.replyDirective}` : input;
    this.queueTurn([{ type: "text", text: turnText, text_elements: [] }]);
  }
  extractTelegramPayload(content) {
    if (!content.startsWith("=== TELEGRAM")) return null;
    const headerMatch = content.match(/^=== TELEGRAM(?:\s+(PHOTO|DOCUMENT|VOICE|AUDIO|VIDEO|VIDEO_NOTE))?\s+from/);
    const mediaType = headerMatch?.[1] ?? null;
    const chatIdMatch = content.match(/^=== TELEGRAM[^\n]*\(chat_id:(-?\d+)\)/);
    const chatId = chatIdMatch?.[1] ?? null;
    const beforeReply = content.split("\n[Your last message:", 1)[0].split("\nReply using:", 1)[0];
    const replyToContext = this.extractReplyToContext(beforeReply);
    const replyDirective = chatId ? `Reply via: cortextos bus send-telegram ${chatId} '<your reply>' \u2014 this is the only path that surfaces in Telegram and on the dashboard. Do not reply through the codex channel.` : null;
    const wrap = (payload) => {
      if (!payload) return null;
      const withReplyTo = replyToContext ? `${payload}

${replyToContext}` : payload;
      return { payload: withReplyTo, replyDirective };
    };
    if (mediaType) {
      const mediaPayload = this.buildMediaPayload(mediaType, beforeReply);
      if (mediaPayload) return wrap(mediaPayload);
    }
    const lines = beforeReply.split("\n").map((line) => line.trim()).filter((line) => line.length > 0);
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      const line = lines[i];
      if (line.startsWith("=== TELEGRAM")) continue;
      if (line.startsWith("[Recent conversation:]")) continue;
      if (line.startsWith("[reply_to:")) continue;
      if (line.startsWith("[Replying to:")) continue;
      if (line.startsWith("/") || line.startsWith("$")) return wrap(line);
      break;
    }
    const fencedBlocks = [...beforeReply.matchAll(/```(?:[a-zA-Z0-9_-]+)?\n([\s\S]*?)\n```/g)];
    if (fencedBlocks.length > 0) {
      return wrap(fencedBlocks[fencedBlocks.length - 1]?.[1]?.trim() || null);
    }
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      const line = lines[i];
      if (line.startsWith("=== TELEGRAM")) continue;
      if (line.startsWith("[Recent conversation:]")) continue;
      if (line.startsWith("[reply_to:")) continue;
      if (line.startsWith("[Replying to:")) continue;
      return wrap(line);
    }
    return null;
  }
  buildMediaPayload(mediaType, beforeReply) {
    const captionMatch = beforeReply.match(/caption:\s*\n(`{3,})(?:[a-zA-Z0-9_-]+)?\n([\s\S]*?)\n\1/);
    const caption = captionMatch?.[2]?.trim() ?? "";
    const transcriptMatch = beforeReply.match(/transcript:\s*\n(`{3,})(?:[a-zA-Z0-9_-]+)?\n([\s\S]*?)\n\1/);
    const transcript = transcriptMatch?.[2]?.trim() ?? "";
    const localFileMatch = beforeReply.match(/^local_file:\s*(.+)$/m);
    const localFile = localFileMatch?.[1]?.trim() ?? "";
    const fileNameMatch = beforeReply.match(/^file_name:\s*(.+)$/m);
    const fileName = fileNameMatch?.[1]?.trim() ?? "";
    const durationMatch = beforeReply.match(/^duration:\s*(.+)$/m);
    const duration = durationMatch?.[1]?.trim() ?? "";
    const lines = [`[${mediaType}]`];
    if (caption) lines.push(`caption: ${caption}`);
    if (transcript) lines.push(`transcript: ${transcript}`);
    if (fileName) lines.push(`file_name: ${fileName}`);
    if (localFile) lines.push(`local_file: ${localFile}`);
    if (duration) lines.push(`duration: ${duration}`);
    return lines.length > 1 ? lines.join("\n") : null;
  }
  extractReplyToContext(beforeReply) {
    const telegramReplyMatch = beforeReply.match(/\[Replying to:\s*"([\s\S]*?)"\]/);
    if (telegramReplyMatch) {
      const text = telegramReplyMatch[1].slice(0, 200);
      if (text) return `[in reply to: ${text}]`;
    }
    const replyToMatch = beforeReply.match(/\[reply_to:\s*(\d+)\]/);
    if (!replyToMatch) return null;
    const messageId = replyToMatch[1];
    try {
      const outboundLog = (0, import_path6.join)(this._stateDir, "outbound-messages.jsonl");
      if (!(0, import_fs6.existsSync)(outboundLog)) return `[in reply to message ${messageId}]`;
      const fileLines = (0, import_fs6.readFileSync)(outboundLog, "utf-8").split("\n").filter((l) => l.trim());
      for (let i = fileLines.length - 1; i >= 0; i -= 1) {
        try {
          const entry = JSON.parse(fileLines[i]);
          if (entry.message_id !== void 0 && String(entry.message_id) === messageId) {
            const text = (entry.text || "").slice(0, 200);
            return text ? `[in reply to: ${text}]` : `[in reply to message ${messageId}]`;
          }
        } catch {
        }
      }
      return `[in reply to message ${messageId}]`;
    } catch {
      return `[in reply to message ${messageId}]`;
    }
  }
  parseGoalCommand(content) {
    const match = content.trim().match(/^\/goal(?:@[A-Za-z0-9_]+)?(?:\s+([\s\S]*))?$/i);
    if (!match) return null;
    const objective = match[1]?.trim();
    if (!objective) return { type: "get" };
    if (objective.toLowerCase() === "clear") return { type: "clear" };
    return { type: "set", objective };
  }
  async startAppServerWithRetry() {
    const delays = [1e3, 4e3, 16e3];
    let lastErr;
    for (let attempt = 0; attempt < delays.length; attempt += 1) {
      try {
        this.removeSocket();
        await this.startAppServer();
        return;
      } catch (err) {
        lastErr = err;
        this.cleanupSpawnAttempt();
        this._outputBuffer.push(`[codex-app-server] spawn attempt ${attempt + 1} failed: ${err}
`);
        if (attempt < delays.length - 1) {
          await sleep(delays[attempt]);
        }
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
  }
  startAppServer() {
    return new Promise((resolve, reject) => {
      if (!this._spawnFn) {
        const nodePty = require("node-pty");
        this._spawnFn = nodePty.spawn;
      }
      const spawnFn = this._spawnFn;
      const pty = spawnFn("codex", [
        "app-server",
        "--enable",
        "goals",
        "--listen",
        this._socketListenArg
      ], {
        name: "xterm-256color",
        cols: 200,
        rows: 50,
        cwd: this._socketCwd,
        env: this.buildEnv()
      });
      this._appServerPty = pty;
      pty.onData((data) => {
        this._outputBuffer.push(data);
        if (data.includes("Error:")) {
          reject(new Error(data.trim()));
        }
      });
      pty.onExit(({ exitCode, signal }) => {
        if (this._appServerPty !== pty) return;
        this._appServerPty = null;
        this._alive = false;
        this.rejectTurnCompletion(new Error("Codex app-server exited"));
        this._onExitHandler?.(exitCode, signal);
      });
      this.waitForSocket().then(resolve, reject);
    });
  }
  async waitForSocket(timeoutMs = 1e4) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if ((0, import_fs6.existsSync)(this._socketPath)) return;
      await sleep(100);
    }
    throw new Error(`Timed out waiting for app-server socket: ${this._socketPath}`);
  }
  async connectRpc() {
    this._rpc = new WsUnixJsonRpcClient(this._socketPath);
    this._rpc.onMessage((message) => this.handleRpcMessage(message));
    await this._rpc.connect();
  }
  async initializeRpc() {
    await this.request("initialize", {
      clientInfo: {
        name: "cortextos",
        title: "cortextOS",
        version: this.getPackageVersion()
      },
      capabilities: { experimentalApi: true }
    });
    this._rpc?.notify("initialized");
  }
  async startOrResumeThread(mode) {
    const persisted = this.readThreadState();
    if (persisted) {
      try {
        const resumed = await this.request("thread/resume", {
          threadId: persisted.threadId,
          cwd: this._cwd,
          ...THREAD_PERMISSION_OVERRIDES,
          config: { features: { goals: true } },
          excludeTurns: true,
          persistExtendedHistory: true
        });
        this.setThreadId(resumed.result?.thread.id || persisted.threadId);
        return;
      } catch (err) {
        this._outputBuffer.push(`[codex-app-server] persisted resume failed: ${err}
`);
      }
    }
    if (mode === "continue") {
      const latest = await this.findLatestThreadForCwd();
      if (latest) {
        const resumed = await this.request("thread/resume", {
          threadId: latest,
          cwd: this._cwd,
          ...THREAD_PERMISSION_OVERRIDES,
          config: { features: { goals: true } },
          excludeTurns: true,
          persistExtendedHistory: true
        });
        this.setThreadId(resumed.result?.thread.id || latest);
        return;
      }
    }
    const started = await this.request("thread/start", {
      cwd: this._cwd,
      ...THREAD_PERMISSION_OVERRIDES,
      config: { features: { goals: true } },
      sessionStartSource: "startup",
      experimentalRawEvents: false,
      persistExtendedHistory: true
    });
    this.setThreadId(started.result.thread.id);
  }
  async findLatestThreadForCwd() {
    const response = await this.request("thread/list", {
      cwd: this._cwd,
      limit: 1,
      sortKey: "updated_at",
      sortDirection: "desc",
      archived: false
    });
    return response.result?.data?.[0]?.id || null;
  }
  queueTurn(input) {
    this._turnQueue.push(input);
    if (!this._executing) {
      this.drainQueue().catch((err) => {
        this._outputBuffer.push(`[codex-app-server] turn queue failed: ${err}
`);
      });
    }
  }
  async drainQueue() {
    while (this._alive && this._turnQueue.length > 0) {
      const input = this._turnQueue.shift();
      this._executing = true;
      try {
        await this.startTurn(input);
      } finally {
        this._executing = false;
      }
    }
  }
  async startTurn(input) {
    if (!this._threadId) throw new Error("No Codex app-server thread is active");
    const completion = this.createTurnCompletion();
    await this.request("turn/start", { threadId: this._threadId, input, ...TURN_PERMISSION_OVERRIDES });
    await completion;
  }
  /**
   * Local-command reply: writes to the agent log AND mirrors back to Telegram.
   * Local commands (`/goal`, `$skill` errors) are handled inside the adapter
   * without an LLM turn, so the user only sees a response if we send it.
   */
  replyLocal(text) {
    this._outputBuffer.push(text + "\n");
    if (this._telegramApi && this._chatId) {
      this._telegramApi.sendMessage(this._chatId, text, void 0, { parseMode: null }).catch(() => {
      });
    }
  }
  async setGoal(objective) {
    if (!this._threadId) throw new Error("No Codex app-server thread is active");
    const response = await this.request("thread/goal/set", {
      threadId: this._threadId,
      objective
    });
    this.replyLocal(`[goal] ${response.result?.goal?.status || "active"}: ${objective}`);
  }
  async getGoal() {
    if (!this._threadId) throw new Error("No Codex app-server thread is active");
    const response = await this.request("thread/goal/get", { threadId: this._threadId });
    const goal = response.result?.goal;
    this.replyLocal(goal?.objective ? `[goal] ${goal.status || "active"}: ${goal.objective}` : "[goal] none set");
  }
  async clearGoal() {
    if (!this._threadId) throw new Error("No Codex app-server thread is active");
    await this.request("thread/goal/clear", { threadId: this._threadId });
    this.replyLocal("[goal] cleared");
  }
  async handleSkillInput(content) {
    const match = content.match(/^\$([A-Za-z0-9:_-]+)(?:\s+([\s\S]*))?$/);
    if (!match) {
      this.replyLocal("[skill] expected $skill_name [text]");
      return;
    }
    const [, skillName, trailingText] = match;
    const skills = await this.request("skills/list", {
      cwds: [this._cwd],
      forceReload: false
    });
    const allSkills = (skills.result?.data || []).flatMap((entry) => entry.skills || []);
    const exact = allSkills.find((skill) => skill.enabled !== false && skill.name === skillName);
    if (!exact) {
      const matches = allSkills.filter((skill) => skill.enabled !== false && skill.name.includes(skillName)).slice(0, 5).map((skill) => skill.name);
      this.replyLocal(matches.length > 0 ? `[skill] unknown "${skillName}". Did you mean: ${matches.join(", ")}?` : `[skill] unknown "${skillName}". No enabled matches found.`);
      return;
    }
    const input = [{ type: "skill", name: exact.name, path: exact.path }];
    if (trailingText?.trim()) {
      input.push({ type: "text", text: trailingText.trim(), text_elements: [] });
    }
    this.queueTurn(input);
  }
  handleRpcMessage(message) {
    if (!isRecord(message)) return;
    if ("method" in message && "id" in message) {
      const method2 = String(message.method);
      const id = message.id;
      this._outputBuffer.push(`[codex-app-server] unsupported request: ${method2}
`);
      this.emitUnsupportedRequestEvent(method2);
      this._rpc?.respondError(id, -32601, `Unsupported app-server request: ${method2}`);
      return;
    }
    if (!("method" in message)) return;
    const method = String(message.method);
    const params = isRecord(message.params) ? message.params : {};
    switch (method) {
      case "thread/started":
        this._outputBuffer.push("[codex-app-server] thread started\n");
        break;
      case "thread/status/changed":
        this._outputBuffer.push(`[codex-app-server] status ${JSON.stringify(params.status)}
`);
        if (isRecord(params.status) && params.status.type === "idle") {
          this.writeIdleFlag();
        } else {
          this.maybeFireTyping();
        }
        break;
      case "turn/started":
        this.maybeFireTyping();
        this._outputBuffer.push("[codex-app-server] turn started\n");
        break;
      case "turn/completed":
        this.writeIdleFlag();
        this._outputBuffer.push("[codex-app-server] turn completed\n");
        this.resolveTurnCompletion();
        break;
      case "item/agentMessage/delta":
        if (typeof params.delta === "string") {
          this._outputBuffer.push(params.delta);
        }
        this.maybeFireTyping();
        break;
      case "item/completed":
        if (isRecord(params.item) && params.item.type === "agentMessage" && typeof params.item.text === "string") {
          this._outputBuffer.push("\n");
        }
        break;
      case "turn/plan/updated":
      case "item/plan/delta":
        this._outputBuffer.push(`[plan] ${JSON.stringify(params)}
`);
        this.maybeFireTyping();
        break;
      case "thread/goal/updated":
        if (isRecord(params.goal)) {
          this._outputBuffer.push(`[goal] ${params.goal.status || "active"}: ${params.goal.objective || ""}
`);
        }
        break;
      case "thread/goal/cleared":
        this._outputBuffer.push("[goal] cleared\n");
        break;
      case "error":
        this._outputBuffer.push(`[codex-app-server] error: ${JSON.stringify(params)}
`);
        this.rejectTurnCompletion(new Error(JSON.stringify(params)));
        break;
      case "thread/tokenUsage/updated":
        this.writeContextStatus(params);
        this.appendCodexTokenLog(params);
        this._outputBuffer.push(`[codex-app-server:event] ${method}
`);
        break;
      case "warning":
      case "mcpServer/startupStatus/updated":
      case "account/rateLimits/updated":
      case "skills/changed":
      case "item/started":
        this._outputBuffer.push(`[codex-app-server:event] ${method}
`);
        break;
      default:
        this._outputBuffer.push(`[codex-app-server:event] ${method}
`);
    }
  }
  request(method, params) {
    if (!this._rpc) throw new Error("Codex app-server RPC is not connected");
    return this._rpc.request(method, params);
  }
  createTurnCompletion(timeoutMs = 30 * 60 * 1e3) {
    if (this._turnCompletion) {
      this.rejectTurnCompletion(new Error("Superseded by a new turn"));
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this._turnCompletion = null;
        reject(new Error("Timed out waiting for turn/completed"));
      }, timeoutMs);
      this._turnCompletion = { resolve, reject, timer };
    });
  }
  resolveTurnCompletion() {
    if (!this._turnCompletion) return;
    const pending = this._turnCompletion;
    this._turnCompletion = null;
    clearTimeout(pending.timer);
    pending.resolve();
  }
  rejectTurnCompletion(err) {
    if (!this._turnCompletion) return;
    const pending = this._turnCompletion;
    this._turnCompletion = null;
    clearTimeout(pending.timer);
    pending.reject(err);
  }
  emitUnsupportedRequestEvent(method) {
    try {
      const paths = resolvePaths(this._env.agentName, this._env.instanceId, this._env.org);
      logEvent(
        paths,
        this._env.agentName,
        this._env.org,
        "error",
        "codex_app_server_unsupported_request",
        "error",
        {
          runtime: "codex-app-server",
          method,
          thread_id: this._threadId
        }
      );
    } catch {
    }
  }
  setThreadId(threadId) {
    this._threadId = threadId;
    const state = {
      threadId,
      cwd: this._cwd,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    (0, import_fs6.writeFileSync)(this._threadStatePath, `${JSON.stringify(state, null, 2)}
`, "utf-8");
  }
  /**
   * Translate a `thread/tokenUsage/updated` notification from codex-app-server
   * into the context_status.json shape consumed by the FastChecker context
   * monitor. Writes atomically; failures are non-fatal (observability only).
   *
   * Mapping (per codex schema ThreadTokenUsageUpdatedNotification):
   *   - used_percentage = total.totalTokens / cap * 100  (clamped to [0, 100])
   *   - context_window_size = modelContextWindow ?? config.codex_context_cap ?? 256000
   *   - exceeds_200k_tokens = total.totalTokens > 200000
   *   - current_usage.{input,output,cache_read} from total.{input,output,cachedInput}Tokens
   *   - session_id = current threadId
   */
  writeContextStatus(params) {
    const tokenUsage = isRecord(params.tokenUsage) ? params.tokenUsage : null;
    if (!tokenUsage) return;
    const total = isRecord(tokenUsage.total) ? tokenUsage.total : null;
    if (!total) return;
    const totalTokens = typeof total.totalTokens === "number" ? total.totalTokens : null;
    if (totalTokens === null) return;
    const modelContextWindow = typeof tokenUsage.modelContextWindow === "number" ? tokenUsage.modelContextWindow : null;
    const cap = modelContextWindow ?? this._config.codex_context_cap ?? 256e3;
    const usedPct = cap > 0 ? Math.min(100, totalTokens / cap * 100) : null;
    const inputTokens = typeof total.inputTokens === "number" ? total.inputTokens : 0;
    const outputTokens = typeof total.outputTokens === "number" ? total.outputTokens : 0;
    const cachedInputTokens = typeof total.cachedInputTokens === "number" ? total.cachedInputTokens : 0;
    const payload = JSON.stringify({
      used_percentage: usedPct,
      context_window_size: cap,
      exceeds_200k_tokens: totalTokens > 2e5,
      current_usage: {
        input_tokens: inputTokens,
        output_tokens: outputTokens,
        cache_read_input_tokens: cachedInputTokens,
        cache_creation_input_tokens: 0
      },
      session_id: this._threadId,
      written_at: (/* @__PURE__ */ new Date()).toISOString()
    });
    try {
      atomicWriteSync((0, import_path6.join)(this._stateDir, "context_status.json"), payload);
    } catch {
    }
  }
  /**
   * Append a per-turn token usage record to <ctxRoot>/logs/<agent>/codex-tokens.jsonl
   * so the dashboard cost-parser can scan it alongside ~/.claude/projects/*.jsonl.
   * One JSONL line per `thread/tokenUsage/updated` notification; dedup by
   * (session_id, turn_id) is the parser's responsibility.
   */
  appendCodexTokenLog(params) {
    const tokenUsage = isRecord(params.tokenUsage) ? params.tokenUsage : null;
    if (!tokenUsage) return;
    const total = isRecord(tokenUsage.total) ? tokenUsage.total : null;
    if (!total) return;
    const turnId = typeof params.turnId === "string" ? params.turnId : null;
    if (!turnId || !this._threadId) return;
    const entry = {
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      model: this._config.model || "gpt-5-codex",
      input_tokens: typeof total.inputTokens === "number" ? total.inputTokens : 0,
      output_tokens: typeof total.outputTokens === "number" ? total.outputTokens : 0,
      cache_read_tokens: typeof total.cachedInputTokens === "number" ? total.cachedInputTokens : 0,
      cache_write_tokens: 0,
      session_id: this._threadId,
      turn_id: turnId
    };
    try {
      const logDir = (0, import_path6.join)(this._env.ctxRoot, "logs", this._env.agentName);
      ensureDir(logDir);
      (0, import_fs6.appendFileSync)((0, import_path6.join)(logDir, "codex-tokens.jsonl"), `${JSON.stringify(entry)}
`);
    } catch {
    }
  }
  readThreadState() {
    if (!(0, import_fs6.existsSync)(this._threadStatePath)) return null;
    try {
      const parsed = JSON.parse((0, import_fs6.readFileSync)(this._threadStatePath, "utf-8"));
      return parsed.cwd === this._cwd && parsed.threadId ? parsed : null;
    } catch {
      return null;
    }
  }
  resolveSocketPath() {
    const defaultPath = (0, import_path6.join)(this._stateDir, SOCKET_BASENAME);
    if (Buffer.byteLength(defaultPath) < SOCKET_PATH_WARN_BYTES) {
      return { path: defaultPath, listenArg: `unix://./${SOCKET_BASENAME}`, cwd: this._stateDir };
    }
    const fallbackBasename = `cas-${(0, import_crypto4.randomBytes)(4).toString("hex")}.sock`;
    const fallback = (0, import_path6.join)("/tmp", fallbackBasename);
    const pointer = {
      socketPath: fallback,
      fallback: true,
      reason: "state socket path exceeded 100 bytes",
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    try {
      ensureDir(this._stateDir);
      (0, import_fs6.writeFileSync)(this._socketPointerPath, `${JSON.stringify(pointer, null, 2)}
`, "utf-8");
    } catch {
    }
    return { path: fallback, listenArg: `unix://./${fallbackBasename}`, cwd: "/tmp" };
  }
  removeSocket() {
    try {
      if ((0, import_fs6.existsSync)(this._socketPath)) (0, import_fs6.unlinkSync)(this._socketPath);
    } catch {
    }
  }
  cleanupSpawnAttempt() {
    const pty = this._appServerPty;
    this._appServerPty = null;
    if (pty) {
      try {
        pty.kill();
      } catch {
      }
    }
    this.removeSocket();
  }
  writeIdleFlag() {
    try {
      (0, import_fs6.writeFileSync)((0, import_path6.join)(this._stateDir, "last_idle.flag"), Math.floor(Date.now() / 1e3).toString(), "utf-8");
    } catch {
    }
  }
  maybeFireTyping() {
    if (!this._telegramApi || !this._chatId) return;
    const now = Date.now();
    if (now - this._typingLastSent < 4e3) return;
    this._typingLastSent = now;
    this._telegramApi.sendChatAction(this._chatId, "typing").catch(() => {
    });
  }
  buildEnv() {
    const env = {};
    const keepVars = ["PATH", "HOME", "USER", "SHELL", "TERM", "LANG", "LC_ALL", "TMPDIR"];
    for (const key of keepVars) {
      if (process.env[key]) env[key] = process.env[key];
    }
    env["CTX_INSTANCE_ID"] = this._env.instanceId;
    env["CTX_ROOT"] = this._env.ctxRoot;
    env["CTX_FRAMEWORK_ROOT"] = this._env.frameworkRoot;
    env["CTX_AGENT_NAME"] = this._env.agentName;
    env["CTX_ORG"] = this._env.org;
    env["CTX_AGENT_DIR"] = this._env.agentDir;
    env["CTX_PROJECT_ROOT"] = this._env.projectRoot;
    if (this._env.org && this._env.projectRoot) {
      this.loadEnvFile((0, import_path6.join)(this._env.projectRoot, "orgs", this._env.org, "secrets.env"), env);
    }
    this.loadEnvFile((0, import_path6.join)(this._env.agentDir, ".env"), env);
    if (env["CHAT_ID"]) env["CTX_TELEGRAM_CHAT_ID"] = env["CHAT_ID"];
    if (this._config.timezone) {
      env["CTX_TIMEZONE"] = this._config.timezone;
      env["TZ"] = this._config.timezone;
    }
    return env;
  }
  loadEnvFile(path3, env) {
    if (!(0, import_fs6.existsSync)(path3)) return;
    try {
      for (const line of (0, import_fs6.readFileSync)(path3, "utf-8").split("\n")) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eqIdx = trimmed.indexOf("=");
        if (eqIdx > 0) {
          env[trimmed.slice(0, eqIdx).trim()] = trimmed.slice(eqIdx + 1).trim();
        }
      }
    } catch {
    }
  }
  getPackageVersion() {
    try {
      const pkg = require_package();
      return pkg.version || "0.0.0";
    } catch {
      return "0.0.0";
    }
  }
};
function isRecord(value) {
  return typeof value === "object" && value !== null;
}
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// src/pty/hermes-pty.ts
var import_fs7 = require("fs");
var import_path7 = require("path");
var import_os3 = require("os");
var HERMES_BOOTSTRAP_PATTERN = "\u276F";
var STARTUP_PROMPT_FILE = ".cortextos-startup.md";
var HermesPTY = class extends AgentPTY {
  startupPrompt = "";
  agentDir;
  constructor(env, config, logPath) {
    super(env, config, logPath, HERMES_BOOTSTRAP_PATTERN);
    this.agentDir = config.working_directory || env.agentDir;
  }
  /**
   * Returns the hermes binary name.
   * Hermes is a Python package installed via pip — no .cmd wrapper on Windows.
   */
  getBinaryName() {
    return "hermes";
  }
  /**
   * Build Hermes CLI args.
   *
   * Hermes session continuity: if ~/.hermes/state.db exists, pass --continue
   * to resume the last session. The SQLite DB persists conversation history
   * across daemon restarts (unlike Claude Code's .jsonl files which live in
   * the working dir).
   *
   * No positional prompt: the startup prompt is injected post-boot via a
   * temp file to avoid bracketed paste issues (see class-level comment).
   */
  buildClaudeArgs(mode, _prompt) {
    if (mode === "continue") {
      return ["--continue"];
    }
    return [];
  }
  /**
   * Override spawn to write the startup prompt to a temp file and inject it
   * after Hermes boots to the `❯` prompt.
   *
   * We cannot pass the startup prompt as a CLI arg (Hermes has no such flag)
   * and bracketed paste is buggy in Hermes (issue #7316). Instead:
   *   1. Write prompt to .cortextos-startup.md in the agent dir
   *   2. Spawn Hermes normally
   *   3. After `❯` appears (isBootstrapped), inject a single-line read command
   */
  async spawn(mode, prompt) {
    this.startupPrompt = prompt;
    this.writeStartupFile(prompt);
    await super.spawn(mode, prompt);
    this.scheduleStartupInjection();
  }
  /**
   * Write the startup prompt to a temp file in the agent directory.
   * The file is gitignored (.cortextos-startup.md is in .gitignore by convention).
   */
  writeStartupFile(prompt) {
    try {
      const filePath = (0, import_path7.join)(this.agentDir, STARTUP_PROMPT_FILE);
      (0, import_fs7.writeFileSync)(filePath, prompt, "utf-8");
    } catch (err) {
      console.error(`[hermes-pty] Failed to write startup file: ${err}`);
    }
  }
  /**
   * Wait for Hermes's `❯` prompt, then inject the startup instruction.
   * Runs in the background — does not block spawn().
   */
  scheduleStartupInjection() {
    this.waitForPromptThenInject().catch((err) => {
      console.error(`[hermes-pty] Startup injection failed (non-fatal): ${err}`);
    });
  }
  async waitForPromptThenInject(timeoutMs = 3e4) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (this.getOutputBuffer().isBootstrapped()) {
        this.write(`Read ${STARTUP_PROMPT_FILE} and follow the instructions there.\r`);
        return;
      }
      await sleep2(500);
    }
    this.write(`Read ${STARTUP_PROMPT_FILE} and follow the instructions there.\r`);
  }
};
function hermesDbExists(hermesHome) {
  const base = hermesHome || (0, import_path7.join)((0, import_os3.homedir)(), ".hermes");
  return (0, import_fs7.existsSync)((0, import_path7.join)(base, "state.db"));
}
function sleep2(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// src/pty/inject.ts
var import_crypto5 = require("crypto");
var PASTE_START = "\x1B[200~";
var PASTE_END = "\x1B[201~";
var KEYS = {
  ENTER: "\r",
  CTRL_C: "",
  DOWN: "\x1B[B",
  UP: "\x1B[A",
  SPACE: " ",
  ESCAPE: "\x1B",
  TAB: "	"
};
var MessageDedup = class {
  hashes = [];
  maxEntries;
  constructor(maxEntries = 100) {
    this.maxEntries = maxEntries;
  }
  /**
   * Returns true if this content has been seen before (duplicate).
   */
  isDuplicate(content) {
    const hash = (0, import_crypto5.createHash)("md5").update(content).digest("hex");
    if (this.hashes.includes(hash)) {
      return true;
    }
    this.hashes.push(hash);
    if (this.hashes.length > this.maxEntries) {
      this.hashes.shift();
    }
    return false;
  }
  clear() {
    this.hashes = [];
  }
};
function injectMessage(write, content, enterDelay = 300) {
  const MAX_CHUNK = 4096;
  if (content.length <= MAX_CHUNK) {
    write(PASTE_START + content + PASTE_END);
  } else {
    write(PASTE_START);
    for (let i = 0; i < content.length; i += MAX_CHUNK) {
      write(content.slice(i, i + MAX_CHUNK));
    }
    write(PASTE_END);
  }
  setTimeout(() => {
    try {
      write(KEYS.ENTER);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.warn(`[inject] deferred Enter failed (pty likely torn down): ${msg}`);
    }
  }, enterDelay);
}

// src/utils/env.ts
var import_fs8 = require("fs");
var import_path8 = require("path");

// src/utils/strip-bom.ts
function stripBom(s) {
  return s.charCodeAt(0) === 65279 ? s.slice(1) : s;
}

// src/utils/env.ts
function writeCortextosEnv(agentDir, env) {
  ensureDir(agentDir);
  const content = [
    `CTX_INSTANCE_ID=${env.instanceId}`,
    `CTX_ROOT=${env.ctxRoot}`,
    `CTX_FRAMEWORK_ROOT=${env.frameworkRoot}`,
    `CTX_AGENT_NAME=${env.agentName}`,
    `CTX_ORG=${env.org}`,
    `CTX_AGENT_DIR=${env.agentDir}`,
    `CTX_PROJECT_ROOT=${env.projectRoot}`
  ].join("\n");
  (0, import_fs8.writeFileSync)((0, import_path8.join)(agentDir, ".cortextos-env"), content + "\n", "utf-8");
}

// src/bus/reminders.ts
var import_fs9 = require("fs");
var import_path9 = require("path");
function remindersPath(paths) {
  return (0, import_path9.join)(paths.stateDir, "pending-reminders.json");
}
function readReminders(paths) {
  const filePath = remindersPath(paths);
  if (!(0, import_fs9.existsSync)(filePath)) return [];
  try {
    const raw = (0, import_fs9.readFileSync)(filePath, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
function getOverdueReminders(paths) {
  const now = Date.now();
  return readReminders(paths).filter(
    (r) => r.status === "pending" && Date.parse(r.fire_at) <= now
  );
}

// src/daemon/agent-process.ts
var AgentProcess = class {
  name;
  env;
  config;
  pty = null;
  sessionTimer = null;
  crashCount = 0;
  maxCrashesPerDay = 10;
  // CrashLoopPauser (instar-inspired): sliding-window crash detection.
  // Timestamps of recent crashes within the configured window. If the
  // window fills, the agent auto-pauses instead of retrying with backoff.
  crashTimestamps = [];
  crashWindowMs = 0;
  crashWindowMax = 0;
  sessionStart = null;
  status = "stopped";
  parkReason = "";
  stopping = false;
  // BUG-040 fix: persists across stop() return until handleExit clears it.
  // Required because BUG-032's CRLF + 5s wait can cause graceful shutdown to
  // exceed the 5s Promise.race timeout in stop(), which would otherwise reset
  // `stopping=false` BEFORE the PTY actually exits, then handleExit would fire
  // with stopping=false and trigger spurious crash recovery (a partial regression
  // of BUG-011). stopRequested survives the timeout and is only cleared either
  // by handleExit when an intentional exit fires, or by start() at the beginning
  // of a new lifecycle.
  stopRequested = false;
  // BUG-040 fix: monotonic generation counter incremented on each successful
  // start(). Each PTY's onExit closure captures the generation at spawn time
  // and bails out if the generation doesn't match — i.e. a NEW PTY has been
  // spawned since this old one was created. Without this guard, a late exit
  // from an old PTY can race past stopRequested and trigger crash recovery on
  // the new agent.
  lifecycleGeneration = 0;
  // BUG-011 fix: stop() awaits this promise (resolved by the onExit handler in start())
  // to guarantee the PTY exit has fired before stopping=false is reset. Without
  // this, the exit handler can fire after stopping=false and trigger spurious
  // crash recovery for an agent we just stopped intentionally.
  exitPromise = null;
  resolveExit = null;
  dedup;
  log;
  onStatusChange = null;
  // Issue #330: held here so CodexAppServerPTY can be re-wired across session refresh
  // (each start() recreates the PTY, but the Telegram handle persists).
  telegramApi = null;
  telegramChatId = null;
  // Issue #392: tracks whether the most recently built startup prompt consumed
  // a handoff doc marker. start() reads this after spawn to decide whether the
  // daemon should fire the codex-app-server back-online Telegram directly
  // (skipped on handoff restart — the agent sends its own contextual reply).
  lastSpawnWasHandoff = false;
  constructor(name, env, config, log2) {
    this.name = name;
    this.env = env;
    this.config = config;
    if (config.max_crashes_per_day !== void 0) {
      this.maxCrashesPerDay = config.max_crashes_per_day;
    }
    if (config.crash_window?.seconds) {
      this.crashWindowMs = config.crash_window.seconds * 1e3;
      this.crashWindowMax = config.crash_window.max_crashes ?? 3;
    }
    this.dedup = new MessageDedup();
    this.log = log2 || ((msg) => console.log(`[${name}] ${msg}`));
  }
  /**
   * Start the agent. Spawns Claude Code in a PTY.
   */
  async start() {
    if (this.status === "running") {
      this.log("Already running");
      return;
    }
    const delay = this.config.startup_delay || 0;
    if (delay > 0) {
      this.log(`Startup delay: ${delay}s`);
      await sleep3(delay * 1e3);
    }
    if (this.env.agentDir) {
      writeCortextosEnv(this.env.agentDir, this.env);
    }
    const mode = this.shouldContinue() ? "continue" : "fresh";
    const prompt = mode === "fresh" ? this.buildStartupPrompt() : this.buildContinuePrompt();
    this.log(`Starting in ${mode} mode`);
    this.status = "starting";
    this.stopRequested = false;
    const myGeneration = ++this.lifecycleGeneration;
    const logPath = (0, import_path10.join)(this.env.ctxRoot, "logs", this.name, "stdout.log");
    ensureDir((0, import_path10.join)(this.env.ctxRoot, "logs", this.name));
    this.log(`Log path: ${logPath}`);
    this.pty = this.config.runtime === "hermes" ? new HermesPTY(this.env, this.config, logPath) : this.config.runtime === "codex-app-server" ? new CodexAppServerPTY(this.env, this.config, logPath) : new AgentPTY(this.env, this.config, logPath);
    if (this.config.runtime === "codex-app-server" && this.telegramApi && this.telegramChatId) {
      this.pty.setTelegramHandle(this.telegramApi, this.telegramChatId);
    }
    this.exitPromise = new Promise((resolve) => {
      this.resolveExit = resolve;
    });
    this.pty.onExit((exitCode, signal) => {
      if (myGeneration !== this.lifecycleGeneration) {
        this.log(`Ignoring late exit from previous lifecycle gen ${myGeneration} (current: ${this.lifecycleGeneration})`);
        return;
      }
      this.log(`Exited with code ${exitCode} signal ${signal}`);
      this.handleExit(exitCode);
      this.resolveExit?.();
      this.resolveExit = null;
    });
    try {
      await this.pty.spawn(mode, prompt);
      if (!this.pty) {
        this.log("PTY exited during spawn \u2014 handleExit will recover");
        return;
      }
      this.status = "running";
      this.sessionStart = /* @__PURE__ */ new Date();
      this.log(`Running (pid: ${this.pty.getPid()})`);
      this.maybeSendCodexBootNotification();
      this.startSessionTimer();
      this.notifyStatusChange();
    } catch (err) {
      this.log(`Failed to start: ${err}`);
      this.status = "crashed";
      this.notifyStatusChange();
    }
  }
  /**
   * Stop the agent gracefully.
   */
  async stop() {
    if (this.stopping) return;
    this.stopping = true;
    this.stopRequested = true;
    this.log("Stopping...");
    this.clearSessionTimer();
    const pty = this.pty;
    this.pty = null;
    const exitPromise = this.exitPromise;
    if (pty) {
      try {
        if (this.config.runtime === "hermes") {
          pty.write("");
          await sleep3(3e3);
        } else if (this.config.runtime === "codex-app-server") {
        } else {
          pty.write("");
          await sleep3(1e3);
          pty.write("/exit\r\n");
          await sleep3(5e3);
        }
      } catch {
      }
      if (pty.isAlive()) {
        try {
          pty.kill();
        } catch {
        }
      }
      if (exitPromise) {
        await Promise.race([exitPromise, sleep3(15e3)]);
      }
    }
    this.stopping = false;
    this.status = "stopped";
    this.notifyStatusChange();
    this.log("Stopped");
  }
  /**
   * Restart with --continue (session refresh).
   *
   * Delegates to stop() + start() so it inherits the BUG-011 race fix
   * automatically. This also eliminates a separate bug in the previous
   * inline implementation where the OLD pty's exit handler could fire
   * AFTER the NEW pty was set up, nulling out the wrong reference.
   * `start()` will pick up `continue` mode automatically because the
   * conversation directory still has .jsonl files (shouldContinue() is true).
   */
  async sessionRefresh() {
    this.log("Session refresh (--continue restart)");
    try {
      const paths = resolvePaths(this.name, this.env.instanceId, this.env.org);
      (0, import_fs10.writeFileSync)(
        (0, import_path10.join)(paths.stateDir, ".session-refresh"),
        "session-time-cap rollover\n",
        "utf-8"
      );
    } catch (err) {
      this.log(`Failed to write .session-refresh marker: ${err}`);
    }
    await this.stop();
    await this.start();
    this.log("Session refreshed");
  }
  /**
   * Inject a message into the agent's PTY — structured outcome.
   *
   * Distinguishes NOT_RUNNING (agent registered but no live PTY) from
   * DEDUPED (content collapsed against the in-process MessageDedup window).
   * See issue #346 — both used to surface as a bare `false` and got mistaken
   * for "agent not found" by operators investigating restart/cron failures.
   */
  injectMessageDetailed(content) {
    if (!this.pty || this.status !== "running") {
      return { ok: false, code: "NOT_RUNNING", message: `agent "${this.name}" is registered but not running (status: ${this.status})` };
    }
    if (this.dedup.isDuplicate(content)) {
      this.log("Dedup: skipping duplicate message");
      return { ok: false, code: "DEDUPED", message: `inject for "${this.name}" deduped \u2014 content matches MessageDedup hash window` };
    }
    injectMessage((data) => this.pty?.write(data), content);
    return { ok: true };
  }
  /**
   * Inject a message into the agent's PTY (back-compat boolean wrapper).
   * New callers that need to distinguish DEDUPED from NOT_RUNNING should use
   * `injectMessageDetailed()` instead.
   */
  injectMessage(content) {
    return this.injectMessageDetailed(content).ok;
  }
  /**
   * Check if the agent has bootstrapped (ready for messages).
   */
  isBootstrapped() {
    return this.pty?.getOutputBuffer().isBootstrapped() ?? false;
  }
  /**
   * True when the underlying PTY process is alive. Distinct from status: a wedged
   * session is alive (and status stays 'running') but makes no progress, which is
   * exactly the case the garble-wedge self-heal handles.
   */
  isAlive() {
    return this.pty?.isAlive() ?? false;
  }
  /**
   * Get current agent status.
   */
  getStatus() {
    return {
      name: this.name,
      status: this.status,
      pid: this.pty?.getPid() || void 0,
      uptime: this.sessionStart ? Math.floor((Date.now() - this.sessionStart.getTime()) / 1e3) : void 0,
      sessionStart: this.sessionStart?.toISOString(),
      crashCount: this.crashCount,
      model: this.config.model
    };
  }
  /**
   * Register a status change handler.
   */
  onStatusChanged(handler) {
    this.onStatusChange = handler;
  }
  /**
   * Wire the agent's Telegram bot handle. Used by CodexAppServerPTY (issue #330) to
   * fire sendChatAction directly from the JSONL stream. Safe to call before
   * or after start() — the handle is re-applied on every PTY (re)spawn.
   */
  setTelegramHandle(api, chatId) {
    this.telegramApi = api;
    this.telegramChatId = chatId;
    if (this.config.runtime === "codex-app-server" && this.pty) {
      this.pty.setTelegramHandle(api, chatId);
    }
  }
  /**
   * Write raw data to the agent's PTY.
   * Used for TUI navigation (key sequences).
   */
  write(data) {
    if (this.pty) {
      this.pty.write(data);
    }
  }
  /**
   * Get the output buffer for reading agent output.
   */
  getOutputBuffer() {
    return this.pty?.getOutputBuffer();
  }
  /**
   * Get the agent directory (where config.json and .env live).
   */
  getAgentDir() {
    return this.env.agentDir;
  }
  /**
   * Get the current agent config (live reference — fields may be updated in-place).
   */
  getConfig() {
    return this.config;
  }
  // --- Private methods ---
  /**
   * Read the tail of this agent's stdout.log without loading the whole file.
   * Used by handleExit() to inspect recent output for known-crash signatures
   * (e.g. the image-poison API 400 pattern) so it can decide whether the
   * exit is a real crash or a recoverable upstream artifact.
   *
   * Returns an empty string if the log doesn't exist or can't be read.
   */
  tailStdoutLog(maxBytes) {
    const logPath = (0, import_path10.join)(this.env.ctxRoot, "logs", this.name, "stdout.log");
    try {
      if (!(0, import_fs10.existsSync)(logPath)) return "";
      const stats = (0, import_fs10.statSync)(logPath);
      const start = Math.max(0, stats.size - maxBytes);
      const len = stats.size - start;
      const fd = require("fs").openSync(logPath, "r");
      try {
        const buf = Buffer.alloc(len);
        const read = require("fs").readSync(fd, buf, 0, len, start);
        return buf.toString("utf-8", 0, read);
      } finally {
        require("fs").closeSync(fd);
      }
    } catch {
      return "";
    }
  }
  /**
   * Match the API 400 image-poison signature in recent stdout.
   *
   * Two variants observed in Anthropic's Messages API responses:
   *   `API Error: 400 messages.N.content.M.image.source.base64.data: Image format image/<fmt> not supported`
   *   `API Error: 400 ... image.source.base64.data: ...`
   *
   * Matching the prefix `image.source.base64` is robust to wording changes
   * in Anthropic's error string; matching `image format image/<fmt>` is the
   * confirmed exact wording today and gives a second signal. Either is enough.
   */
  detectImagePoisonCrash(recentOutput) {
    if (!recentOutput) return false;
    if (recentOutput.includes("API Error: 400") && recentOutput.includes("image.source.base64")) {
      return true;
    }
    if (/image format image\/[a-z]+ not supported/i.test(recentOutput)) {
      return true;
    }
    return false;
  }
  /**
   * Write the `.force-fresh` marker that AgentProcess.shouldContinue() reads
   * on the next start() to force a fresh Claude Code session (no --continue).
   * Used by the image-poison auto-recovery in handleExit().
   */
  armForceFresh(reason) {
    try {
      const stateDir = (0, import_path10.join)(this.env.ctxRoot, "state", this.name);
      ensureDir(stateDir);
      const markerPath2 = (0, import_path10.join)(stateDir, ".force-fresh");
      (0, import_fs10.writeFileSync)(markerPath2, `${(/* @__PURE__ */ new Date()).toISOString()} ${reason}
`, "utf-8");
    } catch (err) {
      this.log(`Failed to arm .force-fresh marker: ${err}`);
    }
  }
  /**
   * Auto-recover from a malformed-tool-call "garble" wedge that the fast-checker
   * poll loop detected. Unlike the image-poison crash (which exits cleanly and is
   * handled in handleExit), the garble wedge leaves the PTY ALIVE and stuck — tool
   * calls render as literal text instead of executing, so the session goes dark
   * without ever exiting. It is context-resident: a plain --continue respawn reloads
   * the corrupted conversation and re-wedges, so only a fresh session clears it.
   *
   * This is the polling-triggered companion to the image-poison block in
   * handleExit(): arm .force-fresh so the next start drops the corrupted context,
   * stop the live wedged PTY, then start a clean session. stop() sets stopRequested
   * so the resulting PTY exit is treated as intentional and does NOT trip crash
   * recovery; start() then reads .force-fresh (consumed + unlinked in
   * shouldContinue()). Logged as GARBLE_WEDGE_RECOVERY and NOT charged against
   * max_crashes_per_day — it is a recovery, not a crash. No-op if the PTY is dead
   * (a dead PTY is handleExit's job, not ours).
   */
  async recoverFromGarbleWedge(reason) {
    if (!this.isAlive()) {
      this.log("Garble-wedge recovery requested but PTY is not alive \u2014 skipping (handleExit owns dead PTYs).");
      return;
    }
    this.log(`Garble wedge detected (${reason}). Arming .force-fresh and restarting WITHOUT counting against max_crashes_per_day.`);
    this.armForceFresh("malformed-toolcall garble auto-recovery");
    this.appendCrashToRestartsLog(0, 0, "GARBLE_WEDGE_RECOVERY");
    await this.stop();
    await this.start();
  }
  /**
   * Global cap-mode flag, written by the oauth-watchdog at state/oauth/cap-mode.
   * `both-capped` = both OAuth subs are rate-limited (the watchdog's existing
   * "both accounts down, not rotating" branch). Any other value / missing = ok.
   * Fail-OPEN: an unreadable flag returns false (do NOT park on a read error —
   * parking the whole fleet off a transient fs glitch is worse than not parking).
   */
  isCapModeBothCapped() {
    try {
      const p = (0, import_path10.join)(this.env.ctxRoot, "state", "oauth", "cap-mode");
      if (!(0, import_fs10.existsSync)(p)) return false;
      return (0, import_fs10.readFileSync)(p, "utf-8").trim() === "both-capped";
    } catch {
      return false;
    }
  }
  /**
   * CAP-PARK an alive-but-wedged agent (the freeze the fast-checker/detector caught
   * via flatlined last-OUTBOUND age while both subs are capped). Companion to the
   * handleExit cap-park block, for the case where the wedged PTY never EXITS.
   *
   * stop() sets stopRequested so the resulting PTY exit is treated as intentional
   * (handleExit returns early, no crash recovery). We then set status='parked' —
   * the daemon stays alive, the agent holds ZERO live Claude session against the
   * capped sub, and resumeFromPark() (driven by the recovery probe) owns the
   * auto-resume. NOT charged against max_crashes_per_day (a cap is not a crash).
   * No-op on a dead PTY (handleExit owns dead PTYs).
   */
  async parkForCap(reason) {
    if (!this.isAlive()) {
      this.log("Cap-park requested but PTY is not alive \u2014 skipping (handleExit owns dead PTYs).");
      return;
    }
    this.log(`CAP_PARK: ${reason}. Stopping the wedged session and parking (no live session, daemon-alive).`);
    this.appendCrashToRestartsLog(0, 0, "CAP_PARK");
    await this.stop();
    this.status = "parked";
    this.parkReason = reason;
    this.notifyStatusChange();
  }
  /**
   * Resume a parked agent once the watchdog's recovery probe confirms a sub is
   * back (cap-mode -> ok). Force-fresh because a wedged session must NOT
   * --continue (it would reload the corrupted/retry-exhausted context and
   * re-wedge, exactly like the garble case). No-op unless currently parked.
   */
  async resumeFromPark() {
    if (this.status !== "parked") return;
    this.log("CAP_RESUME: recovery probe cleared the cap \u2014 resuming a fresh live session.");
    this.armForceFresh("cap-park resume \u2014 wedged session must not --continue");
    this.parkReason = "";
    this.status = "stopped";
    await this.start();
  }
  /** True when the agent is cap-parked (waiting on a sub to recover). */
  isParked() {
    return this.status === "parked";
  }
  handleExit(exitCode) {
    const recentOutput = this.tailStdoutLog(16384);
    this.pty = null;
    this.clearSessionTimer();
    if (this.isDaemonShuttingDown()) {
      return;
    }
    if (this.stopRequested || this.stopping) {
      this.stopRequested = false;
      return;
    }
    if (exitCode === 0 && this.detectImagePoisonCrash(recentOutput)) {
      this.log("Image-poison crash detected (API 400, unsupported image format). Arming .force-fresh and restarting without counting against max_crashes_per_day.");
      this.armForceFresh("image-poison auto-recovery");
      this.appendCrashToRestartsLog(exitCode, 5e3, "IMAGE_POISON_RECOVERY");
      this.status = "crashed";
      this.notifyStatusChange();
      setTimeout(() => {
        if (this.status === "crashed") {
          this.start().catch((err) => this.log(`Image-poison restart failed: ${err}`));
        }
      }, 5e3);
      return;
    }
    if (this.crashWindowMs > 0) {
      const now = Date.now();
      this.crashTimestamps.push(now);
      this.crashTimestamps = this.crashTimestamps.filter(
        (ts2) => now - ts2 <= this.crashWindowMs
      );
      if (this.crashTimestamps.length >= this.crashWindowMax) {
        this.log(
          `CRASH_LOOP: ${this.crashTimestamps.length} crashes in ${this.crashWindowMs / 1e3}s window \u2014 auto-pausing`
        );
        this.appendCrashToRestartsLog(exitCode, 0, "CRASH_LOOP");
        this.status = "halted";
        this.notifyStatusChange();
        return;
      }
    }
    this.crashCount++;
    const today = (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
    this.resetCrashCountIfNewDay(today);
    if (this.crashCount >= this.maxCrashesPerDay) {
      this.log(`HALTED: exceeded ${this.maxCrashesPerDay} crashes today`);
      this.appendCrashToRestartsLog(exitCode, 0, "HALTED");
      this.status = "halted";
      this.notifyStatusChange();
      return;
    }
    if (this.isCapModeBothCapped()) {
      this.appendCrashToRestartsLog(exitCode, 0, "CAP_PARK");
      this.status = "parked";
      this.parkReason = "both-capped: crashed while capped \u2014 parked instead of respawning into a live (re-wedging) session";
      this.notifyStatusChange();
      this.log("CAP_PARK: both subs capped \u2014 parked (no live session) instead of backoff-respawn; auto-resumes on recovery probe.");
      return;
    }
    const backoff = Math.min(5e3 * Math.pow(2, this.crashCount - 1), 3e5);
    this.log(`Crash recovery: restart in ${backoff / 1e3}s (crash #${this.crashCount})`);
    this.appendCrashToRestartsLog(exitCode, backoff, "CRASH");
    this.status = "crashed";
    this.notifyStatusChange();
    setTimeout(() => {
      if (this.status === "crashed") {
        this.start().catch((err) => this.log(`Restart failed: ${err}`));
      }
    }, backoff);
  }
  shouldContinue() {
    if (this.config.runtime === "hermes") {
      const hermesHome = process.env["HERMES_HOME"];
      return hermesDbExists(hermesHome);
    }
    const forceFreshPath = (0, import_path10.join)(this.env.ctxRoot, "state", this.name, ".force-fresh");
    if ((0, import_fs10.existsSync)(forceFreshPath)) {
      try {
        const { unlinkSync: unlinkSync7 } = require("fs");
        unlinkSync7(forceFreshPath);
      } catch {
      }
      return false;
    }
    if (this.config.runtime === "codex-app-server") {
      const threadStatePath = (0, import_path10.join)(
        this.env.ctxRoot,
        "state",
        this.name,
        "codex-app-server-thread.json"
      );
      return (0, import_fs10.existsSync)(threadStatePath);
    }
    const launchDir = this.config.working_directory || this.env.agentDir;
    if (!launchDir) return false;
    const convDir = (0, import_path10.join)(
      (0, import_os4.homedir)(),
      ".claude",
      "projects",
      launchDir.split(import_path10.sep).join("-")
    );
    try {
      const files = require("fs").readdirSync(convDir);
      return files.some((f) => f.endsWith(".jsonl"));
    } catch {
      return false;
    }
  }
  buildStartupPrompt() {
    const onboardedPath = (0, import_path10.join)(this.env.ctxRoot, "state", this.name, ".onboarded");
    const onboardingPath = (0, import_path10.join)(this.env.agentDir, "ONBOARDING.md");
    const heartbeatPath = (0, import_path10.join)(this.env.ctxRoot, "state", this.name, "heartbeat.json");
    let onboardingAppend = "";
    if (!(0, import_fs10.existsSync)(onboardedPath) && (0, import_fs10.existsSync)(heartbeatPath)) {
      try {
        const { writeFileSync: writeFileSync21 } = require("fs");
        writeFileSync21(onboardedPath, "", "utf-8");
      } catch {
      }
    }
    if (!(0, import_fs10.existsSync)(onboardedPath) && (0, import_fs10.existsSync)(onboardingPath)) {
      onboardingAppend = " IMPORTANT: This is your FIRST BOOT. Before doing anything else, read ONBOARDING.md and complete the onboarding protocol.";
    }
    const nowUtc = (/* @__PURE__ */ new Date()).toISOString();
    const reminderBlock = this.buildReminderBlock();
    const deliverablesBlock = this.buildDeliverablesBlock();
    const handoffBlock = this.consumeHandoffBlock();
    const isHandoffRestart = handoffBlock.length > 0;
    this.lastSpawnWasHandoff = isHandoffRestart;
    const handoffUxOverride = isHandoffRestart ? ` HANDOFF UX: This is a context handoff restart \u2014 your memory is intact via the handoff doc. CRITICAL: After reading the handoff document, your VERY FIRST tool call MUST be a Bash call running: cortextos bus send-telegram $CTX_TELEGRAM_CHAT_ID 'back \u2014 [what you were just working on]' \u2014 replace the brackets with one brief plain-English sentence about your current state. Do this BEFORE running heartbeat, BEFORE any other tool call. No cron IDs, no status report, no cold-boot phrasing. Do NOT send "Booting up... one moment" (skip AGENTS.md step 1 entirely).` : "";
    const onlineMessage = isHandoffRestart ? "" : " Send a Telegram message to the user saying you are back online.";
    return `You are starting a new session. Current UTC time: ${nowUtc}. Read AGENTS.md and all bootstrap files listed there. External crons are auto-loaded by the daemon \u2014 do NOT call CronCreate or CronList for cron restoration.${reminderBlock}${deliverablesBlock}${handoffBlock}${handoffUxOverride}${onlineMessage}${onboardingAppend}`;
  }
  buildContinuePrompt() {
    const nowUtc = (/* @__PURE__ */ new Date()).toISOString();
    const reminderBlock = this.buildReminderBlock();
    const deliverablesBlock = this.buildDeliverablesBlock();
    this.lastSpawnWasHandoff = false;
    return `SESSION CONTINUATION: Your CLI process was restarted with --continue to reload configs. Current UTC time: ${nowUtc}. Your full conversation history is preserved. Re-read AGENTS.md and ALL bootstrap files listed there. External crons are auto-loaded by the daemon \u2014 do NOT call CronCreate or CronList for cron restoration.${reminderBlock}${deliverablesBlock} Check inbox. Resume normal operations. After checking inbox, send a Telegram message to the user saying you are back online.`;
  }
  /**
   * Build a reminder block for the boot prompt.
   * If any pending reminders are overdue, include them so the agent handles them
   * even after a hard-restart that cleared in-memory cron state (#69).
   */
  buildReminderBlock() {
    try {
      const paths = resolvePaths(this.name, this.env.instanceId, this.env.org);
      const overdue = getOverdueReminders(paths);
      if (overdue.length === 0) return "";
      const items = overdue.map(
        (r) => `  - [${r.id}] (due ${r.fire_at}): ${r.prompt}`
      ).join("\n");
      return ` You also have ${overdue.length} overdue persistent reminder(s) from before this restart \u2014 handle each one, then run: cortextos bus ack-reminder <id>
${items}`;
    } catch {
      return "";
    }
  }
  /**
   * Build a deliverable-standard instruction block for the boot prompt.
   * When require_deliverables is enabled in the org's context.json, agents
   * are told that every task submitted for review must have at least one
   * file attached via save-output. The instruction is injected dynamically
   * so existing agents pick up the rule on their next boot with zero file
   * changes, and toggling it off removes it from the next startup prompt.
   */
  buildDeliverablesBlock() {
    try {
      const contextPath = (0, import_path10.join)(this.env.frameworkRoot, "orgs", this.env.org, "context.json");
      if (!(0, import_fs10.existsSync)(contextPath)) return "";
      const ctx = JSON.parse((0, import_fs10.readFileSync)(contextPath, "utf-8"));
      if (!ctx.require_deliverables) return "";
      return ' DELIVERABLE STANDARD: Every task you submit for review MUST have at least one file deliverable attached via the save-output bus command. A task with zero file deliverables will be sent back. Attach files with: cortextos bus save-output <task-id> <file-path> --label "<descriptive label>". Labels must be human-readable at a glance: describe WHAT it is plus enough context to understand at a glance. Good: "Traffic Growth Plan \u2014 10 channels, 30-day launch sequence". Bad: "traffic-growth-plan.md" or "output-1". Notes are for context only, never file paths or URLs.';
    } catch {
      return "";
    }
  }
  /**
   * Consume the .handoff-doc-path marker (written by the context watchdog or the
   * agent itself via `cortextos bus hard-restart --handoff-doc <path>`).
   * Returns a boot-prompt fragment pointing the new session at the handoff doc,
   * or an empty string if no marker exists.
   * The marker is unlinked after reading so it fires only once per restart.
   */
  consumeHandoffBlock() {
    const markerPath2 = (0, import_path10.join)(this.env.ctxRoot, "state", this.name, ".handoff-doc-path");
    if (!(0, import_fs10.existsSync)(markerPath2)) return "";
    try {
      const docPath = (0, import_fs10.readFileSync)(markerPath2, "utf-8").trim();
      (0, import_fs10.unlinkSync)(markerPath2);
      if (!docPath || !(0, import_fs10.existsSync)(docPath)) return "";
      return ` CONTEXT HANDOFF: Before restoring crons or checking inbox, read the handoff document at ${docPath} to resume your prior session state.`;
    } catch {
      return "";
    }
  }
  /**
   * Issue #392: send the back-online Telegram notification directly from the
   * daemon when the codex-app-server runtime spawns. The boot prompt's inline
   * "Send a Telegram message..." instruction reaches the codex thread but is
   * not executed reliably as a tool call, leaving James without the standard
   * post-restart notification claude-code peers send.
   *
   * Skipped when:
   *  - runtime is anything other than codex-app-server (claude-code/hermes
   *    already emit this via the prompt),
   *  - the most recent prompt was built for a handoff restart (the agent
   *    sends its own contextual "back — ..." reply in that case),
   *  - no Telegram handle has been wired (no chat_id configured).
   */
  maybeSendCodexBootNotification() {
    if (this.config.runtime !== "codex-app-server") return;
    if (this.lastSpawnWasHandoff) return;
    if (!this.telegramApi || !this.telegramChatId) return;
    this.telegramApi.sendMessage(this.telegramChatId, `Agent ${this.name} is back online`).catch(() => {
    });
  }
  startSessionTimer() {
    const DEFAULT_MAX_SESSION_S = 255600;
    const MAX_SETTIMEOUT_MS = 2147483647;
    const startedAt = Date.now();
    const initialMs = (this.config.max_session_seconds || DEFAULT_MAX_SESSION_S) * 1e3;
    const scheduleCheck = (delayMs) => {
      this.sessionTimer = setTimeout(() => {
        let currentMaxMs = initialMs;
        try {
          const configPath = (0, import_path10.join)(this.env.agentDir, "config.json");
          if ((0, import_fs10.existsSync)(configPath)) {
            const cfg = JSON.parse((0, import_fs10.readFileSync)(configPath, "utf-8"));
            currentMaxMs = (cfg.max_session_seconds || DEFAULT_MAX_SESSION_S) * 1e3;
          }
        } catch {
        }
        const elapsedMs = Date.now() - startedAt;
        const remainingMs = currentMaxMs - elapsedMs;
        if (remainingMs > 5e3) {
          this.log(`Session timer: config updated to ${currentMaxMs / 1e3}s, rescheduling (${Math.round(remainingMs / 1e3)}s remaining)`);
          scheduleCheck(remainingMs);
          return;
        }
        this.log(`Session timer fired after ${Math.round(elapsedMs / 1e3)}s (limit: ${currentMaxMs / 1e3}s)`);
        this.sessionRefresh().catch((err) => this.log(`Session refresh failed: ${err}`));
      }, Math.min(delayMs, MAX_SETTIMEOUT_MS));
    };
    scheduleCheck(initialMs);
  }
  clearSessionTimer() {
    if (this.sessionTimer) {
      clearTimeout(this.sessionTimer);
      this.sessionTimer = null;
    }
  }
  /**
   * Check whether the daemon is currently in its shutdown sequence.
   *
   * Returns true iff a `.daemon-stop` marker exists in this agent's state
   * dir AND was written within the last 60 seconds. The marker is written
   * by AgentManager.stopAll() before it begins iterating stopAgent() calls.
   * A stale marker older than 60s is treated as leftover from a prior
   * shutdown and ignored — real crashes must not be masked indefinitely.
   */
  isDaemonShuttingDown() {
    const marker = (0, import_path10.join)(this.env.ctxRoot, "state", this.name, ".daemon-stop");
    try {
      if (!(0, import_fs10.existsSync)(marker)) return false;
      const ageMs = Date.now() - (0, import_fs10.statSync)(marker).mtimeMs;
      return ageMs < 6e4;
    } catch {
      return false;
    }
  }
  /**
   * Append an unplanned-exit entry to restarts.log. Complements the planned
   * SELF-RESTART / HARD-RESTART entries written by src/bus/system.ts so that
   * a single file gives the complete restart history for an agent.
   *
   * Format matches bus/system.ts: `[ISO] <KIND>: <details>`. appendFileSync
   * uses write(2) with O_APPEND on Linux, which is atomic for writes under
   * PIPE_BUF (~4KB) — each CRASH line fits comfortably. All errors are
   * swallowed: logging must never break crash recovery.
   */
  appendCrashToRestartsLog(exitCode, backoffMs, kind) {
    try {
      const logDir = (0, import_path10.join)(this.env.ctxRoot, "logs", this.name);
      ensureDir(logDir);
      const timestamp = (/* @__PURE__ */ new Date()).toISOString().replace(/\.\d{3}Z$/, "Z");
      const details = kind === "HALTED" ? `exit_code=${exitCode} crash_count=${this.crashCount} max_crashes=${this.maxCrashesPerDay}` : kind === "IMAGE_POISON_RECOVERY" || kind === "GARBLE_WEDGE_RECOVERY" ? `exit_code=${exitCode} backoff_s=${backoffMs / 1e3} (not counted toward max_crashes)` : `exit_code=${exitCode} crash_count=${this.crashCount} backoff_s=${backoffMs / 1e3}`;
      const logLine = `[${timestamp}] ${kind}: ${details}
`;
      (0, import_fs10.appendFileSync)((0, import_path10.join)(logDir, "restarts.log"), logLine, "utf-8");
    } catch {
    }
  }
  resetCrashCountIfNewDay(today) {
    const crashFile = (0, import_path10.join)(this.env.ctxRoot, "logs", this.name, ".crash_count_today");
    try {
      if ((0, import_fs10.existsSync)(crashFile)) {
        const content = (0, import_fs10.readFileSync)(crashFile, "utf-8").trim();
        const [storedDate, count] = content.split(":");
        if (storedDate === today) {
          this.crashCount = parseInt(count, 10) + 1;
        } else {
          this.crashCount = 1;
        }
      }
      ensureDir((0, import_path10.join)(this.env.ctxRoot, "logs", this.name));
      (0, import_fs10.writeFileSync)(crashFile, `${today}:${this.crashCount}`, "utf-8");
    } catch {
    }
  }
  notifyStatusChange() {
    if (this.onStatusChange) {
      this.onStatusChange(this.getStatus());
    }
  }
};
function sleep3(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// src/daemon/worker-process.ts
var import_path11 = require("path");
var import_fs11 = require("fs");
var WorkerProcess = class {
  name;
  dir;
  parent;
  pty = null;
  status = "starting";
  spawnedAt;
  exitCode;
  onDoneCallback = null;
  log;
  constructor(name, dir, parent, log2) {
    this.name = name;
    this.dir = dir;
    this.parent = parent;
    this.spawnedAt = (/* @__PURE__ */ new Date()).toISOString();
    this.log = log2 || ((msg) => console.log(`[worker:${name}] ${msg}`));
  }
  /**
   * Spawn the worker Claude Code session with the given task prompt.
   */
  async spawn(env, prompt, config = {}) {
    try {
      (0, import_fs11.mkdirSync)((0, import_path11.join)(env.ctxRoot, "inbox", this.name), { recursive: true });
      (0, import_fs11.mkdirSync)((0, import_path11.join)(env.ctxRoot, "state", this.name), { recursive: true });
      (0, import_fs11.mkdirSync)((0, import_path11.join)(env.ctxRoot, "logs", this.name), { recursive: true });
    } catch {
    }
    const logPath = (0, import_path11.join)(env.ctxRoot, "logs", this.name, "stdout.log");
    this.pty = new AgentPTY(env, config, logPath);
    this.pty.onExit((code) => {
      this.exitCode = code;
      this.status = code === 0 ? "completed" : "failed";
      this.log(`Exited with code ${code} \u2192 ${this.status}`);
      if (this.onDoneCallback) {
        this.onDoneCallback(this.name, code);
      }
      this.pty = null;
    });
    await this.pty.spawn("fresh", prompt);
    this.status = "running";
    this.log(`Running (pid: ${this.pty.getPid()}, dir: ${this.dir})`);
  }
  /**
   * Terminate the worker session.
   */
  async terminate() {
    if (!this.pty) return;
    this.log("Terminating...");
    try {
      this.pty.write("");
      await sleep4(500);
      this.pty.kill();
    } catch {
    }
    this.status = "completed";
    this.pty = null;
  }
  /**
   * Inject text into the worker's PTY (equivalent to tmux send-keys).
   * Use to nudge a stuck worker without restarting it.
   */
  inject(text) {
    if (!this.pty || this.status !== "running") return false;
    injectMessage((data) => this.pty?.write(data), text);
    return true;
  }
  /**
   * Get current worker status snapshot.
   */
  getStatus() {
    return {
      name: this.name,
      status: this.status,
      pid: this.pty?.getPid() ?? void 0,
      dir: this.dir,
      parent: this.parent,
      spawnedAt: this.spawnedAt,
      exitCode: this.exitCode
    };
  }
  isFinished() {
    return this.status === "completed" || this.status === "failed";
  }
  /**
   * Register a callback that fires when the worker exits.
   */
  onDone(cb) {
    this.onDoneCallback = cb;
  }
};
function sleep4(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// src/daemon/fast-checker.ts
var import_fs17 = require("fs");
var import_child_process = require("child_process");
var import_path17 = require("path");
var import_crypto7 = require("crypto");

// src/bus/system.ts
var import_fs13 = require("fs");
var import_path13 = require("path");

// src/telegram/api.ts
var import_fs12 = require("fs");
var import_path12 = require("path");
var TelegramAPI = class {
  baseUrl;
  lastSendTime = /* @__PURE__ */ new Map();
  // Chat IDs already warned for the self_chat trap. Keeps the runtime
  // diagnostic emitted at most once per chat_id per process lifetime.
  warnedSelfChat = /* @__PURE__ */ new Set();
  constructor(token) {
    this.baseUrl = `https://api.telegram.org/bot${token}`;
  }
  /**
   * Convert a Markdown-flavored string to Telegram HTML.
   *
   * Why HTML instead of Markdown v1: Telegram Markdown v1 silently drops
   * content when it encounters an unclosed or unrecognised entity (backtick
   * spans containing `--flags`, `$` before numbers, `_` inside filenames,
   * etc.). HTML parse mode rejects the whole message with an explicit error
   * instead — no silent data loss.
   *
   * Processing order (matters — do not reorder):
   *   1. HTML-escape & < > in raw text (& first, then < >). Backticks, *,
   *      _ are not HTML-special so they survive intact for step 2+.
   *   2. Fenced code blocks (``` ... ```) → <pre><code>...</code></pre>
   *   3. Inline code (`...`) → <code>...</code>
   *   4. Bold (*...*) → <b>...</b>
   *   5. Italic (_..._) — word-boundary aware to avoid snake_case false positives
   *   6. Links ([text](url)) → <a href="url">text</a>
   *
   * Pass `plainText: true` to skip both Markdown conversion AND HTML-escaping.
   * sendChunk calls sendMessage without parse_mode in that case, so Telegram
   * renders the raw text -- escaping would leak visible `&gt;` / `&lt;` /
   * `&amp;` into the message.
   */
  markdownToHtml(text, plainText = false) {
    if (plainText) return text;
    let html = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    html = html.replace(
      /```(?:\w*\n?)?([\s\S]*?)```/g,
      (_, code) => `<pre><code>${code.trimEnd()}</code></pre>`
    );
    html = html.replace(/`([^`\n]+)`/g, "<code>$1</code>");
    html = html.replace(/\*([^*\n]+)\*/g, "<b>$1</b>");
    html = html.replace(/(?<![_\w])_([^_\n]+)_(?![_\w])/g, "<i>$1</i>");
    html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2">$1</a>');
    return html;
  }
  /**
   * Split HTML text into chunks at paragraph/newline boundaries to avoid
   * breaking mid-entity. Falls back to hard split only if a single line
   * exceeds maxLen.
   */
  splitHtml(text, maxLen) {
    if (text.length <= maxLen) return [text];
    const chunks = [];
    let remaining = text;
    while (remaining.length > maxLen) {
      const window = remaining.slice(0, maxLen);
      let splitAt = window.lastIndexOf("\n\n");
      if (splitAt > 0) {
        splitAt += 2;
      } else {
        splitAt = window.lastIndexOf("\n");
        if (splitAt > 0) splitAt += 1;
        else splitAt = maxLen;
      }
      chunks.push(remaining.slice(0, splitAt));
      remaining = remaining.slice(splitAt);
    }
    if (remaining.length > 0) chunks.push(remaining);
    return chunks;
  }
  /**
   * Send a text message. Converts Markdown to HTML and sends with
   * `parse_mode: "HTML"`. HTML mode never silently drops content — bad
   * markup produces an explicit API error rather than invisible text.
   *
   * Pass `{ parseMode: null }` to send plain text (no formatting, no
   * conversion). Useful for raw log output or user-supplied text that
   * should not be interpreted as Markdown.
   *
   * Long messages are split at paragraph/newline boundaries (not raw char
   * offsets) so formatting entities are never cut mid-span.
   */
  async sendMessage(chatId, text, replyMarkup, opts) {
    const plainText = opts?.parseMode === null;
    const html = this.markdownToHtml(text, plainText);
    await this.rateLimit(String(chatId));
    const chunks = this.splitHtml(html, 4096);
    let lastResult;
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const isLastChunk = i === chunks.length - 1;
      lastResult = await this.sendChunk(
        chatId,
        chunk,
        plainText ? null : "HTML",
        isLastChunk ? replyMarkup : void 0
      );
    }
    return lastResult;
  }
  /**
   * Send a single chunk with the given parse mode.
   */
  async sendChunk(chatId, text, parseMode, replyMarkup) {
    const basePayload = {
      chat_id: chatId,
      text,
      ...replyMarkup ? { reply_markup: replyMarkup } : {}
    };
    const payload = parseMode === null ? basePayload : { ...basePayload, parse_mode: parseMode };
    try {
      return await this.post("sendMessage", payload);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/bots can'?t send messages to bots/i.test(msg)) {
        const key = String(chatId);
        if (!this.warnedSelfChat.has(key)) {
          this.warnedSelfChat.add(key);
          console.warn(
            `[telegram] self_chat trap likely: chat_id=${key} resolved to another bot. Check .env \u2014 CHAT_ID must be YOUR Telegram user id, not the BOT_TOKEN prefix. Fix by sending /start to the bot from your own account and reading the chat id via getUpdates.`
          );
        }
      }
      throw err;
    }
  }
  /**
   * Send a photo with optional caption and reply markup.
   * Uses multipart/form-data via built-in Node.js APIs.
   */
  async sendPhoto(chatId, imagePath, caption, replyMarkup) {
    if (!(0, import_fs12.existsSync)(imagePath)) {
      throw new Error(`Image file not found: ${imagePath}`);
    }
    await this.rateLimit(String(chatId));
    const fileData = (0, import_fs12.readFileSync)(imagePath);
    const fileName = (0, import_path12.basename)(imagePath);
    const formData = new FormData();
    formData.append("chat_id", String(chatId));
    formData.append("photo", new Blob([fileData]), fileName);
    if (caption) {
      formData.append("caption", caption);
    }
    if (replyMarkup) {
      formData.append("reply_markup", JSON.stringify(replyMarkup));
    }
    try {
      const response = await fetch(`${this.baseUrl}/sendPhoto`, {
        method: "POST",
        body: formData,
        signal: AbortSignal.timeout(6e4)
      });
      const result = await response.json();
      if (!result.ok) {
        throw new Error(`Telegram API error: ${result.description || "Unknown error"}`);
      }
      return result;
    } catch (err) {
      if (err instanceof Error && err.message.startsWith("Telegram API error")) {
        throw err;
      }
      if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) {
        throw new Error(`Telegram API request timed out after 60s: sendPhoto`);
      }
      throw new Error(`Telegram API request failed: ${err}`);
    }
  }
  /**
   * Send a document (file) with optional caption. Works for any file type
   * that isn't a photo: PDFs, text files, archives, etc.
   */
  async sendDocument(chatId, filePath, caption, replyMarkup) {
    if (!(0, import_fs12.existsSync)(filePath)) {
      throw new Error(`File not found: ${filePath}`);
    }
    await this.rateLimit(String(chatId));
    const fileData = (0, import_fs12.readFileSync)(filePath);
    const fileName = (0, import_path12.basename)(filePath);
    const formData = new FormData();
    formData.append("chat_id", String(chatId));
    formData.append("document", new Blob([fileData]), fileName);
    if (caption) {
      formData.append("caption", caption);
    }
    if (replyMarkup) {
      formData.append("reply_markup", JSON.stringify(replyMarkup));
    }
    try {
      const response = await fetch(`${this.baseUrl}/sendDocument`, {
        method: "POST",
        body: formData,
        signal: AbortSignal.timeout(6e4)
      });
      const result = await response.json();
      if (!result.ok) {
        throw new Error(`Telegram API error: ${result.description || "Unknown error"}`);
      }
      return result;
    } catch (err) {
      if (err instanceof Error && err.message.startsWith("Telegram API error")) {
        throw err;
      }
      if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) {
        throw new Error(`Telegram API request timed out after 60s: sendDocument`);
      }
      throw new Error(`Telegram API request failed: ${err}`);
    }
  }
  /**
   * Get updates via long polling.
   */
  async getUpdates(offset, timeout = 1) {
    return this.post("getUpdates", {
      offset,
      timeout,
      allowed_updates: ["message", "callback_query", "message_reaction"]
    });
  }
  /**
   * Get info about the bot itself (getMe). Throws on Telegram API error.
   * Primarily used by validateCredentials() to confirm the BOT_TOKEN is
   * valid and to look up the bot's own user id for the self_chat check.
   */
  async getMe() {
    return this.post("getMe", {});
  }
  /**
   * Get info about a chat (getChat). Throws on Telegram API error.
   * Used by validateCredentials() to confirm the chat_id is reachable
   * and to inspect the chat type + is_bot flag.
   */
  async getChat(chatId) {
    return this.post("getChat", { chat_id: chatId });
  }
  /**
   * Race a promise against a timeout. Used by validateCredentials() so a
   * network partition cannot hang `cortextos enable` or `cortextos setup`
   * indefinitely. The underlying fetch keeps running in the background
   * after the timeout, but that is acceptable for a one-off probe.
   */
  async withTimeout(promise, ms, label) {
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`${label} timed out after ${Math.round(ms / 1e3)}s`)),
        ms
      );
    });
    try {
      return await Promise.race([promise, timeout]);
    } finally {
      if (timer !== void 0) clearTimeout(timer);
    }
  }
  /**
   * Probe whether this bot + chat_id combination is actually usable for
   * sending messages, without attempting a send. Catches the classes of
   * silent-broken-config that used to surface only at first real send:
   *
   *   1. bad_token — BOT_TOKEN is invalid or revoked (401 from getMe)
   *   2. chat_not_found — CHAT_ID was never opened with this bot (400)
   *   3. bot_recipient — CHAT_ID resolves to another bot (403 at send time,
   *      or getChat returns type=private is_bot=true)
   *   4. self_chat — CHAT_ID equals getMe.id, meaning someone pasted the
   *      BOT_TOKEN prefix into CHAT_ID (the "self_chat trap")
   *   5. network_error — fetch itself failed; caller should treat as WARN
   *   6. rate_limited — 429 from Telegram; caller should treat as WARN
   *
   * Never sends a real message. Only two API calls: getMe and getChat.
   * Both are free operations on the Telegram side.
   */
  async validateCredentials(chatId) {
    const chatIdStr = String(chatId).trim();
    if (!chatIdStr) {
      return { ok: false, reason: "chat_not_found", detail: "(empty)" };
    }
    const TIMEOUT_MS = 1e4;
    let me;
    try {
      me = await this.withTimeout(this.getMe(), TIMEOUT_MS, "Telegram API request");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/Unauthorized|401/i.test(msg)) {
        return { ok: false, reason: "bad_token", detail: msg };
      }
      if (/Too Many Requests|429/i.test(msg)) {
        return { ok: false, reason: "rate_limited", detail: msg };
      }
      if (/Telegram API error/.test(msg)) {
        return { ok: false, reason: "bad_token", detail: msg };
      }
      return { ok: false, reason: "network_error", detail: msg };
    }
    const botId = me?.result?.id;
    const botUsername = me?.result?.username ?? "(unknown)";
    if (botId !== void 0 && String(botId) === chatIdStr) {
      return { ok: false, reason: "self_chat", detail: chatIdStr };
    }
    let chat;
    try {
      chat = await this.withTimeout(this.getChat(chatIdStr), TIMEOUT_MS, "Telegram API request");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/chat not found|Bad Request/i.test(msg)) {
        return { ok: false, reason: "chat_not_found", detail: chatIdStr };
      }
      if (/bots can.?t send messages to bots|Forbidden/i.test(msg)) {
        return { ok: false, reason: "bot_recipient", detail: chatIdStr };
      }
      if (/Too Many Requests|429/i.test(msg)) {
        return { ok: false, reason: "rate_limited", detail: msg };
      }
      if (/Telegram API error/.test(msg)) {
        return { ok: false, reason: "chat_not_found", detail: chatIdStr };
      }
      return { ok: false, reason: "network_error", detail: msg };
    }
    const chatType = chat?.result?.type ?? "(unknown)";
    const chatIsBot = chatType === "private" && chat?.result?.is_bot === true;
    const chatTitle = chat?.result?.title ?? chat?.result?.first_name ?? chat?.result?.username;
    if (chatIsBot) {
      return { ok: false, reason: "bot_recipient", detail: chatIdStr };
    }
    return {
      ok: true,
      botUsername,
      botId: botId ?? 0,
      chatType,
      chatTitle
    };
  }
  /**
   * Answer a callback query.
   */
  async answerCallbackQuery(callbackQueryId, text) {
    return this.post("answerCallbackQuery", {
      callback_query_id: callbackQueryId,
      text: text || "OK"
    });
  }
  /**
   * Set the bot's reaction on a message.
   *
   * Wraps Telegram's setMessageReaction Bot API method. Use this when an
   * agent wants to acknowledge a message with a single emoji instead of
   * sending a full verbal reply. Cleaner than message-spam acks ("got it",
   * "on it", "sounds good") -- the reaction is one bit of signal that lives
   * on the original message.
   *
   * Pass an empty `emojis` array to clear the bot's reactions on the message.
   *
   * Telegram limits bots to ONE reaction per message. The full list of
   * reaction emojis the API accepts is documented here:
   * https://core.telegram.org/bots/api#reactiontypeemoji
   *
   * Note: bots can only react to messages within ~48h of the message being
   * sent (the same window that applies to deleteMessage). Older messages
   * return an error.
   */
  async setMessageReaction(chatId, messageId, emojis = []) {
    return this.post("setMessageReaction", {
      chat_id: chatId,
      message_id: messageId,
      reaction: emojis.map((emoji) => ({ type: "emoji", emoji }))
    });
  }
  /**
   * Edit a message's text.
   */
  async editMessageText(chatId, messageId, text, replyMarkup) {
    return this.post("editMessageText", {
      chat_id: chatId,
      message_id: messageId,
      text,
      ...replyMarkup ? { reply_markup: replyMarkup } : {}
    });
  }
  /**
   * Send typing indicator.
   */
  async sendChatAction(chatId, action = "typing") {
    return this.post("sendChatAction", {
      chat_id: chatId,
      action
    });
  }
  /**
   * Get file info for downloading.
   */
  async getFile(fileId) {
    return this.post("getFile", { file_id: fileId });
  }
  /**
   * Download a file from Telegram servers.
   */
  async downloadFile(filePath) {
    const url = `https://api.telegram.org/file/bot${this.getToken()}/${filePath}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(3e4) });
    if (!response.ok) {
      throw new Error(`Failed to download file: ${response.status}`);
    }
    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }
  /**
   * Register bot commands for autocomplete.
   */
  async setMyCommands(commands) {
    return this.post("setMyCommands", { commands });
  }
  /**
   * Make a POST request to the Telegram API.
   */
  async post(method, data) {
    try {
      const response = await fetch(`${this.baseUrl}/${method}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(15e3)
      });
      const result = await response.json();
      if (!result.ok) {
        throw new Error(`Telegram API error: ${result.description || "Unknown error"}`);
      }
      return result;
    } catch (err) {
      if (err instanceof Error && err.message.startsWith("Telegram API error")) {
        throw err;
      }
      if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) {
        throw new Error(`Telegram API request timed out after 15s: ${method}`);
      }
      throw new Error(`Telegram API request failed: ${err}`);
    }
  }
  /**
   * Simple rate limiter: 1 message per second per chat.
   */
  async rateLimit(chatId) {
    const now = Date.now();
    const last = this.lastSendTime.get(chatId) || 0;
    const elapsed = now - last;
    if (elapsed < 1e3) {
      await new Promise((resolve) => setTimeout(resolve, 1e3 - elapsed));
    }
    this.lastSendTime.set(chatId, Date.now());
  }
  /**
   * Extract token from base URL.
   */
  getToken() {
    return this.baseUrl.replace("https://api.telegram.org/bot", "");
  }
};

// src/bus/system.ts
var MAX_FILE_SIZE = 10 * 1024 * 1024;
function hardRestart(paths, agentName, reason) {
  const resolvedReason = reason || "no reason specified";
  ensureDir(paths.stateDir);
  (0, import_fs13.writeFileSync)((0, import_path13.join)(paths.stateDir, ".force-fresh"), resolvedReason + "\n", "utf-8");
  (0, import_fs13.writeFileSync)((0, import_path13.join)(paths.stateDir, ".restart-planned"), resolvedReason + "\n", "utf-8");
  ensureDir(paths.logDir);
  const timestamp = (/* @__PURE__ */ new Date()).toISOString().replace(/\.\d{3}Z$/, "Z");
  const logLine = `[${timestamp}] HARD-RESTART: ${resolvedReason}
`;
  (0, import_fs13.appendFileSync)((0, import_path13.join)(paths.logDir, "restarts.log"), logLine, "utf-8");
}

// src/bus/message.ts
var import_fs15 = require("fs");
var import_path15 = require("path");
var import_crypto6 = require("crypto");

// src/utils/lock.ts
var import_fs14 = require("fs");
var import_path14 = require("path");
function acquireLock(dir) {
  const lockDir = (0, import_path14.join)(dir, ".lock.d");
  const pidFile = (0, import_path14.join)(lockDir, "pid");
  try {
    (0, import_fs14.mkdirSync)(lockDir);
    (0, import_fs14.writeFileSync)(pidFile, String(process.pid));
    return true;
  } catch (err) {
    const code = err.code;
    if (code !== "EEXIST") {
      throw err;
    }
    let storedPidRaw;
    try {
      storedPidRaw = (0, import_fs14.readFileSync)(pidFile, "utf-8").trim();
    } catch {
      return false;
    }
    const storedPid = parseInt(storedPidRaw, 10);
    if (isNaN(storedPid) || storedPidRaw === "") {
      return false;
    }
    try {
      process.kill(storedPid, 0);
      return false;
    } catch {
      try {
        (0, import_fs14.rmSync)(lockDir, { recursive: true, force: true });
        (0, import_fs14.mkdirSync)(lockDir);
        (0, import_fs14.writeFileSync)(pidFile, String(process.pid));
        return true;
      } catch {
        return false;
      }
    }
  }
}
function releaseLock(dir) {
  const lockDir = (0, import_path14.join)(dir, ".lock.d");
  try {
    (0, import_fs14.rmSync)(lockDir, { recursive: true, force: true });
  } catch {
  }
}
var SLEEP_SAB = new SharedArrayBuffer(4);
var SLEEP_VIEW = new Int32Array(SLEEP_SAB);
function withFileLockSync(dir, fn, opts = {}) {
  const timeoutMs = opts.timeoutMs ?? 5e3;
  const initBackoff = opts.initialBackoffMs ?? 5;
  const maxBackoff = opts.maxBackoffMs ?? 100;
  const start = process.hrtime.bigint();
  const timeoutNs = BigInt(timeoutMs) * 1000000n;
  let backoff = initBackoff;
  while (!acquireLock(dir)) {
    if (process.hrtime.bigint() - start > timeoutNs) {
      throw new Error(
        `withFileLockSync: failed to acquire lock on "${dir}" within ${timeoutMs}ms`
      );
    }
    Atomics.wait(SLEEP_VIEW, 0, 0, backoff);
    backoff = Math.min(backoff * 2, maxBackoff);
  }
  try {
    return fn();
  } finally {
    releaseLock(dir);
  }
}

// src/bus/message.ts
function loadSigningKey(ctxRoot) {
  const keyPath = (0, import_path15.join)(ctxRoot, "config", "bus-signing-key");
  if (!(0, import_fs15.existsSync)(keyPath)) return null;
  try {
    return (0, import_fs15.readFileSync)(keyPath, "utf-8").trim();
  } catch {
    return null;
  }
}
function hmacSign(key, payload) {
  return (0, import_crypto6.createHmac)("sha256", key).update(payload).digest("hex");
}
function hmacVerify(key, payload, sig) {
  const expected = hmacSign(key, payload);
  try {
    return (0, import_crypto6.timingSafeEqual)(Buffer.from(expected, "hex"), Buffer.from(sig, "hex"));
  } catch {
    return false;
  }
}
function signPayload(msgId, from, to, text) {
  return `${msgId}:${from}:${to}:${text}`;
}
function sendMessage(paths, from, to, priority, text, replyTo) {
  validateAgentName(from);
  validateAgentName(to);
  validatePriority(priority);
  const pnum = PRIORITY_MAP[priority];
  const epochMs = Date.now();
  const rand = randomString(5);
  const msgId = `${epochMs}-${from}-${rand}`;
  const filename = `${pnum}-${epochMs}-from-${from}-${rand}.json`;
  const signingKey = loadSigningKey(paths.ctxRoot);
  const message = {
    id: msgId,
    from,
    to,
    priority,
    timestamp: (/* @__PURE__ */ new Date()).toISOString().replace(/\.\d{3}Z$/, ".000Z"),
    text,
    reply_to: replyTo || null,
    ...signingKey ? { sig: hmacSign(signingKey, signPayload(msgId, from, to, text)) } : {}
  };
  const inboxDir = (0, import_path15.join)(paths.ctxRoot, "inbox", to);
  ensureDir(inboxDir);
  atomicWriteSync((0, import_path15.join)(inboxDir, filename), JSON.stringify(message));
  touchLastOutbound(paths.ctxRoot, from);
  return msgId;
}
function checkInbox(paths) {
  const { inbox, inflight } = paths;
  ensureDir(inbox);
  ensureDir(inflight);
  if (!acquireLock(inbox)) {
    return [];
  }
  try {
    recoverStaleInflight(inflight, inbox, 300);
    const files = (0, import_fs15.readdirSync)(inbox).filter((f) => f.endsWith(".json") && !f.startsWith(".")).sort();
    if (files.length === 0) {
      return [];
    }
    const signingKey = loadSigningKey(paths.ctxRoot);
    const messages = [];
    for (const file of files) {
      const srcPath = (0, import_path15.join)(inbox, file);
      try {
        const content = (0, import_fs15.readFileSync)(srcPath, "utf-8");
        const msg = JSON.parse(content);
        if (signingKey && msg.sig) {
          const valid = hmacVerify(signingKey, signPayload(msg.id, msg.from, msg.to, msg.text), msg.sig);
          if (!valid) {
            console.error(`[bus/message] SECURITY: Message ${msg.id} from '${msg.from}' failed HMAC verification \u2014 rejecting`);
            const errDir = (0, import_path15.join)(inbox, ".errors");
            ensureDir(errDir);
            try {
              (0, import_fs15.renameSync)(srcPath, (0, import_path15.join)(errDir, file));
            } catch {
            }
            continue;
          }
        } else if (signingKey && !msg.sig) {
          console.warn(`[bus/message] WARNING: Unsigned message ${msg.id} from '${msg.from}' \u2014 accepted (legacy)`);
        }
        const destPath = (0, import_path15.join)(inflight, file);
        (0, import_fs15.renameSync)(srcPath, destPath);
        messages.push(msg);
      } catch {
        const errDir = (0, import_path15.join)(inbox, ".errors");
        ensureDir(errDir);
        try {
          (0, import_fs15.renameSync)(srcPath, (0, import_path15.join)(errDir, file));
        } catch {
        }
      }
    }
    return messages;
  } finally {
    releaseLock(inbox);
  }
}
function ackInbox(paths, messageId) {
  const { inflight, processed } = paths;
  ensureDir(processed);
  let files;
  try {
    files = (0, import_fs15.readdirSync)(inflight).filter((f) => f.endsWith(".json"));
  } catch {
    return;
  }
  for (const file of files) {
    const filePath = (0, import_path15.join)(inflight, file);
    try {
      const content = (0, import_fs15.readFileSync)(filePath, "utf-8");
      const msg = JSON.parse(content);
      if (msg.id === messageId) {
        (0, import_fs15.renameSync)(filePath, (0, import_path15.join)(processed, file));
        return;
      }
    } catch {
    }
  }
}
function recoverStaleInflight(inflightDir, inboxDir, thresholdSeconds) {
  const now = Math.floor(Date.now() / 1e3);
  let files;
  try {
    files = (0, import_fs15.readdirSync)(inflightDir).filter((f) => f.endsWith(".json"));
  } catch {
    return;
  }
  for (const file of files) {
    const filePath = (0, import_path15.join)(inflightDir, file);
    try {
      const stat = (0, import_fs15.statSync)(filePath);
      const mtime = Math.floor(stat.mtimeMs / 1e3);
      if (now - mtime > thresholdSeconds) {
        (0, import_fs15.renameSync)(filePath, (0, import_path15.join)(inboxDir, file));
      }
    } catch {
    }
  }
}

// src/bus/approval.ts
var import_fs16 = require("fs");
var import_path16 = require("path");
function updateApproval(paths, approvalId, status, note) {
  const pendingDir = (0, import_path16.join)(paths.approvalDir, "pending");
  const filePath = (0, import_path16.join)(pendingDir, `${approvalId}.json`);
  try {
    const content = (0, import_fs16.readFileSync)(filePath, "utf-8");
    const approval = JSON.parse(content);
    approval.status = status;
    approval.updated_at = (/* @__PURE__ */ new Date()).toISOString().replace(/\.\d{3}Z$/, "Z");
    approval.resolved_at = approval.updated_at;
    approval.resolved_by = note || null;
    const destDir = (0, import_path16.join)(paths.approvalDir, "resolved");
    ensureDir(destDir);
    atomicWriteSync((0, import_path16.join)(destDir, `${approvalId}.json`), JSON.stringify(approval));
    const { unlinkSync: unlinkSync7 } = require("fs");
    unlinkSync7(filePath);
    if (approval.requesting_agent) {
      const noteText = note ? ` Note: ${note}` : "";
      const msg = `Approval decision: ${status.toUpperCase()}
approval_id: ${approvalId}
decision: ${status}${noteText}`;
      sendMessage(paths, "system", approval.requesting_agent, "urgent", msg);
    }
  } catch (err) {
    throw new Error(`Approval ${approvalId} not found: ${err}`);
  }
}

// src/daemon/fast-checker.ts
var GARBLE_PERSIST_CYCLES = 5;
var GARBLE_RATE_WINDOW_MS = 60 * 60 * 1e3;
function detectGarbleSignature(recentOutput) {
  if (!recentOutput) return false;
  return /<invokename|<parametername|<\/invoke>/.test(recentOutput);
}
function extractGarbleLines(rawOutput) {
  if (!rawOutput) return "";
  const clean = stripControlChars(rawOutput);
  return clean.split(/\r?\n/).filter((line) => detectGarbleSignature(line)).join("\n").trim();
}
function decideGarbleAction(params) {
  const { consecutiveCycles, now, lastRecoveryAt, lastEscalatedAt } = params;
  if (consecutiveCycles < GARBLE_PERSIST_CYCLES) return "none";
  if (now - lastRecoveryAt < GARBLE_RATE_WINDOW_MS) {
    return now - lastEscalatedAt >= GARBLE_RATE_WINDOW_MS ? "escalate" : "none";
  }
  return "recover";
}
var FastChecker = class {
  agent;
  paths;
  running = false;
  pollInterval;
  log;
  typingLastSent = 0;
  // Hook-based typing: track when we last injected a Telegram message (ms)
  lastMessageInjectedAt = 0;
  // Track outbound message log size to detect when agent sends a reply
  outboundLogSize = 0;
  // Track stdout log size to detect when agent is actively producing output
  stdoutLogSize = -1;
  frameworkRoot;
  telegramApi;
  chatId;
  allowedUserIds;
  // External Telegram handler (set by daemon)
  telegramMessages = [];
  // Persistent dedup: message hashes to prevent duplicate delivery
  seenHashes = /* @__PURE__ */ new Set();
  dedupFilePath = "";
  // SIGUSR1 wake: resolve to immediately wake from sleep
  wakeResolve = null;
  // Idle-session heartbeat watchdog
  heartbeatTimer = null;
  // Garble-wedge detector state (malformed-tool-call self-heal)
  garbleConsecutiveCycles = 0;
  // positive-cycle streak
  garbleStdoutHighWater = -1;
  // stdout.log size at previous poll (-1 = no baseline)
  garblePrevAppendedGarble = "";
  // garble lines from the prior poll's appended slice (novelty compare)
  garbleActionBaseline = null;
  // agent-action snapshot at streak start
  lastGarbleRecoveryAt = 0;
  // last auto-recovery (rate-limit anchor)
  garbleEscalatedAt = 0;
  // last orchestrator escalation (escalation dedup)
  // Context monitor state
  ctxConfigMtime = 0;
  ctxWarningFiredAt = 0;
  // dedup: 15min cooldown between warnings
  ctxHandoffFiredAt = 0;
  // fires once per session (0 = not yet)
  ctxHandoffDeadlineAt = 0;
  // timestamp after which force-restart fires
  ctxLastSessionId = null;
  // detects new session → clears stale deadline
  ctxCircuitRestarts = [];
  // timestamps of recent context-triggered restarts
  ctxCircuitBrokenAt = null;
  // when circuit tripped (null = healthy)
  // Persisted to disk so --continue restarts don't reset the circuit breaker
  ctxCircuitFile = "";
  constructor(agent, paths, frameworkRoot, options = {}) {
    this.agent = agent;
    this.paths = paths;
    this.frameworkRoot = frameworkRoot;
    this.pollInterval = options.pollInterval || 1e3;
    this.log = options.log || ((msg) => console.log(`[fast-checker/${agent.name}] ${msg}`));
    this.telegramApi = options.telegramApi;
    this.chatId = options.chatId;
    const raw = options.allowedUserId;
    this.allowedUserIds = raw === void 0 ? void 0 : Array.isArray(raw) ? raw : [raw];
    this.dedupFilePath = (0, import_path17.join)(paths.stateDir, ".message-dedup-hashes");
    this.loadDedupHashes();
    this.ctxCircuitFile = (0, import_path17.join)(paths.stateDir, ".ctx-circuit.json");
    this.loadCtxCircuit();
  }
  /**
   * Start the polling loop.
   */
  async start() {
    this.running = true;
    this.log("Starting. Waiting for bootstrap...");
    const sigusr1Handler = () => {
      this.log("SIGUSR1 received - waking immediately");
      if (this.wakeResolve) {
        this.wakeResolve();
        this.wakeResolve = null;
      }
    };
    if (process.platform !== "win32") {
      process.on("SIGUSR1", sigusr1Handler);
    }
    await this.waitForBootstrap();
    this.log("Bootstrap complete. Beginning poll loop.");
    const HEARTBEAT_INTERVAL_MS = 50 * 60 * 1e3;
    const agentName = this.agent.name;
    this.heartbeatTimer = setInterval(() => {
      const ts2 = (/* @__PURE__ */ new Date()).toISOString();
      (0, import_child_process.execFile)("cortextos", ["bus", "update-heartbeat", `[watchdog] ${agentName} alive \u2014 idle session ${ts2}`], (err) => {
        if (err) this.log(`Heartbeat watchdog error: ${err.message}`);
      });
    }, HEARTBEAT_INTERVAL_MS);
    while (this.running) {
      try {
        this.checkUrgentSignal();
        await this.pollCycle();
      } catch (err) {
        this.log(`Poll error: ${err}`);
      }
      await this.sleepInterruptible(this.pollInterval);
    }
    if (process.platform !== "win32") {
      process.removeListener("SIGUSR1", sigusr1Handler);
    }
  }
  /**
   * Stop the polling loop.
   */
  stop() {
    this.running = false;
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }
  /**
   * Trigger immediate wake from sleep.
   * Cross-platform alternative to SIGUSR1, called by IPC 'wake' command.
   */
  wake() {
    if (this.wakeResolve) {
      this.wakeResolve();
      this.wakeResolve = null;
    }
  }
  /**
   * Queue a formatted Telegram message for injection.
   * Called by the daemon's Telegram handler.
   */
  queueTelegramMessage(formatted) {
    this.telegramMessages.push({ formatted, ackIds: [] });
  }
  /**
   * Single poll cycle: check inbox + queued Telegram messages.
   */
  async pollCycle() {
    let messageBlock = "";
    const ackIds = [];
    let hasTelegramMessage = false;
    while (this.telegramMessages.length > 0) {
      const msg = this.telegramMessages.shift();
      messageBlock += msg.formatted;
      hasTelegramMessage = true;
    }
    const inboxMessages = checkInbox(this.paths);
    for (const msg of inboxMessages) {
      messageBlock += this.formatInboxMessage(msg);
      ackIds.push(msg.id);
    }
    if (messageBlock) {
      const injected = this.agent.injectMessage(messageBlock);
      if (injected) {
        for (const id of ackIds) {
          ackInbox(this.paths, id);
        }
        this.log(`Injected ${messageBlock.length} bytes`);
        if (hasTelegramMessage) {
          this.lastMessageInjectedAt = Date.now();
        }
        await sleep5(5e3);
      }
    }
    if (this.chatId && this.telegramApi && this.isAgentActive()) {
      await this.sendTyping(this.telegramApi, this.chatId);
    }
    await this.checkContextStatus();
    this.checkGarbleWedge();
  }
  /**
   * Detect and auto-heal a malformed-tool-call "garble" wedge.
   *
   * The wedge leaves the PTY alive (so crash detection never fires) but the agent
   * dark (tool calls render as literal text instead of executing). Check 14's
   * dead-PTY watchdog does NOT cover this — isAlive() is true for a wedged REPL —
   * so this detector is the sole coverage for the garble variant.
   *
   * Confirmed wedge requires ALL of (analyst-confirmed AND-gate):
   *  1. NOVEL spaceless garble in the NEWLY-APPENDED stdout. We diff the stdout
   *     tail across polls (high-water mark on size) and only look at the bytes
   *     written since the last poll. The garble in that slice must differ from the
   *     prior poll's garble — a real wedge actively RE-EMITS fresh garble every
   *     turn, whereas an agent that merely read/quoted the tokens has them STATIC
   *     in scrollback (same bytes redrawn → identical slice → not novel). This is
   *     what separates a wedge from anyone working on / reading this very feature.
   *  2. ZERO successful agent actions since the streak started — no advance in
   *     outbound-messages.jsonl, the agent's analytics events file, or the
   *     processed-inbox count. All watchdog-untouched (heartbeat.json is NOT used:
   *     the idle watchdog writes it whenever the PTY is alive, so it advances even
   *     mid-wedge). A quoting-and-working agent completes real tool calls → these
   *     advance → cleared.
   *  3. Persists GARBLE_PERSIST_CYCLES (5) consecutive poll cycles.
   *
   * Known gap (documented, intentional): the non-XML "na9/nig" garble form is NOT
   * matched here — a 3-char fuzzy fragment is too false-positive-prone for an
   * auto-restart even behind this gate. Signature-free wedges are the job of the
   * slow behavioral detector (doctor-v2 Check 12: mid-turn + zero successful
   * actions for a longer window). Fast XML-signature path here, slow path there.
   *
   * On confirmation: arm .force-fresh + fresh restart (no --continue), not charged
   * against max_crashes_per_day. Rate-limited to one recovery per agent per
   * GARBLE_RATE_WINDOW_MS; a re-wedge inside the window escalates to the
   * orchestrator instead of looping a restart.
   */
  checkGarbleWedge() {
    if (!this.agent.isAlive()) {
      this.resetGarbleState();
      return;
    }
    const stdoutPath = (0, import_path17.join)(this.paths.logDir, "stdout.log");
    let size = -1;
    try {
      size = (0, import_fs17.existsSync)(stdoutPath) ? (0, import_fs17.statSync)(stdoutPath).size : -1;
    } catch {
      size = -1;
    }
    if (this.garbleStdoutHighWater < 0 || size < this.garbleStdoutHighWater) {
      this.garbleStdoutHighWater = Math.max(size, 0);
      this.garbleConsecutiveCycles = 0;
      this.garblePrevAppendedGarble = "";
      this.garbleActionBaseline = null;
      return;
    }
    const appended = this.readByteRange(stdoutPath, this.garbleStdoutHighWater, size, 65536);
    this.garbleStdoutHighWater = size;
    const appendedGarble = extractGarbleLines(appended);
    const hasNovelGarble = appendedGarble.length > 0 && appendedGarble !== this.garblePrevAppendedGarble;
    this.garblePrevAppendedGarble = appendedGarble;
    if (!hasNovelGarble) {
      this.garbleConsecutiveCycles = 0;
      this.garbleActionBaseline = null;
      return;
    }
    if (this.garbleConsecutiveCycles === 0) {
      this.garbleActionBaseline = this.snapshotAgentActions();
    }
    if (this.garbleActionBaseline && this.agentActionsAdvanced(this.garbleActionBaseline)) {
      this.garbleConsecutiveCycles = 0;
      this.garbleActionBaseline = null;
      return;
    }
    this.garbleConsecutiveCycles++;
    const now = Date.now();
    const action = decideGarbleAction({
      consecutiveCycles: this.garbleConsecutiveCycles,
      now,
      lastRecoveryAt: this.lastGarbleRecoveryAt,
      lastEscalatedAt: this.garbleEscalatedAt
    });
    if (action === "none") return;
    this.garbleConsecutiveCycles = 0;
    this.garbleActionBaseline = null;
    if (action === "recover") {
      this.lastGarbleRecoveryAt = now;
      this.log(`Garble wedge confirmed (novel spaceless tool-call artifact re-emitted across ${GARBLE_PERSIST_CYCLES} polls with zero successful agent actions) \u2014 triggering auto-recovery.`);
      this.agent.recoverFromGarbleWedge("fast-checker garble detector: novel-appended + zero-actions + persist").catch((err) => this.log(`Garble-wedge recovery failed: ${err}`));
    } else {
      this.garbleEscalatedAt = now;
      this.escalateGarbleWedge();
    }
  }
  resetGarbleState() {
    this.garbleConsecutiveCycles = 0;
    this.garbleStdoutHighWater = -1;
    this.garblePrevAppendedGarble = "";
    this.garbleActionBaseline = null;
  }
  /**
   * Read a bounded byte range [from, to) of a file. If the range is larger than
   * maxBytes (a big burst between polls), only the most recent maxBytes are read —
   * the freshest output is what matters for "newly appended". Returns '' on error.
   */
  readByteRange(path3, from, to, maxBytes) {
    try {
      const len = to - from;
      if (len <= 0) return "";
      const start = len > maxBytes ? to - maxBytes : from;
      const readLen = to - start;
      const fd = require("fs").openSync(path3, "r");
      try {
        const buf = Buffer.alloc(readLen);
        const read = require("fs").readSync(fd, buf, 0, readLen, start);
        return buf.toString("utf-8", 0, read);
      } finally {
        require("fs").closeSync(fd);
      }
    } catch {
      return "";
    }
  }
  /**
   * Snapshot the agent's watchdog-untouched "successful action" counters: bytes in
   * outbound-messages.jsonl, bytes in today's analytics events file, and the count
   * of processed (ACK'd) inbox messages. A wedged agent advances none of these.
   */
  snapshotAgentActions() {
    const today = (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
    return {
      outbound: this.fileSize((0, import_path17.join)(this.paths.logDir, "outbound-messages.jsonl")),
      events: this.fileSize((0, import_path17.join)(this.paths.analyticsDir, "events", this.agent.name, `${today}.jsonl`)),
      processed: this.dirFileCount(this.paths.processed)
    };
  }
  agentActionsAdvanced(baseline) {
    const cur = this.snapshotAgentActions();
    return cur.outbound > baseline.outbound || cur.events > baseline.events || cur.processed > baseline.processed;
  }
  fileSize(path3) {
    try {
      return (0, import_fs17.existsSync)(path3) ? (0, import_fs17.statSync)(path3).size : 0;
    } catch {
      return 0;
    }
  }
  dirFileCount(dir) {
    try {
      return (0, import_fs17.existsSync)(dir) ? (0, import_fs17.readdirSync)(dir).length : 0;
    } catch {
      return 0;
    }
  }
  /**
   * Escalate a re-wedge (second confirmed garble inside the rate-limit window) to
   * the orchestrator instead of looping a restart.
   */
  escalateGarbleWedge() {
    this.log("Garble wedge RE-DETECTED within the rate-limit window after an auto-recovery \u2014 escalating to sam, not looping a restart.");
    try {
      (0, import_child_process.execFile)(
        "cortextos",
        [
          "bus",
          "send-message",
          "sam",
          "high",
          `[auto-heal] ${this.agent.name} re-wedged (malformed-tool-call garble) within 1h of an auto-recovery. Rate-limit hit, NOT auto-restarting again to avoid a loop. Needs a manual look.`
        ],
        (err) => {
          if (err) this.log(`Garble escalation send failed: ${err.message}`);
        }
      );
    } catch (err) {
      this.log(`Garble escalation failed: ${err}`);
    }
  }
  /**
   * Format an inbox message for injection.
   * Matches bash fast-checker.sh format exactly.
   */
  formatInboxMessage(msg) {
    const replyNote = msg.reply_to ? ` [reply_to: ${msg.reply_to}]` : "";
    const safeFrom = sanitizeForPtyInjection(msg.from);
    return `=== AGENT MESSAGE from ${safeFrom}${replyNote} [msg_id: ${msg.id}] ===
${wrapFenceSafe(msg.text)}
Reply using: cortextos bus send-message ${safeFrom} normal '<your reply>' ${msg.id}

`;
  }
  /**
   * Format a Telegram text message for injection.
   * Matches bash fast-checker.sh format.
   */
  static formatTelegramTextMessage(from, chatId, text, frameworkRoot, replyToText, lastSentText, recentHistory) {
    let replyCx = "";
    if (replyToText) {
      replyCx = `[Replying to: "${sanitizeForPtyInjection(replyToText.slice(0, 500))}"]
`;
    }
    let lastSentCtx = "";
    if (lastSentText) {
      lastSentCtx = `[Your last message: "${sanitizeForPtyInjection(lastSentText.slice(0, 500))}"]
`;
    }
    let historyCx = "";
    if (recentHistory) {
      historyCx = `[Recent conversation:]
${sanitizeForPtyInjection(recentHistory)}
`;
    }
    const isSlashCommand = /^\/[a-zA-Z]/.test(stripControlChars(text).trim());
    const body = isSlashCommand ? sanitizeForPtyInjection(text).trim() : wrapFenceSafe(text);
    return `=== TELEGRAM from [USER: ${sanitizeForPtyInjection(from)}] (chat_id:${chatId}) ===
${replyCx}${historyCx}${body}
${lastSentCtx}Reply using: cortextos bus send-telegram ${chatId} '<your reply>'

`;
  }
  /**
   * Format a Telegram message_reaction update for PTY injection.
   * Reactions are emoji additions/removals on existing messages — they
   * surface to the agent so it can follow up on positive acknowledgements
   * or clarify after a negative reaction.
   *
   * `newReaction` is the current reaction state (an empty list means the
   * user REMOVED their reaction). `oldReaction` lets the formatter
   * distinguish "added X" from "removed Y". Custom emoji (type=custom_emoji)
   * render as [custom_emoji] since we don't resolve the custom_emoji_id.
   */
  static formatTelegramReaction(from, chatId, messageId, oldReaction, newReaction) {
    const render = (list) => list.length === 0 ? "(none)" : list.map((r) => r.type === "emoji" ? r.emoji : "[custom_emoji]").join(" ");
    const removed = newReaction.length === 0 && oldReaction.length > 0;
    const label = removed ? `removed ${render(oldReaction)}` : render(newReaction);
    return `=== REACTION from [USER: ${from}] (chat_id:${chatId}) on message ${messageId}: ${label} ===

`;
  }
  /**
   * Format a Telegram photo message for injection.
   * Matches bash fast-checker.sh format.
   */
  static formatTelegramPhotoMessage(from, chatId, caption, imagePath) {
    return `=== TELEGRAM PHOTO from ${sanitizeForPtyInjection(from)} (chat_id:${chatId}) ===
caption:
${wrapFenceSafe(caption)}
local_file: ${imagePath}
Reply using: cortextos bus send-telegram ${chatId} '<your reply>'

`;
  }
  /**
   * Format a Telegram document message for injection.
   * Matches bash fast-checker.sh format.
   */
  static formatTelegramDocumentMessage(from, chatId, caption, filePath, fileName) {
    return `=== TELEGRAM DOCUMENT from ${sanitizeForPtyInjection(from)} (chat_id:${chatId}) ===
caption:
${wrapFenceSafe(caption)}
local_file: ${filePath}
file_name: ${sanitizeForPtyInjection(fileName)}
Reply using: cortextos bus send-telegram ${chatId} '<your reply>'

`;
  }
  /**
   * Format a Telegram voice/audio message for injection.
   * Matches bash fast-checker.sh format.
   *
   * `transcript` is populated by `src/telegram/transcribe.ts` when whisper-cli
   * and the GGML model are available; otherwise it stays undefined and the
   * agent receives only the .ogg path. The codex extractor surfaces the
   * transcript block when present.
   */
  static formatTelegramVoiceMessage(from, chatId, filePath, duration, transcript) {
    const dur = duration !== void 0 ? duration : "unknown";
    const transcriptBlock = transcript && transcript.trim() ? `transcript:
${wrapFenceSafe(transcript.trim())}
` : "";
    return `=== TELEGRAM VOICE from ${sanitizeForPtyInjection(from)} (chat_id:${chatId}) ===
duration: ${dur}s
local_file: ${filePath}
${transcriptBlock}Reply using: cortextos bus send-telegram ${chatId} '<your reply>'

`;
  }
  /**
   * Format a Telegram video/video_note message for injection.
   * Matches bash fast-checker.sh format.
   */
  static formatTelegramVideoMessage(from, chatId, caption, filePath, fileName, duration) {
    const dur = duration !== void 0 ? duration : "unknown";
    return `=== TELEGRAM VIDEO from ${sanitizeForPtyInjection(from)} (chat_id:${chatId}) ===
caption:
${wrapFenceSafe(caption)}
duration: ${dur}s
local_file: ${filePath}
file_name: ${sanitizeForPtyInjection(fileName)}
Reply using: cortextos bus send-telegram ${chatId} '<your reply>'

`;
  }
  /**
   * Wait for the agent to finish bootstrapping.
   */
  async waitForBootstrap(timeoutMs = 3e4) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (this.agent.isBootstrapped()) {
        return;
      }
      await sleep5(2e3);
    }
    this.log("Bootstrap timeout - proceeding anyway");
  }
  /**
   * Send typing indicator, rate-limited to once every 4 seconds.
   */
  async sendTyping(api, chatId) {
    const now = Date.now();
    if (now - this.typingLastSent >= 4e3) {
      try {
        await api.sendChatAction(chatId, "typing");
      } catch {
      }
      this.typingLastSent = now;
    }
  }
  /**
   * Read the last-sent message file for conversation context.
   * Returns the content (up to 500 chars) or null if not available.
   */
  static readLastSent(stateDir, chatId) {
    const filePath = (0, import_path17.join)(stateDir, `last-telegram-${chatId}.txt`);
    try {
      if (!(0, import_fs17.existsSync)(filePath)) return null;
      const content = (0, import_fs17.readFileSync)(filePath, "utf-8");
      if (!content) return null;
      return content.slice(0, 500);
    } catch {
      return null;
    }
  }
  /**
   * Handle a callback from the org's activity-channel bot.
   *
   * Runs alongside the agent's primary bot callback handler when the agent
   * is the org's orchestrator (see agent-manager.ts for the wiring). Only
   * appr_(allow|deny)_<approvalId> prefixes are accepted here — the
   * activity-channel bot only ever posts approval buttons, so any other
   * callback is rejected. The responding API must be the activity-channel
   * API (not the agent's own bot) so answerCallbackQuery + editMessageText
   * target the right message on the right bot.
   */
  async handleActivityCallback(query, activityApi) {
    const data = stripControlChars(query.data || "");
    const callbackQueryId = query.id;
    if (this.allowedUserIds !== void 0) {
      const fromUserId = query.from?.id;
      if (fromUserId === void 0 || !this.allowedUserIds.includes(fromUserId)) {
        this.log(`SECURITY: activity-channel callback from unauthorized user ${fromUserId} - rejecting`);
        try {
          await activityApi.answerCallbackQuery(callbackQueryId, "Not authorized");
        } catch {
        }
        return;
      }
    }
    const apprMatch = data.match(/^appr_(allow|deny)_(approval_\d+_[a-zA-Z0-9]+)$/);
    if (!apprMatch) {
      this.log(`activity-channel callback ignored (unknown prefix): ${data.slice(0, 40)}`);
      try {
        await activityApi.answerCallbackQuery(callbackQueryId, "Unknown button");
      } catch {
      }
      return;
    }
    await this.routeApprovalCallback(apprMatch[1], apprMatch[2], query, activityApi);
  }
  /**
   * Shared approval-callback resolution path. Called by both handleCallback
   * (agent's own bot) and handleActivityCallback (activity-channel bot).
   *
   * Resolves the approval via updateApproval (which moves the file from
   * pending/ to resolved/ and notifies the requesting agent via inbox),
   * answers the Telegram callback so the spinner stops, and edits the
   * original message to show who approved/denied for the audit trail.
   *
   * `api` is the TelegramAPI that owns the bot the callback came from —
   * answerCallbackQuery and editMessageText must target the same bot.
   */
  async routeApprovalCallback(decision, approvalId, query, api) {
    const chatId = query.message?.chat?.id;
    const messageId = query.message?.message_id;
    const callbackQueryId = query.id;
    const status = decision === "allow" ? "approved" : "rejected";
    const firstName = query.from?.first_name;
    const username = query.from?.username;
    const auditWho = firstName && username ? `${firstName} (@${username})` : firstName ?? (username ? `@${username}` : `user ${query.from?.id ?? "unknown"}`);
    const auditNote = `via Telegram activity channel by ${auditWho}`;
    try {
      updateApproval(this.paths, approvalId, status, auditNote);
    } catch (err) {
      this.log(`Approval callback: updateApproval failed for ${approvalId}: ${err}`);
      if (api) {
        try {
          await api.answerCallbackQuery(callbackQueryId, "Approval not found or already resolved");
        } catch {
        }
      }
      return;
    }
    if (api) {
      try {
        await api.answerCallbackQuery(callbackQueryId, decision === "allow" ? "Approved" : "Denied");
      } catch {
      }
      if (chatId && messageId) {
        const label = decision === "allow" ? `\u2705 Approved by ${auditWho}` : `\u274C Denied by ${auditWho}`;
        try {
          await api.editMessageText(chatId, messageId, label);
        } catch {
        }
      }
    }
    this.log(`Approval callback: ${decision} for ${approvalId} by ${auditWho}`);
  }
  /**
   * Handle a Telegram inline button callback query.
   * Routes to permission, restart, or AskUserQuestion handlers.
   */
  async handleCallback(query) {
    const data = stripControlChars(query.data || "");
    const chatId = query.message?.chat?.id;
    const messageId = query.message?.message_id;
    const callbackQueryId = query.id;
    if (this.allowedUserIds !== void 0) {
      const fromUserId = query.from?.id;
      if (fromUserId === void 0 || !this.allowedUserIds.includes(fromUserId)) {
        this.log(`SECURITY: callback from unauthorized user ${fromUserId} - rejecting`);
        return;
      }
    }
    const apprMatch = data.match(/^appr_(allow|deny)_(approval_\d+_[a-zA-Z0-9]+)$/);
    if (apprMatch) {
      await this.routeApprovalCallback(apprMatch[1], apprMatch[2], query, this.telegramApi);
      return;
    }
    const permMatch = data.match(/^perm_(allow|deny|continue)_([a-f0-9]+)$/);
    if (permMatch) {
      const [, decision, hexId] = permMatch;
      const hookDecision = decision === "continue" ? "deny" : decision;
      const responseFile = (0, import_path17.join)(this.paths.stateDir, `hook-response-${hexId}.json`);
      (0, import_fs17.writeFileSync)(responseFile, JSON.stringify({ decision: hookDecision }) + "\n", "utf-8");
      if (this.telegramApi) {
        try {
          await this.telegramApi.answerCallbackQuery(callbackQueryId, "Got it");
        } catch {
        }
        if (chatId && messageId) {
          const labelMap = { allow: "Approved", deny: "Denied", continue: "Continue in Chat" };
          try {
            await this.telegramApi.editMessageText(chatId, messageId, labelMap[decision] || decision);
          } catch {
          }
        }
      }
      this.log(`Permission callback: ${decision} for ${hexId}`);
      return;
    }
    const restartMatch = data.match(/^restart_(allow|deny)_([a-f0-9]+)$/);
    if (restartMatch) {
      const [, decision, hexId] = restartMatch;
      const responseFile = (0, import_path17.join)(this.paths.stateDir, `restart-response-${hexId}.json`);
      (0, import_fs17.writeFileSync)(responseFile, JSON.stringify({ decision }) + "\n", "utf-8");
      if (this.telegramApi) {
        try {
          await this.telegramApi.answerCallbackQuery(callbackQueryId, "Got it");
        } catch {
        }
        if (chatId && messageId) {
          const label = decision === "allow" ? "Restart Approved" : "Restart Denied";
          try {
            await this.telegramApi.editMessageText(chatId, messageId, label);
          } catch {
          }
        }
      }
      this.log(`Restart callback: ${decision} for ${hexId}`);
      return;
    }
    const askoptMatch = data.match(/^askopt_(\d+)_(\d+)$/);
    if (askoptMatch) {
      const qIdx = parseInt(askoptMatch[1], 10);
      const oIdx = parseInt(askoptMatch[2], 10);
      if (this.telegramApi) {
        try {
          await this.telegramApi.answerCallbackQuery(callbackQueryId, "Got it");
        } catch {
        }
        if (chatId && messageId) {
          try {
            await this.telegramApi.editMessageText(chatId, messageId, "Answered");
          } catch {
          }
        }
      }
      for (let k = 0; k < oIdx; k++) {
        this.agent.write(KEYS.DOWN);
        await sleep5(50);
      }
      await sleep5(100);
      this.agent.write(KEYS.ENTER);
      this.log(`AskUserQuestion: Q${qIdx} selected option ${oIdx}`);
      const askStatePath = (0, import_path17.join)(this.paths.stateDir, "ask-state.json");
      if ((0, import_fs17.existsSync)(askStatePath)) {
        try {
          const state = JSON.parse((0, import_fs17.readFileSync)(askStatePath, "utf-8"));
          const totalQ = state.total_questions || 1;
          const nextQ = qIdx + 1;
          if (nextQ < totalQ) {
            state.current_question = nextQ;
            (0, import_fs17.writeFileSync)(askStatePath, JSON.stringify(state) + "\n", "utf-8");
            await sleep5(500);
            await this.sendNextQuestion(nextQ);
          } else {
            await sleep5(500);
            this.agent.write(KEYS.ENTER);
            this.log("AskUserQuestion: submitted all answers");
            try {
              (0, import_fs17.unlinkSync)(askStatePath);
            } catch {
            }
          }
        } catch {
        }
      }
      return;
    }
    const toggleMatch = data.match(/^asktoggle_(\d+)_(\d+)$/);
    if (toggleMatch) {
      const qIdx = parseInt(toggleMatch[1], 10);
      const oIdx = parseInt(toggleMatch[2], 10);
      if (this.telegramApi) {
        try {
          await this.telegramApi.answerCallbackQuery(callbackQueryId, "Toggled");
        } catch {
        }
      }
      const askStatePath = (0, import_path17.join)(this.paths.stateDir, "ask-state.json");
      if ((0, import_fs17.existsSync)(askStatePath)) {
        try {
          const state = JSON.parse((0, import_fs17.readFileSync)(askStatePath, "utf-8"));
          if (!state.multi_select_chosen) state.multi_select_chosen = [];
          const idx = state.multi_select_chosen.indexOf(oIdx);
          if (idx === -1) {
            state.multi_select_chosen.push(oIdx);
          } else {
            state.multi_select_chosen.splice(idx, 1);
          }
          (0, import_fs17.writeFileSync)(askStatePath, JSON.stringify(state) + "\n", "utf-8");
          if (this.telegramApi && chatId && messageId) {
            const chosen = [...state.multi_select_chosen].sort((a, b) => a - b);
            const chosenDisplay = chosen.map((i) => i + 1).join(", ");
            const question = state.questions?.[qIdx];
            const options = question?.options || [];
            const keyboard = options.map((opt, i) => [{
              text: opt || `Option ${i + 1}`,
              callback_data: `asktoggle_${qIdx}_${i}`
            }]);
            keyboard.push([{ text: "Submit Selections", callback_data: `asksubmit_${qIdx}` }]);
            const text = chosenDisplay ? `Selected: ${chosenDisplay}
Tap more options or Submit` : "Tap options to toggle, then tap Submit";
            try {
              await this.telegramApi.editMessageText(chatId, messageId, text, { inline_keyboard: keyboard });
            } catch {
            }
          }
        } catch {
        }
      }
      this.log(`AskUserQuestion: Q${qIdx} toggled option ${oIdx}`);
      return;
    }
    const submitMatch = data.match(/^asksubmit_(\d+)$/);
    if (submitMatch) {
      const qIdx = parseInt(submitMatch[1], 10);
      if (this.telegramApi) {
        try {
          await this.telegramApi.answerCallbackQuery(callbackQueryId, "Submitted");
        } catch {
        }
        if (chatId && messageId) {
          try {
            await this.telegramApi.editMessageText(chatId, messageId, "Submitted");
          } catch {
          }
        }
      }
      const askStatePath = (0, import_path17.join)(this.paths.stateDir, "ask-state.json");
      if ((0, import_fs17.existsSync)(askStatePath)) {
        try {
          const state = JSON.parse((0, import_fs17.readFileSync)(askStatePath, "utf-8"));
          const chosenIndices = [...state.multi_select_chosen || []].sort((a, b) => a - b);
          const question = state.questions?.[qIdx];
          const totalOpts = question?.options?.length || 4;
          let currentPos = 0;
          for (const idx of chosenIndices) {
            const moves = idx - currentPos;
            for (let k = 0; k < moves; k++) {
              this.agent.write(KEYS.DOWN);
              await sleep5(50);
            }
            this.agent.write(KEYS.SPACE);
            await sleep5(50);
            currentPos = idx;
          }
          const submitPos = totalOpts + 1;
          const remaining = submitPos - currentPos;
          for (let k = 0; k < remaining; k++) {
            this.agent.write(KEYS.DOWN);
            await sleep5(50);
          }
          await sleep5(100);
          this.agent.write(KEYS.ENTER);
          this.log(`AskUserQuestion: Q${qIdx} submitted multi-select`);
          state.multi_select_chosen = [];
          (0, import_fs17.writeFileSync)(askStatePath, JSON.stringify(state) + "\n", "utf-8");
          const totalQ = state.total_questions || 1;
          const nextQ = qIdx + 1;
          if (nextQ < totalQ) {
            state.current_question = nextQ;
            (0, import_fs17.writeFileSync)(askStatePath, JSON.stringify(state) + "\n", "utf-8");
            await sleep5(500);
            await this.sendNextQuestion(nextQ);
          } else {
            await sleep5(500);
            this.agent.write(KEYS.ENTER);
            this.log("AskUserQuestion: submitted all answers");
            try {
              (0, import_fs17.unlinkSync)(askStatePath);
            } catch {
            }
          }
        } catch {
        }
      }
      return;
    }
    if (chatId && this.agent) {
      const senderName = sanitizeForPtyInjection(query.from?.first_name || "User");
      const safeData = sanitizeForPtyInjection(data);
      const msg = [
        `=== TELEGRAM from [USER: ${senderName}] (chat_id:${chatId}) ===`,
        `callback_data: ${safeData}`,
        `message_id: ${messageId}`,
        `Reply using: cortextos bus send-telegram ${chatId} '<your reply>'`
      ].join("\n");
      const injected = this.agent.injectMessage(msg);
      if (injected && this.telegramApi) {
        try {
          await this.telegramApi.answerCallbackQuery(callbackQueryId, "Got it");
        } catch {
        }
      }
      this.log(`Injected unhandled callback to agent: ${data.slice(0, 60)}`);
    } else {
      this.log(`Unhandled callback data (no agent/chatId): ${data}`);
    }
  }
  /**
   * Send the next AskUserQuestion to Telegram.
   * Reads ask-state.json and builds the question message and inline keyboard.
   */
  async sendNextQuestion(questionIdx) {
    if (!this.telegramApi || !this.chatId) {
      this.log("sendNextQuestion: no Telegram API or chatId configured");
      return;
    }
    const askStatePath = (0, import_path17.join)(this.paths.stateDir, "ask-state.json");
    if (!(0, import_fs17.existsSync)(askStatePath)) {
      this.log("sendNextQuestion: state file not found");
      return;
    }
    try {
      const state = JSON.parse((0, import_fs17.readFileSync)(askStatePath, "utf-8"));
      const totalQ = state.total_questions || 1;
      const question = state.questions?.[questionIdx];
      if (!question) {
        this.log(`sendNextQuestion: question ${questionIdx} not found`);
        return;
      }
      const qText = question.question || "Question";
      const qHeader = question.header || "";
      const qMulti = question.multiSelect === true;
      const qOptions = question.options || [];
      let msg = `QUESTION (${questionIdx + 1}/${totalQ}) - ${this.agent.name}:`;
      if (qHeader) msg += `
${qHeader}`;
      msg += `
${qText}
`;
      if (qMulti) {
        msg += "\n(Multi-select: tap options to toggle, then tap Submit)";
      }
      for (let i = 0; i < qOptions.length; i++) {
        msg += `
${i + 1}. ${qOptions[i] || `Option ${i + 1}`}`;
      }
      let keyboard;
      if (qMulti) {
        keyboard = qOptions.map((opt, i) => [{
          text: opt || `Option ${i + 1}`,
          callback_data: `asktoggle_${questionIdx}_${i}`
        }]);
        keyboard.push([{ text: "Submit Selections", callback_data: `asksubmit_${questionIdx}` }]);
      } else {
        keyboard = qOptions.map((opt, i) => [{
          text: opt || `Option ${i + 1}`,
          callback_data: `askopt_${questionIdx}_${i}`
        }]);
      }
      await this.telegramApi.sendMessage(this.chatId, msg, { inline_keyboard: keyboard });
      this.log(`Sent question ${questionIdx + 1}/${totalQ} to Telegram`);
    } catch (err) {
      this.log(`sendNextQuestion error: ${err}`);
    }
  }
  /**
   * Sleep that can be interrupted by SIGUSR1.
   */
  sleepInterruptible(ms) {
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, ms);
      this.wakeResolve = () => {
        clearTimeout(timer);
        resolve();
      };
    });
  }
  /**
   * Check for .urgent-signal file and process it.
   */
  checkUrgentSignal() {
    const urgentPath = (0, import_path17.join)(this.paths.stateDir, ".urgent-signal");
    if ((0, import_fs17.existsSync)(urgentPath)) {
      try {
        const content = (0, import_fs17.readFileSync)(urgentPath, "utf-8").trim();
        this.log(`Urgent signal detected: ${content}`);
        (0, import_fs17.unlinkSync)(urgentPath);
        if (content) {
          const urgentMsg = `=== URGENT SIGNAL ===
${wrapFenceSafe(content)}

`;
          this.agent.injectMessage(urgentMsg);
        }
      } catch (err) {
        this.log(`Error processing urgent signal: ${err}`);
      }
    }
  }
  /**
   * Read ctx thresholds from config.json with mtime-based caching (BUG-048 pattern).
   * Re-reads from disk only when the file has changed so dashboard updates take effect
   * within one poll cycle without a daemon restart.
   */
  getCtxThresholds() {
    try {
      const configPath = (0, import_path17.join)(this.agent.getAgentDir(), "config.json");
      const mtime = (0, import_fs17.statSync)(configPath).mtimeMs;
      if (mtime !== this.ctxConfigMtime) {
        const cfg = JSON.parse((0, import_fs17.readFileSync)(configPath, "utf-8"));
        const config2 = this.agent.getConfig();
        config2.ctx_warning_threshold = cfg.ctx_warning_threshold;
        config2.ctx_handoff_threshold = cfg.ctx_handoff_threshold;
        this.ctxConfigMtime = mtime;
      }
    } catch {
    }
    const config = this.agent.getConfig();
    return {
      warn: config.ctx_warning_threshold ?? 70,
      handoff: config.ctx_handoff_threshold ?? 80
    };
  }
  /**
   * Context monitor — called on every poll cycle.
   * Reads context_status.json written by the statusLine bridge hook and takes
   * action when thresholds are crossed.
   */
  async checkContextStatus() {
    const now = Date.now();
    if (this.ctxCircuitBrokenAt !== null) {
      if (now - this.ctxCircuitBrokenAt >= 30 * 6e4) {
        this.ctxCircuitBrokenAt = null;
        this.ctxCircuitRestarts = [];
        this.saveCtxCircuit();
        this.log("Context circuit breaker reset after 30min pause");
      } else {
        return;
      }
    }
    const statusPath = (0, import_path17.join)(this.paths.stateDir, "context_status.json");
    if (!(0, import_fs17.existsSync)(statusPath)) return;
    let pct = null;
    let exceeds200k = false;
    try {
      const raw = (0, import_fs17.readFileSync)(statusPath, "utf-8");
      const data = JSON.parse(raw);
      const age = now - new Date(data.written_at || 0).getTime();
      if (age > 10 * 6e4) return;
      pct = typeof data.used_percentage === "number" ? data.used_percentage : null;
      exceeds200k = Boolean(data.exceeds_200k_tokens);
      const incomingSessionId = typeof data.session_id === "string" ? data.session_id : null;
      if (incomingSessionId && incomingSessionId !== this.ctxLastSessionId) {
        if (this.ctxLastSessionId !== null) {
          this.ctxHandoffFiredAt = 0;
          this.ctxHandoffDeadlineAt = 0;
          this.ctxWarningFiredAt = 0;
          this.log(`New session detected (${incomingSessionId.slice(0, 8)}\u2026) \u2014 per-session ctx state reset`);
        }
        this.ctxLastSessionId = incomingSessionId;
      }
    } catch {
      return;
    }
    const recentOutput = this.agent.getOutputBuffer()?.getRecent(8e3) ?? "";
    if (/extra usage.*?1[Mm] context|conversation too long.*?compaction/i.test(recentOutput)) {
      this.log("Context overflow error detected in PTY output \u2014 force restarting");
      this.forceContextRestart("API overflow error in PTY output");
      return;
    }
    const { warn, handoff } = this.getCtxThresholds();
    if (this.agent.getConfig().ctx_handoff_threshold === void 0) return;
    const effectivePct = pct ?? (exceeds200k ? 101 : null);
    if (effectivePct === null) return;
    if (this.ctxHandoffDeadlineAt > 0 && now > this.ctxHandoffDeadlineAt) {
      this.log(`Handoff deadline exceeded (${Math.round(effectivePct)}%) \u2014 force restarting`);
      this.ctxHandoffDeadlineAt = 0;
      this.forceContextRestart(`ctx ${Math.round(effectivePct)}% \u2014 handoff not completed within 5min`);
      return;
    }
    if (effectivePct >= warn && now - this.ctxWarningFiredAt > 15 * 6e4) {
      this.ctxWarningFiredAt = now;
      const pctRound = Math.round(effectivePct);
      const statusSuffix = effectivePct >= handoff ? "Handoff in progress." : `Handoff triggers at ${handoff}%.`;
      this.agent.injectMessage(`[CONTEXT] Window at ${pctRound}%. ${statusSuffix}`);
      this.log(`Context warning fired at ${pctRound}%`);
    }
    if (effectivePct >= handoff && this.ctxHandoffFiredAt === 0) {
      this.ctxHandoffFiredAt = now;
      this.ctxHandoffDeadlineAt = now + 5 * 6e4;
      const statusPath2 = (0, import_path17.join)(this.paths.stateDir, "context_status.json");
      try {
        (0, import_fs17.writeFileSync)(statusPath2, JSON.stringify({ used_percentage: 0, exceeds_200k_tokens: false, written_at: (/* @__PURE__ */ new Date()).toISOString() }));
      } catch {
      }
      const ts2 = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-").slice(0, 19) + "Z";
      const handoffPrompt = `[CONTEXT HANDOFF REQUIRED] Context is at ${Math.round(effectivePct)}%. Write a handoff document to memory/handoffs/handoff-${ts2}.md with these sections: ## Current Tasks, ## Next Actions, ## Active Crons, ## Key Context, ## Files Modified This Session. Then run: cortextos bus hard-restart --reason "context handoff at ${Math.round(effectivePct)}%" --handoff-doc <absolute path to the handoff doc you just wrote>. Do this NOW before the context window is exhausted.`;
      this.agent.injectMessage(handoffPrompt);
      this.log(`Handoff prompt injected at ${Math.round(effectivePct)}%`);
      try {
        (0, import_fs17.writeFileSync)((0, import_path17.join)(this.paths.stateDir, ".force-fresh"), "");
      } catch {
      }
    }
  }
  /**
   * Force a fresh hard restart for context exhaustion reasons.
   * Writes .force-fresh + .restart-planned, then triggers sessionRefresh().
   * The circuit breaker prevents runaway restart loops.
   */
  forceContextRestart(reason) {
    const now = Date.now();
    this.ctxCircuitRestarts = this.ctxCircuitRestarts.filter((t) => now - t < 15 * 6e4);
    if (this.ctxCircuitRestarts.length >= 3) {
      this.ctxCircuitBrokenAt = now;
      this.saveCtxCircuit();
      const msg = `Context circuit breaker TRIPPED for ${this.agent.name}: 3 restarts in 15min. Watchdog paused 30min. Check logs/${this.agent.name}/restarts.log for details.`;
      this.log(msg);
      if (this.telegramApi && this.chatId) {
        this.telegramApi.sendMessage(this.chatId, msg).catch(() => {
        });
      }
      return;
    }
    this.ctxCircuitRestarts.push(now);
    this.saveCtxCircuit();
    try {
      const handoffsDir = (0, import_path17.join)(this.agent.getAgentDir(), "memory", "handoffs");
      if ((0, import_fs17.existsSync)(handoffsDir)) {
        const cutoff = now - 15 * 6e4;
        const recent = (0, import_fs17.readdirSync)(handoffsDir).filter((f) => f.startsWith("handoff-") && f.endsWith(".md")).map((f) => ({ f, mtime: (0, import_fs17.statSync)((0, import_path17.join)(handoffsDir, f)).mtimeMs })).filter(({ mtime }) => mtime >= cutoff).sort((a, b) => b.mtime - a.mtime);
        if (recent.length > 0) {
          const docPath = (0, import_path17.join)(handoffsDir, recent[0].f);
          const markerPath2 = (0, import_path17.join)(this.paths.stateDir, ".handoff-doc-path");
          (0, import_fs17.writeFileSync)(markerPath2, docPath, "utf-8");
          this.log(`Tier 3 restart: found recent handoff doc, writing marker \u2192 ${docPath}`);
        }
      }
    } catch {
    }
    this.ctxHandoffFiredAt = 0;
    this.ctxHandoffDeadlineAt = 0;
    this.ctxWarningFiredAt = 0;
    hardRestart(this.paths, this.agent.name, `CONTEXT-FORCE-RESTART: ${reason}`);
    const statusPath = (0, import_path17.join)(this.paths.stateDir, "context_status.json");
    try {
      (0, import_fs17.writeFileSync)(statusPath, JSON.stringify({ used_percentage: 0, exceeds_200k_tokens: false, written_at: (/* @__PURE__ */ new Date()).toISOString() }));
    } catch {
    }
    this.agent.sessionRefresh().catch((err) => this.log(`Context restart failed: ${err}`));
  }
  /**
   * Compute a hash for message dedup. Uses SHA-256 to avoid collision attacks.
   */
  hashMessage(text) {
    return (0, import_crypto7.createHash)("sha256").update(text).digest("hex");
  }
  /**
   * Check if message has been seen (dedup). Returns true if duplicate.
   */
  isDuplicate(text) {
    const hash = this.hashMessage(text);
    if (this.seenHashes.has(hash)) return true;
    this.seenHashes.add(hash);
    this.saveDedupHashes();
    return false;
  }
  /**
   * Load dedup hashes from persistent file.
   */
  loadDedupHashes() {
    try {
      if ((0, import_fs17.existsSync)(this.dedupFilePath)) {
        const content = (0, import_fs17.readFileSync)(this.dedupFilePath, "utf-8");
        const hashes = content.trim().split("\n").filter(Boolean);
        const recent = hashes.slice(-1e3);
        this.seenHashes = new Set(recent);
      }
    } catch {
      this.seenHashes = /* @__PURE__ */ new Set();
    }
  }
  /**
   * Save dedup hashes to persistent file.
   */
  saveDedupHashes() {
    try {
      const hashes = Array.from(this.seenHashes).slice(-1e3);
      (0, import_fs17.writeFileSync)(this.dedupFilePath, hashes.join("\n") + "\n", "utf-8");
    } catch {
    }
  }
  /**
   * Load circuit breaker state from disk.
   * Persisting this across --continue restarts is critical: without it,
   * the in-memory ctxCircuitRestarts array resets on every restart, making
   * the circuit breaker unable to count restarts and stop a restart loop.
   */
  loadCtxCircuit() {
    try {
      if (!(0, import_fs17.existsSync)(this.ctxCircuitFile)) return;
      const data = JSON.parse((0, import_fs17.readFileSync)(this.ctxCircuitFile, "utf-8"));
      this.ctxCircuitRestarts = Array.isArray(data.restarts) ? data.restarts : [];
      this.ctxCircuitBrokenAt = typeof data.brokenAt === "number" ? data.brokenAt : null;
    } catch {
    }
  }
  /**
   * Persist circuit breaker state to disk after every update.
   */
  saveCtxCircuit() {
    try {
      (0, import_fs17.writeFileSync)(this.ctxCircuitFile, JSON.stringify({
        restarts: this.ctxCircuitRestarts,
        brokenAt: this.ctxCircuitBrokenAt
      }), "utf-8");
    } catch {
    }
  }
  /**
   * Check if the agent is actively working on a response (typing indicator).
   *
   * Hook-based approach:
   *   - fast-checker records when it injected a message (lastMessageInjectedAt)
   *   - Stop hook writes a Unix timestamp to state/<agent>/last_idle.flag
   *   - Typing = message was injected AND last_idle.flag is older than injection
   *     AND injection was within the last 10 minutes
   *
   * This is accurate: typing starts when user sends a message, clears the
   * moment Claude finishes its turn (Stop fires). No false positives from TUI.
   */
  isAgentActive() {
    if (this.lastMessageInjectedAt === 0) return false;
    const now = Date.now();
    const tenMinMs = 10 * 60 * 1e3;
    if (now - this.lastMessageInjectedAt > tenMinMs) return false;
    const outboundPath = (0, import_path17.join)(this.paths.logDir, "outbound-messages.jsonl");
    try {
      if ((0, import_fs17.existsSync)(outboundPath)) {
        const { size } = require("fs").statSync(outboundPath);
        if (this.outboundLogSize === 0) {
          this.outboundLogSize = size;
        } else if (size > this.outboundLogSize) {
          this.outboundLogSize = size;
          this.lastMessageInjectedAt = 0;
          return false;
        }
      }
    } catch {
    }
    const flagPath = (0, import_path17.join)(this.paths.stateDir, "last_idle.flag");
    try {
      if (!(0, import_fs17.existsSync)(flagPath)) {
        return true;
      }
      const idleTs = parseInt((0, import_fs17.readFileSync)(flagPath, "utf-8").trim(), 10) * 1e3;
      return this.lastMessageInjectedAt > idleTs;
    } catch {
      return true;
    }
  }
};
function sleep5(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// src/daemon/cron-scheduler.ts
var import_os5 = require("os");
var import_path22 = require("path");

// src/bus/cron-state.ts
var import_fs18 = require("fs");
var import_path18 = require("path");
function cronStatePath(stateDir) {
  return (0, import_path18.join)(stateDir, "cron-state.json");
}
function readCronState(stateDir) {
  const filePath = cronStatePath(stateDir);
  if (!(0, import_fs18.existsSync)(filePath)) {
    return { updated_at: (/* @__PURE__ */ new Date()).toISOString(), crons: [] };
  }
  try {
    const raw = (0, import_fs18.readFileSync)(filePath, "utf-8");
    const parsed = JSON.parse(raw);
    return parsed && Array.isArray(parsed.crons) ? parsed : { updated_at: (/* @__PURE__ */ new Date()).toISOString(), crons: [] };
  } catch {
    return { updated_at: (/* @__PURE__ */ new Date()).toISOString(), crons: [] };
  }
}
function parseDurationMs(interval) {
  const match = /^(\d+)(m|h|d|w)$/.exec(interval.trim());
  if (!match) return NaN;
  const n = parseInt(match[1], 10);
  const unit = match[2];
  const multipliers = {
    m: 6e4,
    h: 36e5,
    d: 864e5,
    w: 6048e5
  };
  return n * multipliers[unit];
}

// src/bus/crons.ts
var import_fs19 = require("fs");
var import_path20 = require("path");

// src/bus/crons-schema.ts
var import_path19 = require("path");
var CRONS_DIRECTORY = ".cortextOS/state/agents";
var CRONS_FILENAME = "crons.json";
var CRON_EXECUTION_LOG_FILENAME = "cron-execution.log";
function cronExecutionLogPathFor(agentName) {
  return (0, import_path19.join)(CRONS_DIRECTORY, agentName, CRON_EXECUTION_LOG_FILENAME);
}

// src/bus/crons.ts
function cronsFilePath(agentName) {
  const ctxRoot = process.env.CTX_ROOT ?? process.cwd();
  return (0, import_path20.join)(ctxRoot, CRONS_DIRECTORY, agentName, CRONS_FILENAME);
}
function lockDirFor(agentName) {
  const dir = (0, import_path20.dirname)(cronsFilePath(agentName));
  (0, import_fs19.mkdirSync)(dir, { recursive: true });
  return dir;
}
function parseCronsRaw(raw, agentName, label) {
  try {
    const parsed = JSON.parse(raw);
    if (parsed !== null && typeof parsed === "object" && "crons" in parsed && Array.isArray(parsed.crons)) {
      return parsed.crons;
    }
    process.stderr.write(
      `[crons] WARNING: ${label} for agent "${agentName}" has unexpected shape.
`
    );
    return null;
  } catch (err) {
    process.stderr.write(
      `[crons] WARNING: failed to parse ${label} for agent "${agentName}". Error: ${err instanceof Error ? err.message : String(err)}
`
    );
    return null;
  }
}
function readCronsWithStatus(agentName) {
  const filePath = cronsFilePath(agentName);
  if (!(0, import_fs19.existsSync)(filePath)) {
    return { crons: [], corrupt: false };
  }
  try {
    const raw = (0, import_fs19.readFileSync)(filePath, "utf-8");
    const crons = parseCronsRaw(raw, agentName, "crons.json");
    if (crons !== null) {
      return { crons, corrupt: false };
    }
  } catch (err) {
    process.stderr.write(
      `[crons] WARNING: failed to read crons.json for agent "${agentName}" \u2014 ${err instanceof Error ? err.message : String(err)}
`
    );
  }
  const bakPath = filePath + ".bak";
  if ((0, import_fs19.existsSync)(bakPath)) {
    process.stderr.write(
      `[crons] WARNING: falling back to crons.json.bak for agent "${agentName}"
`
    );
    try {
      const bakRaw = (0, import_fs19.readFileSync)(bakPath, "utf-8");
      const bakCrons = parseCronsRaw(bakRaw, agentName, "crons.json.bak");
      if (bakCrons !== null) {
        return { crons: bakCrons, corrupt: false };
      }
    } catch (err) {
      process.stderr.write(
        `[crons] WARNING: failed to read crons.json.bak for agent "${agentName}" \u2014 ${err instanceof Error ? err.message : String(err)}
`
      );
    }
  }
  return { crons: [], corrupt: true };
}
function readCrons(agentName) {
  return readCronsWithStatus(agentName).crons;
}
function writeCrons(agentName, crons) {
  const filePath = cronsFilePath(agentName);
  const envelope = {
    updated_at: (/* @__PURE__ */ new Date()).toISOString(),
    crons
  };
  atomicWriteSync(
    filePath,
    JSON.stringify(envelope, null, 2),
    /* keepBak= */
    true
  );
}
function updateCron(agentName, name, patch) {
  return withFileLockSync(lockDirFor(agentName), () => {
    const existing = readCrons(agentName);
    const idx = existing.findIndex((c) => c.name === name);
    if (idx === -1) {
      return false;
    }
    const updated = existing.map(
      (c, i) => i === idx ? { ...c, ...patch, name: c.name } : c
    );
    writeCrons(agentName, updated);
    return true;
  });
}

// src/daemon/cron-execution-log.ts
var import_fs20 = require("fs");
var import_path21 = require("path");
var import_crypto8 = require("crypto");
var MAX_LOG_LINES = 1e3;
var ROTATION_SIZE_BYTES = 200 * 1024;
function logFilePath(agentName) {
  const ctxRoot = process.env.CTX_ROOT ?? process.cwd();
  return (0, import_path21.join)(ctxRoot, cronExecutionLogPathFor(agentName));
}
function ensureLogDir(filePath) {
  (0, import_fs20.mkdirSync)((0, import_path21.dirname)(filePath), { recursive: true });
}
function rotateIfNeeded(filePath) {
  try {
    const stat = (0, import_fs20.statSync)(filePath);
    if (stat.size <= ROTATION_SIZE_BYTES) {
      return;
    }
    const raw = (0, import_fs20.readFileSync)(filePath, "utf-8");
    const lines = raw.split("\n").filter((l) => l.trim().length > 0);
    if (lines.length <= MAX_LOG_LINES) {
      return;
    }
    const pruned = lines.slice(lines.length - MAX_LOG_LINES);
    const content = pruned.join("\n") + "\n";
    const tmpPath = (0, import_path21.join)((0, import_path21.dirname)(filePath), `.tmp.${(0, import_crypto8.randomBytes)(6).toString("hex")}`);
    try {
      (0, import_fs20.writeFileSync)(tmpPath, content, { encoding: "utf-8", mode: 384 });
      (0, import_fs20.renameSync)(tmpPath, filePath);
    } catch (err) {
      try {
        require("fs").unlinkSync(tmpPath);
      } catch {
      }
      throw err;
    }
  } catch {
  }
}
function appendExecutionLog(agentName, entry) {
  try {
    const filePath = logFilePath(agentName);
    ensureLogDir(filePath);
    const line = JSON.stringify(entry) + "\n";
    (0, import_fs20.appendFileSync)(filePath, line, { encoding: "utf-8" });
    rotateIfNeeded(filePath);
  } catch {
  }
}

// src/daemon/cron-scheduler.ts
function expandField(field, min, max) {
  const result = /* @__PURE__ */ new Set();
  for (const part of field.split(",")) {
    if (part === "*") {
      for (let i = min; i <= max; i++) result.add(i);
    } else if (part.startsWith("*/")) {
      const step = parseInt(part.slice(2), 10);
      if (isNaN(step) || step <= 0) throw new Error(`Invalid cron step: ${part}`);
      for (let i = min; i <= max; i += step) result.add(i);
    } else if (part.includes("-")) {
      const [lo, hi] = part.split("-").map((s) => parseInt(s, 10));
      if (isNaN(lo) || isNaN(hi) || lo > hi) throw new Error(`Invalid cron range: ${part}`);
      for (let i = lo; i <= hi; i++) result.add(i);
    } else {
      const n = parseInt(part, 10);
      if (isNaN(n)) throw new Error(`Invalid cron value: ${part}`);
      result.add(n);
    }
  }
  return [...result].sort((a, b) => a - b);
}
function nextFireFromCron(expr, fromMs) {
  const parts = expr.trim().split(/\s+/);
  if (parts.length !== 5) return NaN;
  let [minuteStr, hourStr, domStr, monthStr, dowStr] = parts;
  let minutes, hours, doms, months, dows;
  try {
    minutes = expandField(minuteStr, 0, 59);
    hours = expandField(hourStr, 0, 23);
    doms = expandField(domStr, 1, 31);
    months = expandField(monthStr, 1, 12);
    dows = expandField(dowStr, 0, 6);
  } catch {
    return NaN;
  }
  const startMs = Math.floor(fromMs / 6e4) * 6e4 + 6e4;
  const MAX_MINUTES = 366 * 24 * 60;
  let candidate = startMs;
  for (let i = 0; i < MAX_MINUTES; i++) {
    const d = new Date(candidate);
    const m = d.getMinutes();
    const h = d.getHours();
    const dy = d.getDate();
    const mo = d.getMonth() + 1;
    const dw = d.getDay();
    if (months.includes(mo) && doms.includes(dy) && dows.includes(dw) && hours.includes(h) && minutes.includes(m)) {
      return candidate;
    }
    candidate += 6e4;
  }
  return NaN;
}
function changeKeyFor(c) {
  return `${c.name}|${c.schedule}`;
}
function computeNextFireAt(cron, referenceMs) {
  const durationMs = parseDurationMs(cron.schedule);
  if (!isNaN(durationMs)) {
    return referenceMs + durationMs;
  }
  const next = nextFireFromCron(cron.schedule, referenceMs);
  return next;
}
var RETRY_DELAYS_MS = [1e3, 4e3, 16e3];
async function fireWithRetry(cron, agentName, onFire, logger) {
  const maxAttempts = RETRY_DELAYS_MS.length + 1;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const start = Date.now();
    try {
      await Promise.resolve(onFire(cron));
      appendExecutionLog(agentName, {
        ts: (/* @__PURE__ */ new Date()).toISOString(),
        cron: cron.name,
        status: "fired",
        attempt: attempt + 1,
        duration_ms: Date.now() - start,
        error: null
      });
      return true;
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      const duration_ms = Date.now() - start;
      if (attempt < RETRY_DELAYS_MS.length) {
        const delay = RETRY_DELAYS_MS[attempt];
        logger(
          `[cron-scheduler] onFire failed for "${cron.name}" (attempt ${attempt + 1}/4, retrying in ${delay}ms): ${errMsg}`
        );
        appendExecutionLog(agentName, {
          ts: (/* @__PURE__ */ new Date()).toISOString(),
          cron: cron.name,
          status: "retried",
          attempt: attempt + 1,
          duration_ms,
          error: errMsg
        });
        await sleep6(delay);
      } else {
        logger(
          `[cron-scheduler] onFire failed for "${cron.name}" after all 4 attempts \u2014 giving up. Last error: ${errMsg}`
        );
        appendExecutionLog(agentName, {
          ts: (/* @__PURE__ */ new Date()).toISOString(),
          cron: cron.name,
          status: "failed",
          attempt: attempt + 1,
          duration_ms,
          error: errMsg
        });
      }
    }
  }
  return false;
}
function sleep6(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
var CronScheduler = class _CronScheduler {
  agentName;
  onFire;
  logger;
  /** In-memory schedule, keyed by cron name. */
  scheduled = /* @__PURE__ */ new Map();
  /**
   * Snapshot of the last successfully loaded non-empty schedule.
   *
   * Updated every time `loadCrons()` produces a non-empty result.  When a
   * subsequent reload produces an empty result (e.g. transient corruption),
   * the scheduler keeps firing the last-good schedule and logs a warning
   * instead of silently dropping all cron definitions.
   *
   * This snapshot is only held in memory — it does NOT persist across process
   * restarts (see PHASE5-FAILURE-MODES-REPORT.md for design rationale).
   */
  lastGoodSchedule = /* @__PURE__ */ new Map();
  /** The master 30-second interval handle. */
  tickHandle = null;
  /** Epoch ms of the tick interval, exposed so tests can override. */
  static TICK_INTERVAL_MS = 3e4;
  constructor(opts) {
    this.agentName = opts.agentName;
    this.onFire = opts.onFire;
    this.logger = opts.logger ?? ((msg) => process.stdout.write(msg + "\n"));
  }
  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------
  /**
   * Start the scheduler.  Reads crons.json, builds in-memory schedule, and
   * begins the master tick loop.
   */
  start() {
    if (this.tickHandle !== null) {
      this.logger("[cron-scheduler] start() called while already running \u2014 ignored");
      return;
    }
    this.loadCrons(
      /* isReload */
      false
    );
    this.tickHandle = setInterval(() => void this.tick(), _CronScheduler.TICK_INTERVAL_MS);
    this.logger(`[cron-scheduler] started for agent "${this.agentName}" with ${this.scheduled.size} cron(s)`);
  }
  /**
   * Stop the scheduler and clear all timers.
   */
  stop() {
    if (this.tickHandle !== null) {
      clearInterval(this.tickHandle);
      this.tickHandle = null;
    }
    this.scheduled.clear();
    this.logger(`[cron-scheduler] stopped for agent "${this.agentName}"`);
  }
  /**
   * Re-read crons.json and update the in-memory schedule.
   *
   * Crons whose name + schedule are unchanged retain their current nextFireAt
   * so we don't accidentally reset pending timers.  New or modified crons get
   * a freshly computed nextFireAt.
   */
  reload() {
    this.loadCrons(
      /* isReload */
      true
    );
    this.logger(`[cron-scheduler] reloaded for agent "${this.agentName}" \u2014 ${this.scheduled.size} cron(s) active`);
  }
  /**
   * Return the next fire time for every scheduled cron (for CLI/debugging).
   */
  getNextFireTimes() {
    return [...this.scheduled.values()].map((sc) => ({
      name: sc.definition.name,
      nextFireAt: sc.nextFireAt
    }));
  }
  // -------------------------------------------------------------------------
  // Internal helpers
  // -------------------------------------------------------------------------
  loadCrons(isReload) {
    const now = Date.now();
    const { crons: defs, corrupt } = readCronsWithStatus(this.agentName);
    const nextScheduled = /* @__PURE__ */ new Map();
    const ctxRoot = process.env.CTX_ROOT || (0, import_path22.join)((0, import_os5.homedir)(), ".cortextos", process.env.CTX_INSTANCE_ID || "default");
    const stateDir = (0, import_path22.join)(ctxRoot, "state", this.agentName);
    let stateLastFireByName = /* @__PURE__ */ new Map();
    try {
      const stateFile = readCronState(stateDir);
      for (const rec of stateFile.crons) stateLastFireByName.set(rec.name, rec.last_fire);
    } catch {
    }
    for (const def of defs) {
      if (!def.enabled) {
        continue;
      }
      const key = changeKeyFor(def);
      const existing = this.scheduled.get(def.name);
      if (isReload && existing !== void 0 && existing.changeKey === key) {
        nextScheduled.set(def.name, { ...existing, definition: def });
        continue;
      }
      if (isReload && existing !== void 0 && existing.firing === true) {
        this.logger(
          `[cron-scheduler] reload deferred for "${def.name}" \u2014 fire in progress; new schedule will apply on next reload after fire completes`
        );
        nextScheduled.set(def.name, existing);
        continue;
      }
      const stateFire = stateLastFireByName.get(def.name);
      const candidates = [];
      if (def.last_fired_at) candidates.push(new Date(def.last_fired_at).getTime());
      if (def.last_fire_attempted_at) candidates.push(new Date(def.last_fire_attempted_at).getTime());
      if (stateFire) candidates.push(new Date(stateFire).getTime());
      const referenceMs = candidates.length > 0 ? Math.max(...candidates) : now;
      let nextFireAt = computeNextFireAt(def, referenceMs);
      if (isNaN(nextFireAt)) {
        this.logger(
          `[cron-scheduler] WARNING: cannot parse schedule "${def.schedule}" for cron "${def.name}" \u2014 skipping`
        );
        continue;
      }
      if (nextFireAt <= now) {
        this.logger(
          `[cron-scheduler] catch-up: cron "${def.name}" missed fire at ${new Date(nextFireAt).toISOString()} \u2014 scheduling immediate fire`
        );
        nextFireAt = now;
      }
      nextScheduled.set(def.name, { definition: def, nextFireAt, changeKey: key });
    }
    if (isReload && corrupt && nextScheduled.size === 0 && this.lastGoodSchedule.size > 0) {
      this.logger(
        `[cron-scheduler] WARNING: reload produced empty schedule for agent "${this.agentName}" \u2014 retaining last-good schedule (${this.lastGoodSchedule.size} cron(s)) until file is repaired`
      );
      this.scheduled = new Map(this.lastGoodSchedule);
      return;
    }
    this.scheduled = nextScheduled;
    if (nextScheduled.size > 0) {
      this.lastGoodSchedule = new Map(nextScheduled);
    }
  }
  async tick() {
    const now = Date.now();
    for (const [name, sc] of this.scheduled) {
      if (sc.nextFireAt > now) {
        continue;
      }
      if (sc.firing) {
        continue;
      }
      sc.firing = true;
      const cron = sc.definition;
      this.logger(`[cron-scheduler] firing cron "${name}" (was due ${new Date(sc.nextFireAt).toISOString()})`);
      const attemptIso = new Date(now).toISOString();
      try {
        updateCron(this.agentName, name, { last_fire_attempted_at: attemptIso });
        sc.definition = { ...cron, last_fire_attempted_at: attemptIso };
      } catch (err) {
        this.logger(
          `[cron-scheduler] WARNING: failed to persist last_fire_attempted_at for "${name}" \u2014 ${err instanceof Error ? err.message : String(err)}. Continuing dispatch; crash mid-fire could double-fire on restart.`
        );
      }
      const success = await fireWithRetry(cron, this.agentName, this.onFire, this.logger);
      if (success) {
        const nowIso = new Date(now).toISOString();
        const newFireCount = (cron.fire_count ?? 0) + 1;
        try {
          updateCron(this.agentName, name, {
            last_fired_at: nowIso,
            fire_count: newFireCount
          });
        } catch (err) {
          this.logger(
            `[cron-scheduler] WARNING: failed to persist fire state for "${name}" \u2014 ${err instanceof Error ? err.message : String(err)}. In-memory schedule retained; state will be lost if daemon restarts.`
          );
        }
        const next = computeNextFireAt(cron, now);
        if (!isNaN(next)) {
          sc.nextFireAt = next;
          sc.definition = { ...cron, last_fired_at: nowIso, fire_count: newFireCount };
        } else {
          this.scheduled.delete(name);
          this.logger(`[cron-scheduler] WARNING: removed "${name}" from schedule after fire \u2014 schedule unparseable`);
          continue;
        }
      } else {
        const next = computeNextFireAt(cron, now);
        if (!isNaN(next)) {
          sc.nextFireAt = next;
          this.logger(
            `[cron-scheduler] WARNING: "${name}" dispatch failed \u2014 advancing to next slot ${new Date(next).toISOString()} to avoid busy-loop (no last_fired_at update; failure recorded in execution log)`
          );
        } else {
          this.scheduled.delete(name);
          this.logger(`[cron-scheduler] WARNING: removed "${name}" from schedule after failure \u2014 schedule unparseable`);
          continue;
        }
      }
      sc.firing = false;
    }
  }
};

// src/daemon/cron-migration.ts
var import_fs22 = require("fs");
var import_path24 = require("path");

// src/utils/cron-teaching-scanner.ts
var import_fs21 = require("fs");
var import_path23 = require("path");
var AGENT_TOP_FILES = ["CLAUDE.md", "AGENTS.md", "ONBOARDING.md"];
var SENTINEL_MARKER = "/loop is intentionally used";
var STALE_PATTERNS = [
  {
    name: "CronCreate",
    match: (line) => /\bCronCreate\b/.test(line),
    suggestion: "Use 'cortextos bus add-cron <agent> <name> <interval> <prompt>' for persistent crons. Keep CronCreate only for one-shot reminders (recurring: false)."
  },
  {
    name: "/loop create cron",
    match: (line) => /\/loop\s+create\s+cron\b/.test(line),
    suggestion: "Use 'cortextos bus add-cron'. /loop is session-only and dies on restart."
  },
  {
    name: "/loop <interval> (cron creation form)",
    match: (line) => /`?\/loop\s+\d+[smhd]\b/.test(line),
    suggestion: "Use 'cortextos bus add-cron'. /loop is session-only."
  },
  {
    name: "(configured in config.json)",
    match: (line) => /\(configured in config\.json\)/.test(line),
    suggestion: "Replace with '(configured via cortextos bus add-cron)'. config.json is no longer the cron source of truth."
  },
  {
    name: "edit config.json (cron context)",
    match: (line) => /\bconfig\.json\b/.test(line) && /\bcron(s|expr|s\.json|s array)?\b/i.test(line) && /\b(edit|modify|add to|update|write to)\b/i.test(line),
    suggestion: "config.json no longer holds crons. Use 'cortextos bus add-cron' (the daemon owns crons.json directly)."
  }
];
var NEGATION_PATTERNS = [
  /\bdo\s*NOT\b/,
  /\bdo\s+not\b/i,
  /\bdon'?t\s+(?:use|edit|write|call|put)\b/i,
  /\bnever\s+(?:use|write|edit|call|put)\b/i,
  /\bwon'?t\s+survive\b/i,
  /\bevaporate\b/i,
  /\bsession[-\s]only\b/i,
  /\bsession[-\s]local\b/i,
  /\brecurring:\s*false\b/i,
  /\bnot\s+(?:for\s+)?persistent\b/i,
  /\bdeprecated\b/i
];
var SAFE_SUBSTITUTIONS = [
  {
    from: /\(configured in config\.json\)/g,
    to: "(configured via cortextos bus add-cron)"
  }
];
function hasNegationContext(line) {
  return NEGATION_PATTERNS.some((re) => re.test(line));
}
function scanFile(filePath, opts = {}) {
  let content;
  try {
    content = (0, import_fs21.readFileSync)(filePath, "utf-8");
  } catch {
    return { file: filePath, matches: [], applied: 0, skippedSentinel: false };
  }
  if (content.includes(SENTINEL_MARKER)) {
    return { file: filePath, matches: [], applied: 0, skippedSentinel: true };
  }
  const lines = content.split(/\r?\n/);
  const matches = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (hasNegationContext(line)) continue;
    for (const p of STALE_PATTERNS) {
      if (p.match(line)) {
        matches.push({
          pattern: p.name,
          file: filePath,
          line: i + 1,
          excerpt: line.trim().slice(0, 200),
          suggestion: p.suggestion
        });
      }
    }
  }
  let applied = 0;
  if (opts.apply) {
    let next = content;
    for (const sub of SAFE_SUBSTITUTIONS) {
      const m = next.match(sub.from);
      if (m && m.length > 0) {
        applied += m.length;
        next = next.replace(sub.from, sub.to);
      }
    }
    if (applied > 0 && next !== content) {
      (0, import_fs21.writeFileSync)(filePath, next, "utf-8");
    }
  }
  return { file: filePath, matches, applied, skippedSentinel: false };
}
function walkSkillsDir(skillsRoot, out) {
  let entries;
  try {
    entries = (0, import_fs21.readdirSync)(skillsRoot, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    if (e.name.startsWith(".")) continue;
    const full = (0, import_path23.join)(skillsRoot, e.name);
    if (e.isDirectory()) {
      walkSkillsDir(full, out);
    } else if (e.isFile() && e.name === "SKILL.md") {
      out.push(full);
    }
  }
}
function listAgentFiles(agentDir) {
  const candidates = [];
  for (const top of AGENT_TOP_FILES) {
    const fp = (0, import_path23.join)(agentDir, top);
    if ((0, import_fs21.existsSync)(fp)) candidates.push(fp);
  }
  const skillsRoot = (0, import_path23.join)(agentDir, ".claude", "skills");
  if ((0, import_fs21.existsSync)(skillsRoot)) {
    walkSkillsDir(skillsRoot, candidates);
  }
  return candidates;
}
function scanAgentDir(agentDir, opts = {}) {
  const scannedFiles = [];
  const skippedSentinelFiles = [];
  const matches = [];
  let appliedSubstitutions = 0;
  for (const fp of listAgentFiles(agentDir)) {
    const r = scanFile(fp, opts);
    if (r.skippedSentinel) {
      skippedSentinelFiles.push(fp);
      continue;
    }
    scannedFiles.push(fp);
    matches.push(...r.matches);
    appliedSubstitutions += r.applied;
  }
  return {
    agentDir,
    scannedFiles,
    skippedSentinelFiles,
    matches,
    appliedSubstitutions
  };
}

// src/daemon/cron-migration.ts
function markerPath(ctxRoot, agentName) {
  return (0, import_path24.join)(ctxRoot, CRONS_DIRECTORY, agentName, ".crons-migrated");
}
function isMigrated(ctxRoot, agentName) {
  return (0, import_fs22.existsSync)(markerPath(ctxRoot, agentName));
}
function writeMarker(ctxRoot, agentName) {
  const path3 = markerPath(ctxRoot, agentName);
  (0, import_fs22.mkdirSync)((0, import_path24.join)(ctxRoot, CRONS_DIRECTORY, agentName), { recursive: true });
  (0, import_fs22.writeFileSync)(path3, "", { encoding: "utf-8", mode: 384 });
}
function deleteMarker(ctxRoot, agentName) {
  const path3 = markerPath(ctxRoot, agentName);
  if ((0, import_fs22.existsSync)(path3)) {
    (0, import_fs22.unlinkSync)(path3);
  }
}
var TEACHING_MARKER_NAME = ".cron-teaching-checked";
function teachingMarkerPath(ctxRoot, agentName) {
  return (0, import_path24.join)(ctxRoot, CRONS_DIRECTORY, agentName, TEACHING_MARKER_NAME);
}
function isTeachingChecked(ctxRoot, agentName) {
  return (0, import_fs22.existsSync)(teachingMarkerPath(ctxRoot, agentName));
}
function writeTeachingMarker(ctxRoot, agentName) {
  const path3 = teachingMarkerPath(ctxRoot, agentName);
  (0, import_fs22.mkdirSync)((0, import_path24.join)(ctxRoot, CRONS_DIRECTORY, agentName), { recursive: true });
  (0, import_fs22.writeFileSync)(path3, "", { encoding: "utf-8", mode: 384 });
}
function deleteTeachingMarker(ctxRoot, agentName) {
  const path3 = teachingMarkerPath(ctxRoot, agentName);
  if ((0, import_fs22.existsSync)(path3)) {
    (0, import_fs22.unlinkSync)(path3);
  }
}
function runTeachingCheck(args) {
  if (args.force) {
    deleteTeachingMarker(args.ctxRoot, args.agentName);
  }
  if (isTeachingChecked(args.ctxRoot, args.agentName)) {
    return;
  }
  if (!(0, import_fs22.existsSync)(args.agentDir)) {
    writeTeachingMarker(args.ctxRoot, args.agentName);
    return;
  }
  const result = scanAgentDir(args.agentDir);
  if (result.matches.length > 0) {
    const fileCount = new Set(result.matches.map((m) => m.file)).size;
    args.log(
      `cron-teaching upgrade recommended: ${result.matches.length} stale references in ${fileCount} files. Run cortextos bus upgrade-cron-teaching ${args.agentName}`
    );
  }
  writeTeachingMarker(args.ctxRoot, args.agentName);
}
function convertEntry(entry, agentName) {
  const { name, type, interval, cron: cronExpr, fire_at, prompt } = entry;
  const effectiveType = type ?? "recurring";
  if (effectiveType === "disabled") {
    const schedule2 = cronExpr ?? interval;
    if (!schedule2) {
      return { skip: `cron "${name}" is disabled and has no interval/cron \u2014 skipping` };
    }
    const def2 = {
      name,
      prompt: prompt ?? "",
      schedule: schedule2,
      enabled: false,
      created_at: (/* @__PURE__ */ new Date()).toISOString(),
      description: `Migrated from config.json (was disabled)`,
      metadata: { migrated_from_config: true, original_type: effectiveType }
    };
    return { cron: def2 };
  }
  if (effectiveType === "once") {
    if (!fire_at) {
      return {
        skip: `cron "${name}" has type "once" but no fire_at timestamp \u2014 skipping. TODO: once CronDefinition supports fire_at, migrate this entry.`
      };
    }
    const fireAtMs = Date.parse(fire_at);
    if (isNaN(fireAtMs)) {
      return {
        skip: `cron "${name}" has type "once" with unparseable fire_at "${fire_at}" \u2014 skipping`
      };
    }
    if (fireAtMs <= Date.now()) {
      return {
        skip: `cron "${name}" has type "once" with past fire_at "${fire_at}" \u2014 skipping (already fired or expired)`
      };
    }
    return {
      skip: `cron "${name}" has type "once" with future fire_at "${fire_at}" \u2014 skipping. TODO: once CronDefinition supports fire_at, migrate this as a one-shot.`
    };
  }
  const schedule = cronExpr ?? interval;
  if (!schedule) {
    return {
      skip: `cron "${name}" has no interval or cron expression \u2014 skipping`
    };
  }
  if (!prompt) {
    return {
      skip: `cron "${name}" has no prompt \u2014 skipping`
    };
  }
  const def = {
    name,
    prompt,
    schedule,
    enabled: true,
    created_at: (/* @__PURE__ */ new Date()).toISOString(),
    metadata: { migrated_from_config: true, original_type: effectiveType }
  };
  return { cron: def };
}
function migrateCronsForAgent(agentName, configJsonPath, ctxRoot, options = {}) {
  const log2 = options.log ?? ((msg) => console.log(`[cron-migration] ${msg}`));
  const result = runMigrationCore(agentName, configJsonPath, ctxRoot, options, log2);
  try {
    runTeachingCheck({
      agentName,
      agentDir: (0, import_path24.dirname)(configJsonPath),
      ctxRoot,
      force: !!options.force,
      log: log2
    });
  } catch (err) {
    log2(
      `cron-teaching scan failed (non-fatal): ${err instanceof Error ? err.message : String(err)}`
    );
  }
  return result;
}
function runMigrationCore(agentName, configJsonPath, ctxRoot, options, log2) {
  if (options.force) {
    deleteMarker(ctxRoot, agentName);
    log2(`Force flag set \u2014 cleared migration marker for "${agentName}"`);
  }
  if (isMigrated(ctxRoot, agentName)) {
    log2(`Skipping migration for "${agentName}" \u2014 already migrated`);
    return { agentName, status: "skipped-already-migrated" };
  }
  if (!(0, import_fs22.existsSync)(configJsonPath)) {
    log2(`No config.json found for "${agentName}" at ${configJsonPath} \u2014 writing empty crons.json + marker`);
    writeCrons(agentName, []);
    writeMarker(ctxRoot, agentName);
    return { agentName, status: "no-config" };
  }
  let rawConfig;
  try {
    rawConfig = JSON.parse((0, import_fs22.readFileSync)(configJsonPath, "utf-8"));
  } catch (err) {
    log2(
      `WARNING: failed to parse config.json for "${agentName}" \u2014 writing empty crons.json + marker. Error: ${err instanceof Error ? err.message : String(err)}`
    );
    writeCrons(agentName, []);
    writeMarker(ctxRoot, agentName);
    return { agentName, status: "no-crons" };
  }
  const configCrons = [];
  if (rawConfig !== null && typeof rawConfig === "object" && "crons" in rawConfig && Array.isArray(rawConfig.crons)) {
    configCrons.push(...rawConfig.crons);
  }
  if (configCrons.length === 0) {
    log2(`No crons array in config.json for "${agentName}" \u2014 writing empty crons.json + marker`);
    writeCrons(agentName, []);
    writeMarker(ctxRoot, agentName);
    return { agentName, status: "no-crons" };
  }
  const converted = [];
  const skipped = [];
  for (const entry of configCrons) {
    const result = convertEntry(entry, agentName);
    if ("cron" in result) {
      converted.push(result.cron);
      log2(`  Migrated cron "${entry.name}" for "${agentName}" (schedule: ${result.cron.schedule})`);
    } else {
      skipped.push(entry.name);
      log2(`  Skipped cron for "${agentName}": ${result.skip}`);
    }
  }
  writeCrons(agentName, converted);
  writeMarker(ctxRoot, agentName);
  log2(
    `Migration complete for "${agentName}": ${converted.length} migrated, ${skipped.length} skipped`
  );
  return {
    agentName,
    status: "migrated",
    cronsMigrated: converted.length,
    cronsSkipped: skipped
  };
}

// src/telegram/poller.ts
var import_fs23 = require("fs");
var import_path25 = require("path");
var TelegramPoller = class {
  api;
  offset = 0;
  running = false;
  stateDir;
  offsetFileName;
  messageHandlers = [];
  callbackHandlers = [];
  reactionHandlers = [];
  pollInterval;
  /**
   * Why the poll loop last exited. Read by AgentManager's poller-supervisor
   * (#459 supervision-gap fix) to decide whether to restart:
   *   - 'stopped-externally': intentional stop() (stopAgent) — do NOT restart.
   *   - 'conflict-self-die': a Telegram 409 Conflict (another getUpdates
   *     holder owns the lock, e.g. a not-yet-released connection after a
   *     daemon crash) — the loop exits so the supervisor can sleep 30s and
   *     retake the lock instead of hot-looping on Conflict.
   *   - '' : loop still running / never exited.
   */
  lastExitReason = "";
  /**
   * @param api Telegram API client scoped to a single bot token.
   * @param stateDir Directory for persisted poller state (offset, dedup).
   * @param pollInterval Milliseconds between getUpdates calls.
   * @param offsetFileSuffix Optional distinct suffix for the offset file.
   *   When omitted (default), offset persists to `.telegram-offset`. When
   *   provided, offset persists to `.telegram-offset-<suffix>`. Use this
   *   when running a second poller in the same stateDir against a
   *   different bot token (e.g. an activity-channel bot alongside the
   *   agent's own bot), so the two pollers do not clobber each other's
   *   offsets. Without this, two pollers sharing a stateDir would both
   *   write to `.telegram-offset` and lose track of which bot each
   *   offset belonged to.
   */
  constructor(api, stateDir, pollInterval = 1e3, offsetFileSuffix) {
    this.api = api;
    this.stateDir = stateDir;
    this.pollInterval = pollInterval;
    this.offsetFileName = offsetFileSuffix ? `.telegram-offset-${offsetFileSuffix}` : ".telegram-offset";
    this.loadOffset();
  }
  /**
   * Register a handler for incoming messages.
   */
  onMessage(handler) {
    this.messageHandlers.push(handler);
  }
  /**
   * Register a handler for callback queries.
   */
  onCallback(handler) {
    this.callbackHandlers.push(handler);
  }
  /**
   * Register a handler for message_reaction updates. These fire when a
   * user adds or removes an emoji reaction on a chat message the bot can
   * see. Requires the bot's getUpdates call to include `message_reaction`
   * in allowed_updates (handled by TelegramAPI.getUpdates).
   */
  onReaction(handler) {
    this.reactionHandlers.push(handler);
  }
  /**
   * Start the polling loop.
   */
  async start() {
    this.running = true;
    this.lastExitReason = "";
    while (this.running) {
      try {
        await this.pollOnce();
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/Conflict/i.test(msg)) {
          this.lastExitReason = "conflict-self-die";
          this.running = false;
          return;
        }
        console.error("[telegram-poller] Poll error:", err);
      }
      await sleep7(this.pollInterval);
    }
  }
  /**
   * Stop the polling loop. Marks the exit as intentional so the supervisor
   * does not restart it.
   */
  stop() {
    this.running = false;
    this.lastExitReason = "stopped-externally";
  }
  /**
   * Perform a single poll cycle.
   *
   * Offset-after-handler semantics: the offset only advances after every
   * registered handler for an update returns successfully. If any handler
   * throws, the update is left un-acknowledged (Telegram will re-deliver it
   * on the next `getUpdates` call) and the remainder of the batch is deferred
   * to preserve ordering. The offset is persisted after each successful
   * update so a crash mid-batch does not drop confirmed state.
   */
  async pollOnce() {
    const result = await this.api.getUpdates(this.offset, 1);
    if (!result?.result?.length) return;
    for (const update of result.result) {
      const nextOffset = update.update_id + 1;
      let handlerFailed = false;
      if (update.message) {
        for (const handler of this.messageHandlers) {
          try {
            handler(update.message);
          } catch (err) {
            console.error("[telegram-poller] Message handler error:", err);
            handlerFailed = true;
            break;
          }
        }
      }
      if (!handlerFailed && update.callback_query) {
        for (const handler of this.callbackHandlers) {
          try {
            handler(update.callback_query);
          } catch (err) {
            console.error("[telegram-poller] Callback handler error:", err);
            handlerFailed = true;
            break;
          }
        }
      }
      if (!handlerFailed && update.message_reaction) {
        for (const handler of this.reactionHandlers) {
          try {
            handler(update.message_reaction);
          } catch (err) {
            console.error("[telegram-poller] Reaction handler error:", err);
            handlerFailed = true;
            break;
          }
        }
      }
      if (handlerFailed) {
        return;
      }
      this.offset = nextOffset;
      this.saveOffset();
    }
  }
  /**
   * Load persisted offset from state file.
   */
  loadOffset() {
    const offsetFile = (0, import_path25.join)(this.stateDir, this.offsetFileName);
    try {
      if ((0, import_fs23.existsSync)(offsetFile)) {
        const content = (0, import_fs23.readFileSync)(offsetFile, "utf-8").trim();
        const parsed = parseInt(content, 10);
        if (!isNaN(parsed)) {
          this.offset = parsed;
        }
      }
    } catch {
    }
  }
  /**
   * Save current offset to state file.
   */
  saveOffset() {
    ensureDir(this.stateDir);
    const offsetFile = (0, import_path25.join)(this.stateDir, this.offsetFileName);
    try {
      (0, import_fs23.writeFileSync)(offsetFile, String(this.offset), "utf-8");
    } catch {
    }
  }
};
function sleep7(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// src/telegram/logging.ts
var import_fs24 = require("fs");
var import_path26 = require("path");
function logInboundMessage(ctxRoot, agentName, rawMessage) {
  const logDir = (0, import_path26.join)(ctxRoot, "logs", agentName);
  (0, import_fs24.mkdirSync)(logDir, { recursive: true });
  const entry = JSON.stringify({
    ...rawMessage,
    archived_at: (/* @__PURE__ */ new Date()).toISOString().replace(/\.\d{3}Z$/, "Z"),
    agent: agentName
  });
  (0, import_fs24.appendFileSync)((0, import_path26.join)(logDir, "inbound-messages.jsonl"), entry + "\n", "utf-8");
}
function recordInboundTelegram(paths, ctxRoot, agentName, org, fromName, msg, log2) {
  const text = (msg.text || msg.caption || "").toString();
  logInboundMessage(ctxRoot, agentName, {
    message_id: msg.message_id,
    from: msg.from?.id,
    from_name: fromName,
    chat_id: msg.chat?.id,
    text,
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
  const hasMedia = !!(msg.photo || msg.document || msg.voice || msg.audio || msg.video || msg.video_note);
  try {
    logEvent(paths, agentName, org, "message", "telegram_received", "info", {
      chat_id: String(msg.chat?.id ?? ""),
      message_id: msg.message_id,
      from_id: msg.from?.id,
      from_name: fromName,
      has_media: hasMedia,
      text_chars: text.length
    });
  } catch (err) {
    log2?.(`logEvent(telegram_received) failed: ${err}`);
  }
}
function buildRecentHistory(ctxRoot, agentName, chatId, limit = 6) {
  const logDir = (0, import_path26.join)(ctxRoot, "logs", agentName);
  const inboundPath = (0, import_path26.join)(logDir, "inbound-messages.jsonl");
  const outboundPath = (0, import_path26.join)(logDir, "outbound-messages.jsonl");
  const chatIdStr = String(chatId);
  const entries = [];
  const readLines = (filePath, speaker) => {
    if (!(0, import_fs24.existsSync)(filePath)) return;
    try {
      const raw = (0, import_fs24.readFileSync)(filePath, "utf-8").trim();
      if (!raw) return;
      const lines = raw.split("\n").filter(Boolean);
      const tail = lines.slice(-(limit * 2));
      for (const line of tail) {
        try {
          const obj = JSON.parse(line);
          if (String(obj.chat_id) !== chatIdStr) continue;
          const text = (obj.text || "").trim();
          if (!text) continue;
          entries.push({ ts: obj.timestamp || obj.archived_at || "", speaker, text });
        } catch {
        }
      }
    } catch {
    }
  };
  readLines(inboundPath, process.env.ADMIN_USERNAME ?? "user");
  readLines(outboundPath, agentName);
  if (entries.length === 0) return null;
  entries.sort((a, b) => a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0);
  const recent = entries.slice(-limit);
  const formatted = recent.map((e) => {
    const preview = e.text.length > 200 ? e.text.slice(0, 200) + "..." : e.text;
    return "[" + e.speaker + "]: " + preview;
  });
  return formatted.join("\n");
}

// src/bus/metrics.ts
var import_fs25 = require("fs");
var import_path27 = require("path");
function collectTelegramCommands(scanDirs) {
  const seen = /* @__PURE__ */ new Set();
  const commands = [];
  for (const dir of scanDirs) {
    if (!(0, import_fs25.existsSync)(dir)) continue;
    const skillFiles = collectSkillFiles(dir);
    for (const file of skillFiles) {
      const parsed = parseSkillFrontmatter(file);
      if (!parsed) continue;
      if (parsed.userInvocable === false) continue;
      let name = parsed.name || deriveNameFromPath(file);
      if (!name) continue;
      const cmd = sanitizeCommand(name);
      if (!cmd || seen.has(cmd)) continue;
      seen.add(cmd);
      const description = (parsed.description || `Skill: ${name}`).slice(0, 256);
      commands.push({ command: cmd, description });
    }
  }
  return commands;
}
async function registerTelegramCommands(botToken, commands) {
  if (commands.length === 0) {
    return { status: "empty", count: 0, commands: [], error: "No commands found to register" };
  }
  try {
    const response = await fetch(`https://api.telegram.org/bot${botToken}/setMyCommands`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ commands, scope: { type: "all_private_chats" } })
    });
    const data = await response.json();
    if (data.ok) {
      return { status: "ok", count: commands.length, commands };
    } else {
      return { status: "error", count: 0, commands, error: data.description || "Failed to register commands with Telegram" };
    }
  } catch (err) {
    return { status: "error", count: 0, commands, error: String(err) };
  }
}
function collectSkillFiles(dir) {
  const files = [];
  const cmdDir = (0, import_path27.join)(dir, ".claude", "commands");
  if ((0, import_fs25.existsSync)(cmdDir)) {
    try {
      for (const f of (0, import_fs25.readdirSync)(cmdDir)) {
        if (f.endsWith(".md")) files.push((0, import_path27.join)(cmdDir, f));
      }
    } catch {
    }
  }
  for (const sub of ["prompts", "commands"]) {
    const codexDir = (0, import_path27.join)(dir, ".codex", sub);
    if ((0, import_fs25.existsSync)(codexDir)) {
      try {
        for (const f of (0, import_fs25.readdirSync)(codexDir)) {
          if (f.endsWith(".md")) files.push((0, import_path27.join)(codexDir, f));
        }
      } catch {
      }
    }
  }
  const claudeSkillsDir = (0, import_path27.join)(dir, ".claude", "skills");
  if ((0, import_fs25.existsSync)(claudeSkillsDir)) {
    try {
      for (const entry of (0, import_fs25.readdirSync)(claudeSkillsDir, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          const skillFile = (0, import_path27.join)(claudeSkillsDir, entry.name, "SKILL.md");
          if ((0, import_fs25.existsSync)(skillFile)) files.push(skillFile);
        }
      }
    } catch {
    }
  }
  const skillsDir = (0, import_path27.join)(dir, "skills");
  if ((0, import_fs25.existsSync)(skillsDir)) {
    try {
      for (const entry of (0, import_fs25.readdirSync)(skillsDir, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          const skillFile = (0, import_path27.join)(skillsDir, entry.name, "SKILL.md");
          if ((0, import_fs25.existsSync)(skillFile)) files.push(skillFile);
        }
      }
    } catch {
    }
  }
  return files;
}
function parseSkillFrontmatter(filePath) {
  try {
    const content = (0, import_fs25.readFileSync)(filePath, "utf-8");
    const lines = content.split("\n");
    let inFrontmatter = false;
    let name;
    let description;
    let userInvocable;
    let readingMultiline = "";
    let multilineValue = "";
    for (const line of lines) {
      if (line.trim() === "---") {
        if (inFrontmatter) {
          if (readingMultiline === "description") description = multilineValue.trim();
          else if (readingMultiline === "name") name = multilineValue.trim();
          break;
        }
        inFrontmatter = true;
        continue;
      }
      if (!inFrontmatter) continue;
      if (readingMultiline && /^\s/.test(line)) {
        multilineValue += " " + line.trim();
        continue;
      } else if (readingMultiline) {
        if (readingMultiline === "description") description = multilineValue.trim();
        else if (readingMultiline === "name") name = multilineValue.trim();
        readingMultiline = "";
        multilineValue = "";
      }
      const nameMatch = line.match(/^name:\s*["']?(.+?)["']?\s*$/);
      if (nameMatch) {
        name = nameMatch[1];
        continue;
      }
      const descMatch = line.match(/^description:\s*(.+)$/);
      if (descMatch) {
        const val = descMatch[1].trim().replace(/^["']|["']$/g, "");
        if (/^[>|]-?$/.test(val)) {
          readingMultiline = "description";
          multilineValue = "";
        } else {
          description = val;
        }
        continue;
      }
      const invMatch = line.match(/^user-invocable:\s*(.+)$/);
      if (invMatch) {
        userInvocable = invMatch[1].trim() !== "false";
      }
    }
    return { name, description, userInvocable };
  } catch {
    return null;
  }
}
function deriveNameFromPath(filePath) {
  const base = (0, import_path27.basename)(filePath);
  if (base === "SKILL.md") {
    return (0, import_path27.basename)((0, import_path27.dirname)(filePath));
  }
  return base.replace(/\.md$/, "");
}
function sanitizeCommand(name) {
  return name.toLowerCase().replace(/-/g, "_").replace(/[^a-z0-9_]/g, "").slice(0, 32);
}

// src/telegram/media.ts
var fs2 = __toESM(require("fs"));
var path2 = __toESM(require("path"));

// src/telegram/transcribe.ts
var import_child_process2 = require("child_process");
var fs = __toESM(require("fs"));
var os = __toESM(require("os"));
var path = __toESM(require("path"));
var DEFAULT_TIMEOUT_MS = 6e4;
function resolveModelPath() {
  if (process.env.CTX_WHISPER_MODEL) return process.env.CTX_WHISPER_MODEL;
  return path.join(os.homedir(), ".cortextos", "models", "ggml-tiny.en.bin");
}
function resolveBin(envVar, fallback) {
  return process.env[envVar] || fallback;
}
function resolveLang() {
  return process.env.CTX_WHISPER_LANG || "auto";
}
async function transcribeVoice(oggPath, opts = {}) {
  if (process.env.CTX_TELEGRAM_NO_TRANSCRIBE === "1") return null;
  if (!oggPath || !fs.existsSync(oggPath)) return null;
  const log2 = opts.log || (() => {
  });
  const modelPath = opts.modelPath || resolveModelPath();
  const ffmpegBin = resolveBin("CTX_FFMPEG_BIN", "ffmpeg");
  const whisperBin = resolveBin("CTX_WHISPER_BIN", "whisper-cli");
  const lang = resolveLang();
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  if (!fs.existsSync(modelPath)) {
    log2(`[transcribe] model not found at ${modelPath} \u2014 skipping; run scripts/install-whisper-model.sh to enable transcription`);
    return null;
  }
  const wavPath = oggPath.replace(/\.ogg$/i, ".wav");
  const ffmpegOk = await runProcess(
    ffmpegBin,
    ["-y", "-i", oggPath, "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", wavPath],
    timeoutMs
  );
  if (!ffmpegOk.ok) {
    log2(`[transcribe] ffmpeg failed (${ffmpegOk.reason}) \u2014 skipping`);
    return null;
  }
  try {
    const whisper = await runProcess(
      whisperBin,
      ["-m", modelPath, "-f", wavPath, "-l", lang, "-nt", "-np"],
      timeoutMs,
      true
    );
    if (!whisper.ok) {
      log2(`[transcribe] whisper-cli failed (${whisper.reason}) \u2014 skipping`);
      return null;
    }
    const text = (whisper.stdout || "").trim();
    if (!text) {
      log2("[transcribe] whisper-cli produced empty output \u2014 skipping");
      return null;
    }
    return text;
  } finally {
    if (fs.existsSync(wavPath)) {
      try {
        fs.unlinkSync(wavPath);
      } catch {
      }
    }
  }
}
function runProcess(bin, args, timeoutMs, capture = false) {
  return new Promise((resolve) => {
    let stdout = "";
    let timer = null;
    let settled = false;
    const settle = (r) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      resolve(r);
    };
    let proc;
    try {
      proc = (0, import_child_process2.spawn)(bin, args, {
        stdio: ["ignore", capture ? "pipe" : "ignore", "ignore"]
      });
    } catch (err) {
      return settle({ ok: false, reason: `spawn-error: ${err.message}` });
    }
    if (capture && proc.stdout) {
      proc.stdout.on("data", (chunk) => {
        stdout += chunk.toString("utf8");
      });
    }
    proc.on("error", (err) => settle({ ok: false, reason: `error: ${err.message}` }));
    proc.on("close", (code) => {
      if (code === 0) return settle({ ok: true, stdout });
      settle({ ok: false, reason: `exit-${code}`, stdout });
    });
    timer = setTimeout(() => {
      try {
        proc.kill("SIGKILL");
      } catch {
      }
      settle({ ok: false, reason: "timeout" });
    }, timeoutMs);
  });
}

// src/telegram/media.ts
function sanitizeFilename(name) {
  if (!name) return "unnamed_file";
  let sanitized = path2.basename(name);
  sanitized = sanitized.replace(/[^a-zA-Z0-9._-]/g, "");
  if (!sanitized) return "unnamed_file";
  return sanitized.slice(0, 200);
}
function formatDate(unixTs) {
  const d = new Date(unixTs * 1e3);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}
async function processMediaMessage(msg, api, downloadDir) {
  const chatId = msg.chat.id;
  const from = msg.from?.first_name || "Unknown";
  const date = msg.date || Math.floor(Date.now() / 1e3);
  const caption = msg.caption || "";
  ensureDir(downloadDir);
  if (msg.photo && msg.photo.length > 0) {
    const largest = msg.photo[msg.photo.length - 1];
    const fileResponse = await api.getFile(largest.file_id);
    const filePath = fileResponse?.result?.file_path;
    if (!filePath) return null;
    const baseName = path2.basename(filePath);
    const nameWithoutExt = baseName.replace(/\.[^.]+$/, "");
    const suffix = nameWithoutExt.slice(-11);
    const dateStr = formatDate(date);
    const localFile = path2.join(downloadDir, `${dateStr}_${suffix}.jpg`);
    const data = await api.downloadFile(filePath);
    fs2.writeFileSync(localFile, data);
    return {
      type: "photo",
      chat_id: chatId,
      from,
      text: caption,
      date,
      image_path: localFile
    };
  }
  if (msg.document) {
    const fileName = sanitizeFilename(msg.document.file_name);
    const fileResponse = await api.getFile(msg.document.file_id);
    const filePath = fileResponse?.result?.file_path;
    if (!filePath) return null;
    const localFile = path2.join(downloadDir, fileName);
    const data = await api.downloadFile(filePath);
    fs2.writeFileSync(localFile, data);
    return {
      type: "document",
      chat_id: chatId,
      from,
      text: caption,
      date,
      file_path: localFile,
      file_name: fileName
    };
  }
  if (msg.audio) {
    const defaultName = `audio_${date}.ogg`;
    const fileName = msg.audio.file_name ? sanitizeFilename(msg.audio.file_name) : defaultName;
    const fileResponse = await api.getFile(msg.audio.file_id);
    const filePath = fileResponse?.result?.file_path;
    if (!filePath) return null;
    const localFile = path2.join(downloadDir, fileName);
    const data = await api.downloadFile(filePath);
    fs2.writeFileSync(localFile, data);
    return {
      type: "audio",
      chat_id: chatId,
      from,
      text: caption,
      date,
      file_path: localFile,
      file_name: fileName,
      duration: msg.audio.duration
    };
  }
  if (msg.voice) {
    const fileName = `voice_${date}.ogg`;
    const fileResponse = await api.getFile(msg.voice.file_id);
    const filePath = fileResponse?.result?.file_path;
    if (!filePath) return null;
    const localFile = path2.join(downloadDir, fileName);
    const data = await api.downloadFile(filePath);
    fs2.writeFileSync(localFile, data);
    const transcript = await transcribeVoice(localFile);
    return {
      type: "voice",
      chat_id: chatId,
      from,
      text: "",
      date,
      file_path: localFile,
      duration: msg.voice.duration,
      transcript: transcript || void 0
    };
  }
  if (msg.video) {
    const defaultName = `video_${date}.mp4`;
    const fileName = msg.video.file_name ? sanitizeFilename(msg.video.file_name) : defaultName;
    const fileResponse = await api.getFile(msg.video.file_id);
    const filePath = fileResponse?.result?.file_path;
    if (!filePath) return null;
    const localFile = path2.join(downloadDir, fileName);
    const data = await api.downloadFile(filePath);
    fs2.writeFileSync(localFile, data);
    return {
      type: "video",
      chat_id: chatId,
      from,
      text: caption,
      date,
      file_path: localFile,
      file_name: fileName,
      duration: msg.video.duration
    };
  }
  if (msg.video_note) {
    const fileName = `videonote_${date}.mp4`;
    const fileResponse = await api.getFile(msg.video_note.file_id);
    const filePath = fileResponse?.result?.file_path;
    if (!filePath) return null;
    const localFile = path2.join(downloadDir, fileName);
    const data = await api.downloadFile(filePath);
    fs2.writeFileSync(localFile, data);
    return {
      type: "video_note",
      chat_id: chatId,
      from,
      text: "",
      date,
      file_path: localFile,
      duration: msg.video_note.duration
    };
  }
  return null;
}

// src/daemon/agent-manager.ts
var AgentManager = class {
  agents = /* @__PURE__ */ new Map();
  workers = /* @__PURE__ */ new Map();
  /** Daemon-level cron scheduler registry: one CronScheduler per enabled agent. */
  cronSchedulers = /* @__PURE__ */ new Map();
  // Tracks agents that received a start request while still stopping.
  // stopAgent() honors these after cleanup completes so restart-all is race-free.
  pendingRestarts = /* @__PURE__ */ new Set();
  instanceId;
  ctxRoot;
  frameworkRoot;
  org;
  // Set true at construction time if any agent in state/ has a stale
  // .daemon-crashed marker, meaning the previous daemon process died
  // abruptly. Used by startAgent() to downgrade the BUG-011 regression
  // alarm to an info log in the post-crash overlap case (PR #11 only
  // closed the in-flight stop/start race; crash-restart can legitimately
  // see overlapping registry state). Cleared after discoverAndStart()
  // finishes so the next clean restart starts from a known-good baseline.
  daemonJustCrashed = false;
  // Cap-park (Problem A) coordination. The oauth-watchdog writes state/oauth/cap-mode
  // (`both-capped` | `ok`). While BOTH OAuth subs are capped, any agent that calls
  // Claude retry-exhausts into an alive-but-frozen wedge. This monitor PARKS flatlined
  // agents (zero live session, daemon-alive, status='parked') and RESUMES them when
  // the watchdog's recovery probe clears the cap. Distinct from crash recovery.
  capMonitorTimer = null;
  capPrevMode = "ok";
  constructor(instanceId, ctxRoot, frameworkRoot, org) {
    this.instanceId = instanceId;
    this.ctxRoot = ctxRoot;
    this.frameworkRoot = frameworkRoot;
    this.org = org;
    this.daemonJustCrashed = this.detectDaemonCrashMarkers();
    if (this.daemonJustCrashed) {
      console.log("[agent-manager] Detected .daemon-crashed marker(s) \u2014 previous daemon exited abnormally. Will quiet BUG-011 alarm for this startup cycle.");
    }
  }
  /**
   * Scan state/<agent>/.daemon-crashed markers (written by daemon/index.ts:handleFatal).
   * Presence means the previous daemon process died via uncaughtException
   * or process.kill rather than a clean shutdown.
   */
  detectDaemonCrashMarkers() {
    const stateBase = (0, import_path28.join)(this.ctxRoot, "state");
    if (!(0, import_fs26.existsSync)(stateBase)) return false;
    try {
      const dirs = (0, import_fs26.readdirSync)(stateBase, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
      return dirs.some((name) => (0, import_fs26.existsSync)((0, import_path28.join)(stateBase, name, ".daemon-crashed")));
    } catch {
      return false;
    }
  }
  /**
   * Delete .daemon-crashed markers after a successful discoverAndStart pass
   * AND clear the daemonJustCrashed flag. Once the initial post-crash
   * discovery has finished, any further startAgent calls — IPC-triggered
   * agent enables, dashboard restarts, manual restartAgent — represent
   * normal operation, not post-crash overlap. They should fire the real
   * BUG-011 alarm, not the quieted variant.
   *
   * Called once per daemon startup at the end of discoverAndStart().
   * Idempotent — if no markers exist, this is a no-op. Wrapped in
   * best-effort try/catch so a missing dir or permission error never
   * blocks daemon startup.
   */
  clearDaemonCrashMarkers() {
    if (!this.daemonJustCrashed) return;
    const stateBase = (0, import_path28.join)(this.ctxRoot, "state");
    if ((0, import_fs26.existsSync)(stateBase)) {
      try {
        const dirs = (0, import_fs26.readdirSync)(stateBase, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
        for (const name of dirs) {
          try {
            const marker = (0, import_path28.join)(stateBase, name, ".daemon-crashed");
            if ((0, import_fs26.existsSync)(marker)) (0, import_fs26.unlinkSync)(marker);
          } catch {
          }
        }
      } catch {
      }
    }
    this.daemonJustCrashed = false;
  }
  /**
   * Discover and start all enabled agents.
   */
  async discoverAndStart() {
    const agentDirs = this.discoverAgents();
    const instanceEnabled = this.readInstanceEnableList();
    for (const { name, dir, org, config } of agentDirs) {
      if (config.enabled === false) {
        console.log(`[agent-manager] Skipping disabled agent: ${name} (per-agent config.json)`);
        continue;
      }
      const entry = instanceEnabled[name];
      if (entry && entry.enabled === false) {
        console.log(`[agent-manager] Skipping disabled agent: ${name} (enabled-agents.json)`);
        continue;
      }
      await this.startAgent(name, dir, config, org);
    }
    this.clearDaemonCrashMarkers();
    this.startCapMonitor();
  }
  /**
   * Read the global cap-mode flag written by the oauth-watchdog. TRI-STATE:
   *   'both-capped' — both subs capped (park flatlined agents)
   *   'ok'          — EXPLICITLY written ok (a sub recovered; safe to resume)
   *   'unknown'     — missing / malformed / unreadable
   *
   * The tri-state matters for the RESUME decision: a transient flag glitch must
   * NOT collapse to 'ok' and spuriously resume parked agents back into a still-
   * capped sub (re-wedge). On 'unknown' the monitor makes NO state change — neither
   * park nor resume — so a glitch is a true no-op and the next watchdog write
   * re-asserts the real state. (The crash-path park reader isCapModeBothCapped()
   * stays binary fail-open: a crash during a glitch just respawns and the detector
   * re-parks — the lesser-harm side. Routing != safety verdict.)
   */
  readCapMode() {
    try {
      const p = (0, import_path28.join)(this.ctxRoot, "state", "oauth", "cap-mode");
      if (!(0, import_fs26.existsSync)(p)) return "unknown";
      const c = (0, import_fs26.readFileSync)(p, "utf-8").trim();
      if (c === "both-capped") return "both-capped";
      if (c === "ok") return "ok";
      return "unknown";
    } catch {
      return "unknown";
    }
  }
  /**
   * Poll cap-mode on a fixed cadence. While both-capped, park flatlined agents;
   * on the both-capped -> ok recovery edge, resume every parked agent.
   * 30s cadence is cheap (one file read + a stat per agent) and parks a wedge promptly.
   */
  startCapMonitor() {
    if (this.capMonitorTimer) return;
    const scanMs = Number(process.env.CAP_PARK_SCAN_MS || 3e4);
    this.capMonitorTimer = setInterval(() => {
      this.runCapScan().catch((err) => console.error("[agent-manager] cap-scan error:", err));
    }, scanMs);
    if (typeof this.capMonitorTimer.unref === "function") this.capMonitorTimer.unref();
  }
  stopCapMonitor() {
    if (this.capMonitorTimer) {
      clearInterval(this.capMonitorTimer);
      this.capMonitorTimer = null;
    }
  }
  /**
   * One cap-park scan. Detection keys on last-OUTBOUND age (the heartbeat-excluded
   * `.last-outbound` marker), NOT heartbeat freshness — a retry-exhausted session
   * keeps its heartbeat/glyph ticking but stops producing outbound. An agent with
   * no marker yet is judged flatlined only once its uptime exceeds the threshold
   * (so a freshly-booted, actively-working agent is not parked prematurely).
   *
   * ponytail: STALE_MS=5min is a heuristic ceiling — longer than a heavy single
   * Claude turn, far shorter than an indefinite wedge. Tune via CAP_PARK_STALE_MS.
   */
  async runCapScan() {
    const mode = this.readCapMode();
    const STALE_MS = Number(process.env.CAP_PARK_STALE_MS || 5 * 60 * 1e3);
    if (mode === "unknown") return;
    if (mode === "both-capped") {
      for (const [name, entry] of this.agents) {
        const status = entry.process.getStatus();
        if (status.status !== "running" && status.status !== "starting") continue;
        const age = lastOutboundAgeMs(this.ctxRoot, name);
        const uptimeMs = (status.uptime ?? 0) * 1e3;
        const flatlined = age !== null ? age > STALE_MS : uptimeMs > STALE_MS;
        if (flatlined) {
          const ageLabel = age === null ? "none" : `${Math.round(age / 1e3)}s`;
          await entry.process.parkForCap(`both-capped + flatlined last-outbound (age=${ageLabel})`).catch((err) => console.error(`[${name}] parkForCap error:`, err));
        }
      }
    } else if (this.capPrevMode === "both-capped") {
      for (const [name, entry] of this.agents) {
        if (entry.process.isParked()) {
          await entry.process.resumeFromPark().catch((err) => console.error(`[${name}] resumeFromPark error:`, err));
        }
      }
    }
    this.capPrevMode = mode;
  }
  /**
   * Read the instance-level enabled-agents.json registry.
   * Returns an empty object if the file is missing or unreadable —
   * agents not present in the file default to enabled, matching the existing
   * default-on behavior of `discoverAndStart`.
   */
  readInstanceEnableList() {
    const enabledFile = (0, import_path28.join)(this.ctxRoot, "config", "enabled-agents.json");
    if (!(0, import_fs26.existsSync)(enabledFile)) return {};
    try {
      return JSON.parse((0, import_fs26.readFileSync)(enabledFile, "utf-8"));
    } catch {
      return {};
    }
  }
  /**
   * BUG-043 fix: resolve the canonical org for a given agent without
   * defaulting to the daemon's startup `this.org`.
   *
   * Resolution order:
   *   1. Explicit `org` argument (e.g. from `discoverAgents()` which knows
   *      which org a dir lives under)
   *   2. `enabled-agents.json[name].org` — set by `cortextos enable`/`add-agent`
   *   3. Filesystem scan: walk `frameworkRoot/orgs/*` looking for a dir
   *      named `name` — handles legacy enabled-agents.json entries that
   *      were written before the `org` field was added
   *   4. Legacy fallback: `this.org` (preserves single-org install behavior)
   *
   * Before this fix, all six `this.org` sites in `agent-manager.ts` would
   * short-circuit to the daemon's startup `CTX_ORG`, which silently broke
   * multi-org installs — agents in `lifeos` or `cointally` were invisible
   * to a daemon started with `CTX_ORG=testorg`.
   */
  resolveAgentOrg(name, explicitOrg) {
    if (explicitOrg) return explicitOrg;
    const enabledAgents = this.readInstanceEnableList();
    const entry = enabledAgents[name];
    if (entry?.org) return entry.org;
    const orgsBase = (0, import_path28.join)(this.frameworkRoot, "orgs");
    if ((0, import_fs26.existsSync)(orgsBase)) {
      try {
        const orgs = (0, import_fs26.readdirSync)(orgsBase, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
        for (const org of orgs) {
          if ((0, import_fs26.existsSync)((0, import_path28.join)(orgsBase, org, "agents", name))) {
            return org;
          }
        }
      } catch {
      }
    }
    return this.org;
  }
  /**
   * Start a specific agent.
   *
   * BUG-043 fix: accepts an optional `org` parameter and uses
   * `resolveAgentOrg()` to find the correct org for path/env lookups
   * instead of falling back to `this.org`. This makes the daemon
   * multi-org aware — an install with lifeos + cointally + testorg will
   * spawn each agent in its correct org dir regardless of what
   * `CTX_ORG` the daemon was started with.
   */
  /**
   * Synchronously classify a start/stop/restart request before dispatch.
   *
   * Lets the IPC handler distinguish DEDUPED (agent already in registry, so
   * a start is collapsing against an in-flight identical op — or a stop /
   * restart of an agent that was just removed) from NOT_FOUND (agent never
   * existed in the registry). The dedup logic in startAgent / stopAgent /
   * restartAgent is unchanged — this read-only check exists purely to give
   * the IPC layer enough info to set IPCResponse.code. See issue #346.
   */
  inspectAgentOp(op, name) {
    const inRegistry = this.agents.has(name);
    if (op === "start") {
      if (inRegistry) {
        return { ok: false, code: "DEDUPED", message: `start request for "${name}" deduped \u2014 agent already in registry (in-flight start or already running)` };
      }
      return { ok: true };
    }
    if (!inRegistry) {
      return { ok: false, code: "NOT_FOUND", message: `agent "${name}" not in registry \u2014 cannot ${op}` };
    }
    return { ok: true };
  }
  async startAgent(name, agentDir, config, org) {
    if (this.agents.has(name)) {
      if (this.daemonJustCrashed) {
        console.log(`[agent-manager] ${name} already in registry (post-crash discovery overlap, expected). Queueing restart.`);
      } else {
        console.warn(`[agent-manager] BUG-011 REGRESSION CHECK: ${name} still in registry during startAgent \u2014 pendingRestarts queueing engaged. This should not happen with PR #11 in place.`);
      }
      this.pendingRestarts.add(name);
      return;
    }
    const resolvedOrg = this.resolveAgentOrg(name, org);
    if (!agentDir || !(0, import_fs26.existsSync)(agentDir)) {
      const discovered = (0, import_path28.join)(this.frameworkRoot, "orgs", resolvedOrg, "agents", name);
      if ((0, import_fs26.existsSync)(discovered)) {
        agentDir = discovered;
      } else {
        console.error(`[agent-manager] Agent directory not found for ${name}: tried ${discovered}`);
        return;
      }
    }
    if (!config) {
      config = this.loadAgentConfig(agentDir);
    }
    const env = {
      instanceId: this.instanceId,
      ctxRoot: this.ctxRoot,
      frameworkRoot: this.frameworkRoot,
      agentName: name,
      agentDir,
      org: resolvedOrg,
      projectRoot: this.frameworkRoot
    };
    const paths = resolvePaths(name, this.instanceId, resolvedOrg);
    const log2 = (msg) => {
      console.log(`[${name}] ${msg}`);
    };
    const agentEnvFile = (0, import_path28.join)(agentDir, ".env");
    let telegramApi;
    let chatId;
    let allowedUserId;
    let botToken;
    if ((0, import_fs26.existsSync)(agentEnvFile)) {
      const envContent = stripBom((0, import_fs26.readFileSync)(agentEnvFile, "utf-8"));
      const botTokenMatch = envContent.match(/^BOT_TOKEN=(.+)$/m);
      const chatIdMatch = envContent.match(/^CHAT_ID=(.+)$/m);
      const allowedUserMatch = envContent.match(/^ALLOWED_USER=(.+)$/m);
      botToken = botTokenMatch?.[1]?.trim();
      chatId = chatIdMatch?.[1]?.trim();
      allowedUserId = allowedUserMatch?.[1]?.trim() || void 0;
      if (botToken && !/^\d+:[A-Za-z0-9_-]+$/.test(botToken)) {
        log2(`WARNING: BOT_TOKEN format invalid (expected: 123456:ABC...). Telegram will not start.`);
        botToken = void 0;
      }
      if (allowedUserId) {
        const ids = allowedUserId.split(",").map((s) => s.trim()).filter(Boolean);
        if (ids.length === 0 || !ids.every((id) => /^\d+$/.test(id))) {
          log2(`SECURITY: ALLOWED_USER must be a comma-separated list of numeric Telegram user IDs (e.g. 123456789,987654321). Refusing to enable Telegram. Fix the .env file.`);
          allowedUserId = void 0;
        } else {
          allowedUserId = ids.join(",");
        }
      }
      if (botToken && !allowedUserId) {
        log2(`SECURITY: BOT_TOKEN is set but ALLOWED_USER is missing. Refusing to enable Telegram. Set ALLOWED_USER to your numeric Telegram user ID in .env, or remove BOT_TOKEN to start the agent without Telegram.`);
        if (chatId) {
          const alertApi = new TelegramAPI(botToken);
          alertApi.sendMessage(
            chatId,
            `\u26A0\uFE0F WATCHDOG: ${name} has BOT_TOKEN but ALLOWED_USER is missing or malformed in .env. Telegram is DISABLED for this agent. Fix ALLOWED_USER and restart.`
          ).catch(() => {
          });
        }
        botToken = void 0;
      }
      if (botToken && chatId) {
        telegramApi = new TelegramAPI(botToken);
        log2(`Telegram configured (chat_id: ****${String(chatId).slice(-4)}, allowed_user: enabled)`);
      }
    }
    const agentProcess = new AgentProcess(name, env, config, log2);
    if (telegramApi && chatId) {
      agentProcess.setTelegramHandle(telegramApi, chatId);
    }
    const checker = new FastChecker(agentProcess, paths, this.frameworkRoot, {
      log: log2,
      telegramApi,
      chatId,
      // FastChecker only needs the first ID for its single-recipient typing
      // indicator / quick-checks. Multi-user is enforced by the gates above.
      allowedUserId: allowedUserId ? parseInt(allowedUserId.split(",")[0].trim(), 10) : void 0
    });
    if (telegramApi && chatId) {
      const tgApi = telegramApi;
      const tgChatId = chatId;
      let prevStatus = null;
      agentProcess.onStatusChanged((status) => {
        if (status.status === "crashed") {
          const crashNum = status.crashCount ?? "?";
          tgApi.sendMessage(tgChatId, `Agent ${name} crashed (crash #${crashNum}) \u2014 auto-restarting`).catch(() => {
          });
        } else if (status.status === "halted") {
          tgApi.sendMessage(tgChatId, `Agent ${name} HALTED \u2014 exceeded crash limit. Restart manually with: cortextos start ${name}`).catch(() => {
          });
        } else if (status.status === "parked") {
          tgApi.sendMessage(tgChatId, `Agent ${name} PARKED \u2014 both Claude subscriptions are rate-limited. Holding alive (no live session) to avoid a wedge; will auto-resume when a sub recovers.`).catch(() => {
          });
        } else if (status.status === "running" && (prevStatus === "crashed" || prevStatus === "parked")) {
          const how = prevStatus === "parked" ? "resumed after the cap cleared" : "recovered";
          tgApi.sendMessage(tgChatId, `Agent ${name} ${how} and is back online`).catch(() => {
          });
        }
        prevStatus = status.status;
      });
    }
    this.agents.set(name, { process: agentProcess, checker });
    await agentProcess.start();
    const configJsonPath = (0, import_path28.join)(agentDir, "config.json");
    migrateCronsForAgent(name, configJsonPath, this.ctxRoot, {
      log: (msg) => log2(`[migration] ${msg}`)
    });
    this.startAgentCronScheduler(name);
    checker.start().catch((err) => {
      console.error(`[${name}] Fast checker error:`, err);
    });
    if (telegramApi && botToken) {
      const scanDirs = [agentDir, this.frameworkRoot].filter(Boolean);
      const commands = collectTelegramCommands(scanDirs);
      registerTelegramCommands(botToken, commands).then((result) => {
        if (result.status === "ok") {
          log2(`Telegram commands registered (${result.count} commands)`);
        }
      }).catch(() => {
      });
    }
    if (telegramApi && chatId && config.telegram_polling !== false) {
      const stateDir = (0, import_path28.join)(this.ctxRoot, "state", name);
      const poller = new TelegramPoller(telegramApi, stateDir);
      const REJECT_ALERT_THRESHOLD = 3;
      const REJECT_ALERT_COOLDOWN_MS = 30 * 60 * 1e3;
      poller.onMessage((msg) => {
        if (allowedUserId) {
          const allowedIds = allowedUserId.split(",").map((s) => parseInt(s.trim(), 10));
          const fromId = msg.from?.id;
          if (typeof fromId !== "number" || !allowedIds.includes(fromId)) {
            const rejectedFrom = msg.from?.first_name || msg.from?.username || "unknown";
            log2(`Ignoring message from unauthorized user (allowed_user gate): from=${fromId} (${rejectedFrom})`);
            const entry2 = this.agents.get(name);
            if (entry2) {
              entry2.telegramRejectCount = (entry2.telegramRejectCount ?? 0) + 1;
              if (entry2.telegramRejectCount >= REJECT_ALERT_THRESHOLD) {
                const now = Date.now();
                const lastAlert = entry2.telegramLastRejectAlertAt ?? 0;
                if (now - lastAlert > REJECT_ALERT_COOLDOWN_MS) {
                  entry2.telegramLastRejectAlertAt = now;
                  const alertText = `\u26A0\uFE0F WATCHDOG: ${name} rejected ${entry2.telegramRejectCount} consecutive Telegram messages (ALLOWED_USER gate). Last from_id: ${fromId ?? "unknown"}. Verify ALLOWED_USER in .env matches expected users, or this may be unsolicited contact.`;
                  log2(alertText);
                  if (telegramApi && chatId) {
                    telegramApi.sendMessage(chatId, alertText).catch(() => {
                    });
                  }
                }
              }
            }
            return;
          }
        }
        const agentEntry = this.agents.get(name);
        if (agentEntry) agentEntry.telegramRejectCount = 0;
        const from = stripControlChars(msg.from?.first_name || msg.from?.username || "Unknown");
        const msgChatId = msg.chat?.id;
        const effectiveChatId = msgChatId ?? chatId ?? "";
        const stateDir2 = (0, import_path28.join)(this.ctxRoot, "state", name);
        recordInboundTelegram(paths, this.ctxRoot, name, resolvedOrg, from, msg, log2);
        const isMedia = !!(msg.photo || msg.document || msg.voice || msg.audio || msg.video || msg.video_note);
        if (isMedia && telegramApi) {
          const downloadDir = (0, import_path28.join)(agentDir, "telegram-images");
          processMediaMessage(msg, telegramApi, downloadDir).then((media) => {
            if (!media) {
              log2("Media processing returned null - falling back to text format");
              const text2 = stripControlChars(msg.caption || "");
              const formatted3 = FastChecker.formatTelegramTextMessage(from, effectiveChatId, text2, this.frameworkRoot);
              if (!checker.isDuplicate(formatted3)) checker.queueTelegramMessage(formatted3);
              return;
            }
            const launchDir = config?.working_directory || agentDir;
            const toRel = (p) => p ? (0, import_path28.relative)(launchDir, p) : "";
            const relImagePath = toRel(media.image_path);
            const relFilePath = toRel(media.file_path);
            log2(`[DEBUG] media.type=${media.type} image_path=${JSON.stringify(relImagePath)} file_path=${JSON.stringify(relFilePath)}`);
            let formatted2;
            if (media.type === "photo") {
              formatted2 = FastChecker.formatTelegramPhotoMessage(from, effectiveChatId, media.text, relImagePath);
            } else if (media.type === "document") {
              formatted2 = FastChecker.formatTelegramDocumentMessage(from, effectiveChatId, media.text, relFilePath, media.file_name);
            } else if (media.type === "voice" || media.type === "audio") {
              formatted2 = FastChecker.formatTelegramVoiceMessage(from, effectiveChatId, relFilePath, media.duration, media.transcript);
            } else {
              formatted2 = FastChecker.formatTelegramVideoMessage(from, effectiveChatId, media.text, relFilePath, media.file_name || "", media.duration);
            }
            if (checker.isDuplicate(formatted2)) {
              log2("Duplicate Telegram media message suppressed");
              return;
            }
            log2(`Media message received: type=${media.type}, path=${media.image_path || media.file_path}`);
            checker.queueTelegramMessage(formatted2);
          }).catch((err) => {
            log2(`Media processing error: ${err} - falling back to text format`);
            const text2 = stripControlChars(msg.caption || "");
            const formatted2 = FastChecker.formatTelegramTextMessage(from, effectiveChatId, text2, this.frameworkRoot);
            if (!checker.isDuplicate(formatted2)) checker.queueTelegramMessage(formatted2);
          });
          return;
        }
        const text = stripControlChars(msg.text || "");
        const lastSent = FastChecker.readLastSent(stateDir2, effectiveChatId);
        const replyToText = buildReplyContext(msg.reply_to_message);
        const recentHistory = buildRecentHistory(this.ctxRoot, name, effectiveChatId, 6) ?? void 0;
        const formatted = FastChecker.formatTelegramTextMessage(
          from,
          effectiveChatId,
          text,
          this.frameworkRoot,
          replyToText,
          lastSent ?? void 0,
          recentHistory
        );
        if (checker.isDuplicate(formatted)) {
          log2("Duplicate Telegram message suppressed");
          return;
        }
        checker.queueTelegramMessage(formatted);
      });
      poller.onCallback((query) => {
        checker.handleCallback(query).catch((err) => {
          log2(`Callback handling error: ${err}`);
        });
      });
      poller.onReaction((reaction) => {
        if (allowedUserId) {
          const allowedIds = allowedUserId.split(",").map((s) => parseInt(s.trim(), 10));
          const fromId = reaction.user?.id;
          if (typeof fromId !== "number" || !allowedIds.includes(fromId)) {
            log2(`Ignoring reaction from unauthorized user (allowed_user gate): from=${fromId}`);
            const entry2 = this.agents.get(name);
            if (entry2) {
              entry2.telegramRejectCount = (entry2.telegramRejectCount ?? 0) + 1;
              if (entry2.telegramRejectCount >= REJECT_ALERT_THRESHOLD) {
                const now = Date.now();
                const lastAlert = entry2.telegramLastRejectAlertAt ?? 0;
                if (now - lastAlert > REJECT_ALERT_COOLDOWN_MS) {
                  entry2.telegramLastRejectAlertAt = now;
                  const alertText = `\u26A0\uFE0F WATCHDOG: ${name} rejected ${entry2.telegramRejectCount} consecutive Telegram interactions (ALLOWED_USER gate). Verify ALLOWED_USER in .env matches expected users, or this may be unsolicited contact.`;
                  log2(alertText);
                  if (telegramApi && chatId) {
                    telegramApi.sendMessage(chatId, alertText).catch(() => {
                    });
                  }
                }
              }
            }
            return;
          }
        }
        const agentEntry = this.agents.get(name);
        if (agentEntry) agentEntry.telegramRejectCount = 0;
        const from = stripControlChars(reaction.user?.first_name || reaction.user?.username || "Unknown");
        const reactionChatId = reaction.chat?.id ?? chatId ?? "";
        const formatted = FastChecker.formatTelegramReaction(
          from,
          reactionChatId,
          reaction.message_id,
          reaction.old_reaction ?? [],
          reaction.new_reaction ?? []
        );
        if (checker.isDuplicate(formatted)) {
          log2("Duplicate Telegram reaction suppressed");
          return;
        }
        checker.queueTelegramMessage(formatted);
      });
      const startPrimaryPollerWithRestart = async () => {
        const MAX_CONSECUTIVE_CONFLICT_MS = 5 * 60 * 1e3;
        const LONG_RUN_RESET_MS = 6e4;
        let consecutiveConflictStart = null;
        while (true) {
          if (!this.agents.has(name)) return;
          const runStart = Date.now();
          try {
            await poller.start();
          } catch (err) {
            log2(`Telegram poller threw (will not restart): ${err}`);
            return;
          }
          const runDuration = Date.now() - runStart;
          if (poller.lastExitReason === "stopped-externally") return;
          if (!this.agents.has(name)) return;
          if (runDuration > LONG_RUN_RESET_MS) consecutiveConflictStart = null;
          if (consecutiveConflictStart === null) consecutiveConflictStart = Date.now();
          if (Date.now() - consecutiveConflictStart > MAX_CONSECUTIVE_CONFLICT_MS) {
            log2(`Telegram poller for ${name} could not clear Conflict within 5min of consecutive failures \u2014 giving up. Inspect for duplicate bot instance.`);
            return;
          }
          log2(`Telegram poller for ${name} exited (${poller.lastExitReason}). Sleeping 30s then restarting to retake getUpdates lock.`);
          await new Promise((r) => setTimeout(r, 3e4));
        }
      };
      startPrimaryPollerWithRestart().catch((err) => {
        log2(`Telegram poller wrapper crashed: ${err}`);
        if (telegramApi && chatId) {
          telegramApi.sendMessage(
            String(chatId),
            `${name}: Telegram poller wrapper crashed. Inbound messages may be dropped until restart. Check daemon log.`
          ).catch(() => {
          });
        }
      });
      const entry = this.agents.get(name);
      if (entry) entry.poller = poller;
      log2("Telegram poller started (with Conflict-restart wrapper)");
      await this.maybeStartActivityChannelPoller(name, org, agentDir, log2);
    }
  }
  /**
   * If this agent is the org's orchestrator AND the org has an
   * activity-channel.env configured, start a second TelegramPoller bound
   * to ACTIVITY_BOT_TOKEN. Callbacks route to fast-checker's
   * handleActivityCallback. Safe no-op in every other case — if the
   * context.json is missing/corrupt, the orchestrator field is empty,
   * this agent is not the orchestrator, or the activity-channel.env
   * is absent/unreadable/missing credentials, this method returns
   * without starting anything.
   */
  async maybeStartActivityChannelPoller(name, org, agentDir, log2) {
    if (!org) return;
    const orgDir = (0, import_path28.join)(this.frameworkRoot, "orgs", org);
    let orchestratorName;
    try {
      const contextJson = stripBom((0, import_fs26.readFileSync)((0, import_path28.join)(orgDir, "context.json"), "utf-8"));
      orchestratorName = JSON.parse(contextJson).orchestrator;
    } catch {
      return;
    }
    if (!orchestratorName || orchestratorName !== name) return;
    const activityEnvPath = (0, import_path28.join)(orgDir, "activity-channel.env");
    let activityBotToken;
    let activityChatId;
    try {
      const content = stripBom((0, import_fs26.readFileSync)(activityEnvPath, "utf-8"));
      for (const line of content.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eqIdx = trimmed.indexOf("=");
        if (eqIdx <= 0) continue;
        const key = trimmed.slice(0, eqIdx).trim();
        const value = trimmed.slice(eqIdx + 1).trim();
        if (key === "ACTIVITY_BOT_TOKEN") activityBotToken = value;
        if (key === "ACTIVITY_CHAT_ID") activityChatId = value;
      }
    } catch {
      return;
    }
    if (!activityBotToken || !activityChatId) {
      log2("Activity-channel env present but missing BOT_TOKEN or CHAT_ID \u2014 skipping poller");
      return;
    }
    const activityApi = new TelegramAPI(activityBotToken);
    const stateDir = (0, import_path28.join)(this.ctxRoot, "state", name);
    const activityPoller = new TelegramPoller(activityApi, stateDir, 1e3, "activity");
    activityPoller.onCallback((query) => {
      const entry2 = this.agents.get(name);
      if (!entry2) return;
      entry2.checker.handleActivityCallback(query, activityApi).catch((err) => {
        log2(`Activity-channel callback error: ${err}`);
      });
    });
    activityPoller.onMessage((msg) => {
      const from = stripControlChars(msg.from?.first_name || msg.from?.username || "Unknown");
      const text = stripControlChars(msg.text || msg.caption || "");
      log2(`[activity-channel inbound] from ${from}: ${text.slice(0, 120)}`);
    });
    const startActivityPollerWithRestart = async () => {
      const MAX_CONSECUTIVE_CONFLICT_MS = 5 * 60 * 1e3;
      const LONG_RUN_RESET_MS = 6e4;
      let consecutiveConflictStart = null;
      while (true) {
        if (!this.agents.has(name)) return;
        const runStart = Date.now();
        try {
          await activityPoller.start();
        } catch (err) {
          log2(`Activity-channel poller threw (will not restart): ${err}`);
          return;
        }
        const runDuration = Date.now() - runStart;
        if (activityPoller.lastExitReason === "stopped-externally") return;
        if (!this.agents.has(name)) return;
        if (runDuration > LONG_RUN_RESET_MS) consecutiveConflictStart = null;
        if (consecutiveConflictStart === null) consecutiveConflictStart = Date.now();
        if (Date.now() - consecutiveConflictStart > MAX_CONSECUTIVE_CONFLICT_MS) {
          log2(`Activity-channel poller for ${name} could not clear Conflict within 5min of consecutive failures \u2014 giving up.`);
          return;
        }
        log2(`Activity-channel poller for ${name} exited (${activityPoller.lastExitReason}). Sleeping 30s then restarting.`);
        await new Promise((r) => setTimeout(r, 3e4));
      }
    };
    startActivityPollerWithRestart().catch((err) => {
      log2(`Activity-channel poller wrapper crashed: ${err}`);
    });
    const entry = this.agents.get(name);
    if (entry) entry.activityPoller = activityPoller;
    log2(`Activity-channel poller started (chat ${activityChatId}, with Conflict-restart wrapper)`);
  }
  /**
   * Stop a specific agent.
   */
  async stopAgent(name) {
    const entry = this.agents.get(name);
    if (!entry) {
      console.log(`[agent-manager] Agent ${name} not found`);
      return;
    }
    if (entry.poller) entry.poller.stop();
    if (entry.activityPoller) entry.activityPoller.stop();
    entry.checker.stop();
    await entry.process.stop();
    this.agents.delete(name);
    const scheduler = this.cronSchedulers.get(name);
    if (scheduler) {
      scheduler.stop();
      this.cronSchedulers.delete(name);
    }
    if (this.pendingRestarts.has(name)) {
      if (this.daemonJustCrashed) {
        console.log(`[agent-manager] pendingRestarts fired for ${name} (post-crash safety net, expected). Honoring queued restart.`);
      } else {
        console.warn(`[agent-manager] BUG-011 REGRESSION CHECK: pendingRestarts fired for ${name} \u2014 race condition leaked through. Honoring queued restart as safety net.`);
      }
      this.pendingRestarts.delete(name);
      console.log(`[agent-manager] Honoring queued restart for ${name}`);
      this.startAgent(name, "").catch(
        (err) => console.error(`[agent-manager] Queued restart failed for ${name}:`, err)
      );
    }
  }
  /**
   * Restart a specific agent.
   *
   * Delegates to stopAgent + startAgent to guarantee a full teardown and
   * rebuild of every per-agent resource: AgentProcess, FastChecker, TelegramAPI,
   * TelegramPoller, crash callback, and slash-command registration. Fresh
   * credentials are re-read from {agentDir}/.env on each restart.
   *
   * agentDir is auto-discovered by startAgent() from frameworkRoot/orgs/{org}/agents/{name}.
   * Participates in the pendingRestarts race protection used by restart-all.
   */
  async restartAgent(name) {
    if (!this.agents.has(name)) {
      console.log(`[agent-manager] Agent ${name} not found \u2014 cannot restart`);
      return;
    }
    console.log(`[agent-manager] Restarting ${name}`);
    await this.stopAgent(name);
    await this.startAgent(name, "");
    console.log(`[agent-manager] Restart complete for ${name}`);
  }
  /**
   * Stop all agents.
   *
   * BUG-034 partial fix: writes a `.daemon-stop` marker file in each agent's
   * state dir BEFORE stopping it. The SessionEnd crash-alert hook
   * (src/hooks/hook-crash-alert.ts) reads this marker and reports a clean
   * `🛑 daemon shutdown` notification instead of a false `🚨 CRASH` alarm.
   * Without this, every `pm2 restart cortextos-daemon` (or `pm2 stop`)
   * generates a false crash alarm per agent — trust-destroying.
   *
   * Pattern matches src/cli/bus.ts:1283-1289 and PR #12 (BUG-036). Markers
   * are written synchronously before the async stop loop starts, so by the
   * time `pty.kill()` runs, every agent already has its marker on disk.
   */
  async stopAll() {
    this.stopCapMonitor();
    const names = [...this.agents.keys()];
    for (const name of names) {
      try {
        const stateDir = (0, import_path28.join)(this.ctxRoot, "state", name);
        (0, import_fs26.mkdirSync)(stateDir, { recursive: true });
        (0, import_fs26.writeFileSync)((0, import_path28.join)(stateDir, ".daemon-stop"), "daemon shutdown (SIGTERM)");
      } catch (err) {
        console.error(`[agent-manager] Failed to write .daemon-stop marker for ${name}: ${err}`);
      }
    }
    for (const name of names) {
      try {
        await this.stopAgent(name);
      } catch (err) {
        console.error(`[agent-manager] Error stopping ${name}:`, err);
      }
    }
  }
  /**
   * Get status of all agents.
   */
  getAllStatuses() {
    const statuses = [];
    for (const [, entry] of this.agents) {
      statuses.push(entry.process.getStatus());
    }
    return statuses;
  }
  /**
   * Get status of a specific agent.
   */
  getAgentStatus(name) {
    const entry = this.agents.get(name);
    return entry ? entry.process.getStatus() : null;
  }
  /**
   * Get the FastChecker for an agent (for Telegram message routing).
   */
  getFastChecker(name) {
    return this.agents.get(name)?.checker || null;
  }
  /**
   * Get all agent names.
   */
  getAgentNames() {
    return [...this.agents.keys()];
  }
  /**
   * Return the CronScheduler for a given agent (for testing / introspection).
   * Returns undefined if no scheduler is running for that agent.
   */
  getCronScheduler(agentName) {
    return this.cronSchedulers.get(agentName);
  }
  // --- Worker management ---
  /**
   * Spawn an ephemeral worker session for a parallelized task.
   */
  async spawnWorker(name, dir, prompt, parent, model) {
    if (this.workers.has(name)) {
      throw new Error(`Worker "${name}" is already running`);
    }
    if (this.agents.has(name)) {
      throw new Error(`"${name}" is already a registered agent name`);
    }
    const log2 = (msg) => console.log(`[worker:${name}] ${msg}`);
    const worker = new WorkerProcess(name, dir, parent, log2);
    const env = {
      instanceId: this.instanceId,
      ctxRoot: this.ctxRoot,
      frameworkRoot: this.frameworkRoot,
      agentName: name,
      agentDir: dir,
      org: this.org,
      projectRoot: this.frameworkRoot
    };
    const config = model ? { model } : {};
    this.workers.set(name, worker);
    worker.onDone((workerName) => {
      setTimeout(() => {
        if (this.workers.get(workerName)?.isFinished()) {
          this.workers.delete(workerName);
        }
      }, 3e4);
    });
    await worker.spawn(env, prompt, config);
  }
  /**
   * Terminate a running worker session.
   */
  async terminateWorker(name) {
    const worker = this.workers.get(name);
    if (!worker) {
      throw new Error(`Worker "${name}" not found`);
    }
    await worker.terminate();
    this.workers.delete(name);
  }
  /**
   * Inject text into a running worker's PTY (nudge / stuck-state recovery).
   */
  injectWorker(name, text) {
    const worker = this.workers.get(name);
    if (!worker) return false;
    return worker.inject(text);
  }
  /**
   * Inject text directly into a running agent's PTY.
   * Used by `cortextos bus test-cron-fire` to fire a cron immediately for testing.
   * Returns true if the agent is running and the inject succeeded; false otherwise.
   */
  injectAgent(agentName, text) {
    return this.injectAgentDetailed(agentName, text).ok;
  }
  /**
   * Inject text into an agent's PTY with structured outcome — issue #346.
   *
   * Returns NOT_FOUND if the agent isn't in the registry, NOT_RUNNING if
   * registered but the PTY is gone, DEDUPED on a MessageDedup hash hit. The
   * boolean-returning `injectAgent()` is preserved for callers (cron
   * scheduler, fast-checker, fire-cron) that only need pass/fail.
   */
  injectAgentDetailed(agentName, text) {
    const entry = this.agents.get(agentName);
    if (!entry) {
      return { ok: false, code: "NOT_FOUND", message: `agent "${agentName}" not in registry` };
    }
    return entry.process.injectMessageDetailed(text);
  }
  /**
   * Signal the CronScheduler for an agent to re-read crons.json.
   *
   * Called by the IPC server after a `bus add-cron` / `bus remove-cron` write so
   * the daemon-level scheduler picks up the new definition without waiting for
   * the next 30 s tick.  Returns true on a successful reload (or no-op for
   * Hermes agents, which manage their own crons natively); false if the agent
   * is not running at all.
   *
   * Iter 7 fix: previously this returned `true` for any registered agent even
   * when no scheduler existed in `cronSchedulers`, silently dropping reload
   * requests during the start-window gap between `this.agents.set(name, ...)`
   * and `startAgentCronScheduler(name)` (across the `await agentProcess.start()`
   * yield in `startAgent`). Now: for non-Hermes agents that lack a scheduler we
   * lazy-wire one so the just-written crons.json is read immediately.
   */
  reloadCrons(agentName) {
    const scheduler = this.cronSchedulers.get(agentName);
    if (scheduler) {
      scheduler.reload();
      console.log(`[agent-manager] Cron scheduler reloaded for ${agentName}`);
      return true;
    }
    const entry = this.agents.get(agentName);
    if (!entry) return false;
    if (entry.process["config"]?.runtime === "hermes") {
      return true;
    }
    this.startAgentCronScheduler(agentName);
    console.log(`[agent-manager] Cron scheduler lazy-created for ${agentName} (start-window reload)`);
    return this.cronSchedulers.has(agentName);
  }
  /**
   * Wire a daemon-level CronScheduler for the named agent.
   *
   * The scheduler reads `crons.json` (via `readCrons()`), computes fire times,
   * and on each tick injects the cron's prompt text directly into the agent PTY
   * via `injectAgent()`.  The fire callback builds the same injected text that
   * a Claude-Code `CronCreate` callback would emit so the agent's session sees
   * a normal-looking cron-fire message and handles it with existing skill code.
   *
   * Hermes agents manage their own cron system natively — skip them here.
   * If crons.json is absent or empty the scheduler starts but has nothing to do;
   * it will pick up new entries on the next `reloadCrons()` call.
   */
  startAgentCronScheduler(agentName) {
    if (this.cronSchedulers.has(agentName)) {
      console.log(`[agent-manager] Cron scheduler already running for ${agentName} \u2014 skipped`);
      return;
    }
    const entry = this.agents.get(agentName);
    if (!entry) return;
    if (entry.process["config"]?.runtime === "hermes") {
      console.log(`[daemon] Skipping external cron scheduler for Hermes agent "${agentName}"`);
      return;
    }
    const onFire = async (cron) => {
      const prompt = cron.prompt ?? `[cron] ${cron.name} fired`;
      const firedAt = (/* @__PURE__ */ new Date()).toISOString();
      const injection = `[CRON FIRED ${firedAt}] ${cron.name}: ${prompt}`;
      const injected = this.injectAgent(agentName, injection);
      if (!injected) {
        throw new Error(`injectAgent returned false for agent "${agentName}" \u2014 agent may not be running`);
      }
    };
    const scheduler = new CronScheduler({
      agentName,
      onFire,
      logger: (msg) => console.log(`[daemon] ${msg}`)
    });
    scheduler.start();
    this.cronSchedulers.set(agentName, scheduler);
    const count = scheduler.getNextFireTimes().length;
    console.log(`[daemon] Loaded ${count} external cron(s) for agent "${agentName}" from crons.json`);
  }
  /**
   * Get status of all workers (running + recently completed).
   */
  listWorkers() {
    return [...this.workers.values()].map((w) => w.getStatus());
  }
  /**
   * Get status of a specific worker.
   */
  getWorkerStatus(name) {
    return this.workers.get(name)?.getStatus() ?? null;
  }
  /**
   * Discover agents from the organization directory structure.
   *
   * BUG-043 fix: iterate over EVERY org under `frameworkRoot/orgs/*`,
   * not just `this.org`. Before this fix, a daemon started with
   * `CTX_ORG=testorg` would only discover agents in `orgs/testorg/agents/`
   * — agents in `orgs/lifeos/agents/` and `orgs/cointally/agents/` were
   * effectively invisible to the daemon and could never be auto-spawned
   * from a cold start. Multi-org installs silently half-worked.
   *
   * The returned tuple now includes an `org` field so `discoverAndStart()`
   * can pass the correct org to `startAgent()` and downstream path
   * lookups via `resolveAgentOrg()`.
   */
  discoverAgents() {
    const agents = [];
    const orgsBase = (0, import_path28.join)(this.frameworkRoot, "orgs");
    if (!(0, import_fs26.existsSync)(orgsBase)) return agents;
    let orgNames = [];
    try {
      orgNames = (0, import_fs26.readdirSync)(orgsBase, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    } catch {
      return agents;
    }
    for (const org of orgNames) {
      const agentsBase = (0, import_path28.join)(orgsBase, org, "agents");
      if (!(0, import_fs26.existsSync)(agentsBase)) continue;
      try {
        const dirs = (0, import_fs26.readdirSync)(agentsBase, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
        for (const name of dirs) {
          const dir = (0, import_path28.join)(agentsBase, name);
          const config = this.loadAgentConfig(dir);
          agents.push({ name, dir, org, config });
        }
      } catch {
      }
    }
    return agents;
  }
  /**
   * Load agent config from config.json.
   *
   * On parse error: log a clear, operator-actionable error to stderr (file path,
   * SyntaxError message, and a 1-line offending-snippet hint when locatable) and
   * fall back to default config so the daemon does not hard-crash. Without this
   * surfacing, a trailing comma in config.json silently degrades the agent into
   * a "model not available" state because the model field is missing — see #345.
   */
  loadAgentConfig(agentDir) {
    const configPath = (0, import_path28.join)(agentDir, "config.json");
    if (!(0, import_fs26.existsSync)(configPath)) return {};
    let raw;
    try {
      raw = (0, import_fs26.readFileSync)(configPath, "utf-8");
    } catch (err) {
      console.error(`[agent-manager] config read failed: ${configPath}: ${err.message}`);
      return {};
    }
    try {
      return JSON.parse(raw);
    } catch (err) {
      const msg = err.message;
      const posMatch = /position (\d+)/.exec(msg);
      let locHint = "";
      if (posMatch) {
        const pos = Math.min(Number(posMatch[1]), raw.length);
        const before = raw.slice(0, pos);
        const line = before.split("\n").length;
        const col = pos - (before.lastIndexOf("\n") + 1) + 1;
        const offendingLine = raw.split("\n")[line - 1] || "";
        locHint = ` (line ${line}, col ${col}: \`${offendingLine.trim().slice(0, 80)}\`)`;
      }
      console.error(`[agent-manager] config.json invalid JSON: ${configPath}${locHint}: ${msg}`);
      console.error(`[agent-manager] hint: trailing commas, unquoted keys, and single quotes are common causes`);
      return {};
    }
  }
};
function buildReplyContext(replyMsg) {
  if (!replyMsg) return void 0;
  if (replyMsg.text) return stripControlChars(replyMsg.text);
  if (replyMsg.caption) return stripControlChars(replyMsg.caption);
  if (replyMsg.video) return "[video]";
  if (replyMsg.video_note) return "[video note]";
  if (replyMsg.photo) return "[photo]";
  if (replyMsg.voice) return "[voice message]";
  if (replyMsg.audio) return "[audio]";
  if (replyMsg.document) return `[document: ${replyMsg.document.file_name ?? "file"}]`;
  return void 0;
}

// scripts/cap-park-live-demo.ts
var CTX = process.env.DEMO_CTX || "/tmp/captest-ctx";
var FW = "/root/cortextos";
var WATCHDOG = (0, import_path29.join)(FW, "scripts", "oauth-watchdog.cjs");
var capModePath = (0, import_path29.join)(CTX, "state", "oauth", "cap-mode");
var sandboxAccounts = (0, import_path29.join)(CTX, "state", "oauth", "accounts.json");
var sandboxCreds = (0, import_path29.join)(CTX, "fake-creds.json");
var log = [];
var ts = () => (/* @__PURE__ */ new Date()).toISOString().slice(11, 23);
var evt = (m) => {
  const line = `[${ts()}] ${m}`;
  console.log(line);
  log.push(line);
};
var sleep8 = (ms) => new Promise((r) => setTimeout(r, ms));
async function main() {
  (0, import_fs27.rmSync)(CTX, { recursive: true, force: true });
  (0, import_fs27.mkdirSync)((0, import_path29.join)(CTX, "state", "oauth"), { recursive: true });
  (0, import_fs27.mkdirSync)((0, import_path29.join)(CTX, "state", "captest"), { recursive: true });
  const agentDir = (0, import_path29.join)(CTX, "agentdir");
  (0, import_fs27.mkdirSync)(agentDir, { recursive: true });
  (0, import_fs27.writeFileSync)(sandboxAccounts, JSON.stringify({
    active: "default",
    accounts: {
      default: { access_token: "sk-ant-oat01-INVALID-DEFAULT-demo", refresh_token: "", expires_at: 0 },
      fallback: { access_token: "sk-ant-oat01-INVALID-FALLBACK-demo", refresh_token: "", expires_at: 0 }
    }
  }, null, 2));
  (0, import_fs27.writeFileSync)(sandboxCreds, JSON.stringify({ claudeAiOauth: {} }));
  const env = {
    instanceId: "captest",
    ctxRoot: CTX,
    frameworkRoot: FW,
    agentName: "captest",
    agentDir,
    org: "captestorg",
    projectRoot: FW
  };
  evt("=== CAP-PARK ON-BOX LIVE DEMO ===");
  const mgr = new AgentManager("captest", CTX, FW, "captestorg");
  const ap = new AgentProcess("captest", env, {});
  await ap.start();
  await sleep8(1500);
  let st = ap.getStatus();
  evt(`agent started: status=${st.status} pid=${st.pid}`);
  if (st.status !== "running" || !st.pid) throw new Error("agent did not reach running");
  const pid0 = st.pid;
  mgr.agents.set("captest", { process: ap });
  mgr.startCapMonitor();
  evt(`cap-monitor started (scan=${process.env.CAP_PARK_SCAN_MS}ms, stale=${process.env.CAP_PARK_STALE_MS}ms)`);
  await sleep8(Number(process.env.CAP_PARK_STALE_MS || 3e3) + 1e3);
  const stub = (0, import_http.createServer)((_req, res) => {
    res.writeHead(401);
    res.end("{}");
  });
  await new Promise((r) => stub.listen(38217, "127.0.0.1", () => r()));
  evt("local 401 probe-stub up on :38217 \u2014 running REAL oauth-watchdog (both accounts -> authfail)...");
  let wdOut = "";
  const wd = (0, import_child_process3.spawn)("node", [WATCHDOG], {
    env: {
      ...process.env,
      OAUTH_ACCOUNTS_PATH: sandboxAccounts,
      OAUTH_CREDS_PATH: sandboxCreds,
      OAUTH_CAP_MODE_PATH: capModePath,
      OAUTH_PROBE_URL: "http://127.0.0.1:38217/",
      OAUTH_FAIL_THRESHOLD: "1",
      OAUTH_PROBE_INTERVAL_MS: "2000"
    }
  });
  wd.stdout.on("data", (d) => {
    wdOut += d.toString();
  });
  wd.stderr.on("data", (d) => {
    wdOut += d.toString();
  });
  let flag = "(none)";
  for (let i = 0; i < 20; i++) {
    await sleep8(1e3);
    flag = (0, import_fs27.existsSync)(capModePath) ? (0, import_fs27.readFileSync)(capModePath, "utf-8").trim() : "(none)";
    if (flag === "both-capped") break;
  }
  wd.kill("SIGKILL");
  stub.close();
  wdOut.split("\n").filter((l) => l.includes("cap-mode") || l.includes("both") || l.includes("status=")).slice(0, 6).forEach((l) => evt(`  WATCHDOG> ${l.trim()}`));
  evt(`cap-mode flag on disk after watchdog = "${flag}"`);
  if (flag !== "both-capped") throw new Error(`watchdog did not write both-capped (got "${flag}")`);
  let parked = false;
  for (let i = 0; i < 20; i++) {
    await sleep8(1e3);
    st = ap.getStatus();
    if (st.status === "parked") {
      parked = true;
      break;
    }
  }
  st = ap.getStatus();
  evt(`after watchdog both-capped: status=${st.status} pid=${st.pid ?? "(none)"} isAlive=${ap.isAlive()}`);
  if (!parked) throw new Error("agent did NOT park");
  if (st.pid) throw new Error("parked agent still has a live PID (not zero-session)");
  evt("ASSERT 1+2 PASS: real watchdog flag -> daemon PARKED the agent (status=parked, ZERO live PID, daemon-alive)");
  let thrash = false;
  for (let i = 0; i < 8; i++) {
    await sleep8(1e3);
    st = ap.getStatus();
    if (st.status !== "parked" || st.pid) {
      thrash = true;
      break;
    }
  }
  evt(`no-thrash watch (8s): status stayed=${!thrash ? "parked the whole time, no respawn" : "CHANGED (thrash!)"} `);
  if (thrash) throw new Error("THRASH detected \u2014 agent did not hold parked");
  evt("ASSERT 4 PASS: no thrash (held parked, zero respawn-into-recap)");
  evt("simulating recovery: writing cap-mode=ok (a sub came back)...");
  (0, import_fs27.writeFileSync)(capModePath, "ok");
  let resumed = false;
  for (let i = 0; i < 20; i++) {
    await sleep8(1e3);
    st = ap.getStatus();
    if (st.status === "running" && st.pid) {
      resumed = true;
      break;
    }
  }
  st = ap.getStatus();
  evt(`after recovery: status=${st.status} pid=${st.pid ?? "(none)"} (was pid=${pid0} before park)`);
  if (!resumed) throw new Error("agent did NOT resume");
  if (st.pid === pid0) throw new Error("resume reused the old PID \u2014 not a fresh session");
  evt(`ASSERT 3 PASS: recovery -> AUTO-resumed a FRESH session (new pid=${st.pid}, old was ${pid0})`);
  evt("=== ALL 4 ASSERTS PASS \u2014 cap-park wiring proven on the real runtime ===");
  mgr.stopCapMonitor();
  await ap.stop().catch(() => {
  });
  (0, import_fs27.rmSync)(CTX, { recursive: true, force: true });
  console.log("\n----- EVIDENCE (raw) -----");
  console.log(log.join("\n"));
  process.exit(0);
}
main().catch((err) => {
  console.error("DEMO FAILED:", err?.message || err);
  process.exit(1);
});
