// 진짜 Electron을 화면 없이 띄워 끝에서 끝까지 본다(M4-T1). 사용자의 화면에 창을 띄우지 않고(DISPLAY를 지우고
// headless), 샌드박스 도우미의 권한이 없는 컴퓨터에서도 돌도록 시험에서만 --no-sandbox를 준다.
// 임시 폴더와 가짜 값만 쓴다. 실제 계좌, 증권사, Gemini, 텔레그램, private/, .env는 쓰지 않는다.
// `npm test`와 따로 `npm run test:e2e`(빌드한 뒤)로 부른다.
// @doc: knowledge/semantic/design/Desktop.md#7-테스트

import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer as createHttpServer } from "node:http";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

const ROOT = resolve(process.cwd());
const ELECTRON = createRequire(join(ROOT, "package.json"))("electron") as string;
const PYTHON = process.env.ROBOFRAMEWORK_LIVE_PYTHON ?? (existsSync(join(ROOT, ".venv/bin/python")) ? join(ROOT, ".venv/bin/python") : "python3");
const CARD_ID = "c-1234567890abcdef";

// preload가 내놓기로 정한 함수(Desktop.md 4.5). 이 밖의 것이 보이면 안 된다.
const BRIDGE = [
  "loadDashboard",
  "loadAccounts",
  "loadLiveToday",
  "loadAccountReach",
  "stopTrading",
  "loadSession",
  "signIn",
  "signUp",
  "signOut",
  "loadKeys",
  "setKey",
  "deleteKey",
  "loadCurrentModels",
  "loadModelCandidates",
  "listAttempts",
  "showAttempt",
  "engineStatus",
  "startEngine",
  "recheckEngine",
  "checkSetup",
  "loadAutoTrading",
  "setAutoTrading",
  "loadDockerCleanup",
  "previewDockerCleanup",
  "setDockerCleanup",
  "runDockerCleanup",
  "loadAgentStatus",
  "loadAgentScoreboard",
  "listAgentCards",
  "showAgentCard",
  "decideAgentCard",
  "stopAgents",
  "resumeAgents",
  "openAgentLink",
  "loadFillDay",
  "loadFillMonth",
];

function sleep(ms: number): Promise<void> {
  return new Promise((done) => setTimeout(done, ms));
}

async function until<T>(read: () => T | Promise<T>, ms: number, what: string): Promise<NonNullable<T>> {
  const end = Date.now() + ms;
  for (;;) {
    const value = await read();
    if (value !== null && value !== undefined && value !== false) {
      return value as NonNullable<T>;
    }
    if (Date.now() > end) {
      throw new Error(`시간 안에 되지 않았다: ${what}`);
    }
    await sleep(150);
  }
}

function freePort(): Promise<number> {
  return new Promise((done, fail) => {
    const server = createServer();
    server.once("error", fail);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address !== null ? address.port : 0;
      server.close(() => done(port));
    });
  });
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

const DETACHED = "DevTools 연결이 끊겼다";

// Chrome DevTools Protocol의 한 페이지. 화면의 예외와 console.error를 모은다.
class Page {
  private next = 1;
  private readonly waiting = new Map<number, { done: (value: unknown) => void; fail: (error: Error) => void }>();
  readonly errors: string[] = [];

  private constructor(private readonly socket: WebSocket) {
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data)) as {
        id?: number;
        result?: unknown;
        error?: { message: string };
        method?: string;
        params?: Record<string, unknown>;
      };
      if (message.id !== undefined) {
        const pending = this.waiting.get(message.id);
        this.waiting.delete(message.id);
        if (message.error) {
          pending?.fail(new Error(message.error.message));
        } else {
          pending?.done(message.result);
        }
        return;
      }
      if (message.method === "Runtime.exceptionThrown") {
        const details = message.params?.exceptionDetails as { text?: string; exception?: { description?: string } } | undefined;
        this.errors.push(`예외: ${details?.exception?.description ?? details?.text ?? "?"}`);
      }
      if (message.method === "Runtime.consoleAPICalled" && message.params?.type === "error") {
        const args = (message.params.args as Array<{ value?: unknown; description?: string }>) ?? [];
        this.errors.push(`console.error: ${args.map((arg) => String(arg.value ?? arg.description ?? "")).join(" ")}`);
      }
    });
    // 창이 사라지면 남은 요청의 답은 오지 않는다. 끝없이 기다리지 않게 실패로 끝낸다.
    socket.addEventListener("close", () => {
      this.waiting.forEach((pending) => pending.fail(new Error(DETACHED)));
      this.waiting.clear();
    });
  }

  static async open(url: string): Promise<Page> {
    const socket = new WebSocket(url);
    await new Promise<void>((done, fail) => {
      socket.addEventListener("open", () => done(), { once: true });
      socket.addEventListener("error", () => fail(new Error("DevTools에 닿지 못했다")), { once: true });
    });
    const page = new Page(socket);
    await page.send("Runtime.enable");
    return page;
  }

  send(method: string, params: Record<string, unknown> = {}): Promise<unknown> {
    if (this.socket.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error(DETACHED));
    }
    const id = this.next++;
    this.socket.send(JSON.stringify({ id, method, params }));
    return new Promise((done, fail) => this.waiting.set(id, { done, fail }));
  }

  async eval<T>(expression: string): Promise<T> {
    const result = (await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })) as {
      result: { value?: T };
      exceptionDetails?: { text?: string; exception?: { description?: string } };
    };
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text ?? "evaluate failed");
    }
    return result.result.value as T;
  }

  // 창을 닫는다. 답보다 창이 먼저 사라져도(연결이 끊겨도) 닫힌 것이다.
  async closeWindow(): Promise<void> {
    try {
      await this.eval<void>("window.close()");
    } catch (error) {
      if (!(error instanceof Error) || error.message !== DETACHED) {
        throw error;
      }
    }
  }

  // 주 프로세스의 검사기에서 돌린다(require를 쓸 수 있다).
  async run<T>(expression: string): Promise<T> {
    const result = (await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true, includeCommandLineAPI: true })) as {
      result: { value?: T };
      exceptionDetails?: { text?: string; exception?: { description?: string } };
    };
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text ?? "evaluate failed");
    }
    return result.result.value as T;
  }

  close(): void {
    this.socket.close();
  }

  get closed(): boolean {
    return this.socket.readyState === WebSocket.CLOSED;
  }
}

