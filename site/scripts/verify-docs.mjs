import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

const appDir = resolve(import.meta.dirname, '..');
const outDir = resolve(appDir, 'cook/stills/docs');
mkdirSync(outDir, { recursive: true });
const port = 4323;
const baseUrl = `http://127.0.0.1:${port}`;
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

async function waitForHttp(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return r;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function stopPreview() {
  await new Promise((r) => {
    const p = spawn('npx', ['astro', 'preview', 'stop'], { cwd: appDir, stdio: 'ignore' });
    p.on('close', () => r());
  });
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.errors = [];
    ws.addEventListener('message', (e) => {
      const m = JSON.parse(String(e.data));
      if (m.id && this.pending.has(m.id)) {
        const { resolve: res, reject: rej } = this.pending.get(m.id);
        this.pending.delete(m.id);
        if (m.error) rej(new Error(m.error.message));
        else res(m.result);
      } else if (m.method === 'Runtime.exceptionThrown') {
        this.errors.push(m.params?.exceptionDetails?.text || 'exception');
      }
    });
  }
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((res, rej) => {
      ws.addEventListener('open', () => res(), { once: true });
      ws.addEventListener('error', rej, { once: true });
    });
    return new Cdp(ws);
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.pending.set(id, { resolve: res, reject: rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    return r.result?.value;
  }
  close() {
    this.ws.close();
  }
}

await stopPreview();
const server = spawn('npx', ['astro', 'preview', '--host', '127.0.0.1', '--port', String(port)], {
  cwd: appDir,
  stdio: 'ignore',
});

let chromeChild = null;
const userDataDir = mkdtempSync(resolve(tmpdir(), 'substrate-docs-chrome-'));
try {
  await waitForHttp(`${baseUrl}/llms.txt`);

  const llms = await (await fetch(`${baseUrl}/llms.txt`)).text();
  const llmsFull = await (await fetch(`${baseUrl}/llms-full.txt`)).text();
  const migMdRes = await fetch(`${baseUrl}/docs/migration.md`);
  const migMd = await migMdRes.text();
  const autoMd = await (await fetch(`${baseUrl}/docs/automations.md`)).text();
  const cliMd = await (await fetch(`${baseUrl}/docs/cli.md`)).text();
  const negRes = await fetch(`${baseUrl}/docs/migration`, { headers: { accept: 'text/markdown' } });
  const docsIndex = await (await fetch(`${baseUrl}/api/docs`)).json();
  const searchJson = await (await fetch(`${baseUrl}/api/docs/search?q=migrate-rollback`)).json();
  const searchWs = await (await fetch(`${baseUrl}/api/docs/search?q=in-chat+find`)).json();
  const searchCli = await (await fetch(`${baseUrl}/api/docs/search?q=turbopuffer-search`)).json();
  const searchAntigravity = await (await fetch(`${baseUrl}/api/docs/search?q=antigravity+diffview`)).json();
  const mcpTools = await (
    await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    })
  ).json();
  const mcpRead = await (
    await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'read_doc', arguments: { slug: 'cli' } },
      }),
    })
  ).json();
  const mcpPulse = await (
    await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'check_pulse', arguments: {} },
      }),
    })
  ).json();

  const debugPort = 9300 + Math.floor(Math.random() * 400);
  chromeChild = spawn(
    CHROME,
    ['--headless=new', `--remote-debugging-port=${debugPort}`, '--no-first-run', `--user-data-dir=${userDataDir}`, 'about:blank'],
    { stdio: 'ignore' },
  );
  const targets = await (await waitForHttp(`http://127.0.0.1:${debugPort}/json/list`)).json();
  const cdp = await Cdp.connect((targets.find((t) => t.type === 'page') || targets[0]).webSocketDebuggerUrl);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');

  const ready = async () => {
    await cdp.eval(`(async()=>{ if(document.readyState!=='complete') await new Promise(r=>window.addEventListener('load',r,{once:true})); await document.fonts.ready; await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))); })()`);
  };

  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });
  await cdp.send('Page.navigate', { url: `${baseUrl}/docs` });
  await ready();
  await new Promise((r) => setTimeout(r, 800));
  const docsOverflowDesktop = await cdp.eval(`Math.max(0, document.documentElement.scrollWidth - window.innerWidth)`);
  const docsPulseCheck = await cdp.eval(`(async () => {
    const root = document.querySelector('[data-bw-island="docs-pulse"]');
    const hydrated = root?.getAttribute('data-bw-hydrated') === '1';
    const pulseBtn = document.querySelector('.docs-pulse-btn');
    const beforeFact = document.querySelector('.docs-pulse-fact')?.textContent || '';
    if (pulseBtn) pulseBtn.click();
    const veinBtn = document.querySelector('[data-bw-tap="doc-attr"][data-bw-name="data-vein"][data-bw-value="on"]');
    if (veinBtn) veinBtn.click();
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    return {
      hydrated,
      beforeFact,
      afterFact: document.querySelector('.docs-pulse-fact')?.textContent || '',
      dataVein: document.documentElement.getAttribute('data-vein'),
    };
  })()`);
  writeFileSync(resolve(outDir, 'D01-docs-vein-1440x900.png'), Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  // Toggle vein back off for calm capture
  await cdp.eval(`document.querySelector('[data-bw-tap="doc-attr"][data-bw-name="data-vein"][data-bw-value="off"]')?.click()`);
  await new Promise((r) => setTimeout(r, 150));
  writeFileSync(resolve(outDir, 'D01-docs-overview-1440x900.png'), Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));

  await cdp.send('Page.navigate', { url: `${baseUrl}/docs/migration` });
  await ready();
  const migOverflowDesktop = await cdp.eval(`Math.max(0, document.documentElement.scrollWidth - window.innerWidth)`);
  writeFileSync(resolve(outDir, 'D02-docs-migration-1440x900.png'), Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));

  await cdp.send('Page.navigate', { url: `${baseUrl}/docs/cli` });
  await ready();
  const cliOverflowDesktop = await cdp.eval(`Math.max(0, document.documentElement.scrollWidth - window.innerWidth)`);
  writeFileSync(resolve(outDir, 'D04-docs-cli-1440x900.png'), Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));

  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await cdp.send('Page.navigate', { url: `${baseUrl}/docs/migration` });
  await ready();
  const migOverflowMobile = await cdp.eval(`Math.max(0, document.documentElement.scrollWidth - window.innerWidth)`);
  writeFileSync(resolve(outDir, 'D03-docs-migration-390x844.png'), Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));

  await cdp.send('Page.navigate', { url: `${baseUrl}/docs/automations` });
  await ready();
  const autoOverflowMobile = await cdp.eval(`Math.max(0, document.documentElement.scrollWidth - window.innerWidth)`);

  cdp.close();

  console.log(
    JSON.stringify(
      {
        docsCount: docsIndex.docs?.length,
        llmsBytes: Buffer.byteLength(llms, 'utf8'),
        llmsFullBytes: Buffer.byteLength(llmsFull, 'utf8'),
        migrationMdContentType: migMdRes.headers.get('content-type'),
        acceptMarkdownContentType: negRes.headers.get('content-type'),
        migrationHasCli: migMd.includes('--migrate-rollback') && migMd.includes('Clean Switch Boundary'),
        automationsHasAudit: autoMd.includes('--audit-schedules-stdin'),
        cliHasTurbopuffer: cliMd.includes('--turbopuffer-search'),
        searchTopMigration: searchJson.results?.[0]?.slug,
        searchTopWorkspace: searchWs.results?.[0]?.slug,
        searchTopCli: searchCli.results?.[0]?.slug,
        searchTopAntigravity: searchAntigravity.results?.[0]?.slug,
        mcpToolsCount: mcpTools.result?.tools?.length,
        mcpReadCliOk: Boolean(mcpRead.result?.content?.[0]?.text?.includes('--turbopuffer-search')),
        mcpPulseOk: Boolean(mcpPulse.result?.content?.[0]?.text?.includes('beating_smugly') && mcpPulse.result?.content?.[0]?.text?.includes('1597')),
        docsPulseCheck,
        docsOverflowDesktop,
        migOverflowDesktop,
        cliOverflowDesktop,
        migOverflowMobile,
        autoOverflowMobile,
        consoleErrors: cdp.errors,
      },
      null,
      2,
    ),
  );
} finally {
  if (chromeChild) chromeChild.kill('SIGTERM');
  server.kill('SIGTERM');
  try {
    rmSync(userDataDir, { recursive: true, force: true });
  } catch {
    // ignore transient Chrome profile file lock during exit
  }
  await stopPreview();
}
