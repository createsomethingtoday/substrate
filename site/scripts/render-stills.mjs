import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

const appDir = resolve(import.meta.dirname, '..');
const roundArg = process.argv.find((a) => a.startsWith('--round='))?.split('=')[1] || 'c01';
const port = Number(process.argv.find((a) => a.startsWith('--port='))?.split('=')[1] || '4322');
const baseUrl = `http://127.0.0.1:${port}`;
const outDir = resolve(appDir, 'cook/stills', roundArg);
mkdirSync(outDir, { recursive: true });

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (!existsSync(CHROME)) {
  throw new Error(`Missing Google Chrome at ${CHROME}`);
}

async function waitForHttp(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function startServer() {
  // Ensure any stale preview daemon from a prior run is stopped first
  await new Promise((res) => {
    const stop = spawn('npx', ['astro', 'preview', 'stop'], { cwd: appDir, stdio: 'ignore' });
    stop.on('close', () => res());
  });
  const child = spawn('npx', ['astro', 'preview', '--host', '127.0.0.1', '--port', String(port)], {
    cwd: appDir,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, NODE_ENV: 'production' },
  });
  let stderr = '';
  child.stderr.on('data', (chunk) => {
    stderr += chunk.toString();
  });
  try {
    await waitForHttp(`${baseUrl}/api/release`, 20000);
    return child;
  } catch (err) {
    child.kill('SIGTERM');
    throw new Error(`Astro preview failed to start: ${err.message}\n${stderr}`);
  }
}

async function startChrome() {
  const userDataDir = mkdtempSync(resolve(tmpdir(), 'substrate-cook-chrome-'));
  const debugPort = 9222 + Math.floor(Math.random() * 500);
  const child = spawn(
    CHROME,
    [
      '--headless=new',
      `--remote-debugging-port=${debugPort}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--disable-extensions',
      '--disable-sync',
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
  const versionRes = await waitForHttp(`http://127.0.0.1:${debugPort}/json/list`, 15000);
  const targets = await versionRes.json();
  const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
  if (!pageTarget?.webSocketDebuggerUrl) {
    child.kill('SIGTERM');
    throw new Error('Could not find Chrome CDP page target');
  }
  return {
    child,
    wsUrl: pageTarget.webSocketDebuggerUrl,
    cleanup() {
      child.kill('SIGTERM');
      try {
        rmSync(userDataDir, { recursive: true, force: true });
      } catch {
        // ignore
      }
    },
  };
}

class CdpClient {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.consoleErrors = [];
    this.consoleWarnings = [];
    ws.addEventListener('message', (evt) => {
      const msg = JSON.parse(String(evt.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve: res, reject: rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        this.consoleErrors.push(msg.params?.exceptionDetails?.text || 'Runtime exception');
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'warning') {
        const txt = (msg.params?.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        this.consoleWarnings.push(txt);
      } else if (msg.method === 'Log.entryAdded' && msg.params?.entry?.level === 'error') {
        this.consoleErrors.push(msg.params.entry.text || 'Log error');
      }
    });
  }

  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((resolveOpen, rejectOpen) => {
      ws.addEventListener('open', () => resolveOpen(), { once: true });
      ws.addEventListener('error', (e) => rejectOpen(e), { once: true });
    });
    return new CdpClient(ws);
  }

  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.pending.set(id, { resolve: res, reject: rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(`Eval error: ${res.exceptionDetails.text}`);
    }
    return res.result?.value;
  }

  close() {
    this.ws.close();
  }
}

async function waitPageReady(cdp) {
  await cdp.eval(`(async () => {
    if (document.readyState !== 'complete') {
      await new Promise(r => window.addEventListener('load', r, { once: true }));
    }
    await document.fonts.ready;
    await Promise.all(Array.from(document.images).map(img => img.complete ? null : new Promise(r => { img.onload = r; img.onerror = r; })));
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  })()`);
}

async function capturePng(cdp, filename, extra = {}) {
  const { data } = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    ...extra,
  });
  writeFileSync(resolve(outDir, filename), Buffer.from(data, 'base64'));
}

