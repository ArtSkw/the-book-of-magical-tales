// Frames, load time and frame time of the real scene, from a headless Chrome driven over the
// DevTools protocol (no dependency: Node's own fetch and WebSocket). Never ships.
//
// shot.sh (virtual time on SwiftShader) stays stuck on the loader: the textures decode off the
// main thread and virtual time never waits for them. This waits for the book itself instead: the
// veil gone, then a settle, then the capture.
//
//   node prototypes/capture.mjs shots <base-url> <out-dir> name:WxH[@dpr]:query [...]
//       e.g. read-tablet:1366x1024:tale=dragon-bridge&spread=3&lang=en&still=1&t=3
//       phone-open:390x844@2:tale=dragon-bridge&lang=en&introAt=0.5&gate=0
//       (tier=high and dpr=2, the book's own resolution, are added unless the query sets them)
//       PROBE='[[x,y,z],...]' also prints where those world points lie in each frame (image px);
//       EVAL='js' runs in the page before each capture (with PROBE: window.__book.room() is the room)
//   node prototypes/capture.mjs load <url> [runs=5]
//       a tablet on a fast 4G line (9 Mbit/s down, 1.5 up, 165 ms) with the CPU slowed 4x, cache
//       off, a fresh profile each run: ms to performance.mark("book-ready") and the bytes that
//       arrived before it (LIST=1 lists them)
//   node prototypes/capture.mjs perf <url> [seconds=8]
//       window.__bookPerf (needs perf=1 in the url) after the given time, frame rate unlimited
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import { join } from "node:path";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function chromePath() {
  const root = join(homedir(), "Library/Caches/ms-playwright");
  const dirs = readdirSync(root).filter((d) => /^chromium-\d+$/.test(d)).sort();
  for (const d of dirs.reverse()) {
    const p = join(root, d, "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing");
    if (existsSync(p)) return p;
  }
  throw new Error("no Chrome for Testing in the Playwright cache");
}

// CAPTURE_TMP: where the throwaway profile goes (a sandboxed shell may not let Chrome write in
// the system's temp folder, and then it never starts)
async function launch(extra = []) {
  const prof = mkdtempSync(join(process.env.CAPTURE_TMP || tmpdir(), "book-cap-"));
  const proc = spawn(chromePath(), ["--headless", "--remote-debugging-port=0", `--user-data-dir=${prof}`, "--hide-scrollbars", "--no-first-run", "--no-default-browser-check", "--mute-audio", "--autoplay-policy=no-user-gesture-required", ...extra], { stdio: "ignore" });
  // the port file is created before its port is written in it
  const portFile = join(prof, "DevToolsActivePort");
  let port = "";
  for (let i = 0; i < 150 && !port; i++) {
    await sleep(100);
    if (existsSync(portFile)) port = readFileSync(portFile, "utf8").split("\n")[0].trim();
  }
  if (!port) {
    proc.kill();
    throw new Error("Chrome did not start (no DevTools port)");
  }
  return {
    port,
    async close() {
      proc.kill();
      await sleep(300);
      rmSync(prof, { recursive: true, force: true });
    },
  };
}

// one page target and a tiny CDP client on it
async function openPage(port) {
  const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)));
  let id = 0;
  const pending = new Map();
  const listeners = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
    } else if (msg.method) listeners.forEach((l) => l(msg));
  };
  const send = (method, params = {}) =>
    new Promise((res, rej) => {
      const i = ++id;
      pending.set(i, { res, rej });
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  const evaluate = async (expr) => (await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true })).result.value;
  return {
    send,
    evaluate,
    on: (f) => listeners.push(f),
    async close() {
      ws.close();
      await fetch(`http://127.0.0.1:${port}/json/close/${t.id}`).catch(() => {});
    },
  };
}

async function waitFor(page, expr, ms) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (await page.evaluate(expr).catch(() => false)) return true;
    await sleep(150);
  }
  return false;
}

// A page of w x h CSS px at `dpr` device pixels per px. Headless Chrome on macOS never returns a
// screenshot larger than about 2048 device px a side (it hangs), so the tablet frames are taken at
// dpr 1 while the book itself draws at 2 (the dpr= query): a supersampled frame of the real layout.
async function sizedPage(w, h, dpr, extra = []) {
  const chrome = await launch(["--enable-gpu", "--ignore-gpu-blocklist", ...extra]);
  const page = await openPage(chrome.port);
  await page.send("Page.enable");
  await page.send("Runtime.enable");
  await page.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: dpr, mobile: w < 600 });
  return { chrome, page };
}

