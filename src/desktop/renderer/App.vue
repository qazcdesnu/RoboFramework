<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";

import type { AccountEntry, AccountOutcomes, AccountReachReport, LiveToday, TradingAccount } from "../main/accounts";
import type { AutoTradingChange, AutoTradingResult, DashboardSource, EngineStatus, StopResult } from "../main/contract";
import type { EngineFolders, InstalledBridge, InstalledStatus, ReleaseStatus } from "../main/installedTypes";
import AuthPanel from "./AuthPanel.vue";
import AccountSafetyResults from "./AccountSafetyResults.vue";
import LiveTodayPanel from "./LiveTodayPanel.vue";
import AutoTradingPanel from "./AutoTradingPanel.vue";
import { autoTradingLabel } from "./autoTrading";
import AgentsPanel from "./AgentsPanel.vue";
import {
  pickAgents,
  pickAuth,
  pickAutoTrading,
  pickBridge,
  pickDockerCleanup,
  pickFillCompare,
  pickKeys,
  pickLauncher,
  pickLinkOpener,
  pickModels,
} from "./bridge";
import DockerCleanupPanel from "./DockerCleanupPanel.vue";
import EngineBanner from "./EngineBanner.vue";
import { provideEngineConnection } from "./engineConnection";
import FillComparePanel from "./FillComparePanel.vue";
import InstalledPanel from "./InstalledPanel.vue";
import MarketHoldingsPanel from "./MarketHoldingsPanel.vue";
import SetupPanel from "./SetupPanel.vue";
import { STOP_CHECKING, stopReachLine } from "./setup";
import KeysPanel from "./KeysPanel.vue";
import ModelsPanel from "./ModelsPanel.vue";
import ModelCandidatesPanel from "./ModelCandidatesPanel.vue";
import {
  applyResult,
  cashWeight,
  equityChart,
  formatKst,
  formatPercent,
  formatWon,
  initialState,
  modeBanner,
  orderRows,
  safetySummary,
  stockLabel,
  targetsLabel,
  todayChange,
  weightGaps,
  changeTitle,
  stopOutcomeLine,
} from "./dashboard";

const props = withDefaults(
  defineProps<{ bridge?: DashboardSource | null; installed?: InstalledBridge; refreshMs?: number; now?: () => Date }>(),
  {
    bridge: undefined,
    refreshMs: 30000,
    now: () => new Date(),
  },
);

const bridge = props.bridge === undefined ? pickBridge(window) : props.bridge;
const installed = props.installed ?? window.roboframeworkInstalled ?? null;
// 회원 계정(Desktop.md 4.6, 5.4). 자료를 주는 쪽이 계정 함수를 가질 때만 칸을 그린다.
const auth = pickAuth(bridge);
// 키 관리(Desktop.md 4.7, 5.5).
const keys = pickKeys(bridge);
// 모델 관리(Desktop.md 4.8, 5.7).
const models = pickModels(bridge);
const loadModelCandidates = models?.loadModelCandidates?.bind(models) ?? null;
// 모의 체결과 백테스트의 견줌(Desktop.md 4.14, 5.12). 읽기만 한다.
const fillCompare = pickFillCompare(bridge);
// Docker 정리(Desktop.md 4.11, 5.10).
const cleanup = pickDockerCleanup(bridge);
// 전략 카드와 에이전트 멈춤(Desktop.md 4.12, 5.11). 링크 열기는 주 프로세스에만 있다.
const agents = pickAgents(bridge);
const linkOpener = pickLinkOpener(bridge as Parameters<typeof pickLinkOpener>[0]);
// 엔진 띄우기와 시작 화면(Desktop.md 4.9, 5.8).
const launcher = installed === null ? pickLauncher(bridge) : null;
// 자동 투자 켜기·끄기(Desktop.md 4.10, 5.9). 계좌 자료를 새로 읽을 때마다 함께 다시 읽는다.
const autoTrading = pickAutoTrading(bridge);
const autoResult = ref<AutoTradingResult | null>(null);
const autoRefresh = ref(0);
const accounts = ref<AccountEntry[] | null>(null);
const accountsError = ref<string | null>(null);
const selected = ref<TradingAccount>("paper");
const scoped = computed(() => accounts.value === null ? undefined : selected.value);
const liveEntry = computed(() => accounts.value?.find((entry) => entry.account === "live"));
const liveSelectable = computed(() => liveEntry.value?.setup === "ready" || liveEntry.value?.setup === "partial");
const liveToday = ref<LiveToday | null>(null);
const todayReceivedAt = ref(0);
const approvalElapsed = ref(false);
const accountReach = ref<AccountReachReport | null>(null);
const dualStop = ref(false);
const confirmingOff = ref(false);
const turningOff = ref(false);
const offResult = ref<AutoTradingChange | null>(null);
const offReadback = ref<AccountOutcomes<boolean | null>>({});
const offCredentials = ref<number | null>(null);
const offSettingsEpoch = ref(0);
let offTurn = 0;
const scopedAutoTrading = computed(() => {
  const account = scoped.value;
  return autoTrading === null || account === undefined ? autoTrading : {
    loadAutoTrading: () => autoTrading.loadAutoTrading(account),
    setAutoTrading: (enabled: boolean, reason: string) => account === "paper" && enabled
      ? autoTrading.setAutoTrading(true, reason)
      : Promise.resolve({ outcome: "refused" as const, state: null, code: "bad_request", message: "이 화면에서는 이 계좌의 자동 투자를 바꾸지 않습니다." }),
  };
});
const scopedFillCompare = computed(() => {
  const account = scoped.value;
  return fillCompare === null || account === undefined ? fillCompare : {
    loadFillDay: (day: string | null) => fillCompare.loadFillDay(day, account),
    loadFillMonth: (month: string | null) => fillCompare.loadFillMonth(month, account),
  };
});
// 메뉴(5.6): 계좌, 회원 계정, 키, 모델. 계좌 띠와 긴급 정지는 어느 화면에서나 위에 있다.
type Page = "account" | "auth" | "keys" | "models" | "candidates" | "fills" | "agents" | "cleanup" | "setup";
const pages: Array<{ id: Page; label: string }> = [
  { id: "account", label: "계좌" },
  ...(auth !== null ? [{ id: "auth" as const, label: "회원 계정" }] : []),
  ...(keys !== null ? [{ id: "keys" as const, label: "키" }] : []),
  ...(models !== null ? [{ id: "models" as const, label: "모델" }] : []),
  ...(loadModelCandidates !== null ? [{ id: "candidates" as const, label: "모델 후보" }] : []),
  ...(fillCompare !== null ? [{ id: "fills" as const, label: "체결 견줌" }] : []),
  ...(agents !== null ? [{ id: "agents" as const, label: "전략 카드" }] : []),
  ...(cleanup !== null ? [{ id: "cleanup" as const, label: "Docker 정리" }] : []),
  ...(launcher !== null || installed !== null ? [{ id: "setup" as const, label: "시작" }] : []),
];
// 메뉴 이름을 주소의 # 뒤에 붙이면 처음 화면을 고를 수 있다(그림 남기기용). 없거나 쓸 수 없는 화면이면 계좌다.
const hashPage = typeof window === "undefined" ? "" : window.location.hash.slice(1);
const page = ref<Page>(pages.some((item) => item.id === hashPage) ? (hashPage as Page) : installed === null ? "account" : "setup");
// 키 화면은 한 번 연 뒤로 메뉴를 옮겨도 지우지 않고 숨기기만 한다(요청 중의 결과와 돌릴 명령을 남기려고).
const keysOpened = ref(page.value === "keys");
// Docker 정리 화면도 한 번 연 뒤로 지우지 않고 숨긴다. 설정 바꾸기가 6분까지 걸려, 그 사이 메뉴를 옮겨도 결과와 붉은 띠를 남기기 위해서다.
const cleanupOpened = ref(page.value === "cleanup");
// 전략 카드 화면도 한 번 연 뒤로 숨기기만 한다. 결정이나 멈춤의 결과 줄과 고른 조건을 남기려고.
const agentsOpened = ref(page.value === "agents");
// 회원 계정 화면도 한 번 연 뒤로 숨기기만 한다. 로그인 요청 중에 옮겨도 결과를 남기려고. 떠날 때 비밀번호 칸은 화면이 비운다.
const authOpened = ref(page.value === "auth");
// 자동 투자 칸은 계좌 화면을 한 번 그린 뒤로 숨기기만 한다(켜기·끄기 요청 중의 결과를 남기려고).
const accountOpened = ref(page.value === "account");
watch(page, (next) => {
  if (next === "auth") {
    authOpened.value = true;
  }
  if (next === "account") {
    accountOpened.value = true;
  }
  if (next === "keys") {
    keysOpened.value = true;
  }
  if (next === "cleanup") {
    cleanupOpened.value = true;
  }
  if (next === "agents") {
    agentsOpened.value = true;
  }
});
const state = ref(initialState());
const confirming = ref(false);
const reason = ref("");
const stopping = ref(false);
const stopResult = ref<StopResult | null>(null);
const settingsEpoch = ref(0);
let timer: ReturnType<typeof setInterval> | undefined;
const engine = ref<EngineStatus | null>(null);
const engineBusy = ref(false);
const engineUnavailable = computed(() => {
  const phase = engine.value?.phase;
  return phase === "starting" || phase === "failed" || phase === "exited";
});
const installedStatus = ref<InstalledStatus | null>(null);
const installedBusy = ref(false);
const installedError = ref("");
const installedLocked = computed(() => installed !== null && (installedBusy.value || installedStatus.value?.health.state !== "compatible"));
const installedHealth = computed(() => ({
  compatible: "엔진 API에 연결했습니다.",
  mismatch: "앱과 엔진 API 버전이 맞지 않습니다.",
  not_configured: "엔진 연결을 설정해 주세요.",
  unreachable: "엔진에 연결할 수 없습니다.",
  token: "엔진 토큰을 확인해 주세요.",
  unknown: "엔진 API 호환 여부를 확인할 수 없습니다.",
}[installedStatus.value?.health.state ?? "unknown"]));
const folders = ref<EngineFolders | "checking">("unknown");
let folderSeq = 0;
let folderStarted = false;
let lastConnectionId: number | null = null;
const lastCredentialsId = ref<number | null>(null);
const stopFromPrevious = computed(() => {
  const id = stopResult.value?.credentialsId;
  return id != null && lastCredentialsId.value !== null && id < lastCredentialsId.value;
});
const currentStop = computed(() => {
  const id = stopResult.value?.credentialsId;
  return id != null && id === installedStatus.value?.health.credentialsId && !stopFromPrevious.value;
});
const installedStopFolders = computed(() => currentStop.value && !installedLocked.value ? folders.value : "unknown");
const offFromPrevious = computed(() => offSettingsEpoch.value !== settingsEpoch.value ||
  (offCredentials.value !== null && lastCredentialsId.value !== null && offCredentials.value < lastCredentialsId.value));
