import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const wasmDir = import.meta.dirname;
const bloodDir = resolve(wasmDir, '..');
const appDir = resolve(bloodDir, '..');
const wasmLocal = resolve(wasmDir, 'substrate-landing.wasm');
const srcWasmDir = resolve(appDir, 'src/wasm');
const srcWasm = resolve(srcWasmDir, 'substrate-landing.wasm');
const srcCompiledTs = resolve(srcWasmDir, 'blood-compiled.ts');
const islandsWasmOut = resolve(appDir, 'public/bw/substrate-islands.wasm');

const shouldCompile = process.argv.includes('--compile') || !existsSync(wasmLocal) || !existsSync(islandsWasmOut);
if (shouldCompile) {
  const blood = process.env.BLOOD_BIN || resolve(process.env.HOME || '', '.blood/bin/blood');
  execFileSync(blood, ['check'], { cwd: bloodDir, stdio: 'inherit' });
  execFileSync(blood, ['test'], { cwd: bloodDir, stdio: 'inherit' });
  execFileSync(blood, ['lint', 'core', 'islands', 'islands_wasm', 'wasm'], { cwd: bloodDir, stdio: 'inherit' });
  execFileSync(
    blood,
    [
      'build',
      'substrate_islands_wasm.bw_call',
      '--target',
      'wasm32-unknown-unknown',
      '--emit',
      'cdylib',
      '--opt',
      'z',
      '-o',
      islandsWasmOut,
    ],
    { cwd: bloodDir, stdio: 'inherit' },
  );
  execFileSync(
    blood,
    [
      'build',
      'substrate_landing_wasm',
      '--target',
      'wasm32-unknown-unknown',
      '--emit',
      'cdylib',
      '-o',
      wasmLocal,
    ],
    { cwd: bloodDir, stdio: 'inherit' },
  );
}

const islandsBytes = readFileSync(islandsWasmOut);
if (!WebAssembly.validate(islandsBytes)) {
  throw new Error('Invalid Blood Wasm island module: public/bw/substrate-islands.wasm');
}

const bytes = readFileSync(wasmLocal);
if (!WebAssembly.validate(bytes)) {
  throw new Error('Invalid Blood Wasm module: substrate-landing.wasm');
}

mkdirSync(srcWasmDir, { recursive: true });
copyFileSync(wasmLocal, srcWasm);

// Run the freshly compiled Blood 0.0.26 Wasm module directly to emit build-time artifacts
// for runtimes (such as Webflow Cloud cosmic-deployer) that strip .wasm module rules.
const mod = new WebAssembly.Module(bytes);
const inst = new WebAssembly.Instance(mod, {});
const ex = inst.exports;
ex.__wasm_call_ctors?.();

const enc = new TextEncoder();
const dec = new TextDecoder();
function callBlood(fnName, input) {
  const inBytes = enc.encode(input);
  const inPtr = ex.blood_alloc(Math.max(1, inBytes.length), 16) >>> 0;
  if (inBytes.length > 0) {
    new Uint8Array(ex.memory.buffer, inPtr, inBytes.length).set(inBytes);
  }
  let outCap = 262144;
  try {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const outPtr = ex.blood_alloc(outCap, 16) >>> 0;
      try {
        const written = ex[fnName](inPtr, inBytes.length, outPtr, outCap);
        if (written < 0) {
          outCap = Math.max(outCap * 2, -written + 64);
          continue;
        }
        return dec.decode(new Uint8Array(ex.memory.buffer, outPtr, written).slice());
      } finally {
        ex.blood_free(outPtr, outCap);
      }
    }
    throw new Error(`Blood Wasm call ${fnName} did not converge`);
  } finally {
    ex.blood_free(inPtr, Math.max(1, inBytes.length));
  }
}

const CANONICAL = 'https://substrate.createsomething.agency';
const renderedTemplate = callBlood(
  'substrate_render_page',
  JSON.stringify({
    canonicalUrl: CANONICAL,
    downloadUrl: '/api/download',
    monorepoStars: 2,
    monorepoForks: 1,
    bloodStars: 23628,
    bloodForks: 1071,
    trackedViews: 0,
    trackedDownloads: 0,
    activeScreen: 'dark-chat-diff',
  }),
);
const releaseEnvelope = JSON.parse(callBlood('substrate_release_json', '{}'));
const llmsTxt = callBlood('substrate_render_llms_txt', CANONICAL);
const llmsFullTxt = callBlood('substrate_render_llms_full_txt', CANONICAL);
const docsIndex = JSON.parse(callBlood('substrate_docs_index_json', CANONICAL));

const docHtmlBySlug = {};
const docMdBySlug = {};
for (const doc of docsIndex.docs) {
  docHtmlBySlug[doc.slug] = callBlood(
    'substrate_render_docs_page',
    JSON.stringify({ slug: doc.slug, baseUrl: CANONICAL }),
  );
  const mdEnv = JSON.parse(callBlood('substrate_render_doc_md', doc.slug));
  docMdBySlug[doc.slug] = mdEnv.ok ? mdEnv.markdown : '';
}

const exportsList = WebAssembly.Module.exports(mod).map((e) => e.name);

const tsOut = `// Generated directly by executing Blood 0.0.26 Wasm (substrate-landing.wasm)
export const BLOOD_WASM_BYTE_LENGTH = ${bytes.byteLength};
export const BLOOD_WASM_EXPORTS = ${JSON.stringify(exportsList)} as const;
export const BLOOD_COMPILED_HTML = ${JSON.stringify(renderedTemplate)};
export const BLOOD_RELEASE_MANIFEST = ${JSON.stringify(releaseEnvelope.result, null, 2)} as const;
export const BLOOD_LLMS_TXT = ${JSON.stringify(llmsTxt)};
export const BLOOD_LLMS_FULL_TXT = ${JSON.stringify(llmsFullTxt)};
export const BLOOD_DOCS_INDEX = ${JSON.stringify(docsIndex, null, 2)} as const;
export const BLOOD_DOCS_HTML: Record<string, string> = ${JSON.stringify(docHtmlBySlug)};
export const BLOOD_DOCS_MD: Record<string, string> = ${JSON.stringify(docMdBySlug)};
`;
writeFileSync(srcCompiledTs, tsOut);

console.log(
  `Built substrate-landing.wasm (${bytes.byteLength} bytes, ${exportsList.length} exports, ${docsIndex.docs.length} docs) and emitted src/wasm/blood-compiled.ts`,
);
