import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const appUrl = process.env.SCHOLARNEXUS_URL || "http://127.0.0.1:4173/";
const debugPort = Number(process.env.CHROME_DEBUG_PORT || 9333);
const artifactsDir = new URL("../artifacts/", import.meta.url);
const projectRoot = fileURLToPath(new URL("..", import.meta.url));
const chromeCandidates = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser"
].filter(Boolean);

const chromePath = chromeCandidates.find(existsSync);
if (!chromePath) throw new Error("Chrome or Edge was not found. Set CHROME_PATH and retry.");

let serverProcess;
let chromeProcess;
let browserSocket;
const profileDir = await mkdtemp(join(tmpdir(), "scholarnexus-smoke-"));

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function isAppReady() {
  try {
    const response = await fetch(appUrl);
    return response.ok;
  } catch {
    return false;
  }
}

async function waitFor(predicate, message, timeoutMs = 10_000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    if (await predicate()) return;
    await delay(100);
  }
  throw new Error(`Timed out: ${message}`);
}

function assert(condition, message) {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

async function startServerIfNeeded() {
  if (await isAppReady()) return false;
  serverProcess = spawn(process.execPath, [fileURLToPath(new URL("../server.mjs", import.meta.url))], {
    cwd: projectRoot,
    stdio: "ignore",
    windowsHide: true
  });
  await waitFor(isAppReady, "local ScholarNexus server did not become ready");
  return true;
}

async function connectToPage() {
  chromeProcess = spawn(chromePath, [
    "--headless=new",
    "--disable-gpu",
    "--disable-extensions",
    "--disable-background-networking",
    "--no-first-run",
    "--no-default-browser-check",
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${profileDir}`,
    "--window-size=1440,900",
    "about:blank"
  ], { stdio: "ignore", windowsHide: true });

  let version;
  await waitFor(async () => {
    try {
      const response = await fetch(`http://127.0.0.1:${debugPort}/json/version`);
      version = await response.json();
      return Boolean(version.webSocketDebuggerUrl);
    } catch {
      return false;
    }
  }, "browser debugging endpoint did not become ready", 15_000);

  const targetResponse = await fetch(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent(appUrl)}`, { method: "PUT" });
  const target = await targetResponse.json();
  browserSocket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    browserSocket.addEventListener("open", resolve, { once: true });
    browserSocket.addEventListener("error", reject, { once: true });
  });
  return { browser: version.Browser, socket: browserSocket };
}

function createCdpClient(socket) {
  let sequence = 0;
  const pending = new Map();
  const runtimeErrors = [];

  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const request = pending.get(message.id);
      if (!request) return;
      pending.delete(message.id);
      if (message.error) request.reject(new Error(message.error.message));
      else request.resolve(message.result);
      return;
    }
    if (message.method === "Runtime.exceptionThrown") {
      runtimeErrors.push(message.params.exceptionDetails?.text || "Uncaught browser exception");
    }
    if (message.method === "Runtime.consoleAPICalled" && message.params.type === "error") {
      runtimeErrors.push(message.params.args.map((arg) => arg.value || arg.description || "error").join(" "));
    }
  });

  function send(method, params = {}) {
    const id = ++sequence;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }

  async function evaluate(expression) {
    const response = await send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true
    });
    if (response.exceptionDetails) throw new Error(response.exceptionDetails.text || "Browser evaluation failed");
    return response.result.value;
  }

  return { send, evaluate, runtimeErrors };
}

async function main() {
  const startedServer = await startServerIfNeeded();
  const { browser, socket } = await connectToPage();
  const cdp = createCdpClient(socket);
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await cdp.send("Page.navigate", { url: appUrl });
  await waitFor(async () => cdp.evaluate("document.readyState === 'complete' && document.querySelectorAll('#graph-nodes .node-group').length === 30"), "prototype graph did not render");

  const initial = await cdp.evaluate(`({
    title: document.title,
    nodes: document.querySelectorAll('#graph-nodes .node-group').length,
    edges: document.querySelectorAll('#graph-edges .graph-edge').length,
    selectedTitle: document.querySelector('#details-content h2')?.textContent || document.querySelector('#details-content h1')?.textContent || '',
    metric: document.querySelector('#metric-papers')?.textContent
  })`);
  assert(initial.title.includes("ScholarNexus"), "document title should identify ScholarNexus");
  assert(initial.nodes === 30, "curated demo should render 30 paper nodes");
  assert(initial.edges >= 70, "curated demo should render a substantial relation graph");
  assert(initial.metric === "30", "paper metric should agree with rendered nodes");
  await cdp.evaluate("new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))");
  await delay(250);
  await mkdir(artifactsDir, { recursive: true });
  const homeShot = await cdp.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  await writeFile(new URL("prototype-home.png", artifactsDir), Buffer.from(homeShot.data, "base64"));

  await cdp.evaluate("document.querySelector('#settings-button').click()");
  await waitFor(() => cdp.evaluate("document.querySelector('#settings-drawer').classList.contains('open')"), "settings drawer did not open");
  const settingsState = await cdp.evaluate(`({
    ariaHidden: document.querySelector('#settings-drawer').getAttribute('aria-hidden'),
    modes: document.querySelectorAll('.mode-card').length,
    depth: document.querySelector('#depth-value').textContent
  })`);
  assert(settingsState.ariaHidden === "false", "settings drawer should be accessible while open");
  assert(settingsState.modes === 3, "settings should offer three data strategies");

  await cdp.evaluate("document.querySelector('[data-mode=\"openalex\"]').click()");
  const openAlexState = await cdp.evaluate(`({
    visible: !document.querySelector('#openalex-mode-panel').hidden,
    keyType: document.querySelector('#openalex-key').type
  })`);
  assert(openAlexState.visible && openAlexState.keyType === "password", "OpenAlex BYOK controls should reveal a protected key field");

  await cdp.evaluate(`(() => {
    document.querySelector('[data-mode="paste"]').click();
    document.querySelector('#graph-json').value = '{';
    document.querySelector('#load-json-button').click();
  })()`);
  await waitFor(() => cdp.evaluate("document.querySelectorAll('#toast-region .toast').length > 0"), "invalid JSON should produce feedback");
  const pasteVisible = await cdp.evaluate("!document.querySelector('#paste-mode-panel').hidden");
  assert(pasteVisible, "Prompt / Paste controls should be revealed");

  const importedPackage = {
    manifest: { id: "browser-smoke-import", title: "Imported smoke map", seedIds: ["seed"], traversal: { depth: 1 } },
    nodes: [
      { id: "seed", title: "Imported Seed", year: 2025, cluster: "methods", depth: 0, summary: "Seed summary" },
      { id: "reference", title: "Imported Reference", year: 2023, cluster: "methods", depth: -1, summary: "Reference summary" }
    ],
    edges: [{ id: "import-edge", source: "seed", target: "reference", type: "citation" }]
  };
  await cdp.evaluate(`(() => {
    document.querySelector('#graph-json').value = ${JSON.stringify(JSON.stringify(importedPackage))};
    document.querySelector('#load-json-button').click();
  })()`);
  await waitFor(() => cdp.evaluate("document.querySelectorAll('#graph-nodes .node-group').length === 2"), "valid Graph Package did not load");
  const importedState = await cdp.evaluate(`({
    nodes: document.querySelectorAll('#graph-nodes .node-group').length,
    edges: document.querySelectorAll('#graph-edges .graph-edge').length,
    title: document.querySelector('#details-content')?.textContent || ''
  })`);
  assert(importedState.nodes === 2 && importedState.edges === 1 && importedState.title.includes("Imported Seed"), "valid Graph Package should replace the graph and select its seed");

  await cdp.evaluate("localStorage.removeItem('scholarnexus.settings')");
  await cdp.send("Page.navigate", { url: appUrl });
  await waitFor(() => cdp.evaluate("document.readyState === 'complete' && document.querySelectorAll('#graph-nodes .node-group').length === 30"), "demo graph did not restore after import test");

  const radialTransform = await cdp.evaluate("document.querySelector('#graph-nodes .node-group').getAttribute('transform')");
  await cdp.evaluate("document.querySelector('[data-layout=\"timeline\"]').click()");
  const timelineTransform = await cdp.evaluate("document.querySelector('#graph-nodes .node-group').getAttribute('transform')");
  assert(radialTransform !== timelineTransform, "timeline layout should reposition the graph");
  assert(await cdp.evaluate("document.querySelector('[data-layout=\"timeline\"]').classList.contains('active')"), "timeline control should show active state");

  const searchState = await cdp.evaluate(`(() => {
    const input = document.querySelector('#paper-search');
    input.value = 'BERT';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return {
      dimmed: document.querySelectorAll('#graph-nodes .node-group.dimmed').length,
      matches: document.querySelectorAll('#graph-nodes .node-group:not(.dimmed)').length
    };
  })()`);
  assert(searchState.dimmed > 0 && searchState.matches > 0, "search should retain matches and dim non-matches");
  await cdp.evaluate("document.querySelector('#graph-nodes .node-group:not(.dimmed)').dispatchEvent(new MouseEvent('click', { bubbles: true }))");
  assert((await cdp.evaluate("document.querySelector('#details-content')?.textContent || ''")).includes("BERT"), "clicking a search match should update paper details");

  const themeBefore = await cdp.evaluate("document.documentElement.dataset.theme");
  await cdp.evaluate("document.querySelector('#theme-toggle').click()");
  const themeAfter = await cdp.evaluate("document.documentElement.dataset.theme");
  assert(themeBefore !== themeAfter, "theme toggle should change the visual theme");
  await cdp.evaluate("document.querySelector('#theme-toggle').click(); document.querySelector('#paper-search').value = ''; document.querySelector('#paper-search').dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('[data-layout=\"radial\"]').click(); document.querySelector('#toast-region').replaceChildren(); document.querySelector('#settings-button').click()");
  await delay(350);

  const settingsShot = await cdp.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  await writeFile(new URL("prototype-settings.png", artifactsDir), Buffer.from(settingsShot.data, "base64"));

  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1024, height: 768, deviceScaleFactor: 1, mobile: false });
  await cdp.evaluate("document.querySelector('#settings-close').click()");
  await delay(300);
  const compact = await cdp.evaluate(`({
    graphVisible: getComputedStyle(document.querySelector('#graph-shell')).display !== 'none',
    nodes: document.querySelectorAll('#graph-nodes .node-group').length,
    viewportWidth: document.documentElement.clientWidth,
    brandTextHidden: getComputedStyle(document.querySelector('.brand-row > div:last-child')).display === 'none'
  })`);
  assert(compact.graphVisible && compact.nodes === 30 && compact.viewportWidth === 1024 && compact.brandTextHidden, "compact desktop layout should keep the graph usable without clipping navigation");
  const compactShot = await cdp.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  await writeFile(new URL("prototype-compact.png", artifactsDir), Buffer.from(compactShot.data, "base64"));

  assert(cdp.runtimeErrors.length === 0, `browser emitted errors: ${cdp.runtimeErrors.join(" | ")}`);
  console.log(JSON.stringify({
    status: "passed",
    browser,
    server: startedServer ? "started by test" : "already running",
    initial,
    settings: settingsState,
    openAlex: openAlexState,
    imported: importedState,
    search: searchState,
    compact,
    runtimeErrors: cdp.runtimeErrors,
    screenshots: ["artifacts/prototype-home.png", "artifacts/prototype-settings.png", "artifacts/prototype-compact.png"]
  }, null, 2));
}

try {
  await main();
} finally {
  try {
    if (browserSocket?.readyState === WebSocket.OPEN) {
      browserSocket.send(JSON.stringify({ id: 999_999, method: "Browser.close", params: {} }));
    }
  } catch {}
  await delay(500);
  try { browserSocket?.close(); } catch {}
  try { chromeProcess?.kill(); } catch {}
  try { serverProcess?.kill(); } catch {}
  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      await rm(profileDir, { recursive: true, force: true });
      break;
    } catch (error) {
      if (error.code !== "EBUSY" || attempt === 19) break;
      await delay(100);
    }
  }
}