const release = ref<ReleaseStatus | null>(null);
const checkingRelease = ref(false);
const safetyCurrent = ref(false);
const engineConnected = ref(installed === null);
let connectionVersion = 0;
const connection = provideEngineConnection(engineConnected, disconnect);
// 긴급 정지 뒤 다시 확인한 결과의 글. 폴더가 다르면 정지가 매매에 닿지 않았을 수 있다.
const stopReach = ref<{ tone: "ok" | "danger" | "checking"; text: string } | null>(null);
let engineTimer: ReturnType<typeof setTimeout> | undefined;
let engineSeq = 0;
let movedToSetup = false;
let hasReadyEngine = false;
let unmounted = false;

function disconnect(): void {
  if (engineConnected.value) {
    connectionVersion += 1;
    engineConnected.value = false;
    if (accounts.value !== null) resetFolders();
  }
  safetyCurrent.value = false;
  liveToday.value = null;
}

function resetFolders(): void {
  folderSeq += 1;
  folderStarted = false;
  folders.value = "unknown";
  accountReach.value = null;
}

async function loadFolders(): Promise<void> {
  const id = installedStatus.value?.health.connectionId;
  const detailed = accounts.value !== null && bridge?.loadAccountReach !== undefined;
  if (installed !== null ? installedLocked.value || id == null : !detailed) return;
  const afterStop = currentStop.value || (installed === null && dualStop.value && stopResult.value !== null);
  const notBefore = afterStop ? stopResult.value?.folderCheckNotBefore ?? null : undefined;
  const seq = ++folderSeq;
  folderStarted = true;
  folders.value = "checking";
  accountReach.value = null;
  if (detailed) {
    const result = await bridge.loadAccountReach!(notBefore).catch(() => null);
    if (seq === folderSeq && !unmounted) {
      accountReach.value = result;
      folders.value = result?.status ?? "unknown";
    }
  } else if (installed !== null && id != null) {
    const result = await installed.folders(id, notBefore).catch(() => "unknown" as const);
    if (seq === folderSeq && !unmounted) folders.value = result;
  }
}

