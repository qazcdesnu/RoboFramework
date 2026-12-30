// 계좌 화면의 상태마다의 모습과 긴급 정지 확인을 검사한다.
// @doc: knowledge/semantic/design/Desktop.md#7-테스트

import { flushPromises, mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";

import type { AutoTradingChange, DashboardResult, DashboardSource, StopResult } from "../../../../src/desktop/main/contract";
import type { EngineFolders, InstalledBridge, InstalledStatus } from "../../../../src/desktop/main/installedTypes";
import { sampleDashboard } from "../../../../src/desktop/main/sample";
import App from "../../../../src/desktop/renderer/App.vue";

const SECRET = "engine-token-should-never-reach-the-screen";

function result(overrides: Partial<DashboardResult> = {}): DashboardResult {
  return { source: "engine", fetchedAt: "2026-12-28T00:06:00+00:00", data: sampleDashboard(), failure: null, ...overrides };
}

function bridgeOf(results: DashboardResult[], stop?: StopResult): DashboardSource & {
  stopTrading: ReturnType<typeof vi.fn>;
} {
  const queue = [...results];
  return {
    loadDashboard: vi.fn(async () => (queue.length > 1 ? queue.shift() : queue[0]) as DashboardResult),
    stopTrading: vi.fn(
      async (): Promise<StopResult> => stop ?? { outcome: "stopped", stopped: true, alreadyHalted: false, haltedAt: null, message: null },
    ),
  };
}

async function mounted(bridge: DashboardSource | null, now = () => new Date("2026-12-28T03:00:00Z")) {
  const wrapper = mount(App, { props: { bridge, refreshMs: 0, now } });
  await flushPromises();
  return wrapper;
}

function installedFixture(overrides: Partial<InstalledBridge> = {}): InstalledBridge {
  return {
    status: async () => installedStatus(1),
    saveEndpoint: async () => true,
    chooseTokenFile: async () => "saved",
    reconnect: async () => undefined,
    folders: async () => "unknown",
    release: async () => ({ state: "disabled" }),
    openRelease: async () => undefined,
    ...overrides,
  };
}

function installedStatus(id: number | null, state: InstalledStatus["health"]["state"] = "compatible", credentialsId = id): InstalledStatus {
  return {
    endpoint: "http://127.0.0.1:8731", hasTokenFile: true, appVersion: "0.1.0",
    health: { state, apiVersion: 1, engineVersion: "0.1.0", connectionId: id, credentialsId, tokenReadableByOthers: false },
  };
}

describe("App", () => {
  it("설치 앱의 계좌 화면에서 정지 응답을 잃고 엔진이 정지 상태가 되어도 텔레그램 안내를 남긴다", async () => {
    const before = sampleDashboard();
    const after = sampleDashboard();
    after.safety.halted = true;
    const bridge = bridgeOf([result({ data: before }), result({ data: after })], {
      outcome: "maybe", stopped: false, alreadyHalted: false, haltedAt: null, credentialsId: 1,
      message: "엔진과의 연결이 답을 받기 전에 끊겼다.",
    });
    const installed = installedFixture({ folders: async (_id, notBefore) => notBefore === undefined ? "different" : "unknown" });
    const wrapper = mount(App, { props: { bridge, installed, refreshMs: 0 } });
    await flushPromises();
    expect(wrapper.get("[data-test=installed-folders]").text()).toContain("다른 폴더");
    await wrapper.get("[data-test=menu-account]").trigger("click");
    expect(wrapper.find("[data-test=installed-panel]").exists()).toBe(false);
    await wrapper.get("[data-test=stop-button]").trigger("click");
    await wrapper.get("[data-test=stop-confirm-button]").trigger("click");
    await flushPromises();
    expect(wrapper.get("[data-test=halted-note]").text()).toContain("긴급 정지 중");
    expect(wrapper.get("[data-test=stop-result]").text()).toContain("답을 받기 전에 끊겼다");
    const reach = wrapper.get("[data-test=installed-stop-reach]").text();
    expect(reach).toContain("매매 서비스에 닿았는지 확인하지 못했습니다");
    expect(reach).toContain("/halt");
    wrapper.unmount();
  });

  it("설치 앱에서 정지에 실패한 뒤 엔진 정지가 확인되면 문구를 바꾸고 텔레그램을 안내한다", async () => {
    const halted = sampleDashboard();
    halted.safety.halted = true;
    const failure = "정지되지 않았다. 주문이 계속 나갈 수 있다.";
    const bridge = bridgeOf([result(), result(), result({ data: halted })], {
      outcome: "not_stopped", stopped: false, alreadyHalted: false, haltedAt: null, credentialsId: 1,
      message: failure,
    });
    const installed = installedFixture({ folders: async () => "different" });
    const wrapper = mount(App, { props: { bridge, installed, refreshMs: 0 } });
    await flushPromises();
    await wrapper.get("[data-test=menu-account]").trigger("click");
    await wrapper.get("[data-test=stop-button]").trigger("click");
    await wrapper.get("[data-test=stop-confirm-button]").trigger("click");
    await flushPromises();
    expect(wrapper.get("[data-test=stop-result]").text()).toBe(failure);

    await wrapper.get("[data-test=refresh]").trigger("click");
    await flushPromises();
    expect(wrapper.get("[data-test=halted-note]").text()).toContain("긴급 정지 중");
    expect(wrapper.get("[data-test=stop-result]").text()).toBe("엔진은 정지 상태입니다.");
    expect(wrapper.get("[data-test=installed-stop-reach]").text()).toBe(
      "매매 서비스와 다른 폴더를 씁니다. 매매 서비스에 닿았는지는 확인하지 못했습니다. 매매를 멈춰야 하면 텔레그램에서 /halt를 보내세요.",
    );
    expect(wrapper.get("[data-test=stop]").text()).not.toContain("정지되지 않았을 수 있음");
    wrapper.unmount();
  });

  it("설치 앱은 준비 명령을 숨기고, 호환되지 않아도 긴급 정지는 보낸다", async () => {
    let state: InstalledStatus["health"]["state"] = "mismatch";
    const bridge = bridgeOf([result()], { outcome: "maybe", stopped: false, alreadyHalted: false, haltedAt: null, message: null });
    const installed = installedFixture({
      status: async () => installedStatus(1, state),
      reconnect: async () => { state = "compatible"; },
    });
    const wrapper = mount(App, { props: { bridge, installed, refreshMs: 0 } });
    await flushPromises();
    expect(wrapper.get("[data-test=installed-health]").text()).toContain("버전이 맞지 않습니다");
    expect(wrapper.get("[data-test=safety-unknown]").text()).toBe("정지 여부 모름");
    expect(wrapper.get("[data-test=installed-panel]").text()).not.toMatch(/deploy\/setup\.sh|uv run/);
    expect(bridge.loadDashboard).not.toHaveBeenCalled();
    await wrapper.get("[data-test=stop-button]").trigger("click");
    await wrapper.get("[data-test=stop-confirm-button]").trigger("click");
    await flushPromises();
    expect(bridge.stopTrading).toHaveBeenCalledOnce();
    expect(wrapper.get("[data-test=stop]").text()).toContain("/halt");
    const reconnect = wrapper.findAll("button").find((button) => button.text() === "다시 연결");
    expect(reconnect).toBeDefined();
    await reconnect?.trigger("click");
    await flushPromises();
    expect(bridge.loadDashboard).toHaveBeenCalledOnce();
    expect(wrapper.get("[data-test=installed-folders]").text()).toContain("확인하지 못했습니다");
    wrapper.unmount();
  });

  it("연결 번호가 바뀌면 기존 폴더 표시를 거두고 현재 연결에 다시 묻는다", async () => {
    let id = 1;
    let finish: (state: EngineFolders) => void = () => undefined;
    const second = new Promise<EngineFolders>((resolve) => { finish = resolve; });
    const folders = vi.fn((connectionId: number) => connectionId === 1 ? Promise.resolve("same" as const) : second);
    const installed = installedFixture({ status: async () => installedStatus(id), folders });
    const wrapper = mount(App, { props: { bridge: bridgeOf([result()]), installed, refreshMs: 0 } });
    await flushPromises();
    expect(wrapper.get("[data-test=installed-folders]").text()).toContain("같은 폴더를 씁니다");
    id = 2;
    await wrapper.get("[data-test=refresh]").trigger("click");
    await flushPromises();
    expect(wrapper.get("[data-test=installed-folders]").text()).toContain("확인하는 중");
    expect(folders.mock.calls.map(([connectionId]) => connectionId)).toEqual([1, 2]);
    finish("different");
    await flushPromises();
    expect(wrapper.get("[data-test=installed-folders]").text()).toContain("다른 폴더");
    wrapper.unmount();
  });

  it.each(["토큰 교체 뒤 새로 고침 없이 정지", "재연결 직후 정지", "정지 뒤 조회가 끊겼다가 복구", "파일 선택 중 정지하고 선택 취소"])(
    "%s에도 다른 폴더와 텔레그램 안내가 정지 결과 옆에 남는다",
    async (scenario) => {
      const cutoff = 1799555402000000;
      let id = 1;
      let credentialsId = 1;
      let offline = false;
      let dashboardFailed = false;
      let closeDialog: (value: "cancelled") => void = () => undefined;
      const folders = vi.fn(async (_id: number, _after?: number | null) => "different" as const);
      const data = sampleDashboard();
      data.safety.halted = null;
      const bridge = {
        loadDashboard: async () => dashboardFailed
          ? result({ data: null, failure: { kind: "unreachable", message: "fixture" } })
          : result({ data }),
        stopTrading: async () => ({
          outcome: "stopped" as const, stopped: true, alreadyHalted: false, haltedAt: null, message: null,
          credentialsId, folderCheckNotBefore: cutoff,
        }),
      };
      const installed = installedFixture({
        status: async () => offline ? installedStatus(null, "unreachable") : installedStatus(id, "compatible", credentialsId),
        folders,
        chooseTokenFile: async () => new Promise<"cancelled">((resolve) => { closeDialog = resolve; }),
      });
      const wrapper = mount(App, { props: { bridge, installed, refreshMs: 0 } });
      const refresh = async () => { await wrapper.get("[data-test=refresh]").trigger("click"); await flushPromises(); };
      await flushPromises();
      if (scenario === "토큰 교체 뒤 새로 고침 없이 정지") {
        id = 2;
        credentialsId = 2;
      } else if (scenario === "재연결 직후 정지") {
        offline = true;
        await refresh();
        offline = false;
        id = 2;
      } else if (scenario === "파일 선택 중 정지하고 선택 취소") {
        await wrapper.findAll("button").find((button) => button.text() === "토큰 파일 선택")!.trigger("click");
      }
      await wrapper.get("[data-test=stop-button]").trigger("click");
      await wrapper.get("[data-test=stop-confirm-button]").trigger("click");
      await flushPromises();
      if (scenario === "정지 뒤 조회가 끊겼다가 복구") {
        dashboardFailed = true;
        await refresh();
        expect(wrapper.get("[data-test=installed-stop-reach]").text()).toContain("/halt");
        id = 2;
        dashboardFailed = false;
        await refresh();
      } else if (scenario === "파일 선택 중 정지하고 선택 취소") {
        expect(wrapper.get("[data-test=installed-stop-reach]").text()).toContain("/halt");
        closeDialog("cancelled");
        await flushPromises();
      }
      expect(wrapper.get("[data-test=stop-result]").text()).toContain("정지했다");
      expect(wrapper.get("[data-test=stop-result]").text()).not.toContain("이전 연결");
      const warning = wrapper.get("[data-test=installed-stop-reach]").text();
      expect(warning).toContain("다른 폴더");
      expect(warning).toContain("/halt");
      expect(folders).toHaveBeenLastCalledWith(id, cutoff);
      wrapper.unmount();
    },
  );

  it("정지 전 확인이 늦게 와도 새 정지의 폴더 확인에 쓰지 않는다", async () => {
    let finishOld: (state: EngineFolders) => void = () => undefined;
    let finishNew: (state: EngineFolders) => void = () => undefined;
    const oldCheck = new Promise<EngineFolders>((resolve) => { finishOld = resolve; });
    const newCheck = new Promise<EngineFolders>((resolve) => { finishNew = resolve; });
    const cutoff = 1799555402000000;
    const folders = vi.fn((_id: number, after?: number | null) => after === undefined ? oldCheck : newCheck);
    const data = sampleDashboard();
    data.safety.halted = true;
    // Confirm first with unknown safety, then keep the stop result using a matching safety response.
    const before = sampleDashboard();
    before.safety.halted = null;
    const bridge = bridgeOf([result({ data: before }), result({ data })], {
      outcome: "stopped", stopped: true, alreadyHalted: false, haltedAt: null, message: null, credentialsId: 1, folderCheckNotBefore: cutoff,
    });
    const wrapper = mount(App, { props: { bridge, installed: installedFixture({ folders }), refreshMs: 0 } });
    await flushPromises();
    await wrapper.get("[data-test=stop-button]").trigger("click");
    await wrapper.get("[data-test=stop-confirm-button]").trigger("click");
    await flushPromises();
    expect(folders).toHaveBeenLastCalledWith(1, cutoff);
    finishOld("same");
    await flushPromises();
    expect(wrapper.get("[data-test=installed-stop-reach]").text()).toContain("확인하는 중");
    finishNew("unknown");
    await flushPromises();
    expect(wrapper.get("[data-test=installed-stop-reach]").text()).toContain("확인하지 못했습니다");
    wrapper.unmount();
  });

  it("연결 저장 오류를 별도로 보이고 접속 정보가 바뀌면 이전 정지 옆에 텔레그램을 안내한다", async () => {
    let id = 1;
    let closeDialog: (value: "saved" | "cancelled" | "failed") => void = () => undefined;
    const chooseTokenFile = vi.fn(async () => new Promise<"saved" | "cancelled" | "failed">((resolve) => { closeDialog = resolve; }));
    const bridge = bridgeOf([result()], {
      outcome: "stopped", stopped: true, alreadyHalted: false, haltedAt: null, message: null, credentialsId: 1,
    });
    const installed = installedFixture({
      status: async () => installedStatus(id), saveEndpoint: async () => false, chooseTokenFile,
      folders: async () => "same",
    });
    const wrapper = mount(App, { props: { bridge, installed, refreshMs: 0 } });
    const tokenButton = () => wrapper.findAll("button").find((button) => button.text() === "토큰 파일 선택")!;
    await flushPromises();
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(wrapper.get("[data-test=installed-save-error]").text()).toContain("주소를 저장하지 못했습니다");
    await wrapper.get("[data-test=refresh]").trigger("click");
    await flushPromises();
    expect(wrapper.find("[data-test=installed-save-error]").exists()).toBe(false);
    await tokenButton().trigger("click");
    closeDialog("failed");
    await flushPromises();
    expect(wrapper.get("[data-test=installed-save-error]").text()).toContain("토큰 파일 위치를 저장하지 못했습니다");
    await tokenButton().trigger("click");
    await wrapper.get("[data-test=stop-button]").trigger("click");
    await wrapper.get("[data-test=stop-confirm-button]").trigger("click");
    await flushPromises();
    id = 2;
    closeDialog("saved");
    await flushPromises();
    expect(wrapper.get("[data-test=stop-result]").text()).toContain("이전 연결");
    const warning = wrapper.get("[data-test=installed-stop-reach]").text();
    expect(warning).toContain("이 정지가 매매 서비스에 닿았는지 확인하지 못했습니다");
    expect(warning).toContain("/halt");
    expect(warning).not.toContain("같은 폴더를 씁니다");
    expect(wrapper.get("[data-test=installed-folders]").text()).toContain("같은 폴더를 씁니다");
    wrapper.unmount();
  });

  it("설치 앱에서 별도의 조회가 끊겨도 같은 접속 정보의 켜기 응답을 쓴다", async () => {
    let disconnected = false;
    let id = 1;
    const off = { enabled: false, changed_at: null, changed_by: null, reason: null, problem: null };
    let acknowledge: (value: AutoTradingChange) => void = () => undefined;
    const write = new Promise<AutoTradingChange>((resolve) => { acknowledge = resolve; });
    const bridge = {
      ...bridgeOf([result()]),
      loadDashboard: async () => disconnected ? result({ data: null, failure: { kind: "unreachable", message: "fixture" } }) : result(),
      loadAutoTrading: async () => ({ state: off, failure: null }),
      setAutoTrading: async () => write,
    };
    const installed = installedFixture({ status: async () => installedStatus(id) });
    const wrapper = mount(App, { props: { bridge, installed, refreshMs: 0 } });
    await flushPromises();
    await wrapper.get("[data-test=menu-account]").trigger("click");
    await flushPromises();
    await wrapper.get("[data-test=auto-on]").trigger("click");
    await wrapper.get("[data-test=auto-confirm-button]").trigger("click");
    disconnected = true;
    await wrapper.get("[data-test=refresh]").trigger("click");
    await flushPromises();
    acknowledge({ outcome: "changed", state: { ...off, enabled: true }, code: null, message: null });
    await flushPromises();
    expect(wrapper.get("[data-test=auto-headline]").text()).toBe("자동 투자: 켜짐");
    expect(wrapper.get("[data-test=auto-result]").text()).toBe("자동 투자를 켰다.");
    expect(wrapper.get("[data-test=auto-off]").attributes()).toHaveProperty("disabled");
    id = 2;
    disconnected = false;
    await wrapper.get("[data-test=refresh]").trigger("click");
    await flushPromises();
    expect(wrapper.get("[data-test=auto-headline]").text()).toBe("자동 투자: 꺼짐");
    expect(wrapper.find("[data-test=auto-result]").exists()).toBe(false);
    wrapper.unmount();
  });

  it("모의 계좌는 파란 띠에 모의매매를 크게 보이고 요약과 표를 그린다", async () => {
    const wrapper = await mounted(bridgeOf([result()]));

    expect(wrapper.get("[data-test=banner]").classes()).toContain("banner--paper");
    expect(wrapper.get("[data-test=mode]").text()).toBe("모의매매");
    expect(wrapper.get("[data-test=equity]").text()).toContain("9,899,550원");
    expect(wrapper.get("[data-test=cash]").text()).toContain("70.7%");
    expect(wrapper.findAll("[data-test=positions] tbody tr")).toHaveLength(5);
    expect(wrapper.findAll("[data-test=orders] tbody tr")).toHaveLength(4);
    expect(wrapper.get("[data-test=orders]").text()).toContain("위험 관리가 막음");
    expect(wrapper.find("[data-test=chart] svg").exists()).toBe(true);
    expect(wrapper.find("[data-test=sample]").exists()).toBe(false);
  });

  it("실계좌는 붉은 띠에 실제 매매를, 예시 자료는 예시 표시를 보인다", async () => {
    const live = sampleDashboard();
    live.account.mode = "live";
    const wrapper = await mounted(bridgeOf([result({ data: live })]));
    expect(wrapper.get("[data-test=banner]").classes()).toContain("banner--live");
    expect(wrapper.get("[data-test=mode]").text()).toBe("실제 매매 · 실제 돈");

    const sample = await mounted(bridgeOf([result({ source: "sample" })]));
    expect(sample.get("[data-test=sample]").text()).toBe("예시 자료");
  });

  it("붙은 칸의 높이만큼 scroll-padding-top을 두고 높이가 바뀌면 따라가며 떠날 때 지운다", () => {
    let resized: () => void = () => undefined;
    const disconnect = vi.fn();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          resized = callback;
        }
        observe = vi.fn();
        disconnect = disconnect;
      },
    );
    let height = 203;
    const measure = vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(() => ({ height }) as DOMRect);
    try {
      const wrapper = mount(App, { props: { bridge: null, refreshMs: 0 } });
      const padding = () => document.documentElement.style.scrollPaddingTop;
      expect(padding()).toBe("211px");
      height = 269.5;
      resized();
      expect(padding()).toBe("278px");
      wrapper.unmount();
      expect(disconnect).toHaveBeenCalledOnce();
      expect(padding()).toBe("");
    } finally {
      measure.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it("계좌 자료가 비었거나 깨졌으면 그 칸에 알린다", async () => {
    const empty = sampleDashboard();
    empty.account = { ...empty.account, status: "empty", mode: null, equity: null, cash: null, positions: [] };
    const wrapper = await mounted(bridgeOf([result({ data: empty })]));
    expect(wrapper.get("[data-test=mode]").text()).toBe("계좌 종류 모름");
    expect(wrapper.get("[data-test=account-note]").text()).toContain("계좌를 받아들인 적이 없다");

    const broken = sampleDashboard();
    broken.orders = { ...broken.orders, status: "broken", problem: "journal.jsonl 12줄이 JSON이 아님", orders: [] };
    const other = await mounted(bridgeOf([result({ data: broken })]));
    expect(other.get("[data-test=orders]").text()).toContain("자료를 읽을 수 없음: journal.jsonl 12줄이 JSON이 아님");
  });

  it("엔진에 닿지 못하면 마지막 자료를 두고 언제 것인지 함께 알린다", async () => {
    const failure = result({ data: null, fetchedAt: "2026-12-28T00:07:00+00:00", failure: { kind: "unreachable", message: "엔진에 닿지 못했다." } });
    const bridge = bridgeOf([result(), failure]);
    const wrapper = await mounted(bridge);
    await wrapper.get("[data-test=refresh]").trigger("click");
    await flushPromises();

    expect(wrapper.get("[data-test=failure]").text()).toContain("엔진에 닿지 못했다.");
    expect(wrapper.get("[data-test=failure]").text()).toContain("마지막 자료: 12월 28일 09:06");
    expect(wrapper.get("[data-test=equity]").text()).toContain("9,899,550원");
    expect(wrapper.get("[data-test=safety] .big").text()).toBe("정지 여부 모름");
    expect(wrapper.get("[data-test=safety-unknown]").text()).toBe("정지 여부 모름");
  });

  it("처음부터 닿지 못하면 받은 자료가 없다고 알린다", async () => {
    const wrapper = await mounted(bridgeOf([result({ data: null, failure: { kind: "not_configured", message: "설정이 없다." } })]));
    expect(wrapper.get("[data-test=failure]").text()).toContain("아직 받은 자료가 없다");
    expect(wrapper.get("[data-test=safety-unknown]").text()).toBe("정지 여부 모름");
    expect(wrapper.find("[data-test=equity]").exists()).toBe(false);
  });

  it("주 프로세스와 연결이 없으면 그렇게 알린다", async () => {
    const wrapper = await mounted(null);
    expect(wrapper.find("[data-test=no-bridge]").exists()).toBe(true);
    expect(wrapper.find("[data-test=stop]").exists()).toBe(false);
  });

  it("긴급 정지는 확인을 눌러야만 부르고, 취소하면 부르지 않는다", async () => {
    const bridge = bridgeOf([result(), result({ data: sampleDashboard({ halted_at: "2026-12-28T00:09:30+00:00", reason: "desktop" }) })]);
    const wrapper = await mounted(bridge);

    await wrapper.get("[data-test=stop-button]").trigger("click");
    expect(bridge.stopTrading).not.toHaveBeenCalled();
    await wrapper.get("[data-test=stop-cancel]").trigger("click");
    expect(wrapper.find("[data-test=stop-confirm]").exists()).toBe(false);
    expect(bridge.stopTrading).not.toHaveBeenCalled();

    await wrapper.get("[data-test=stop-button]").trigger("click");
    await wrapper.get("[data-test=stop-reason]").setValue("화면에서 정지");
    await wrapper.get("[data-test=stop-confirm-button]").trigger("click");
    await flushPromises();

    expect(bridge.stopTrading).toHaveBeenCalledExactlyOnceWith("화면에서 정지");
    expect(wrapper.get("[data-test=stop-result]").text()).toContain("정지했다.");
  });

  it("정지 확인을 두 번 눌러도 한 번만 보내고, 답을 기다리는 동안 취소는 꺼진다", async () => {
    let answer: (value: StopResult) => void = () => undefined;
    const bridge = bridgeOf([result()]);
    bridge.stopTrading.mockImplementation(() => new Promise<StopResult>((done) => (answer = done)));
    const wrapper = await mounted(bridge);
    await wrapper.get("[data-test=stop-button]").trigger("click");
    const confirm = wrapper.get("[data-test=stop-confirm-button]");
    void confirm.trigger("click");
    void confirm.trigger("click");
    await flushPromises();
    expect(bridge.stopTrading).toHaveBeenCalledTimes(1);
    expect(wrapper.get("[data-test=stop-cancel]").attributes("disabled")).toBeDefined();
    await wrapper.get("[data-test=stop-cancel]").trigger("click");
    expect(wrapper.find("[data-test=stop-confirm]").exists()).toBe(true);
    answer({ outcome: "maybe", stopped: false, alreadyHalted: false, haltedAt: null, message: "정지되지 않았을 수 있다. 엔진과의 연결이 답을 받기 전에 끊겼다." });
    await flushPromises();
    expect(bridge.stopTrading).toHaveBeenCalledTimes(1);
    expect(wrapper.get("[data-test=stop-result]").text()).toContain("정지되지 않았을 수 있다");
  });

  it("정지를 못 하면 안내를 보이고, 이미 정지돼 있으면 단추 대신 해제 방법을 보인다", async () => {
    const failed = bridgeOf([result()], {
      outcome: "not_stopped",
      stopped: false,
      alreadyHalted: false,
      haltedAt: null,
      message: "정지되지 않았다. 주문이 계속 나갈 수 있다. 정지 파일을 직접 만든다.",
    });
    const wrapper = await mounted(failed);
    await wrapper.get("[data-test=stop-button]").trigger("click");
    await wrapper.get("[data-test=stop-confirm-button]").trigger("click");
    await flushPromises();
    expect(wrapper.get("[data-test=stop-result]").text()).toBe("정지되지 않았다. 주문이 계속 나갈 수 있다. 정지 파일을 직접 만든다.");

    const halted = await mounted(bridgeOf([result({ data: sampleDashboard({ halted_at: "2026-12-28T00:09:30+00:00", reason: "desktop" }) })]));
    expect(halted.find("[data-test=stop-button]").exists()).toBe(false);
    expect(halted.get("[data-test=halted-note]").text()).toContain("python -m roboframework.risk resume");
    expect(halted.get("[data-test=safety]").text()).toContain("긴급 정지 켜짐");
  });

  it("종목은 이름과 코드로, 숫자 칸 제목은 오른쪽에, 목표는 모델 번호로 보인다", async () => {
    const wrapper = await mounted(bridgeOf([result()]));
    const positions = wrapper.get("[data-test=positions]");
    expect(positions.text()).toContain("삼성전자 005930");
    expect(positions.text()).toContain("069500");
    const headers = positions.findAll("th");
    expect(headers[0].classes()).not.toContain("num");
    expect(headers.slice(1).every((th) => th.classes().includes("num"))).toBe(true);
    expect(wrapper.get("[data-test=targets-label]").text()).toBe("2026-12-28 목표 · 예측 모델 33번 · 강화학습 운용 3번");
    expect(wrapper.get("[data-test=orders]").text()).toContain("주문 한 번의 한도를 넘음");
    expect(wrapper.get("[data-test=usage]").text()).toBe("오늘 주문 2,181,000원 / 하루 한도 10,000,000원 (21.8%)");
    expect(positions.text()).toContain("710,000원");
    expect(positions.get("[data-test=holdings-as-of]").text()).toBe("조회 시각 12월 28일 09:05");
    expect(wrapper.get("[data-test=cash] h2").text()).toBe("현금 비중");
    expect(wrapper.find("[data-test=market-balances]").exists()).toBe(false);
    expect(wrapper.find("[data-test=market-holdings]").exists()).toBe(false);
  });

  it("혼합 보유에서 시장·거래소와 통화를 구분하고 달러 평가액을 별도로 환산한다", async () => {
    const wrapper = await mounted(bridgeOf([result({ data: sampleDashboard(null, true) })]));
    const balances = wrapper.get("[data-test=market-balances]");
    const holdings = wrapper.get("[data-test=market-holdings]");
    expect(balances.get("tbody tr:first-child").text()).toContain("6,998,950원");
    expect(balances.get("tbody tr:nth-child(2)").findAll("th, td").map((cell) => cell.text())).toEqual([
      "USD", "1,500.25 USD", "1,363.15 USD", "1,840,593.28원",
    ]);
    const positions = holdings.findAll("tbody tr").map((row) => row.findAll("th, td").map((cell) => cell.text()));
    expect(positions).toContainEqual(["국내", "삼성전자", "005930", "KRX", "10", "KRW", "710,000원", "—"]);
    expect(positions).toContainEqual(["미국", "애플", "AAPL", "NASDAQ", "5.5", "USD", "1,234.75 USD", "1,667,221.18원"]);
    expect(positions).toContainEqual(["미국", "코카콜라", "KO", "NYSE", "2", "USD", "128.40 USD", "173,372.1원"]);
    expect(wrapper.get("[data-test=usd-krw-rate]").text()).toBe("환율 1 USD = 1,350.25원");
    expect(wrapper.get("[data-test=holdings-as-of]").text()).toBe("국내 조회 시각 12월 28일 09:05");
    expect(wrapper.get("[data-test=us-holdings-as-of]").text()).toBe("미국 조회 시각 12월 28일 13:00");
    expect(wrapper.get("[data-test=equity] h2").text()).toBe("국내 총액");
    expect(wrapper.get("[data-test=equity]").text()).toContain("9,899,550원");
    expect(balances.find("button").exists() || holdings.find("button").exists()).toBe(false);
  });

  it("국내 전용 응답에서 빠진 USD 잔고를 조회 불가로 표시한다", async () => {
    const data = sampleDashboard(null, true);
    const snapshot = data.account.market_snapshot!;
    snapshot.balances = snapshot.balances.filter((row) => row.currency === "KRW");
    snapshot.positions = snapshot.positions.filter((row) => row.market === "KR");
    const wrapper = await mounted(bridgeOf([result({ data })]));

    expect(wrapper.get("[data-test=market-holdings]").text()).toContain("삼성전자");
    expect(wrapper.get("[data-test=market-holdings]").text()).not.toContain("미국");
    const usd = wrapper.get("[data-test=market-balances] tbody tr:nth-child(2)");
    expect(usd.findAll("th, td").map((cell) => cell.text())).toEqual([
      "USD", "조회 불가", "조회 불가", "조회 불가",
    ]);
  });

  it("종목명이 없으면 티커를 쓰고 미확인 USD 예수금과 0을 구분한다", async () => {
    const data = sampleDashboard(null, true);
    const snapshot = data.account.market_snapshot!;
    const apple = snapshot.positions.find((row) => row.symbol === "AAPL")!;
    delete apple.name;
    const usd = snapshot.balances.find((row) => row.currency === "USD")!;
    usd.cash = null;
    const zeroCash = structuredClone(data);
    zeroCash.account.market_snapshot!.balances.find((row) => row.currency === "USD")!.cash = "0";
    const wrapper = await mounted(bridgeOf([result({ data }), result({ data: zeroCash })]));
    const appleRow = wrapper.findAll("[data-test=market-holdings] tbody tr").find((row) => row.get("th").text() === "AAPL")!;
    const usdCash = () => wrapper.get("[data-test=market-balances] tbody tr:nth-child(2) td").text();

    expect(appleRow.findAll("td")[1].text()).toBe("AAPL");
    expect(usdCash()).toBe("조회 불가");
    await wrapper.get("[data-test=refresh]").trigger("click");
    await flushPromises();
    expect(usdCash()).toBe("0.00 USD");
  });

  it("미국 보유 0건과 조회 실패는 따로 표시하고 국내 보유와 조회 시각은 유지한다", async () => {
    const empty = sampleDashboard(null, true);
    const snapshot = empty.account.market_snapshot!;
    snapshot.positions = snapshot.positions.filter((row) => row.market === "KR");
    snapshot.usd_krw_rate = null;
    const usd = snapshot.balances.find((row) => row.currency === "USD")!;
    usd.cash = null;
    usd.holdings_value = "0";
    const broken = structuredClone(empty);
    const failed = broken.account.market_snapshot!;
    failed.us_status = "broken";
    failed.us_as_of = null;
    failed.balances.find((row) => row.currency === "USD")!.holdings_value = null;
    const wrapper = await mounted(bridgeOf([result({ data: empty }), result({ data: broken })]));
    const usdAmounts = () => wrapper.findAll("[data-test=market-balances] tbody tr:nth-child(2) td").map((cell) => cell.text());

    expect(wrapper.get("[data-test=us-holdings-as-of]").text()).toBe("미국 조회 시각 12월 28일 13:00");
    expect(wrapper.get("[data-test=us-holdings-empty]").text()).toBe("미국 보유 종목 없음");
    expect(usdAmounts()).toEqual(["조회 불가", "0.00 USD", "조회 불가"]);

    await wrapper.get("[data-test=refresh]").trigger("click");
    await flushPromises();
    expect(wrapper.get("[data-test=us-holdings-unavailable]").text()).toBe("미국 보유 종목 조회 불가");
    expect(wrapper.find("[data-test=us-holdings-empty], [data-test=us-holdings-as-of]").exists()).toBe(false);
    expect(usdAmounts()).toEqual(["조회 불가", "조회 불가", "조회 불가"]);
    expect(wrapper.get("[data-test=holdings-as-of]").text()).toBe("국내 조회 시각 12월 28일 09:05");
    expect(wrapper.get("[data-test=market-holdings]").text()).toContain("삼성전자");
    expect(wrapper.get("[data-test=market-balances] tbody tr:first-child").text()).toContain("6,998,950원");
  });

  it("보유 0건을 조회 실패와 구분하고 실패 뒤에는 이전 종목과 금액을 표시하지 않는다", async () => {
    const mixed = sampleDashboard(null, true);
    const empty = sampleDashboard(null, true);
    empty.account.positions = [];
    empty.account.market_snapshot!.positions = [];
    const broken = sampleDashboard(null, true);
    broken.account.status = "broken";
    broken.account.as_of = null;
    broken.account.problem = "예시 계좌를 읽을 수 없습니다.";
    const wrapper = await mounted(bridgeOf([
      result({ data: empty }), result({ data: mixed }), result({ data: broken }),
    ]));
    const refresh = async () => {
      await wrapper.get("[data-test=refresh]").trigger("click");
      await flushPromises();
    };

    expect(wrapper.text()).toContain("보유 종목 없음");
    expect(wrapper.find("[data-test=market-holdings]").exists()).toBe(false);
    expect(wrapper.get("[data-test=market-balances]").text()).toContain("1,500.25 USD");
    await refresh();
    expect(wrapper.get("[data-test=market-holdings]").text()).toContain("AAPL");
    await refresh();
    const holdings = wrapper.get("[data-test=positions]");
    expect(holdings.text()).toContain("잔고와 보유 종목 조회 불가");
    expect(holdings.text()).not.toContain("보유 종목 없음");
    expect(holdings.find("table").exists()).toBe(false);
    expect(wrapper.find("[data-test=market-balances]").exists()).toBe(false);
    expect(wrapper.get("[data-test=cash]").text()).toContain("현금 조회 불가");
    expect(wrapper.get("[data-test=cash]").text()).not.toContain("6,998,950원");
  });

  it("환율을 못 읽어도 달러 평가액을 보여 주고 원화 환산액만 조회 불가로 표시한다", async () => {
    const data = sampleDashboard(null, true);
    data.account.market_snapshot!.usd_krw_rate = null;
    const wrapper = await mounted(bridgeOf([result({ data })]));
    const holdings = wrapper.get("[data-test=market-holdings]");
    expect(wrapper.get("[data-test=usd-krw-rate]").text()).toBe("환율 조회 불가");
    const apple = holdings.findAll("tbody tr").find((row) => row.get("th").text() === "AAPL")!;
    expect(apple.findAll("td").slice(-2).map((cell) => cell.text())).toEqual(["1,234.75 USD", "조회 불가"]);
    const usd = wrapper.get("[data-test=market-balances] tbody tr:nth-child(2)");
    expect(usd.findAll("td").slice(-2).map((cell) => cell.text())).toEqual(["1,363.15 USD", "조회 불가"]);
  });

  it("평가액 누락을 조회 불가로 표시하고 확인된 0은 그대로 보인다", async () => {
    const data = sampleDashboard(null, true);
    const snapshot = data.account.market_snapshot!;
    snapshot.positions.find((row) => row.symbol === "AAPL")!.value = null;
    snapshot.positions.find((row) => row.symbol === "KO")!.value = "0";
    snapshot.balances.find((row) => row.currency === "USD")!.holdings_value = null;
    const wrapper = await mounted(bridgeOf([result({ data })]));
    const values = wrapper.findAll("[data-test=market-holdings] tbody tr").slice(-2)
      .map((row) => row.findAll("td").slice(-2).map((cell) => cell.text()));
    expect(values).toEqual([["조회 불가", "조회 불가"], ["0.00 USD", "0원"]]);
    const usd = wrapper.get("[data-test=market-balances] tbody tr:nth-child(2)");
    expect(usd.findAll("td").map((cell) => cell.text())).toEqual(["1,500.25 USD", "조회 불가", "조회 불가"]);
  });

  it("긴급 정지 단추는 맨 위 띠에 있다", async () => {
    const wrapper = await mounted(bridgeOf([result()]));
    expect(wrapper.find(".top [data-test=stop-button]").exists()).toBe(true);
  });

  it("그래프는 눈금과 날짜를 두고, 점을 가리키면 그날 금액을 보인다", async () => {
    const wrapper = await mounted(bridgeOf([result()]));
    const chart = wrapper.get("[data-test=chart]");
    expect(chart.findAll("text").some((t) => t.text().endsWith("만원"))).toBe(true);
    expect(chart.text()).toContain("11월 16일");
    expect(chart.get("[data-test=chart-note]").text()).toContain("세로축은 0이 아니라");
    await chart.get("[data-test=chart-point-0]").trigger("mouseenter");
    expect(chart.get("[data-test=chart-readout]").text()).toMatch(/^2026-11-16 · [\d,]+원/);
  });

  it("화면에는 토큰이 닿지 않는다", async () => {
    const wrapper = await mounted(bridgeOf([result()]));
    expect(wrapper.html()).not.toContain(SECRET);
    expect(JSON.stringify(result())).not.toMatch(/token/i);
  });
});

describe("App 고친 점", () => {
  it("설정이 깨졌으면 긴급 정지와 다른 글을 보이고 해제 명령 없이 정지 단추를 남긴다", async () => {
    const data = sampleDashboard();
    data.safety = { ...data.safety, status: "broken", settings_ok: false, halted: true, halt: null, limits: null, used: null, problem: "risk.json이 없음" };
    const wrapper = await mounted(bridgeOf([result({ data })]));
    expect(wrapper.get("[data-test=safety]").text()).toContain("위험 관리 설정 오류");
    expect(wrapper.get("[data-test=safety]").text()).not.toContain("긴급 정지 켜짐");
    expect(wrapper.find("[data-test=halted-note]").exists()).toBe(false);
    expect(wrapper.html()).not.toContain("risk resume");
    expect(wrapper.find("[data-test=stop-button]").exists()).toBe(true);
  });

  it("정지했다고 들었어도 새 자료에서 정지가 꺼져 있으면 정지했다를 지운다", async () => {
    const bridge = bridgeOf([result()]);
    const wrapper = await mounted(bridge);
    await wrapper.get("[data-test=stop-button]").trigger("click");
    await wrapper.get("[data-test=stop-confirm-button]").trigger("click");
    await flushPromises();
    expect(bridge.stopTrading).toHaveBeenCalledOnce();
    expect(wrapper.find("[data-test=stop-result]").exists()).toBe(false);
    expect(wrapper.html()).not.toContain("정지했다.");
    expect(wrapper.get("[data-test=safety]").text()).toContain("정상");
  });

  it("정지 응답 뒤 연결을 잃으면 지난 응답으로 표시하고 외부 해제를 확인하면 지운다", async () => {
    const bridge = bridgeOf([
      result(),
      result({ data: sampleDashboard({ halted_at: "2026-12-28T00:09:30+00:00", reason: "desktop" }) }),
      result({ data: null, failure: { kind: "unreachable", message: "엔진에 닿지 못했다." } }),
      result(),
    ]);
    const wrapper = await mounted(bridge);
    await wrapper.get("[data-test=stop-button]").trigger("click");
    await wrapper.get("[data-test=stop-confirm-button]").trigger("click");
    await flushPromises();
    expect(wrapper.get("[data-test=stop-result]").text()).toBe("정지했다.");

    await wrapper.get("[data-test=refresh]").trigger("click");
    await flushPromises();
    expect(wrapper.get("[data-test=stop-result]").text()).toBe("마지막 정지 요청 응답: 정지했다.");
    expect(wrapper.find("[data-test=halted-note]").exists()).toBe(false);

    await wrapper.get("[data-test=refresh]").trigger("click");
    await flushPromises();
    expect(wrapper.find("[data-test=stop-result]").exists()).toBe(false);
    expect(wrapper.get("[data-test=safety] .big").text()).toBe("정상");
  });

  it("정지 호출이 예외를 내도 정지되지 않았을 수 있다고 보인다", async () => {
    const bridge = bridgeOf([result()]);
    bridge.stopTrading.mockRejectedValueOnce(new Error("ipc closed"));
    const wrapper = await mounted(bridge);
    await wrapper.get("[data-test=stop-button]").trigger("click");
    await wrapper.get("[data-test=stop-confirm-button]").trigger("click");
    await flushPromises();
    expect(wrapper.get("[data-test=stop-result]").text()).toContain("정지되지 않았을 수 있다");
    expect(wrapper.get("[data-test=stop-result]").classes()).toContain("stop-result--fail");
  });

  it("정지 여부를 모르면 정상이라 하지 않는다", async () => {
    const data = sampleDashboard();
    delete (data.safety as Partial<typeof data.safety>).halted;
    const wrapper = await mounted(bridgeOf([result({ data })]));
    expect(wrapper.get("[data-test=safety]").text()).toContain("정지 여부 모름");
    expect(wrapper.get("[data-test=safety]").text()).not.toContain("정상");
  });

  it("계좌 조회가 오늘 것이 아니면 날짜를 붙인 제목을 쓴다", async () => {
    const today = await mounted(bridgeOf([result()]));
    expect(today.get("[data-test=change-title]").text()).toBe("오늘 바뀐 금액");
    const later = await mounted(bridgeOf([result()]), () => new Date("2026-12-30T03:00:00Z"));
    expect(later.get("[data-test=change-title]").text()).toBe("12월 28일 계좌 조회의 바뀐 금액");
  });
});

describe("App 늦은 응답과 다른 길의 정지", () => {
  const haltedData = () => sampleDashboard({ halted_at: "2026-12-28T00:09:30+00:00", reason: "risk halt" });

  it("정지하지 못했다고 알렸어도 다른 길로 정지가 켜지면 그 글을 지운다", async () => {
    const bridge = bridgeOf([result(), result(), result({ data: haltedData() })], {
      outcome: "not_stopped",
      stopped: false,
      alreadyHalted: false,
      haltedAt: null,
      message: "정지되지 않았다. 주문이 계속 나갈 수 있다.",
    });
    const wrapper = await mounted(bridge);
    await wrapper.get("[data-test=stop-button]").trigger("click");
    await wrapper.get("[data-test=stop-confirm-button]").trigger("click");
    await flushPromises();
    // 정지 뒤 다시 읽은 자료에서도 정지가 꺼져 있으므로 실패 글이 남는다.
    expect(wrapper.get("[data-test=stop-result]").text()).toContain("정지되지 않았다");
    await wrapper.get("[data-test=refresh]").trigger("click");
    await flushPromises();
    expect(wrapper.find("[data-test=stop-result]").exists()).toBe(false);
    expect(wrapper.find("[data-test=halted-note]").exists()).toBe(true);
  });

  it("늦게 온 옛 새로 고침 응답은 버린다", async () => {
    const resolvers: Array<(value: DashboardResult) => void> = [];
    const bridge = {
      loadDashboard: vi.fn(() => new Promise<DashboardResult>((resolve) => resolvers.push(resolve))),
      stopTrading: vi.fn(),
    };
    const wrapper = mount(App, { props: { bridge, refreshMs: 0, now: () => new Date("2026-12-28T03:00:00Z") } });
    await flushPromises();
    resolvers[0](result());
    await flushPromises();
    await wrapper.get("[data-test=refresh]").trigger("click");
    await wrapper.get("[data-test=refresh]").trigger("click");
    expect(resolvers).toHaveLength(3);
    // 새 것(정지 켜짐)이 먼저 오고, 옛 것(정지 꺼짐)이 늦게 온다.
    resolvers[2](result({ data: haltedData(), fetchedAt: "2026-12-28T00:10:00+00:00" }));
    await flushPromises();
    resolvers[1](result({ fetchedAt: "2026-12-28T00:09:00+00:00" }));
    await flushPromises();
    expect(wrapper.find("[data-test=halted-note]").exists()).toBe(true);
    expect(wrapper.get("[data-test=safety]").text()).toContain("긴급 정지 켜짐");
  });
});