async function shots(base, out, specs) {
  const probe = process.env.PROBE;
  for (const spec of specs) {
    const [name, size, ...rest] = spec.split(":");
    const [dims, cssDpr = "1"] = size.split("@");
    const [w, h] = dims.split("x").map(Number);
    const dpr = Number(cssDpr);
    const q = new URLSearchParams(rest.join(":"));
    if (!q.has("tier")) q.set("tier", "high");
    if (!q.has("dpr")) q.set("dpr", "2");
    if (probe) q.set("perf", "1"); // for window.__book.camera
    const { chrome, page } = await sizedPage(w, h, dpr);
    try {
      await page.send("Page.navigate", { url: `${base}?${q}` });
      const ok = await waitFor(page, "document.getElementById('veil')?.hidden === true", 60000);
      if (!ok) console.warn(`${name}: the veil never went`);
      await sleep(Number(process.env.SETTLE || 2500)); // late props, pictures, the hearth's mask
      if (probe) await page.evaluate("document.head.insertAdjacentHTML('beforeend', '<style>#perf{display:none!important}</style>')");
      if (process.env.EVAL) {
        await page.evaluate(process.env.EVAL);
        await sleep(400);
      }
      const { data } = await page.send("Page.captureScreenshot", { format: "png" });
      writeFileSync(join(out, `${name}.png`), Buffer.from(data, "base64"));
      const [iw, ih, gpu] = await page.evaluate("(() => { const c = document.querySelector('canvas'); const g = c && c.getContext('webgl2'); const e = g && g.getExtension('WEBGL_debug_renderer_info'); return [innerWidth, innerHeight, e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?']; })()");
      console.log(`${name}.png ${iw}x${ih}@${dpr}, book at dpr ${q.get("dpr")} (${gpu})`);
      // where the PROBE's world points (JSON [[x, y, z], ...]) lie in the frame, in image px
      if (probe) {
        const px = await page.evaluate(`(() => { const c = window.__book.camera; c.updateMatrixWorld(); return ${probe}.map(([x, y, z]) => { const v = c.position.clone().set(x, y, z).project(c); return [Math.round(((v.x + 1) / 2) * innerWidth * ${dpr}), Math.round(((1 - v.y) / 2) * innerHeight * ${dpr})]; }); })()`);
        console.log(`probe ${name} ${JSON.stringify(px)}`);
      }
      await page.close();
    } finally {
      await chrome.close();
    }
  }
}

async function load(url, runs) {
  const results = [];
  for (let i = 0; i < runs; i++) {
    const { chrome, page } = await sizedPage(1366, 1024, 1);
    try {
      await page.send("Network.enable");
      await page.send("Network.setCacheDisabled", { cacheDisabled: true });
      await page.send("Network.emulateNetworkConditions", { offline: false, latency: 165, downloadThroughput: (9e6 / 8) * 0.9, uploadThroughput: (1.5e6 / 8) * 0.9 });
      await page.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      await page.send("Page.navigate", { url });
      const ok = await waitFor(page, "performance.getEntriesByName('book-ready').length > 0", 120000);
      if (!ok) throw new Error("no book-ready mark");
      // the bytes on the wire of everything that had arrived when the book was ready
      const r = await page.evaluate(`(() => {
        const ready = performance.getEntriesByName('book-ready')[0].startTime;
        const nav = performance.getEntriesByType('navigation')[0];
        const res = performance.getEntriesByType('resource').filter((e) => e.responseEnd <= ready);
        return { ready, bytes: nav.transferSize + res.reduce((a, e) => a + e.transferSize, 0), files: res.length + 1,
          list: res.map((e) => [e.name.replace(/^.*\\/the-book-of-magical-tales\\//, ''), e.transferSize]) };
      })()`);
      results.push(r);
      console.log(`run ${i + 1}: book-ready ${r.ready.toFixed(0)} ms, ${(r.bytes / 1024).toFixed(1)} KB in ${r.files} files`);
      if (i === 0 && process.env.LIST) for (const [n, b] of r.list) console.log(`  ${String(b).padStart(8)}  ${n}`);
      await page.close();
    } finally {
      await chrome.close();
    }
  }
  const med = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  console.log(`median book-ready ${med(results.map((r) => r.ready)).toFixed(0)} ms; median bytes ${(med(results.map((r) => r.bytes)) / 1024).toFixed(1)} KB`);
}

async function perf(url, seconds) {
  const { chrome, page } = await sizedPage(1366, 1024, 1, ["--disable-gpu-vsync", "--disable-frame-rate-limit"]);
  try {
    await page.send("Page.navigate", { url });
    await waitFor(page, "Boolean(window.__bookPerf)", 60000);
    await sleep(seconds * 1000);
    console.log(JSON.stringify(await page.evaluate("window.__bookPerf")));
    await page.close();
  } finally {
    await chrome.close();
  }
}

const [mode, ...args] = process.argv.slice(2);
if (mode === "shots") await shots(args[0], args[1], args.slice(2));
else if (mode === "load") await load(args[0], Number(args[1] || 5));
else if (mode === "perf") await perf(args[0], Number(args[1] || 8));
else console.log("usage: capture.mjs shots|load|perf ... (see the header)");