async function changeInstalled(action: () => Promise<unknown>, failed: string): Promise<void> {
  if (installedBusy.value || stopping.value || turningOff.value) {
    return;
  }
  installedBusy.value = true;
  const epoch = ++settingsEpoch.value;
  installedStatus.value = null;
  accounts.value = null;
  accountsError.value = null;
  selected.value = "paper";
  autoResult.value = null;
  confirmCancelOff();
  installedError.value = "";
  loadSeq += 1;
  resetFolders();
  state.value = initialState();
  disconnect();
  let error = "";
  try {
    const result = await action();
    if (result === false || result === "failed") error = failed;
  } catch {
    error = failed;
  } finally {
    installedBusy.value = false;
  }
  await load();
  if (settingsEpoch.value === epoch) installedError.value = error;
}

async function checkRelease(manual: boolean): Promise<void> {
  if (installed === null || checkingRelease.value) {
    return;
  }
  checkingRelease.value = true;
  release.value = await installed.release(manual).catch(() => ({ state: "unavailable" as const }));
  checkingRelease.value = false;
}

function openRelease(): void {
  void installed?.openRelease().catch(() => { release.value = { state: "unavailable" }; });
}

function showEngine(next: EngineStatus): void {
  const wasUnavailable = engineUnavailable.value;
  engine.value = next;
  if (engineUnavailable.value) {
    disconnect();
  } else {
    hasReadyEngine = true;
    if (wasUnavailable) {
      void load(false);
      engineConnected.value = true;
    }
  }
  // 첫 시작 실패만 시작 화면으로 옮긴다. 이후에는 보고 있던 화면에 다시 띄우기 단추를 보인다.
  if (!hasReadyEngine && !movedToSetup && (next.phase === "failed" || next.phase === "exited")) {
    movedToSetup = true;
    page.value = "setup";
  }
}

async function loadEngine(): Promise<void> {
  if (launcher === null) {
    return;
  }
  const seq = ++engineSeq;
  let next: EngineStatus;
  try {
    next = await launcher.engineStatus();
  } catch {
    if (seq === engineSeq) {
      scheduleEngine();
    }
    return;
  }
  if (seq === engineSeq) {
    showEngine(next);
  }
  scheduleEngine();
}

function scheduleEngine(): void {
  if (engineTimer !== undefined) {
    clearTimeout(engineTimer);
  }
  if (unmounted || props.refreshMs <= 0) {
    return;
  }
  // 띄우는 중이면 1초마다, 그 밖이면 계좌와 같은 간격으로 읽는다.
  engineTimer = setTimeout(() => void loadEngine(), engine.value?.phase === "starting" ? 1000 : props.refreshMs);
}

async function restartEngine(): Promise<void> {
  if (launcher === null || engineBusy.value) {
    return;
  }
  engineBusy.value = true;
  try {
    const seq = ++engineSeq;
    const next = await launcher.startEngine();
    if (seq === engineSeq) {
      showEngine(next);
    }
  } catch {
    // 상태를 다시 읽어 보인다.
  } finally {
    engineBusy.value = false;
  }
  await loadEngine();
}

async function recheckAfterStop(): Promise<void> {
  // 정지를 먼저 보낸 뒤 폴더가 매매 컨테이너와 같은지 다시 본다.
  if (launcher === null) {
    return;
  }
  stopReach.value = { tone: "checking", text: STOP_CHECKING };
  const pending = stopReach.value;
  try {
    const seq = ++engineSeq;
    const next = await launcher.recheckEngine();
    if (seq === engineSeq) {
      showEngine(next);
    }
    if (stopReach.value === pending) {
      stopReach.value = stopReachLine(next.recheck);
    }
  } catch {
    if (stopReach.value === pending) {
      stopReach.value = stopReachLine({ exitCode: null, check: null, at: "", reason: "error" });
    }
  }
}

const data = computed(() => state.value.data);
const account = computed(() => data.value?.account ?? null);
const marketSnapshot = computed(() => account.value?.status === "ok" ? account.value.market_snapshot ?? null : null);
const banner = computed(() => modeBanner(scoped.value ?? account.value?.mode ?? null));
const change = computed(() => todayChange(account.value, data.value?.history ?? null, props.now()));
const cash = computed(() => cashWeight(account.value));
const chart = computed(() => equityChart(data.value?.history ?? null, 760, 200));
const hovered = ref<number | null>(null);
const hoveredPoint = computed(() => (hovered.value === null ? null : (chart.value?.points[hovered.value] ?? null)));
const gaps = computed(() => weightGaps(data.value?.targets ?? null, account.value));
const orders = computed(() => orderRows(data.value?.orders.orders ?? []));
const freshSafety = computed(() => safetyCurrent.value ? data.value?.safety ?? null : null);
const safety = computed(() => safetySummary(freshSafety.value, scoped.value === "live"));
const safetyUnknown = computed(() => (installedLocked.value || engineUnavailable.value || !state.value.loading) && (safety.value === null || safety.value.state === "unknown"));
const halted = computed(() => safety.value?.state === "halted" ? true : safety.value?.state === "running" ? false : null);
const engineHaltedAfterStopFailure = computed(() => currentStop.value && stopResult.value?.outcome === "not_stopped" && halted.value === true);
const positions = computed(() =>
  [...(account.value?.positions ?? [])].sort((a, b) => Number(b.value ?? 0) - Number(a.value ?? 0)),
);

function weightOf(value: string | null): string {
  const equity = Number(account.value?.equity ?? NaN);
  if (value === null || !(equity > 0)) {
    return "—";
  }
  return formatPercent(Number(value) / equity, 1);
}

function statusNote(status: string | undefined, problem: string | null | undefined): string | null {
  if (status === "empty") {
    return scoped.value === "live" ? "아직 자료 없음" : "자료 없음";
  }
  if (status === "broken") {
    return `자료를 읽을 수 없음: ${problem ?? "까닭 모름"}`;
  }
  return null;
}

// 새로 고침마다 번호를 매겨, 늦게 온 옛 응답이 새 응답을 덮지 않게 한다.
let loadSeq = 0;

