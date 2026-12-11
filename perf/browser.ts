import { type ChildProcess, spawn } from "node:child_process";
import { connect } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";

import { type Browser, type CDPSession, chromium, type Page } from "playwright-core";

import { type Counters, installProbe } from "./probe.ts";

/**
 * A phone held upright: the screen the game drains fastest. `PERF_SCALE` lowers its pixel
 * density, for where the scene is drawn in software and a full-size frame takes a second:
 * the counts of work that budgets are held to do not depend on it.
 */
export const PHONE = {
  width: 390,
  height: 844,
  scale: Number(process.env.PERF_SCALE ?? 3),
} as const;
/** How many times slower than this machine the page's main thread is made to run. */
export const CPU_SLOWDOWN = 4;

/** What one stretch of play cost, as rates, so stretches of different lengths compare. */
export interface Metrics {
  seconds: number;
  /** Frames the page woke for, per second. */
  wakeups: number;
  /** Frames the 3D scene was drawn in, per second. */
  rendered: number;
  shadowPasses: number;
  drawCalls: number;
  /** Thousands of triangles sent to the GPU per second. */
  kiloTriangles: number;
  /** Millions of canvas pixels drawn over per second. */
  megapixels: number;
  canvasOps: number;
  /** Share of the time the slowed main thread was busy, in percent. */
  mainThread: number;
  /** Share of it spent running JavaScript. */
  script: number;
  /** Share of the time the GPU was busy drawing the 3D scene, in percent, by its own timer. */
  gpu: number;
  /** CPU time of the GPU process, in percent of one core of this machine. */
  gpuProcess: number;
  /** JavaScript memory allocated, in kilobytes per second. All of it is garbage sooner or later. */
  allocated: number;
  collections: number;
  longTasks: number;
  longestTask: number;
  /** Milliseconds between frames while animating: the middle one, and the slow tail. */
  gapMedian: number;
  gap95: number;
}

export interface Session {
  page: Page;
  /** The graphics the browser draws with, as it names them. */
  graphics: string;
  chrome: string;
  /** Measures the page for `ms`, doing `act` at the start of it. */
  measure: (ms: number, act?: () => Promise<void>) => Promise<Metrics>;
  close: () => Promise<void>;
}

function listening(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect(port, "127.0.0.1");
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
}

/** Serves a built game, with the game server beside it, the way `pnpm preview` does. */
export async function serve(dist: string, port: number): Promise<ChildProcess> {
  const server = spawn(
    "node_modules/.bin/vite",
    ["preview", "--outDir", dist, "--port", String(port), "--strictPort", "--host", "127.0.0.1"],
    { stdio: ["ignore", "ignore", "inherit"] },
  );
  for (let tries = 0; tries < 100; tries++) {
    if (await listening(port)) return server;
    await sleep(100);
  }
  server.kill();
  throw new Error(`The game did not come up on port ${port}`);
}

interface ProcessInfo {
  processInfo: Array<{ type: string; cpuTime: number }>;
}
interface PerformanceMetrics {
  metrics: Array<{ name: string; value: number }>;
}
interface HeapNode {
  selfSize: number;
  children: HeapNode[];
}

function allocatedBytes(node: HeapNode): number {
  let total = node.selfSize;
  for (const child of node.children) total += allocatedBytes(child);
  return total;
}

function percentile(sorted: number[], share: number): number {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0;
}

async function clocks(page: CDPSession, browser: CDPSession) {
  const [{ metrics }, { processInfo }] = await Promise.all([
    page.send("Performance.getMetrics") as Promise<PerformanceMetrics>,
    browser.send("SystemInfo.getProcessInfo") as Promise<ProcessInfo>,
  ]);
  const value = (name: string) => metrics.find((metric) => metric.name === name)?.value ?? 0;
  return {
    at: performance.now(),
    task: value("TaskDuration"),
    script: value("ScriptDuration"),
    gpu: processInfo
      .filter((process) => process.type === "GPU")
      .reduce((sum, process) => sum + process.cpuTime, 0),
  };
}