// 답을 늦추는 가짜 엔진(보내는 중 닫기, Desktop.md 4.1). 긴급 정지만 delayMs 뒤에 "정지했다"(fails면 정지 실패)로 답하고 그 밖은 바로 404다.
interface SlowEngine {
  port: number;
  // 긴급 정지 요청이 닿은 수와 답을 다 보낸 수.
  stops: number;
  answered: number;
  close: () => void;
}

function slowEngine(token: string, delayMs: number, fails: boolean): Promise<SlowEngine> {
  return new Promise((done, fail) => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const server = createHttpServer((request, response) => {
      const reply = (status: number, body: unknown): void => {
        response.writeHead(status, { "Content-Type": "application/json" });
        response.end(JSON.stringify(body));
      };
      request.resume();
      if (request.headers.authorization !== `Bearer ${token}`) {
        reply(401, { error: { code: "unauthorized", message: "토큰이 다르다" } });
        return;
      }
      if (request.method !== "POST" || request.url !== "/v1/safety/stop") {
        reply(404, { error: { code: "not_found", message: "가짜 엔진에 없는 경로다" } });
        return;
      }
      engine.stops += 1;
      const timer = setTimeout(() => {
        timers.delete(timer);
        if (response.destroyed) {
          return;
        }
        response.once("finish", () => (engine.answered += 1));
        if (fails) {
          reply(500, { error: { code: "stop_not_applied", message: "e2e" } });
          return;
        }
        reply(200, { stopped: true, already_halted: false, halt: { halted_at: "2026-01-02T03:04:05+00:00", reason: "desktop: e2e" } });
      }, delayMs);
      timers.add(timer);
    });
    const engine: SlowEngine = {
      port: 0,
      stops: 0,
      answered: 0,
      close: () => {
        timers.forEach((timer) => clearTimeout(timer));
        server.closeAllConnections();
        server.close();
      },
    };
    server.once("error", fail);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      engine.port = typeof address === "object" && address !== null ? address.port : 0;
      done(engine);
    });
  });
}

interface Running {
  dir: string;
  app: ChildProcess;
  page: Page | null;
  enginePidFile: string | null;
  // 앱의 표준 오류(끝의 4000자).
  stderr: () => string;
}

let running: Running | null = null;
// 띄우기 전에 실패해도 지울 임시 폴더.
const made: string[] = [];
// 시험이 연 가짜 엔진과 검사기 연결을 닫는 함수.
const closers: Array<() => void> = [];

// 시험이 띄운 Electron과 엔진만 그 번호로 끄고 임시 폴더를 지운다.
async function cleanUp(): Promise<void> {
  const current = running;
  running = null;
  for (const close of closers.splice(0)) {
    try {
      close();
    } catch {
      // 이미 닫혔다.
    }
  }
  if (current === null) {
    for (const dir of made.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
    return;
  }
  current.page?.close();
  const pid = current.app.pid;
  if (pid !== undefined && current.app.exitCode === null && current.app.signalCode === null) {
    current.app.kill("SIGTERM");
    await until(() => current.app.exitCode !== null || current.app.signalCode !== null, 10000, "앱 끝남").catch(() => current.app.kill("SIGKILL"));
  }
  if (current.enginePidFile !== null && existsSync(current.enginePidFile)) {
    const enginePid = Number(readFileSync(current.enginePidFile, "utf8").trim());
    if (Number.isInteger(enginePid) && enginePid > 0 && alive(enginePid)) {
      process.kill(enginePid, "SIGTERM");
      await until(() => !alive(enginePid), 10000, "엔진 끝남").catch(() => process.kill(enginePid, "SIGKILL"));
    }
  }
  for (const dir of made.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
}

afterEach(cleanUp);

function baseEnv(dir: string): Record<string, string> {
  // 사용자의 화면(DISPLAY, WAYLAND_DISPLAY)과 실제 폴더를 넘기지 않는다.
  return {
    PATH: process.env.PATH ?? "/usr/bin:/bin",
    HOME: join(dir, "home"),
    XDG_CONFIG_HOME: join(dir, "config"),
    XDG_DATA_HOME: join(dir, "data"),
    XDG_RUNTIME_DIR: join(dir, "runtime"),
    LANG: "C.UTF-8",
    ROBOFRAMEWORK_TRADING_DIR: join(dir, "account"),
    ROBOFRAMEWORK_JOURNAL_DIR: join(dir, "journal"),
    ROBOFRAMEWORK_TARGETS_DIR: join(dir, "targets"),
    ROBOFRAMEWORK_SUPABASE_SESSION: join(dir, "account", "session.json"),
  };
}

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "rf-desktop-e2e-"));
  made.push(dir);
  for (const name of ["home", "config", "data", "runtime", "account", "journal", "targets", "agents", "bin", "profile"]) {
    mkdirSync(join(dir, name), { mode: 0o700 });
  }
  return dir;
}