async function load(refreshAuto = true): Promise<void> {
  if (bridge === null) {
    state.value = { ...state.value, loading: false };
    return;
  }
  if (installedBusy.value) {
    return;
  }
  const seq = ++loadSeq;
  if (installed !== null) {
    const status = await installed.status().catch(() => null);
    if (seq !== loadSeq) {
      return;
    }
    installedStatus.value = status;
    const credentialsId = status?.health.credentialsId;
    if (credentialsId != null && (lastCredentialsId.value === null || credentialsId > lastCredentialsId.value)) {
      if (lastCredentialsId.value !== null) {
        accounts.value = null;
        selected.value = "paper";
        autoResult.value = null;
      }
      lastCredentialsId.value = credentialsId;
    }
    const id = status?.health.connectionId ?? null;
    if (id !== null && id !== lastConnectionId) {
      lastConnectionId = id;
      resetFolders();
      state.value = initialState();
      disconnect();
    }
    if (installedLocked.value) {
      state.value = { ...initialState(), loading: false };
      resetFolders();
      disconnect();
      return;
    }
    installedError.value = "";
  }
  if (bridge.loadAccounts) {
    const result = await bridge.loadAccounts().catch(() => ({ kind: "unknown" as const, message: "계좌 목록을 확인하지 못했습니다." }));
    if (seq !== loadSeq || unmounted) return;
    accountsError.value = result.kind === "unknown" ? result.message : null;
    if (result.kind === "supported") {
      if (accounts.value === null) resetFolders();
      accounts.value = result.accounts;
      if (selected.value === "live" && !liveSelectable.value) {
        state.value = { ...initialState(), loading: false };
        autoResult.value = null;
        liveToday.value = null;
        safetyCurrent.value = false;
        if (!folderStarted && !stopping.value) void loadFolders();
        return;
      }
    } else if (result.kind === "legacy" && accounts.value !== null) {
      accounts.value = null;
      selected.value = "paper";
      state.value = initialState();
      liveToday.value = null;
      autoResult.value = null;
      resetFolders();
    }
  }
  if (!folderStarted && !stopping.value && (installed !== null || accounts.value !== null)) void loadFolders();
  const requested = scoped.value;
  const version = connectionVersion;
  if (requested === "live" && bridge.loadLiveToday) {
    void bridge.loadLiveToday().catch(() => null).then((result) => {
      if (seq !== loadSeq || version !== connectionVersion || scoped.value !== requested || unmounted) return;
      todayReceivedAt.value = performance.now();
      liveToday.value = result?.account === "live" ? result : null;
      approvalElapsed.value = liveToday.value?.question.state === "waiting" &&
        Date.parse(liveToday.value.question.expires_at ?? "") <= Date.parse(liveToday.value.as_of ?? "");
    });
  }
  if (refreshAuto) {
    autoRefresh.value += 1;
  }
  let result;
  let ipcFailed = false;
  try {
    result = await (requested === undefined ? bridge.loadDashboard() : bridge.loadDashboard(requested));
  } catch {
    ipcFailed = true;
    result = {
      source: state.value.source ?? "engine",
      fetchedAt: props.now().toISOString(),
      data: null,
      failure: { kind: "bad_response" as const, message: "주 프로세스에서 자료를 받지 못했다." },
    };
  }
  if (seq !== loadSeq || scoped.value !== requested || unmounted) {
    // 그 사이에 더 새 읽기를 시작했다. 이 답은 옛 것이므로 버린다.
    return;
  }
  if (installed !== null && (ipcFailed || result.failure?.kind === "unreachable" || result.failure?.kind === "unauthorized" || result.failure?.kind === "not_configured")) {
    installedStatus.value = null;
    state.value = { ...initialState(), loading: false };
    resetFolders();
    disconnect();
    return;
  }
  state.value = applyResult(state.value, result);
  if (!engineUnavailable.value && version === connectionVersion) {
    if (result.failure === null && result.data !== null) {
      engineConnected.value = true;
    } else if (ipcFailed || result.failure?.kind === "not_configured") {
      disconnect();
    } else {
      connection.reportFailure(result.failure?.kind);
    }
  }
  safetyCurrent.value = !engineUnavailable.value && engineConnected.value && version === connectionVersion && state.value.failure === null;
  if (dualStop.value || result.failure !== null || stopResult.value === null || (installed !== null && !currentStop.value)) {
    return;
  }
  // 정지 여부를 모르는 응답은 해제를 확인한 것이 아니다.
  if (stopResult.value.outcome === "stopped" && halted.value === false) {
    stopResult.value = null;
    stopReach.value = null;
  }
  // 설치 앱에서 엔진 쪽 정지 상태만으로는 매매 서비스에 닿았는지 확인할 수 없다.
  else if (installed === null && stopResult.value.outcome !== "stopped" && halted.value === true) {
    stopResult.value = null;
  }
}

function selectAccount(account: TradingAccount): void {
  if (account === selected.value || (account === "live" && !liveSelectable.value)) return;
  selected.value = account;
  state.value = initialState();
  hovered.value = null;
  liveToday.value = null;
  approvalElapsed.value = false;
  autoResult.value = null;
  safetyCurrent.value = false;
  void load();
}

function checkApprovalExpiry(): void {
  approvalElapsed.value = true;
  void load(false);
}

function confirmCancelOff(): void {
  if (!turningOff.value) confirmingOff.value = false;
}

async function turnOffBoth(): Promise<void> {
  if (autoTrading === null || turningOff.value || installedLocked.value || engineUnavailable.value) return;
  turningOff.value = true;
  offSettingsEpoch.value = settingsEpoch.value;
  offCredentials.value = lastCredentialsId.value;
  offReadback.value = {};
  const turn = ++offTurn;
  try {
    offResult.value = await autoTrading.setAutoTrading(false, "");
  } catch {
    offResult.value = { outcome: "unknown", state: null, code: null, message: null };
  } finally {
    turningOff.value = false;
    confirmingOff.value = false;
  }
  if (!offFromPrevious.value && !stopping.value) resetFolders();
  void load();
  for (const account of ["paper", "live"] as const) {
    void autoTrading.loadAutoTrading(account).catch(() => null).then((reread) => {
      if (turn !== offTurn || offFromPrevious.value || unmounted) return;
      offReadback.value = { ...offReadback.value, [account]: reread?.state?.enabled ?? null };
    });
  }
}

function refresh(): void {
  void load();
  void loadEngine();
}

async function confirmStop(): Promise<void> {
  // 두 번 눌러도 정지는 한 번만 보낸다(단추가 꺼지기 전의 두 번째 누름).
  if (bridge === null || stopping.value) {
    return;
  }
  stopping.value = true;
  dualStop.value = accounts.value !== null;
  stopReach.value = null;
  if (installed !== null || dualStop.value) {
    resetFolders();
  }
  let response: StopResult;
  try {
    response = await bridge.stopTrading(reason.value);
  } catch {
    response = {
      outcome: "maybe",
      stopped: false,
      alreadyHalted: false,
      haltedAt: null,
      message: "정지되지 않았을 수 있다. 정지를 보내다가 오류가 났다. 증권사 앱과 엔진 상태를 확인한다.",
    };
  } finally {
    stopping.value = false;
    confirming.value = false;
  }
  stopResult.value = response;
  if (response.accounts !== undefined) dualStop.value = true;
  await Promise.all([load(), installed === null && !dualStop.value ? recheckAfterStop() : undefined]);
}

function cancelStop(): void {
  // 보낸 정지는 거둘 수 없으므로 요청 중에는 취소하지 않는다.
  if (stopping.value) {
    return;
  }
  confirming.value = false;
  reason.value = "";
}