/**
 * Opens the game on an emulated phone in the Chrome installed on this machine. Nothing
 * outside this machine is reached: analytics and fonts from elsewhere are refused.
 */
export async function open(url: string, seed: number): Promise<Session> {
  const browser: Browser = await chromium.launch({
    channel: process.env.PERF_CHANNEL ?? "chrome",
    headless: true,
    args: [
      "--enable-precise-memory-info",
      "--ignore-gpu-blocklist",
      // Where there is no GPU, as in CI, WebGL is drawn in software instead of refused.
      "--enable-unsafe-swiftshader",
      // `PERF_GRAPHICS=software` draws in software on any machine, to see what CI sees.
      ...(process.env.PERF_GRAPHICS === "software"
        ? ["--use-angle=swiftshader"]
        : ["--enable-gpu"]),
    ],
  });
  const context = await browser.newContext({
    viewport: { width: PHONE.width, height: PHONE.height },
    deviceScaleFactor: PHONE.scale,
    isMobile: true,
    hasTouch: true,
  });
  await context.route(
    (target) => target.hostname !== "127.0.0.1",
    (route) => route.abort(),
  );
  // The guides are a first-visit affair; what is measured is the game as it is played.
  await context.addInitScript(() => localStorage.setItem("guides:off", "1"));
  await context.addInitScript(installProbe, seed);
  const page = await context.newPage();
  page.on("pageerror", (error) => console.error("Page error:", error.message));
  const cdp = await context.newCDPSession(page);
  const browserCdp = await browser.newBrowserCDPSession();
  await cdp.send("Performance.enable");
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU_SLOWDOWN });
  await page.goto(url);

  const graphics = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    return gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "unknown";
  });

  return {
    page,
    graphics,
    chrome: browser.version(),
    async measure(ms, act) {
      await page.evaluate(() => window.perfProbe.reset());
      await cdp.send("HeapProfiler.startSampling", {
        samplingInterval: 2048,
        includeObjectsCollectedByMajorGC: true,
        includeObjectsCollectedByMinorGC: true,
      });
      const start = await clocks(cdp, browserCdp);
      await act?.();
      await sleep(Math.max(0, ms - (performance.now() - start.at)));
      const end = await clocks(cdp, browserCdp);
      const { profile } = (await cdp.send("HeapProfiler.stopSampling")) as {
        profile: { head: HeapNode };
      };
      // The GPU timings of the last couple of frames are still on their way, and are left out.
      const counters = await page.evaluate(() => {
        window.perfProbe.collect();
        const c = window.perfProbe.counters;
        return { ...c, gaps: Array.from(c.gaps.subarray(0, c.gapCount)) };
      });
      return rates(counters, (end.at - start.at) / 1000, {
        task: end.task - start.task,
        script: end.script - start.script,
        gpu: end.gpu - start.gpu,
        allocated: allocatedBytes(profile.head),
      });
    },
    close: () => browser.close(),
  };
}

function rates(
  counters: Omit<Counters, "gaps"> & { gaps: number[] },
  seconds: number,
  spent: { task: number; script: number; gpu: number; allocated: number },
): Metrics {
  const gaps = counters.gaps.toSorted((a, b) => a - b);
  const per = (count: number) => count / seconds;
  return {
    seconds,
    wakeups: per(counters.frames),
    rendered: per(counters.rendered),
    shadowPasses: per(counters.shadowPasses),
    drawCalls: per(counters.drawCalls),
    kiloTriangles: per(counters.triangles) / 1e3,
    megapixels: per(counters.pixels) / 1e6,
    canvasOps: per(counters.canvasOps),
    mainThread: per(spent.task) * 100,
    script: per(spent.script) * 100,
    gpu: per(counters.gpuTime) / 1e7,
    gpuProcess: per(spent.gpu) * 100,
    allocated: per(spent.allocated) / 1024,
    collections: counters.collections,
    longTasks: counters.longTasks,
    longestTask: counters.longestTask,
    gapMedian: percentile(gaps, 0.5),
    gap95: percentile(gaps, 0.95),
  };
}
