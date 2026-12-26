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
//   node prototypes/capture.mjs voids <base-url> <out-dir> [ids=all]
//       the chamber's test set (docs/pilot/CHAMBER_DIRECTION.md §1.3: T1-T10 at review cameras,
//       A1-A6 the app's own poses, "orbit" the orbit from T7 to T8 every 5 degrees), each frame saved
//       and its magenta pixels counted with void=1 (the clear colour magenta: the room left a hole).
//       ids: e.g. T1,T3,A4 or T,A,orbit. VOID=0 renders plain frames (before/after pairs); EXTRA=
//       'lang=pl&tier=low' is set on every query. Prints one line a frame and a total.
//   node prototypes/capture.mjs blocked <base-url> [out-dir] [ids=all]
//       the book must open whatever happens to a file: every one of the desk's and the book's
//       textures and models refused in turn (its name), the models' decoder (decoder), then all of
//       them (all); one texture never answered (hang), the candle's model (hang-model), a prop's
//       (hang-prop), the decoder (hang-decoder), the pictures (picture) and the fonts (font). ids: e.g. desk_diff,hang. A frame of each is
//       saved when out-dir is given ("-" = none). Exits 1 if the loader stayed up in any,
//       or if a file was never asked for (nothing was tested).
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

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
      // (Chrome may still be writing its profile as it goes)
      try {
        rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      } catch {
        console.warn(`(left ${prof})`);
      }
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

// The chamber's test set: name, size (WxH[@dpr]), query. The review camera (cam=x,y,z,tx,ty,tz)
// for T1-T10, the app's own opening (introAt=0.5) and reading poses for A1-A6; time frozen in all.
const TALE = "tale=dragon-bridge&spread=3&lang=en&still=1&t=3";
const OPENING = "tale=dragon-bridge&lang=en&introAt=0.5&gate=0&still=1&t=3";
const TEST_SET = [
  ["T1", "1920x1080", "1.2,1.9,5.6,0.6,-0.3,-1.8"], // hero, low, three-quarter
  ["T2", "1920x1080", "0,0.9,7.5,0,0.2,-1"], // eye level, frontal
  ["T3", "1920x1080", "-5,2.2,5,0,0,-0.5"], // orbit left, -42 degrees
  ["T4", "1920x1080", "5.5,2.2,4.5,0,0,-0.5"], // orbit right, +48 degrees
  ["T5", "1920x1080", "0,3.2,10,0,0.2,-1"], // establishing, far
  ["T6", "1600x1200", "-2.4,1.5,5.2,0.2,0.1,-1.2"], // cover 4:3, from the left
  ["T7", "1920x1080", "-9.2,2.5,7.2,0,0,-0.5"], // limit: yaw -50, far
  ["T8", "1920x1080", "9.2,2.5,7.2,0,0,-0.5"], // limit: yaw +50, far
  ["T9", "1920x1080", "0,0.6,6,0,0.3,-1"], // limit: lowest
  ["T10", "1920x804", "1.2,1.9,5.6,0.6,-0.3,-1.8"], // limit: 2.39:1
].map(([id, size, cam]) => [id, size, `${TALE}&cam=${cam}`]);
TEST_SET.push(
  ["A1", "1366x1024", OPENING], // tablet sideways
  ["A2", "1440x900", OPENING], // laptop
  ["A3", "844x390@2", OPENING], // phone sideways
  ["A4", "1024x1366", OPENING], // tablet upright
  ["A5", "390x844@2", OPENING], // phone upright
  ["A6", "1366x1024", TALE] // reading, tablet sideways
);
// the orbit from T7 to T8 round the same point, at the same height and distance, every 5 degrees
for (let yaw = -50; yaw <= 50; yaw += 5) {
  const r = Math.hypot(9.2, 7.7);
  const a = (yaw * Math.PI) / 180;
  TEST_SET.push([`orbit${yaw}`, "1920x1080", `${TALE}&cam=${(r * Math.sin(a)).toFixed(3)},2.5,${(-0.5 + r * Math.cos(a)).toFixed(3)},0,0,-0.5`]);
}

// A pixel counts as magenta when its smaller of red and blue stands clear of its green: never so in
// a firelit room (blue under green), the cream page, or the window's night blue.
const MAGENTA = 40;
async function voids(base, out, ids = "") {
  const want = ids && ids !== "all" ? ids.split(",") : null;
  const pick = ([id]) => !want || want.some((w) => id === w || (w === "orbit" ? id.startsWith("orbit") : /^[TA]$/.test(w) && id[0] === w && /\d$/.test(id)));
  const set = TEST_SET.filter(pick);
  if (!set.length) {
    console.error(`no frame of the test set matches "${ids}"`);
    process.exit(1);
  }
  const extra = new URLSearchParams(process.env.EXTRA || "");
  const settle = Number(process.env.SETTLE || 5000);
  let total = 0;
  for (const [id, size, query] of set) {
    const [dims, cssDpr = "1"] = size.split("@");
    const [w, h] = dims.split("x").map(Number);
    const q = new URLSearchParams(query);
    if (!q.has("tier")) q.set("tier", "high");
    if (!q.has("dpr")) q.set("dpr", "2");
    if (process.env.VOID !== "0") q.set("void", "1");
    for (const [k, v] of extra) q.set(k, v);
    const { chrome, page } = await sizedPage(w, h, Number(cssDpr));
    try {
      await page.send("Page.navigate", { url: `${base}?${q}` });
      if (!(await waitFor(page, "document.getElementById('veil')?.hidden === true", 60000))) console.warn(`${id}: the veil never went`);
      await sleep(settle); // the hearth's mask, the props, the room's paintings fading in
      const { data } = await page.send("Page.captureScreenshot", { format: "png" });
      writeFileSync(join(out, `${id}.png`), Buffer.from(data, "base64"));
      // counted in the page itself (its canvas decodes the PNG; no dependency here)
      const { result } = await page.send("Runtime.callFunctionOn", {
        functionDeclaration: `async function (b64, k) {
          const img = new Image();
          img.src = "data:image/png;base64," + b64;
          await img.decode();
          const c = document.createElement("canvas");
          c.width = img.width;
          c.height = img.height;
          const g = c.getContext("2d", { willReadFrequently: true });
          g.drawImage(img, 0, 0);
          const d = g.getImageData(0, 0, c.width, c.height).data;
          let n = 0;
          for (let i = 0; i < d.length; i += 4) if (Math.min(d[i], d[i + 2]) - d[i + 1] > k) n++;
          return [n, c.width, c.height];
        }`,
        arguments: [{ value: data }, { value: MAGENTA }],
        objectId: (await page.send("Runtime.evaluate", { expression: "window" })).result.objectId,
        returnByValue: true,
        awaitPromise: true,
      });
      const [n, iw, ih] = result.value;
      total += n;
      console.log(`${id.padEnd(9)} ${String(n).padStart(8)} magenta px of ${iw}x${ih}`);
      await page.close();
    } finally {
      await chrome.close();
    }
  }
  console.log(`total ${total} magenta px in ${set.length} frames`);
}