// 앱을 화면 없이 띄우고 앱 페이지의 DevTools에 붙는다.
async function launchApp(dir: string, env: Record<string, string>, extra: string[], enginePidFile: string | null, flags: string[] = []): Promise<Running> {
  const profile = join(dir, "profile");
  const app = spawn(
    ELECTRON,
    ["--no-sandbox", "--ozone-platform=headless", "--disable-gpu", "--remote-debugging-port=0", `--user-data-dir=${profile}`, ...flags, ".", ...extra],
    { cwd: ROOT, env, stdio: ["ignore", "ignore", "pipe"] },
  );
  let stderr = "";
  app.stderr?.on("data", (chunk: Buffer) => {
    stderr = (stderr + chunk.toString()).slice(-4000);
  });
  running = { dir, app, page: null, enginePidFile, stderr: () => stderr };
  const portFile = join(profile, "DevToolsActivePort");
  const port = await until(
    () => {
      if (app.exitCode !== null || app.signalCode !== null) {
        throw new Error(`Electron이 바로 끝났다: ${stderr}`);
      }
      return existsSync(portFile) ? Number(readFileSync(portFile, "utf8").split("\n")[0]) || null : null;
    },
    30000,
    "DevTools 번호",
  );
  const target = await until(
    async () => {
      const list = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as Array<{
        type: string;
        url: string;
        title: string;
        webSocketDebuggerUrl: string;
      }>;
      return list.find((item) => item.type === "page" && item.url.endsWith("/out/desktop/renderer/index.html")) ?? null;
    },
    30000,
    "앱 페이지",
  );
  running.page = await Page.open(target.webSocketDebuggerUrl);
  await until(() => running?.page?.eval<boolean>("document.readyState === 'complete' && !!document.querySelector('[data-test=menu]')"), 30000, "메뉴");
  return running;
}

async function click(page: Page, test: string): Promise<void> {
  await until(() => page.eval<boolean>(`!!document.querySelector('[data-test="${test}"]')`), 15000, test);
  await page.eval<void>(`document.querySelector('[data-test="${test}"]').click()`);
}

const STOP_WARNING = "긴급 정지의 답을 받기 전에 앱을 닫는다. 정지가 걸리지 않았을 수 있다.";

interface SlowRun {
  app: ChildProcess;
  page: Page;
  engine: SlowEngine;
  stderr: () => string;
  // 창의 닫기 단추를 누른 것과 같다(주 프로세스의 BrowserWindow.close()).
  pressClose: () => Promise<void>;
  // 검사기에서 떨어진다. 붙어 있으면 Node가 끝날 때 검사기가 떨어지기를 기다려 앱이 끝나지 않는다.
  detach: () => void;
  // 긴급 정지를 보낸 때부터 흐른 ms.
  sinceStop: () => number;
}

// 답을 늦추는 가짜 엔진에 붙여 앱을 띄우고(앱은 엔진을 띄우지 않는다) 긴급 정지를 보낸다. 요청이 엔진에 닿은 뒤 돌려준다.
async function stopOnSlowEngine(delayMs: number, fails = false): Promise<SlowRun> {
  const dir = tempDir();
  const token = "e2e-token-not-real";
  const tokenFile = join(dir, "token");
  writeFileSync(tokenFile, `${token}\n`, { mode: 0o600 });
  const engine = await slowEngine(token, delayMs, fails);
  closers.push(engine.close);
  // 시험 전용 uv: 어떤 명령도 돌리지 않는다(저장소의 .env를 읽는 engine-api를 부르지 않는다).
  const shim = join(dir, "bin", "uv");
  writeFileSync(shim, "#!/bin/sh\n# 시험 전용(Desktop.md 7절).\nexit 64\n");
  chmodSync(shim, 0o700);
  const inspect = await freePort();
  const env = {
    ...baseEnv(dir),
    PATH: `${join(dir, "bin")}:${process.env.PATH ?? "/usr/bin:/bin"}`,
    ROBOFRAMEWORK_ENGINE_URL: `http://127.0.0.1:${engine.port}`,
    ROBOFRAMEWORK_ENGINE_TOKEN_FILE: tokenFile,
  };
  const { app, page, stderr } = await launchApp(dir, env, [], null, [`--inspect=127.0.0.1:${inspect}`]);
  if (page === null) {
    throw new Error("페이지가 없다");
  }
  const target = await until(
    async () => {
      const list = (await (await fetch(`http://127.0.0.1:${inspect}/json/list`)).json()) as Array<{ webSocketDebuggerUrl: string }>;
      return list[0] ?? null;
    },
    15000,
    "주 프로세스의 검사기",
  );
  const main = await Page.open(target.webSocketDebuggerUrl);
  closers.push(() => main.close());
  expect((await page.eval<{ phase: string }>("window.roboframework.engineStatus()")).phase).toBe("external");
  const sent = Date.now();
  await page.eval<boolean>("void window.roboframework.stopTrading('e2e').catch(() => undefined), true");
  await until(() => engine.stops === 1, 5000, "긴급 정지가 엔진에 닿음");
  return {
    app,
    page,
    engine,
    stderr,
    pressClose: async () => {
      await main.run<number>("require('electron').BrowserWindow.getAllWindows().map((window) => window.close()).length");
    },
    detach: () => main.close(),
    sinceStop: () => Date.now() - sent,
  };
}