async function runApiSmokeTests() {
  const t0 = performance.now();
  const homeRes = await fetch(`${baseUrl}/`);
  const homeHtml = await homeRes.text();
  const renderMs = Number((performance.now() - t0).toFixed(2));
  const renderedBy = homeRes.headers.get('x-rendered-by') || '';

  const relRes = await fetch(`${baseUrl}/api/release`);
  const release = await relRes.json();

  const trackRes = await fetch(`${baseUrl}/api/track`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      event: 'checksum_copy',
      target: 'smoke-test',
      path: '/',
      referrerHost: 'substrate.createsomething.agency',
      arch: 'macos-arm64',
      build: 146,
    }),
  });
  const trackJson = await trackRes.json();

  const badTrackRes = await fetch(`${baseUrl}/api/track`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ event: 'invalid_xss_event' }),
  });

  const dlRes = await fetch(`${baseUrl}/api/download`, { redirect: 'manual' });
  const statsRes = await fetch(`${baseUrl}/api/stats`);
  const stats = await statsRes.json();

  const slopAudit = {
    emDashes: (homeHtml.match(/\u2014/g) || []).length,
    uppercaseTransform: (homeHtml.match(/text-transform:\s*uppercase/gi) || []).length,
    purpleHex: (homeHtml.match(/#(8b5cf6|a855f7|9333ea|7c3aed)/gi) || []).length,
    linearGradient: (homeHtml.match(/linear-gradient/gi) || []).length,
  };

  return {
    homeStatus: homeRes.status,
    renderedBy,
    homeBytes: Buffer.byteLength(homeHtml, 'utf8'),
    renderMs,
    releaseBuild: release.build,
    trackAcceptedStatus: trackRes.status,
    trackValidatedBy: trackJson?.event?.validatedBy || '',
    badTrackRejectedStatus: badTrackRes.status,
    downloadRedirectStatus: dlRes.status,
    downloadLocation: dlRes.headers.get('location') || '',
    stats,
    slopAudit,
  };
}

let server = null;
let chrome = null;
try {
  server = await startServer();
  const api = await runApiSmokeTests();

  chrome = await startChrome();
  const cdp = await CdpClient.connect(chrome.wsUrl);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');

  // Desktop 1440x900
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 2,
    mobile: false,
  });
  await cdp.send('Page.navigate', { url: `${baseUrl}/` });
  await waitPageReady(cdp);

  const desktopMetrics = await cdp.eval(`(() => {
    const h1 = document.querySelector('h1');
    const heroBtn = document.querySelector('.hero-actions .btn-primary');
    const heroStage = document.querySelector('.hero-island-wrap');
    const brokenImages = Array.from(document.images).filter(i => !i.complete || i.naturalWidth === 0).map(i => i.src);
    const fonts = Array.from(document.fonts).filter(f => f.status === 'loaded').map(f => f.family + ':' + f.weight);
    return {
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      h1Font: h1 ? getComputedStyle(h1).fontFamily : '',
      h1Size: h1 ? getComputedStyle(h1).fontSize : '',
      heroBtnBottom: heroBtn ? Math.round(heroBtn.getBoundingClientRect().bottom) : 0,
      heroStageBottom: heroStage ? Math.round(heroStage.getBoundingClientRect().bottom) : 0,
      brokenImages,
      loadedFonts: Array.from(new Set(fonts)),
    };
  })()`);

  // S01: Hero above the fold + verify live Blood 0.0.26 WASM island hydration!
  await new Promise((r) => setTimeout(r, 900));
  const wasmHydration = await cdp.eval(`(() => {
    const islands = Array.isArray(window.__bwIslands) ? window.__bwIslands.length : 0;
    const roots = Array.from(document.querySelectorAll('[data-bw-island]')).map(el => ({
      name: el.getAttribute('data-bw-island'),
      hydrated: el.getAttribute('data-bw-hydrated') === '1',
    }));
    return { islands, roots };
  })()`);
  await capturePng(cdp, 'S01-hero-1440x900.png');

  // Interactive Blood WASM proof across ALL 4 landing islands + Shift+B Blood X-Ray mode!
  const wasmInteractive = await cdp.eval(`(async () => {
    // Hero composer Easter egg FIRST while still on Live workspace tab: type "vampire" + Send
    const composer = document.querySelector('.sim-input');
    const sendBtn = document.querySelector('.sim-send-btn');
    let heroEasterEggTriggered = false;
    if (composer && sendBtn) {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(composer, 'vampire');
      composer.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      sendBtn.click();
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      heroEasterEggTriggered = document.body.innerText.includes('direct sunlight');
    }

    const autoBtn = Array.from(document.querySelectorAll('.sim-pill')).find(b => b.textContent.trim() === 'Automations');
    if (autoBtn) autoBtn.click();
    const switchBtn = Array.from(document.querySelectorAll('#machine button')).find(b => b.textContent.trim() === 'Switch Space');
    if (switchBtn) switchBtn.click();
    const tapTab = document.querySelector('[data-bw-tap="tab"][data-bw-panel="dark-right-pane-inbox"]');
    if (tapTab) tapTab.click();

    // Island 3: blood-lab BWC2 canvas pixel check on fresh load (BEFORE clicks) + 380ms live animation check!
    const sampleEcg = () => {
      const c = document.querySelector('canvas.ecg-canvas');
      let crimson = 0, nonBg = 0, checksum = 0;
      if (c) {
        const ctx = c.getContext('2d');
        const img = ctx ? ctx.getImageData(0, 0, c.width, c.height).data : null;
        if (img) {
          for (let i = 0; i < img.length; i += 4) {
            const r = img[i], g = img[i + 1], b = img[i + 2], a = img[i + 3];
            if (a > 0 && (r !== 11 || g !== 13 || b !== 18)) {
              nonBg++;
              checksum = (checksum + r * 3 + g * 5 + b * 7 + (i & 255)) % 2147483647;
            }
            if (r > 180 && g < 140 && b > 60) crimson++;
          }
        }
      }
      return { size: c ? c.width + 'x' + c.height : 'missing', crimson, nonBg, checksum };
    };
    const ecgBefore = sampleEcg();
    await new Promise(r => setTimeout(r, 380));
    const ecgAfter = sampleEcg();
    // Click Boot Electron (240 MB) to trigger live 194 BPM Electron-allergy tachycardia alarm!
    const electronBtn = Array.from(document.querySelectorAll('.lab-breach-btn')).find(b => b.textContent.includes('Electron'));
    if (electronBtn) electronBtn.click();
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const electronPanicText = document.querySelector('.lab-verdict strong')?.textContent || '';
    const electronBpmText = document.querySelector('.lab-bpm-pill')?.textContent || '';
    const pulseBtn = document.querySelector('.lab-btn-crimson');
    if (pulseBtn) pulseBtn.click();

    // Island 4: mascot-boop click (plays BWAU felt boop chime + highlights Canon card)
    const mascotBtn = document.querySelector('.mascot-peek-btn');
    if (mascotBtn) mascotBtn.click();

    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    return {
      heroSwitchedToAutomations: document.body.innerText.includes('Multi-Timezone DST') || document.body.innerText.includes('Visual Automation Schedule Picker'),
      heroEasterEggTriggered,
      machineBlockedSwitch: document.body.innerText.includes('Switch blocked safely'),
      heroPatchesText: document.querySelector('.sim-wasm-pill')?.textContent || '',
      tapPanelVisible: !document.querySelector('[data-bw-panel-id="dark-right-pane-inbox"]')?.hidden,
      ecgCanvasSize: ecgBefore.size,
      ecgCrimsonPixels: ecgBefore.crimson,
      ecgTotalNonBgPixels: ecgBefore.nonBg,
      ecgAnimatedLive: ecgBefore.checksum !== 0 && ecgAfter.checksum !== ecgBefore.checksum,
      electronPanicTriggered: electronBpmText.includes('194 BPM') || electronPanicText.includes('Electron'),
      electronBpmText,
      labRefusalCount: document.querySelector('.lab-refusal-pill')?.textContent || '',
      labVerdictText: electronPanicText,
      mascotQuipText: document.querySelector('.mascot-quip-text')?.textContent || '',
      mascotActiveBot: document.querySelector('.mascot-boop-bar')?.getAttribute('data-active-bot') || '',
    };
  })()`);

  // S02: Needle-felted Mascot Boop Strip + Teammates + Blood Agent Machine
  await cdp.eval(`(() => {
    const sec = document.getElementById('teammates');
    if (sec) sec.scrollIntoView({ behavior: 'instant', block: 'start' });
  })()`);
  await waitPageReady(cdp);
  await capturePng(cdp, 'S02-mascot-teammates-1440x900.png');

  // S03: Blood Pulse & Capability Lab (BWC2 ECG + 194 BPM Electron-allergy tachycardia + caps: [] fence)
  await cdp.eval(`(() => {
    const sec = document.getElementById('blood-lab');
    if (sec) sec.scrollIntoView({ behavior: 'instant', block: 'start' });
  })()`);
  await waitPageReady(cdp);
  await capturePng(cdp, 'S03-blood-lab-1440x900.png');

  // S08: Blood Lab switched to GPU Conduit (Build 146) live BWC2 animation!
  const conduitState = await cdp.eval(`(async () => {
    const btn = Array.from(document.querySelectorAll('.lab-scope-btn')).find(b => b.textContent.includes('Conduit'));
    if (btn) btn.click();
    await new Promise(r => setTimeout(r, 340));
    const c = document.querySelector('canvas.ecg-canvas');
    let nonBg = 0, crimson = 0;
    if (c) {
      const ctx = c.getContext('2d');
      const img = ctx ? ctx.getImageData(0, 0, c.width, c.height).data : null;
      if (img) {
        for (let i = 0; i < img.length; i += 4) {
          const r = img[i], g = img[i + 1], b = img[i + 2], a = img[i + 3];
          if (a > 0 && (r !== 11 || g !== 13 || b !== 18)) nonBg++;
          if (r > 180 && g < 140 && b > 60) crimson++;
        }
      }
    }
    return {
      conduitRendered: nonBg > 2000 && crimson > 150,
      conduitNonBg: nonBg,
      conduitCrimson: crimson,
      conduitModeActive: document.querySelector('.lab-scope-btn.is-active')?.textContent || '',
    };
  })()`);
  await waitPageReady(cdp);
  await capturePng(cdp, 'S08-conduit-1440x900.png');
  // Switch back to Arterial ECG for X-Ray & Light captures
  await cdp.eval(`Array.from(document.querySelectorAll('.lab-scope-btn')).find(b => b.textContent.includes('Arterial'))?.click()`);

  // S04: Blood X-Ray Mode on Blood Lab (Shift+B / #xray-toggle)
  const xrayState = await cdp.eval(`(async () => {
    const sec = document.getElementById('blood-lab');
    if (sec) sec.scrollIntoView({ behavior: 'instant', block: 'start' });
    const btn = document.getElementById('xray-toggle');
    if (btn) btn.click();
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    return {
      dataXray: document.documentElement.getAttribute('data-xray'),
      ariaPressed: btn ? btn.getAttribute('aria-pressed') : null,
    };
  })()`);
  await waitPageReady(cdp);
  await capturePng(cdp, 'S04-xray-1440x900.png');

  // S07: Light Mode Blood Lab (verifies WCAG AA Light Mode crimson tokens)
  await cdp.eval(`(async () => {
    document.getElementById('xray-toggle')?.click();
    document.querySelector('.theme-btn[data-bw-value="light"]')?.click();
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  })()`);
  await waitPageReady(cdp);
  await capturePng(cdp, 'S07-light-blood-lab-1440x900.png');
  // Reset back to Dark theme before full-page & mobile captures
  await cdp.eval(`document.querySelector('.theme-btn[data-bw-value="dark"]')?.click()`);

  // S05: Full-page scroll capture at 1x scale from fresh top navigation (keeps sticky header cleanly at y=0)
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await cdp.send('Page.navigate', { url: `${baseUrl}/` });
  await waitPageReady(cdp);
  await new Promise((r) => setTimeout(r, 700));
  await capturePng(cdp, 'S05-fullpage-1440.png', { captureBeyondViewport: true });

  // S06: Mobile 390x844
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true,
  });
  await cdp.send('Page.navigate', { url: `${baseUrl}/` });
  await waitPageReady(cdp);
  await new Promise((r) => setTimeout(r, 700));
  const mobileMetrics = await cdp.eval(`(() => ({
    innerWidth: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    scrollHeight: document.documentElement.scrollHeight,
    overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
  }))()`);
  await capturePng(cdp, 'S06-mobile-390x844.png');

  const finalStats = await (await fetch(`${baseUrl}/api/stats`)).json();

  const report = {
    round: roundArg,
    capturedAt: new Date().toISOString(),
    api,
    desktopMetrics,
    wasmHydration,
    wasmInteractive,
    conduitState,
    xrayState,
    mobileMetrics,
    consoleErrors: cdp.consoleErrors,
    consoleWarnings: cdp.consoleWarnings,
    finalStats,
  };
  writeFileSync(resolve(outDir, 'metrics.json'), JSON.stringify(report, null, 2));
  cdp.close();
  console.log(JSON.stringify(report, null, 2));
} finally {
  if (chrome) chrome.cleanup();
  if (server) server.kill('SIGTERM');
  await new Promise((res) => {
    const stop = spawn('npx', ['astro', 'preview', 'stop'], { cwd: appDir, stdio: 'ignore' });
    stop.on('close', () => res());
  });
}