const BOOK3D = fileURLToPath(new URL("../public/assets/book3d/", import.meta.url));
async function blocked(base, out, ids = "") {
  const files = ["textures", "made", "made/props"].flatMap((dir) => readdirSync(join(BOOK3D, dir)).filter((f) => /\.(webp|glb)$/.test(f)).map((f) => `/${dir}/${f}`));
  const cases = [
    ...files.map((f) => [f.match(/(\w+)\.\w+$/)[1], (url) => url.includes(f), "refuse"]),
    ["decoder", (url) => url.includes("meshopt_decoder"), "refuse"],
    ["all", (url) => url.includes("/book3d/textures/") || url.includes("/book3d/made/"), "refuse"],
    ["hang", (url) => url.includes("/textures/desk_diff.webp"), "hang"],
    ["hang-model", (url) => url.includes("/props/candle.glb"), "hang"],
    ["hang-prop", (url) => url.includes("/props/lavender_vase.glb"), "hang"],
    ["hang-decoder", (url) => url.includes("meshopt_decoder"), "hang"],
    ["picture", (url) => url.includes("/assets/illustrations/"), "hang"],
    ["font", (url) => url.includes(".woff2"), "hang"],
  ].filter(([id]) => !ids || ids === "all" || ids.split(",").includes(id));
  if (!cases.length) {
    console.error(`no case matches "${ids}"`);
    process.exit(1);
  }
  let stuck = 0;
  // three at a time; the ones left hanging mostly wait, so they run beside them
  const one = async ([id, hit, how]) => {
    const { chrome, page } = await sizedPage(1366, 1024, 1);
    try {
      const errors = [];
      let hits = 0;
      page.on(({ method, params }) => {
        if (method === "Runtime.exceptionThrown") errors.push(params.exceptionDetails.exception?.description?.split("\n")[0] || params.exceptionDetails.text);
        if (method !== "Fetch.requestPaused") return;
        const { requestId, request } = params;
        if (!hit(request.url)) page.send("Fetch.continueRequest", { requestId }).catch(() => {}); // (the page may have dropped it)
        else if ((hits++, how === "refuse")) page.send("Fetch.fulfillRequest", { requestId, responseCode: 503 }).catch(() => {});
        // (hang: never answered)
      });
      await page.send("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
      const t0 = Date.now();
      await page.send("Page.navigate", { url: `${base}?tale=dragon-bridge&spread=3&lang=pl&still=1&t=3&tier=high&dpr=2` });
      const ok = await waitFor(page, "document.getElementById('veil')?.hidden === true", how === "hang" ? 45000 : 15000);
      const s = ((Date.now() - t0) / 1000).toFixed(1);
      if (!ok || !hits) stuck++;
      console.log(`${id.padEnd(15)} ${ok ? `opened in ${s} s` : `STUCK on the loader after ${s} s`}, ${hits} request(s) ${how === "hang" ? "left hanging" : "refused"}${errors.length ? `; uncaught: ${errors.join(" | ")}` : ""}`);
      if (out && out !== "-") {
        await sleep(ok ? 1500 : 0);
        const { data } = await page.send("Page.captureScreenshot", { format: "png" });
        writeFileSync(join(out, `${id}.png`), Buffer.from(data, "base64"));
      }
      await page.close();
    } finally {
      await chrome.close();
    }
  };
  const refused = cases.filter((c) => c[2] === "refuse");
  const lane = async () => {
    while (refused.length) await one(refused.shift());
  };
  await Promise.all([lane(), lane(), lane(), ...cases.filter((c) => c[2] === "hang").map(one)]);
  console.log(stuck ? `${stuck} of ${cases.length} STUCK or not tested` : `all ${cases.length} opened`);
  if (stuck) process.exitCode = 1;
}

const [mode, ...args] = process.argv.slice(2);
if (mode === "shots") await shots(args[0], args[1], args.slice(2));
else if (mode === "load") await load(args[0], Number(args[1] || 5));
else if (mode === "perf") await perf(args[0], Number(args[1] || 8));
else if (mode === "voids") await voids(args[0], args[1], args[2]);
else if (mode === "blocked") await blocked(args[0], args[1], args[2]);
else console.log("usage: capture.mjs shots|load|perf|voids|blocked ... (see the header)");