function ended(app: ChildProcess): boolean {
  return app.exitCode !== null || app.signalCode !== null;
}

async function waitForWindowClose(app: ChildProcess, page: Page): Promise<void> {
  await until(() => page.closed, 15000, "창 닫힘");
  if (process.platform === "darwin") {
    expect(ended(app)).toBe(false);
    app.kill("SIGTERM");
  }
  await until(() => ended(app), 5000, "앱 끝남");
}

function count(text: string, part: string): number {
  return text.split(part).length - 1;
}

describe("보내는 중 닫기(진짜 Electron, 답을 늦추는 가짜 엔진)", () => {
  it("3초 뒤의 답이면 닫기를 미뤄 정지가 걸린 뒤 알림 없이 닫힌다", async () => {
    const { app, page, engine, stderr, pressClose, detach, sinceStop } = await stopOnSlowEngine(3000);
    await pressClose();
    detach();
    // 답이 오기 전에는 창이 그대로 있다.
    await sleep(1000);
    expect(ended(app)).toBe(false);
    expect(await page.eval<string>("document.title")).toBe("RoboFramework");
    expect(engine.answered).toBe(0);
    await waitForWindowClose(app, page);
    expect(sinceStop()).toBeGreaterThanOrEqual(2900);
    expect(sinceStop()).toBeLessThan(8000);
    expect(engine.answered).toBe(1);
    expect(engine.stops).toBe(1);
    expect(stderr()).not.toContain("정지가 걸리지 않았을 수 있다");
    expect([app.exitCode, app.signalCode]).toEqual([0, null]);
  });

  it("20초 뒤의 답이면 요청이 끊긴 때(5초) 정지가 걸리지 않았을 수 있다고 알린 뒤 닫히고, 화면 없는 곳에서도 막히거나 죽지 않는다", async () => {
    const { app, page, engine, stderr, pressClose, detach, sinceStop } = await stopOnSlowEngine(20000);
    await pressClose();
    detach();
    await sleep(1000);
    expect(ended(app)).toBe(false);
    await waitForWindowClose(app, page);
    // 답(20초)을 기다리지 않고, 말없이 바로 닫히지도 않는다.
    expect(sinceStop()).toBeGreaterThanOrEqual(4500);
    expect(sinceStop()).toBeLessThan(12000);
    expect(engine.answered).toBe(0);
    expect(count(stderr(), STOP_WARNING)).toBe(1);
    expect(stderr()).toContain("증권사 앱에서 주문을 확인하거나 텔레그램에서 /halt를 보낸다.");
    // 알림 창을 띄우다 죽으면 종료 코드가 0이 아니다.
    expect([app.exitCode, app.signalCode]).toEqual([0, null]);
  });

  it("2초 뒤에 정지 실패로 답하면 긴급 정지가 걸리지 않았다고 한 번 알린 뒤 닫힌다", async () => {
    const { app, page, engine, stderr, pressClose, detach, sinceStop } = await stopOnSlowEngine(2000, true);
    await pressClose();
    detach();
    await waitForWindowClose(app, page);
    expect(sinceStop()).toBeGreaterThanOrEqual(1900);
    expect(engine.answered).toBe(1);
    expect(count(stderr(), "긴급 정지가 걸리지 않았다.")).toBe(1);
    expect(stderr()).not.toContain(STOP_WARNING);
    expect([app.exitCode, app.signalCode]).toEqual([0, null]);
  });

  it("닫기를 여러 번 누르고 SIGTERM을 여러 번 보내도 한 번만 기다리고 한 번만 알린다", async () => {
    const { app, page, engine, stderr, pressClose, detach, sinceStop } = await stopOnSlowEngine(20000);
    await pressClose();
    await pressClose();
    app.kill("SIGTERM");
    await sleep(700);
    // 둘째 신호가 앱을 바로 죽이지 않는다.
    app.kill("SIGTERM");
    await pressClose();
    detach();
    await sleep(700);
    expect(ended(app)).toBe(false);
    expect(await page.eval<string>("document.title")).toBe("RoboFramework");
    await until(() => ended(app), 20000, "앱 끝남");
    expect(sinceStop()).toBeGreaterThanOrEqual(4500);
    expect(sinceStop()).toBeLessThan(12000);
    expect(engine.stops).toBe(1);
    expect(count(stderr(), STOP_WARNING)).toBe(1);
    expect([app.exitCode, app.signalCode]).toEqual([0, null]);
  });
});