// 위에 붙은 칸의 높이만큼 문서의 scroll-padding-top을 둔다. 키보드의 초점이 그 밑에 숨지 않게 한다(5.6).
const topBar = ref<HTMLElement | null>(null);
let topObserver: ResizeObserver | undefined;

function padScroll(): void {
  if (topBar.value !== null) {
    document.documentElement.style.scrollPaddingTop = `${Math.ceil(topBar.value.getBoundingClientRect().height) + 8}px`;
  }
}

onMounted(() => {
  padScroll();
  if (topBar.value !== null) {
    topObserver = new ResizeObserver(padScroll);
    topObserver.observe(topBar.value);
  }
  void load();
  void loadEngine();
  void checkRelease(false);
  if (bridge !== null && props.refreshMs > 0) {
    timer = setInterval(() => void load(), props.refreshMs);
  }
});

onUnmounted(() => {
  unmounted = true;
  topObserver?.disconnect();
  document.documentElement.style.scrollPaddingTop = "";
  if (timer !== undefined) {
    clearInterval(timer);
  }
  if (engineTimer !== undefined) {
    clearTimeout(engineTimer);
  }
});
</script>

<template>
  <div class="page">
    <div ref="topBar" class="top">
      <header class="banner" :class="`banner--${banner.tone}`" data-test="banner">
        <div class="banner__mode">
          <span data-test="mode">{{ scoped === "live" ? "실전 계좌 · 실제 돈" : scoped === "paper" ? "모의 계좌" : banner.label }}</span>
          <span v-if="state.source === 'sample'" class="banner__sample" data-test="sample">예시 자료</span>
        </div>
        <div class="banner__meta">
          <span data-test="fetched-at">읽은 시각 {{ formatKst(state.dataFetchedAt) }}</span>
          <button type="button" class="ghost" data-test="refresh" :disabled="bridge === null" @click="refresh">새로 고침</button>
          <template v-if="bridge !== null">
            <span v-if="safety?.emergencyHalted" class="halted-badge" data-test="halted-note">
              {{ scoped === undefined ? "긴급 정지 중" : "엔진 정지 파일 있음" }}<template v-if="scoped === undefined"> — 해제는 <code>python -m roboframework.risk resume</code></template>
            </span>
            <span v-if="safetyUnknown" class="safety-unknown" data-test="safety-unknown">정지 여부 모름</span>
            <button v-if="(accounts || !safety?.emergencyHalted) && !confirming" type="button" class="danger" data-test="stop-button" @click="confirming = true">긴급 정지</button>
            <button v-if="accounts && autoTrading" type="button" class="ghost" :disabled="turningOff || installedLocked || engineUnavailable" data-test="all-auto-off" @click="confirmingOff = true">자동 투자 끄기</button>
          </template>
        </div>
      </header>
      <div v-if="accounts" class="account-picker" role="group" aria-label="조회 계좌">
        <button type="button" :aria-pressed="selected === 'paper'" data-test="account-paper" @click="selectAccount('paper')">모의</button>
        <button type="button" :aria-pressed="selected === 'live'" :disabled="!liveSelectable" :aria-describedby="liveEntry?.setup === 'not_given' ? 'live-not-given' : undefined" data-test="account-live" @click="selectAccount('live')">
          실전<span v-if="liveEntry?.setup === 'partial'"> · 일부 설정 누락</span>
        </button>
        <span v-if="liveEntry?.setup === 'not_given'" id="live-not-given" data-test="live-not-given">이 엔진은 실전을 모릅니다.</span>
      </div>
      <p v-if="accountsError" class="notice notice--warn" role="status">{{ accountsError }}</p>
      <section v-if="confirmingOff" class="stop" data-test="all-off-confirm">
        <p><strong>두 계좌 모두 자동 투자를 끌까요?</strong> 다음 매매 회차부터 새 주문을 쉽니다. 이미 낸 주문은 취소되지 않습니다.</p>
        <button type="button" :disabled="turningOff || installedLocked || engineUnavailable" data-test="confirm-all-off" @click="turnOffBoth">두 계좌 모두 끄기</button>
        <button type="button" :disabled="turningOff" @click="confirmCancelOff">취소</button>
      </section>
      <section v-if="bridge !== null && (confirming || (!dualStop && (stopResult || stopReach)))" class="stop" data-test="stop">
        <div v-if="confirming" class="confirm" data-test="stop-confirm">
          <p><strong>{{ accounts && liveEntry?.setup !== 'not_given' ? "두 계좌 모두 긴급 정지할까요?" : "정말 정지할까요?" }}</strong> 정지하면 엔진이 새 주문을 내지 않는다. 이미 낸 주문은 증권사 앱에서 확인한다.</p>
          <input v-model="reason" maxlength="200" placeholder="까닭(선택)" data-test="stop-reason" />
          <button type="button" class="danger" data-test="stop-confirm-button" :disabled="stopping" @click="confirmStop">정말 정지한다</button>
          <button type="button" class="plain" data-test="stop-cancel" :disabled="stopping" @click="cancelStop">취소</button>
        </div>
        <p v-if="stopResult && !dualStop" class="stop-result" :class="{ 'stop-result--fail': stopResult.outcome !== 'stopped' }" data-test="stop-result">
          <span v-if="stopFromPrevious">이전 연결의 정지 요청 응답. </span><span v-else-if="stopResult.outcome === 'stopped' && halted !== true">마지막 정지 요청 응답: </span>{{ engineHaltedAfterStopFailure ? '엔진은 정지 상태입니다.' : stopOutcomeLine(stopResult) }}
        </p>
        <p v-if="!dualStop && installed !== null && stopResult && stopResult.outcome !== 'stopped' && !engineHaltedAfterStopFailure" class="stop-reach stop-reach--danger">
          정지되지 않았을 수 있음. 텔레그램에서 <code>/halt</code>를 보내세요.
        </p>
        <p v-if="!dualStop && installed !== null && stopResult" class="stop-reach" data-test="installed-stop-reach">
          <template v-if="installedStopFolders === 'same'">엔진 API와 매매 서비스가 같은 폴더를 씁니다.</template>
          <template v-else>
            <span v-if="installedStopFolders === 'different'">매매 서비스와 다른 폴더를 씁니다. </span>
            <span v-else-if="installedStopFolders === 'checking'">매매 서비스와 같은 폴더를 쓰는지 확인하는 중입니다. </span>
            <span v-if="engineHaltedAfterStopFailure">매매 서비스에 닿았는지는 확인하지 못했습니다.</span>
            <span v-else-if="installedStopFolders === 'unknown'">이 정지가 매매 서비스에 닿았는지 확인하지 못했습니다.</span>
            매매를 멈춰야 하면 텔레그램에서 <code>/halt</code>를 보내세요.
          </template>
        </p>
        <p v-if="!dualStop && stopReach" class="stop-reach" :class="`stop-reach--${stopReach.tone}`" data-test="stop-reach">{{ stopReach.text }}</p>
      </section>
      <EngineBanner
        v-if="engine !== null && page !== 'setup'"
        :status="engine"
        :busy="engineBusy"
        :show-setup-link="true"
        @restart="restartEngine"
        @open-setup="page = 'setup'"
      />
      <nav v-if="pages.length > 1" class="menu" data-test="menu">
        <button
          v-for="item in pages"
          :key="item.id"
          type="button"
          class="menu__item"
          :class="{ 'menu__item--active': page === item.id }"
          :aria-current="page === item.id ? 'page' : undefined"
          :data-test="`menu-${item.id}`"
          @click="page = item.id"
        >
          {{ item.label }}
          <span v-if="item.id === 'account' && scoped === 'live' && liveToday?.question.state === 'waiting' && !approvalElapsed" class="approval-badge">승인 대기</span>
        </button>
      </nav>
    </div>

    <AccountSafetyResults v-if="dualStop && stopResult" :stop="stopResult" :reach="stopFromPrevious ? null : accountReach" :previous="stopFromPrevious" />
    <AccountSafetyResults v-if="offResult" :off="offResult" :reach="offFromPrevious ? null : accountReach" :reread="offReadback" :previous="offFromPrevious" />
    <LiveTodayPanel v-if="scoped === 'live' && liveSelectable && !installedLocked" v-show="page === 'account'"
      :today="liveToday" :received-at="todayReceivedAt" @expiry="checkApprovalExpiry" />

    <p v-if="bridge === null" class="notice" data-test="no-bridge">
      주 프로세스와 연결되지 않았다. 앱으로 켜거나, 브라우저라면 주소에 <code>?sample=1</code>을 붙인다.
    </p>

    <p v-if="state.failure" class="notice notice--warn" data-test="failure">
      {{ state.failure.message }}
      <span v-if="state.data"> · 마지막 자료: {{ formatKst(state.dataFetchedAt) }}</span>
      <span v-else> · 아직 받은 자료가 없다.</span>
    </p>

    <SetupPanel v-if="launcher !== null && page === 'setup'" :launcher="launcher" :status="engine" :busy="engineBusy" @restart="restartEngine" />
    <InstalledPanel
      v-if="installed !== null && page === 'setup'"
      :status="installedStatus" :health-text="installedHealth" :save-error="installedError" :folders="folders" :release="release"
      :busy="installedBusy || stopping" :checking-release="checkingRelease"
      @save="(endpoint) => changeInstalled(() => installed!.saveEndpoint(endpoint), '로컬 주소를 저장하지 못했습니다.')"
      @choose="changeInstalled(() => installed!.chooseTokenFile(), '토큰 파일 위치를 저장하지 못했습니다.')"
      @reconnect="changeInstalled(() => installed!.reconnect(), '다시 연결하지 못했습니다.')"
      @release="checkRelease(true)" @open="openRelease"
    />
    <p v-if="installedLocked && page !== 'setup'" class="notice notice--warn" role="status">
      {{ installedHealth }} <button type="button" @click="page = 'setup'">연결 설정 보기</button>
    </p>

    <template v-if="!installedLocked">
    <template v-if="page === 'account'">
    <p v-if="bridge !== null && state.loading" class="notice" data-test="loading">자료를 읽는 중</p>

    <template v-if="data">
      <section class="cards">
        <article class="card" data-test="equity">
          <h2>{{ marketSnapshot ? "국내 총액" : "총액" }}</h2>
          <template v-if="account?.status === 'ok'">
            <p class="big">{{ scoped === 'live' && account.equity == null ? "총액 모름" : formatWon(account.equity) }}</p>
            <p class="small">계좌 조회 {{ formatKst(account.as_of) }} · 가격 {{ account.prices_as_of ?? "—" }}</p>
            <p v-if="account.problem" class="small warn">{{ account.problem }}</p>
          </template>
          <p v-else class="muted" data-test="account-note">
            {{ statusNote(account?.status, account?.problem) }}<span v-if="account?.status === 'empty' && scoped !== 'live'"> — 계좌를 받아들인 적이 없다</span>
          </p>
        </article>
        <article class="card" data-test="change">
          <h2 data-test="change-title">{{ marketSnapshot ? "국내 " : "" }}{{ changeTitle(change) }}</h2>
          <template v-if="change">
            <p class="big" :class="Number(change.amount) < 0 ? 'down' : 'up'">{{ formatWon(change.amount, true) }}</p>
            <p class="small">{{ formatPercent(change.rate, 2, true) }} · {{ change.since }} 대비<span v-if="change.transfers !== 0"> · 입출금 {{ formatWon(String(change.transfers), true) }} 뺌</span></p>
          </template>
          <p v-else class="muted">견줄 날이 없다</p>
        </article>
        <article class="card" data-test="cash">
          <h2>{{ marketSnapshot ? "국내 현금 비중" : "현금 비중" }}</h2>
          <p class="big">{{ scoped === 'live' && cash === null ? "모름" : formatPercent(cash, 1) }}</p>
          <p v-if="account?.status === 'broken'" class="small">현금 조회 불가</p>
          <p v-else class="small">현금 {{ scoped === 'live' && account?.cash == null ? "모름" : formatWon(account?.cash ?? null) }}</p>
        </article>
        <article
          class="card"
          :class="{ 'card--halted': safety?.state === 'halted' || safety?.state === 'settings_broken', 'card--unknown': safetyUnknown }"
          data-test="safety"
        >
          <h2>안전 상태</h2>
          <template v-if="safety">
            <p class="big">{{ safety.headline }}</p>
            <p class="small">{{ safety.detail }}</p>
            <p v-if="safety.usageLine" class="small" data-test="usage">{{ safety.usageLine }}</p>
          </template>
          <p v-else class="big">정지 여부 모름</p>
          <p v-if="autoTrading !== null" class="small" data-test="safety-auto">{{ autoTradingLabel(autoResult, scoped !== undefined) }}</p>
          <p v-if="freshSafety" class="small">{{ formatKst(freshSafety.as_of) }}</p>
        </article>
      </section>
    </template>
    </template>
    </template>

    <!-- 자동 투자 칸은 계좌 화면 밖에 두고 숨기기만 한다(5.6). 자리는 요약 칸 바로 아래 그대로다. -->
    <AutoTradingPanel
      v-if="scopedAutoTrading !== null && accountOpened && (installed !== null || data || (scoped === 'live' && liveSelectable))"
      v-show="page === 'account' && ((!installedLocked && data !== null) || (installedLocked && autoResult?.state != null))"
      :key="`${settingsEpoch}:${scoped ?? 'legacy'}`"
      :source="scopedAutoTrading"
      :paper-enable-only="scoped === 'paper'"
      :read-only="scoped === 'live'"
      :halted="halted"
      :refresh-key="autoRefresh"
      :active="page === 'account'"
      :installed="installed !== null"
      :locked="installedLocked"
      :credentials-id="installedStatus?.health.credentialsId"
      @state="autoResult = $event"
    />

    <template v-if="!installedLocked">
    <template v-if="page === 'account'">
    <template v-if="data">
      <section class="panel" data-test="chart">
        <h2>{{ marketSnapshot ? "국내 총액 그래프" : "총액 그래프" }} <span class="small">{{ formatKst(data.history.as_of) }}</span></h2>
        <svg v-if="chart" viewBox="0 0 760 200" class="chart" role="img" aria-label="날마다의 총액" @mouseleave="hovered = null">
          <g v-for="tick in chart.yTicks" :key="tick.label">
            <line :x1="chart.left" x2="752" :y1="tick.y" :y2="tick.y" class="chart__grid" />
            <text :x="chart.left - 6" :y="tick.y + 4" class="chart__label" text-anchor="end">{{ tick.label }}</text>
          </g>
          <text v-for="label in chart.xLabels" :key="label.label" :x="label.x" y="194" class="chart__label" text-anchor="middle">{{ label.label }}</text>
          <line v-if="chart.baselineY !== null" :x1="chart.left" x2="752" :y1="chart.baselineY" :y2="chart.baselineY" class="chart__baseline" />
          <path :d="chart.path" class="chart__line" />
          <circle v-for="point in chart.points.filter((p) => p.transfer)" :key="`t${point.day}`" :cx="point.x" :cy="point.y" r="4" class="chart__transfer" />
          <circle v-if="hoveredPoint" :cx="hoveredPoint.x" :cy="hoveredPoint.y" r="4" class="chart__hover" />
          <rect
            v-for="(point, i) in chart.points"
            :key="point.day"
            :x="point.x - 6"
            y="0"
            width="12"
            height="178"
            class="chart__hit"
            :data-test="`chart-point-${i}`"
            @mouseenter="hovered = i"
          >
            <title>{{ point.day }} {{ formatWon(String(point.value)) }}</title>
          </rect>
        </svg>
        <p v-else class="muted">{{ statusNote(data.history.status, data.history.problem) ?? "그래프를 그릴 날이 부족하다" }}</p>
        <p v-if="chart" class="small" data-test="chart-note">
          <span v-if="hoveredPoint" class="chart__readout" data-test="chart-readout">{{ hoveredPoint.day }} · {{ formatWon(String(hoveredPoint.value)) }} · </span>
          <span v-if="!chart.zeroBased">세로축은 0이 아니라 {{ chart.yTicks[0]?.label }}에서 시작한다 · </span>
          점선은 기준 평가액 {{ formatWon(data.history.baseline_equity) }} · 점에 마우스를 올리면 그날 금액이 보인다
        </p>
      </section>

      <div class="columns" :class="{ 'columns--single': marketSnapshot !== null }">
        <MarketHoldingsPanel v-if="marketSnapshot" :snapshot="marketSnapshot" :as-of="account?.as_of ?? null" />
        <section v-else class="panel" data-test="positions">
          <h2>보유 종목 <span class="small" data-test="holdings-as-of">조회 시각 {{ formatKst(account?.as_of) }}</span></h2>
          <table v-if="account?.status === 'ok' && positions.length">
            <thead>
              <tr><th>종목</th><th class="num">수량</th><th class="num">평균가</th><th class="num">현재가</th><th class="num">평가 금액</th><th class="num">손익</th><th class="num">비중</th></tr>
            </thead>
            <tbody>
              <tr v-for="row in positions" :key="row.symbol">
                <td>{{ stockLabel(row.symbol, row.name) }}</td>
                <td class="num">{{ row.quantity }}</td>
                <td class="num">{{ formatWon(row.average_price) }}</td>
                <td class="num">{{ formatWon(row.price) }}</td>
                <td class="num">{{ formatWon(row.value) }}</td>
                <td class="num" :class="Number(row.profit ?? 0) < 0 ? 'down' : 'up'">
                  {{ formatWon(row.profit, true) }} ({{ formatPercent(row.profit_rate, 2, true) }})
                </td>
                <td class="num">{{ weightOf(row.value) }}</td>
              </tr>
            </tbody>
          </table>
          <p v-else-if="account?.status === 'broken'" class="muted" data-test="holdings-unavailable">잔고와 보유 종목 조회 불가</p>
          <p v-else class="muted">{{ statusNote(account?.status, account?.problem) ?? "보유 종목 없음" }}</p>
        </section>

        <section class="panel" data-test="gaps">
          <h2>{{ marketSnapshot ? "국내 목표와 실제 비중" : "목표와 실제 비중" }} <span class="small" data-test="targets-label">{{ targetsLabel(data.targets) }}</span></h2>
          <table v-if="data.targets.status === 'ok'">
            <thead><tr><th>종목</th><th class="num">목표</th><th class="num">실제</th><th class="num">차이</th></tr></thead>
            <tbody>
              <tr v-for="row in gaps" :key="row.symbol">
                <td>{{ row.label }}</td>
                <td class="num">{{ formatPercent(row.target, 1) }}</td>
                <td class="num">{{ formatPercent(row.actual, 1) }}</td>
                <td class="num">{{ row.gap === null ? "—" : `${formatPercent(row.gap, 1, true).replace("%", "")}%p` }}</td>
              </tr>
            </tbody>
          </table>
          <p v-else class="muted">{{ statusNote(data.targets.status, data.targets.problem) }}</p>
        </section>
      </div>

      <section class="panel" data-test="orders">
        <h2>주문과 체결 <span class="small">{{ formatKst(data.orders.as_of) }}</span></h2>
        <table v-if="orders.length">
          <thead>
            <tr><th>날짜</th><th>종목</th><th>구분</th><th class="num">수량</th><th>결과</th><th class="num">체결</th><th class="num">평균가</th><th>막힌 까닭</th></tr>
          </thead>
          <tbody>
            <tr v-for="row in orders" :key="row.id">
              <td>{{ row.day }}</td>
              <td>{{ row.symbol }}</td>
              <td>{{ row.side }}</td>
              <td class="num">{{ row.quantity }}</td>
              <td :class="{ warn: row.warn }">{{ row.result }}</td>
              <td class="num">{{ row.filled }}</td>
              <td class="num">{{ row.averagePrice }}</td>
              <td>{{ row.reasons }}</td>
            </tr>
          </tbody>
        </table>
        <p v-else class="muted">{{ statusNote(data.orders.status, data.orders.problem) ?? "주문 없음" }}</p>
      </section>
    </template>
    </template>

    <AuthPanel v-if="auth !== null && authOpened" v-show="page === 'auth'" :auth="auth" :active="page === 'auth'" />
    <ModelsPanel v-if="models !== null && page === 'models'" :models="models" :shown-failure="state.failure?.message ?? null" />
    <ModelCandidatesPanel v-if="loadModelCandidates !== null && page === 'candidates'" :load="loadModelCandidates" />
    <FillComparePanel v-if="scopedFillCompare !== null && page === 'fills' && (scoped !== 'live' || liveSelectable)" :key="scoped ?? 'legacy'" :live="scoped === 'live'" :source="scopedFillCompare" :shown-failure="state.failure?.message ?? null" />
    <AgentsPanel
      v-if="agents !== null && agentsOpened"
      v-show="page === 'agents'"
      :source="agents"
      :opener="linkOpener"
      :active="page === 'agents'"
      :now="props.now"
      :shown-failure="state.failure?.message ?? null"
    />
    <DockerCleanupPanel
      v-if="cleanup !== null && cleanupOpened"
      v-show="page === 'cleanup'"
      :source="cleanup"
      :active="page === 'cleanup'"
      :shown-failure="state.failure?.message ?? null"
    />
    </template>
    <KeysPanel v-if="keys !== null && keysOpened" v-show="page === 'keys'" :keys="keys" :active="page === 'keys'" />
  </div>