describe("진짜 Electron", () => {
  it("예시 자료로 창이 뜨고, 메뉴마다 오류 없이 그려지며, 다리는 정한 함수만 준다", async () => {
    const dir = tempDir();
    const { page } = await launchApp(dir, baseEnv(dir), ["--sample"], null);
    if (page === null) {
      throw new Error("페이지가 없다");
    }
    expect(await page.eval<string>("document.title")).toBe("RoboFramework");
    await until(() => page.eval<boolean>("document.querySelector('[data-test=positions]')?.textContent.includes('삼성전자 005930')"), 5000, "국내 보유 예시");
    expect(await page.eval<string>("document.querySelector('[data-test=holdings-as-of]').textContent")).toBe("조회 시각 12월 28일 09:05");
    const keys = await page.eval<string[]>("Object.keys(window.roboframework).sort()");
    expect(keys).toEqual([...BRIDGE].sort());
    expect(await page.eval<boolean>("Object.values(window.roboframework).every((value) => typeof value === 'function')")).toBe(true);
    expect(await page.eval<string>("typeof window.require + ' ' + typeof window.process")).toBe("undefined undefined");
    const menus = await page.eval<string[]>("[...document.querySelectorAll('[data-test^=menu-]')].map((node) => node.dataset.test)");
    expect(menus).toEqual(["menu-account", "menu-auth", "menu-keys", "menu-models", "menu-candidates", "menu-fills", "menu-agents", "menu-cleanup", "menu-setup"]);
    for (const menu of menus) {
      await click(page, menu);
      await until(() => page.eval<boolean>(`document.querySelector('[data-test="${menu}"]').getAttribute('aria-current') === 'page'`), 5000, menu);
      await sleep(600);
      const text = await page.eval<string>("document.body.innerText");
      expect(text.length, menu).toBeGreaterThan(50);
      expect(await page.eval<boolean>("!!document.querySelector('[data-test=no-bridge]')"), menu).toBe(false);
      if (menu === "menu-agents") {
        await until(() => page.eval<boolean>(
          "document.querySelector('[data-test=scoreboard-contest-state]')?.textContent.includes('판정 대기')",
        ), 5000, "예시 성적표");
      }
      if (menu === "menu-candidates") {
        await until(() => page.eval<boolean>("Boolean(document.querySelector('[data-test=candidates-next]'))"), 5000, "예시 모델 후보");
      }
    }
    expect(page.errors).toEqual([]);
  });

  it("좁은 창에서 키보드로 실전 예시 계좌를 열고 전체 끄기 결과를 읽는다", async () => {
    const dir = tempDir();
    const { page } = await launchApp(dir, { ...baseEnv(dir), ROBOFRAMEWORK_DESKTOP_SAMPLE_ACCOUNTS: "running" }, ["--sample"], null);
    if (page === null) throw new Error("페이지가 없다");
    await page.send("Emulation.setDeviceMetricsOverride", { width: 420, height: 740, deviceScaleFactor: 1, mobile: false });
    await until(() => page.eval<boolean>("document.querySelector('[data-test=account-paper]')?.getAttribute('aria-pressed') === 'true'"), 5000, "기본 모의 계좌");
    await page.send("Emulation.setFocusEmulationEnabled", { enabled: true });
    await page.eval("document.querySelector('[data-test=account-live]').focus()");
    expect(await page.eval<string>("document.activeElement.dataset.test")).toBe("account-live");
    await page.send("Input.dispatchKeyEvent", { type: "keyDown", key: " ", code: "Space", text: " ", windowsVirtualKeyCode: 32 });
    await page.send("Input.dispatchKeyEvent", { type: "keyUp", key: " ", code: "Space", windowsVirtualKeyCode: 32 });
    await until(() => page.eval<boolean>("document.querySelector('[data-test=account-live]').getAttribute('aria-pressed') === 'true'"), 5000, "키보드로 실전 선택");
    await until(() => page.eval<boolean>("document.querySelector('[data-test=live-lock]')?.textContent.includes('매매 도는 중')"), 5000, "실전 상태");
    expect(await page.eval<boolean>("document.documentElement.scrollWidth <= innerWidth")).toBe(true);
    expect(await page.eval<boolean>("!document.querySelector('[data-test=auto-on]')")).toBe(true);
    await click(page, "all-auto-off");
    await click(page, "confirm-all-off");
    await until(() => page.eval<boolean>("document.querySelector('[data-test=account-off-results] [data-test=account-result-live]')?.textContent.includes('꺼짐 확인')"), 5000, "실전 끄기 결과");
    expect(page.errors).toEqual([]);
  });

  it("혼합 보유 예시를 열고 좁은 창에서 표 안의 환산액을 읽는다", async () => {
    const dir = tempDir();
    const env = { ...baseEnv(dir), ROBOFRAMEWORK_DESKTOP_SAMPLE_ACCOUNTS: "mixed-holdings" };
    const { page } = await launchApp(dir, env, ["--sample"], null);
    if (page === null) throw new Error("페이지가 없다");
    await page.send("Emulation.setDeviceMetricsOverride", { width: 420, height: 740, deviceScaleFactor: 1, mobile: false });
    await until(() => page.eval<boolean>("!!document.querySelector('[data-test=market-holdings]')"), 5000, "혼합 보유 예시");
    const table = await page.eval<string>("document.querySelector('[data-test=market-holdings]').textContent");
    expect(table).toContain("005930");
    expect(table).toContain("AAPL");
    expect(table).toContain("1,234.75 USD");
    expect(table).toContain("1,667,221.18원");
    const balances = await page.eval<string>("document.querySelector('[data-test=market-balances]').textContent");
    expect(balances).toContain("6,998,950원");
    expect(balances).toContain("1,500.25 USD");
    expect(await page.eval<string>("document.querySelector('[data-test=holdings-as-of]').textContent")).toBe("국내 조회 시각 12월 28일 09:05");
    expect(await page.eval<string>("document.querySelector('[data-test=us-holdings-as-of]').textContent")).toBe("미국 조회 시각 12월 28일 13:00");
    expect(await page.eval<boolean>("document.documentElement.scrollWidth <= innerWidth")).toBe(true);
    expect(await page.eval<boolean>(`(() => {
      const region = document.querySelector('[data-test=market-holdings]').parentElement;
      region.focus();
      return document.activeElement === region && region.scrollWidth > region.clientWidth;
    })()`)).toBe(true);
    expect(page.errors).toEqual([]);
  });

  it("보유 0건 예시에 확인된 USD 예수금 0과 빈 보유 목록을 표시한다", async () => {
    const dir = tempDir();
    const env = { ...baseEnv(dir), ROBOFRAMEWORK_DESKTOP_SAMPLE_ACCOUNTS: "empty-holdings" };
    const { page } = await launchApp(dir, env, ["--sample"], null);
    if (page === null) throw new Error("페이지가 없다");
    await until(() => page.eval<boolean>("document.querySelector('[data-test=holdings-empty]')?.textContent === '보유 종목 없음'"), 5000, "보유 0건 예시");
    const usd = await page.eval<string[]>("[...document.querySelectorAll('[data-test=market-balances] tbody tr:nth-child(2) :is(th, td)')].map((cell) => cell.textContent)");
    expect(usd).toEqual(["USD", "0.00 USD", "0.00 USD", "0원"]);
    expect(await page.eval<boolean>("!!document.querySelector('[data-test=market-holdings]')")).toBe(false);
    expect(page.errors).toEqual([]);
  });

  it("조회 실패 예시에서 잔고와 보유 종목이 조회 불가로 표시된다", async () => {
    const dir = tempDir();
    const env = { ...baseEnv(dir), ROBOFRAMEWORK_DESKTOP_SAMPLE_ACCOUNTS: "failed-holdings" };
    const { page } = await launchApp(dir, env, ["--sample"], null);
    if (page === null) throw new Error("페이지가 없다");
    await until(() => page.eval<boolean>("document.querySelector('[data-test=holdings-unavailable]')?.textContent === '잔고와 보유 종목 조회 불가'"), 5000, "조회 실패 예시");
    expect(await page.eval<boolean>("!!document.querySelector('[data-test=holdings-empty], [data-test=positions] table')")).toBe(false);
    expect(page.errors).toEqual([]);
  });

  it("임시 폴더의 진짜 엔진을 시작하고, 외부 정지와 해제 및 엔진 복구를 화면에 보이며, 카드를 결정한다", async () => {
    const dir = tempDir();
    const port = await freePort();
    const tokenFile = join(dir, "token");
    const pidFile = join(dir, "engine.pid");
    const agentsDir = join(dir, "agents");
    const shim = join(dir, "bin", "uv");
    const riskSettings = join(dir, "config", "risk.toml");
    writeFileSync(riskSettings, 'max_order_value = 2000000\nmax_daily_order_value = "10000000"\nhalt_file = "HALT"\n');
    // 시험 전용 uv: 앱의 엔진 명령만 임시 폴더의 엔진으로 바꾼다(저장소의 .env를 읽는 engine-api run을 돌리지 않는다).
    writeFileSync(
      shim,
      [
        "#!/bin/sh",
        "# 시험 전용(Desktop.md 7절). engine-api run만 받는다.",
        'case " $* " in',
        '  *" engine-api run "*) ;;',
        "  *) exit 64 ;;",
        "esac",
        'echo $$ > "$RF_E2E_PID"',
        // 엔진이 토큰을 쓰고 포트를 연 뒤에만 ready를 찍는다. 엔진이 먼저 끝나면(번호가 사라지면) 찍지 않는다.
        "(",
        '  while kill -0 "$$" 2>/dev/null; do',
        '    if [ -s "$RF_E2E_TOKEN" ] && "$RF_E2E_PYTHON" -c "import socket, sys; socket.create_connection((\'127.0.0.1\', int(sys.argv[1])), 1).close()" "$RF_E2E_PORT" 2>/dev/null; then',
        '      printf \'{"state":"ready","port":%s,"token_file":"%s"}\\n\' "$RF_E2E_PORT" "$RF_E2E_TOKEN"',
        "      exit 0",
        "    fi",
        "    sleep 0.1",
        "  done",
        ") &",
        // 앱은 표준 출력의 첫 줄만 읽으므로 엔진의 출력은 표준 오류로 보낸다.
        'exec "$RF_E2E_PYTHON" -m roboframework.api --port "$RF_E2E_PORT" --token-file "$RF_E2E_TOKEN" >&2',
        "",
      ].join("\n"),
    );
    chmodSync(shim, 0o700);
    const env = {
      ...baseEnv(dir),
      PATH: `${join(dir, "bin")}:${process.env.PATH ?? "/usr/bin:/bin"}`,
      ROBOFRAMEWORK_AGENTS_DIR: agentsDir,
      ROBOFRAMEWORK_RISK_SETTINGS: riskSettings,
      ROBOFRAMEWORK_ENGINE_URL: `http://127.0.0.1:${port}`,
      GEMINI_API_KEY: "fake-e2e-key-not-real",
      RF_E2E_PORT: String(port),
      RF_E2E_TOKEN: tokenFile,
      RF_E2E_PID: pidFile,
      RF_E2E_PYTHON: PYTHON,
    };
    // 임시 에이전트 폴더에 카드 하나를 넣는다.
    const card = spawnSync(
      PYTHON,
      [
        "-c",
        [
          "import datetime as dt, sys",
          "from pathlib import Path",
          "from roboframework.agents.paths import AgentPaths, prepare_folders",
          "from roboframework.agents.cards import CardStatus, CardStore, new_card_record",
          "paths = AgentPaths(Path(sys.argv[1]))",
          "prepare_folders(paths)",
          "now = dt.datetime.now(dt.UTC)",
          "CardStore(paths).create(new_card_record(sys.argv[2], CardStatus.READY, now, 'collect', {'title': '시험 카드'}))",
        ].join("\n"),
        agentsDir,
        CARD_ID,
      ],
      { cwd: ROOT, env: { ...baseEnv(dir), PYTHONPATH: join(ROOT, "src") }, encoding: "utf8" },
    );
    expect(card.status, card.stderr).toBe(0);

    const { page, app } = await launchApp(dir, env, [], pidFile);
    if (page === null) {
      throw new Error("페이지가 없다");
    }
    // 앱이 엔진을 찾아 시작한다.
    const phase = await until(
      async () => {
        const status = await page.eval<{ phase: string }>("window.roboframework.engineStatus()");
        return status.phase === "ready" ? status.phase : status.phase === "failed" ? Promise.reject(new Error(JSON.stringify(status))) : null;
      },
      60000,
      "엔진 ready",
    );
    expect(phase).toBe("ready");
    let enginePid = Number(readFileSync(pidFile, "utf8").trim());
    expect(alive(enginePid)).toBe(true);
    // 상태 보기: 계좌와 에이전트를 엔진에서 읽는다.
    const dashboard = await page.eval<{ failure: { kind?: string; code?: string } | null }>("window.roboframework.loadDashboard()");
    expect(dashboard.failure?.kind ?? null).not.toBe("unreachable");
    const agents = await until(
      async () => {
        const result = await page.eval<{ data: unknown; failure: unknown }>("window.roboframework.loadAgentStatus()");
        return result.data !== null ? result : null;
      },
      30000,
      "에이전트 상태",
    );
    expect(agents.failure).toBeNull();
    const scoreboard = await page.eval<unknown>("window.roboframework.loadAgentScoreboard()");
    expect(scoreboard).toMatchObject({ data: { records: "none", unreadable: [] }, failure: null });

    const expectSafety = async (headline: string, refresh = true): Promise<void> => {
      if (refresh) {
        await click(page, "refresh");
      }
      await until(() => page.eval<boolean>(
        `document.querySelector('[data-test=safety] .big')?.textContent === ${JSON.stringify(headline)}`,
      ), 10000, headline);
    };
    const changeHalt = (command: "halt" | "resume"): void => {
      const args = ["-m", "roboframework.risk", "--settings", riskSettings, command];
      if (command === "halt") {
        args.push("--reason", "I83 외부 정지");
      }
      const changed = spawnSync(PYTHON, args, { cwd: ROOT, env: baseEnv(dir), encoding: "utf8", timeout: 10000 });
      expect(changed.status, changed.stderr).toBe(0);
    };
    await expectSafety("정상");
    const accounts = await page.eval<{ kind: string }>("window.roboframework.loadAccounts()");
    expect(["supported", "legacy"]).toContain(accounts.kind);
    changeHalt("halt");
    await expectSafety("긴급 정지 켜짐");
    const badge = await page.eval<string>("document.querySelector('[data-test=halted-note]').textContent");
    if (accounts.kind === "supported") {
      expect(badge.trim()).toBe("엔진 정지 파일 있음");
    } else {
      expect(badge).toContain("roboframework.risk resume");
    }
    changeHalt("resume");
    await expectSafety("정상");
    expect(await page.eval<boolean>("!!document.querySelector('[data-test=halted-note]')")).toBe(false);
    changeHalt("halt");
    await expectSafety("긴급 정지 켜짐");

    process.kill(enginePid, "SIGTERM");
    await until(() => !alive(enginePid), 10000, "처음 엔진 종료");
    await click(page, "refresh");
    await until(() => page.eval<boolean>("!!document.querySelector('[data-test=failure]')"), 10000, "연결 실패");
    expect(await page.eval<string>("document.querySelector('[data-test=safety-unknown]').textContent")).toBe("정지 여부 모름");
    await click(page, "menu-account");
    await expectSafety("정지 여부 모름", false);
    expect(await page.eval<boolean>("!!document.querySelector('[data-test=halted-note]')")).toBe(false);
    changeHalt("resume");
    await click(page, "menu-setup");
    await click(page, "engine-restart");
    await until(() => page.eval<boolean>("!!document.querySelector('[data-test=setup-engine-ok]')"), 20000, "다시 띄운 엔진");
    const restartedPid = Number(readFileSync(pidFile, "utf8").trim());
    expect(restartedPid).not.toBe(enginePid);
    enginePid = restartedPid;
    await click(page, "menu-account");
    await expectSafety("정상", false);
    await until(() => page.eval<boolean>("!document.querySelector('[data-test=failure]')"), 10000, "연결 실패 글 지워짐");
    // 전략 카드 화면에서 카드를 열어 보류를 누른다.
    await click(page, "menu-agents");
    await click(page, `agents-row-${CARD_ID}`);
    await until(() => page.eval<boolean>("!!document.querySelector('[data-test=agents-journal-title]')"), 15000, "카드 일지");
    await click(page, "agents-hold");
    const result = await until(() => page.eval<string | null>("document.querySelector('[data-test=agents-result]')?.textContent ?? null"), 15000, "결과 줄");
    expect(result).toContain("보류했다");
    const journal = await page.eval<{ data: { decision?: { choice?: string } | null } | null }>(`window.roboframework.showAgentCard("${CARD_ID}")`);
    expect(journal.data?.decision?.choice).toBe("hold");
    // 체결 견줌: 시험의 엔진은 데이터 폴더가 없어 설정 없음으로 답하고(경로가 없는 옛 엔진이면 아직 없는 기능), 예시 띠는 없다(4.14).
    await click(page, "menu-fills");
    const fills = await until(() => page.eval<string | null>("document.querySelector('[data-test=fills-day-failure]')?.textContent ?? null"), 15000, "체결 견줌");
    expect(["엔진의 데이터 폴더 설정이 없어 견줄 수 없다.", "아직 없는 기능이다. 엔진이 체결 견줌을 아직 주지 않는다."]).toContain(fills);
    expect(await page.eval<boolean>("!!document.querySelector('[data-test=fills-sample]')")).toBe(false);
    expect(await page.eval<string>("document.querySelector('[data-test=fills-mock-note]').textContent")).toContain("모의투자 서버의 체결은");
    expect(page.errors).toEqual([]);
    // macOS는 마지막 창을 닫아도 앱이 남으므로 앱 자체를 종료한다(Desktop.md 4.1).
    if (process.platform === "darwin") {
      app.kill("SIGTERM");
    } else {
      await page.closeWindow();
    }
    await until(() => app.exitCode !== null || app.signalCode !== null, 20000, "앱 끝남");
    await until(() => !alive(enginePid), 20000, "엔진 끝남");
    await until(() => !existsSync(tokenFile), 10000, "토큰 파일 지워짐");
  });

  it("Linux에서 샌드박스 도우미를 확인하고 다른 운영체제에서는 바로 끝난다", () => {
    const run = spawnSync(process.execPath, [join(ROOT, "src/desktop/scripts/check-sandbox.mjs")], { cwd: ROOT, encoding: "utf8", timeout: 30000 });
    if (process.platform !== "linux") {
      expect(run.status).toBe(0);
      expect(run.stderr).toBe("");
      return;
    }
    const helper = join(ROOT, "node_modules/electron/dist/chrome-sandbox");
    const info = statSync(helper);
    const configured = info.uid === 0 && (info.mode & 0o7777) === 0o4755;
    if (configured || run.status === 0) {
      // 도우미가 맞거나, 이 컴퓨터가 도우미 없이 가둘 수 있으면(사용자 이름공간) 그대로 띄운다.
      expect(run.status).toBe(0);
      expect(run.stderr).not.toContain("앱을 띄울 수 없다");
      return;
    }
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("앱을 띄울 수 없다");
    expect(run.stderr).toContain("sudo chown root:root node_modules/electron/dist/chrome-sandbox");
    expect(run.stderr).toContain("sudo chmod 4755 node_modules/electron/dist/chrome-sandbox");
  });
});