</template>

<style>
:root {
  font-family: "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif;
  color: #1d2433;
  background: #f4f6fa;
}
body {
  margin: 0;
}
.page {
  padding: 0 24px 32px;
}
.top {
  position: sticky;
  top: 0;
  z-index: 10;
  margin: 0 -24px 16px;
}
.halted-badge {
  background: #fff;
  color: #c62828;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 6px;
}
.safety-unknown {
  background: #fff8df;
  color: #684800;
  padding: 4px 10px;
  border-radius: 6px;
}
.stop {
  background: #fff;
  border-bottom: 3px solid #c62828;
  padding: 10px 24px;
}
.menu {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 0 24px;
  background: #fff;
  border-bottom: 1px solid #d5dbe5;
}
.menu__item {
  border: none;
  border-bottom: 3px solid transparent;
  border-radius: 0;
  background: transparent;
  padding: 10px 16px;
  font-size: 15px;
  color: #4b5563;
}
.menu__item--active {
  border-bottom-color: #1f5fbf;
  color: #1d2433;
  font-weight: 700;
}
.plain {
  background: #fff;
}
.banner {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: space-between;
  align-items: center;
  padding: 14px 24px;
  color: #fff;
}
.banner--paper {
  background: #1f5fbf;
}
.banner--live {
  background: #c62828;
}
.banner--unknown {
  background: #6b7280;
}
.banner__mode {
  font-size: 28px;
  font-weight: 700;
  display: flex;
  gap: 12px;
  align-items: center;
}
.banner__sample {
  font-size: 16px;
  padding: 2px 10px;
  border: 2px solid #fff;
  border-radius: 999px;
}
.banner__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}
.notice {
  padding: 10px 14px;
  border-radius: 6px;
  background: #e5e9f2;
}
.notice--warn {
  background: #fff4cc;
  border: 1px solid #e0b400;
}
.cards {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}
.card,
.panel {
  background: #fff;
  border-radius: 8px;
  padding: 14px 16px;
  box-shadow: 0 1px 2px rgb(0 0 0 / 8%);
}
.panel {
  margin-top: 12px;
}
.stop-result {
  margin: 6px 0 0;
  font-size: 14px;
}
.stop-result--fail {
  color: #c62828;
  font-weight: 700;
}
.stop-reach--ok,
.stop-reach--checking {
  border-color: #9aa5b8 !important;
  background: #f4f6fa !important;
  color: #333 !important;
  font-size: 14px !important;
  font-weight: 600 !important;
}
.stop-reach {
  margin: 8px 0 0;
  padding: 10px 12px;
  border: 3px solid #b71c1c;
  border-radius: 6px;
  background: #fdecea;
  color: #b71c1c;
  font-size: 17px;
  font-weight: 800;
}
.card--unknown {
  background: #fff8e1;
  border: 2px solid #e0b400;
}
.card--halted {
  background: #fdecec;
  border: 2px solid #c62828;
}
h2 {
  font-size: 14px;
  margin: 0 0 8px;
  color: #4b5563;
}
.big {
  font-size: 24px;
  font-weight: 700;
  margin: 0 0 4px;
}
.small {
  font-size: 12px;
  color: #6b7280;
  margin: 2px 0;
  font-weight: 400;
}
.muted {
  color: #6b7280;
}
.up {
  color: #c62828;
}
.down {
  color: #1f5fbf;
}
.warn {
  color: #b45309;
}
.columns {
  display: grid;
  grid-template-columns: 3fr 2fr;
  gap: 12px;
}
.columns--single {
  grid-template-columns: minmax(0, 1fr);
}
@media (max-width: 800px) {
  .columns {
    grid-template-columns: minmax(0, 1fr);
  }
  .cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
th,
td {
  padding: 5px 6px;
  border-bottom: 1px solid #eef0f4;
  text-align: left;
}
th.num {
  text-align: right;
}
.num {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.chart {
  width: 100%;
  height: 200px;
}
.chart__grid {
  stroke: #eef0f4;
}
.chart__label {
  font-size: 11px;
  fill: #6b7280;
}
.chart__hit {
  fill: transparent;
}
.chart__hover {
  fill: #1f5fbf;
}
.chart__readout {
  color: #1d2433;
  font-weight: 700;
}
.chart__line {
  fill: none;
  stroke: #1f5fbf;
  stroke-width: 2;
}
.chart__baseline {
  stroke: #9ca3af;
  stroke-dasharray: 4 4;
}
.chart__transfer {
  fill: #e0b400;
}
button {
  font: inherit;
  padding: 6px 14px;
  border-radius: 6px;
  border: 1px solid #c8ccd6;
  background: #fff;
  cursor: pointer;
}
.ghost {
  background: transparent;
  color: inherit;
  border-color: currentcolor;
}
.danger {
  background: #c62828;
  color: #fff;
  border-color: #c62828;
  font-weight: 700;
}
.confirm {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
}
.confirm p {
  width: 100%;
  margin: 0;
}
.confirm input {
  flex: 1;
  padding: 6px;
}
.account-picker { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; padding: .45rem 0; }
.account-picker button { border: 1px solid #8394ad; border-radius: .4rem; padding: .35rem .7rem; background: #fff; color: #233044; }
.account-picker button[aria-pressed="true"] { background: #263955; color: #fff; }
.account-picker button:disabled { opacity: .65; }
.approval-badge { padding-inline: .3rem; color: #6c3b00; background: #fff0cc; border-radius: .35rem; }
</style>
