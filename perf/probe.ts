/**
 * What the page did during a measurement, counted from inside it. Everything here is work
 * the browser was asked to do, so it reads the same on any machine: a frame that was never
 * drawn costs no battery on a phone either.
 */
export interface Counters {
  /** Animation frames the page woke up for, whether or not it drew anything. */
  frames: number;
  /** `requestAnimationFrame` callbacks run. Several can share one frame. */
  rafCallbacks: number;
  /** Frames in which the 3D scene was drawn to the screen. */
  rendered: number;
  /** Frames in which the shadow map was drawn again. */
  shadowPasses: number;
  /** WebGL draw calls, to the screen and off it. */
  drawCalls: number;
  triangles: number;
  /** Pixels of the 3D canvas drawn over, one count per rendered frame. */
  pixels: number;
  /** Nanoseconds the GPU spent on the 3D scene, as its own timer reports them. */
  gpuTime: number;
  /** Fills and strokes on 2D canvases: the result screen's particles. */
  canvasOps: number;
  /** Times the JavaScript heap shrank between frames: garbage collections, near enough. */
  collections: number;
  /** Tasks that held the main thread for over 50 ms, and the longest of them. */
  longTasks: number;
  longestTask: number;
  /** Milliseconds between frames that follow each other without a pause: `gapCount` of them. */
  gaps: Float32Array;
  gapCount: number;
}

/** The camera of the 3D scene as last sent to the GPU, column-major as WebGL takes it. */
export interface Camera {
  projection: number[] | null;
  view: number[] | null;
}

export interface Probe {
  counters: Counters;
  camera: Camera;
  /** Whether the camera is still being read; turned off before anything is measured. */
  watchCamera: boolean;
  /** Shadow passes since the page loaded, never reset: stands still while nothing moves. */
  shadowPassesEver: number;
  reset: () => void;
  /** Takes in the GPU timings that have come back since the last frame. */
  collect: () => void;
}

declare global {
  interface Window {
    perfProbe: Probe;
  }
}

/**
 * Runs in the page before any of the game's own code. It wraps the browser's drawing and
 * frame functions to count their use, and touches nothing of the game itself, so any
 * commit can be measured as it stands. Serialised into the page: it may use nothing from
 * outside its own body.
 */
export function installProbe(seed: number): void {
  // A fixed sequence, so the dice tumble and the checkers turn the same way every run.
  let state = seed >>> 0;
  Math.random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const fresh = (): Counters => ({
    frames: 0,
    rafCallbacks: 0,
    rendered: 0,
    shadowPasses: 0,
    drawCalls: 0,
    triangles: 0,
    pixels: 0,
    gpuTime: 0,
    canvasOps: 0,
    collections: 0,
    longTasks: 0,
    longestTask: 0,
    gaps: new Float32Array(8192),
    gapCount: 0,
  });
  const probe: Probe = {
    counters: fresh(),
    camera: { projection: null, view: null },
    watchCamera: true,
    shadowPassesEver: 0,
    reset() {
      probe.counters = fresh();
      lastFrame = -1;
      // Timings still on their way belong to what came before.
      era++;
    },
    collect: () => collect(),
  };
  window.perfProbe = probe;

  const memory = (performance as { memory?: { usedJSHeapSize: number } }).memory;
  let frame = -1;
  let lastFrame = -1;
  let heap = memory?.usedJSHeapSize ?? 0;
  // The GPU's own stopwatch, where the browser offers one: started at a frame's first draw
  // and stopped as the frame ends. Its answers come back some frames later.
  const TIME_ELAPSED = 0x88bf;
  const QUERY_RESULT = 0x8866;
  const QUERY_RESULT_AVAILABLE = 0x8867;
  const GPU_DISJOINT = 0x8fbb;
  let timed: WebGL2RenderingContext | null = null;
  let untimed: WebGL2RenderingContext | null = null;
  let timing: WebGLQuery | null = null;
  let era = 0;
  const spare: WebGLQuery[] = [];
  const sent: WebGLQuery[] = [];
  const sentEra: number[] = [];
  const startTimer = (context: WebGL2RenderingContext) => {
    if (timing || context === untimed) return;
    if (context !== timed) {
      if (timed || !context.getExtension("EXT_disjoint_timer_query_webgl2")) {
        untimed = context;
        return;
      }
      timed = context;
    }
    timing = spare.pop() ?? context.createQuery();
    context.beginQuery(TIME_ELAPSED, timing);
  };
  const stopTimer = () => {
    if (!timing || !timed) return;
    timed.endQuery(TIME_ELAPSED);
    sent.push(timing);
    sentEra.push(era);
    timing = null;
  };
  function collect(): void {
    if (!timed) return;
    // A timing interrupted by something else on the GPU says nothing; so the browser reports.
    const spoiled = Boolean(timed.getParameter(GPU_DISJOINT));
    while (sent.length > 0) {
      const query = sent[0];
      if (!query || !timed.getQueryParameter(query, QUERY_RESULT_AVAILABLE)) return;
      if (!spoiled && sentEra[0] === era) {
        probe.counters.gpuTime += Number(timed.getQueryParameter(query, QUERY_RESULT));
      }
      spare.push(query);
      sent.shift();
      sentEra.shift();
    }
  }

  // One browser callback per frame runs every callback the page asked for, out of two
  // lists that swap places, so the counting itself leaves no garbage behind to be mistaken
  // for the game's.
  const nativeFrame = window.requestAnimationFrame.bind(window);
  let waiting: Array<FrameRequestCallback | null> = [];
  let waitingIds: number[] = [];
  let running: Array<FrameRequestCallback | null> = [];
  let runningIds: number[] = [];
  let scheduled = false;
  let nextId = 1;
  const runFrame = (time: number) => {
    scheduled = false;
    const c = probe.counters;
    frame = time;
    c.frames++;
    // Frames more than a tenth of a second apart are a pause, not a stutter.
    if (lastFrame >= 0 && time - lastFrame < 100 && c.gapCount < c.gaps.length) {
      c.gaps[c.gapCount++] = time - lastFrame;
    }
    lastFrame = time;
    const used = memory?.usedJSHeapSize ?? 0;
    if (used < heap) c.collections++;
    heap = used;
    const callbacks = waiting;
    const ids = waitingIds;
    waiting = running;
    waitingIds = runningIds;
    running = callbacks;
    runningIds = ids;
    for (let i = 0; i < callbacks.length; i++) {
      const callback = callbacks[i];
      if (!callback) continue;
      c.rafCallbacks++;
      callback(time);
    }
    callbacks.length = 0;
    ids.length = 0;
    stopTimer();
    collect();
  };
  window.requestAnimationFrame = (callback) => {
    waiting.push(callback);
    waitingIds.push(nextId);
    if (!scheduled) {
      scheduled = true;
      nativeFrame(runFrame);
    }
    return nextId++;
  };
  window.cancelAnimationFrame = (id) => {
    const at = waitingIds.indexOf(id);
    if (at !== -1) waiting[at] = null;
  };

  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      probe.counters.longTasks++;
      probe.counters.longestTask = Math.max(probe.counters.longestTask, entry.duration);
    }
  }).observe({ type: "longtask" });

  const gl = WebGL2RenderingContext.prototype;
  const TRIANGLES = 4;
  const FRAMEBUFFER = 0x8d40;
  const DRAW_FRAMEBUFFER = 0x8ca9;
  let offscreen = false;
  let renderedAt = -1;
  let shadowAt = -1;

  const bindFramebuffer = gl.bindFramebuffer;
  gl.bindFramebuffer = function (target, buffer) {
    if (target === FRAMEBUFFER || target === DRAW_FRAMEBUFFER) offscreen = buffer !== null;
    bindFramebuffer.call(this, target, buffer);
  };

  const drew = (context: WebGL2RenderingContext, mode: number, count: number, copies: number) => {
    const c = probe.counters;
    startTimer(context);
    c.drawCalls++;
    if (mode === TRIANGLES) c.triangles += (count / 3) * copies;
    if (offscreen) {
      if (shadowAt !== frame) {
        shadowAt = frame;
        c.shadowPasses++;
        probe.shadowPassesEver++;
      }
    } else if (renderedAt !== frame) {
      renderedAt = frame;
      c.rendered++;
      c.pixels += context.drawingBufferWidth * context.drawingBufferHeight;
    }
  };

  const drawElements = gl.drawElements;
  gl.drawElements = function (mode, count, type, offset) {
    drew(this, mode, count, 1);
    drawElements.call(this, mode, count, type, offset);
  };
  const drawArrays = gl.drawArrays;
  gl.drawArrays = function (mode, first, count) {
    drew(this, mode, count, 1);
    drawArrays.call(this, mode, first, count);
  };
  const drawElementsInstanced = gl.drawElementsInstanced;
  gl.drawElementsInstanced = function (mode, count, type, offset, copies) {
    drew(this, mode, count, copies);
    drawElementsInstanced.call(this, mode, count, type, offset, copies);
  };
  const drawArraysInstanced = gl.drawArraysInstanced;
  gl.drawArraysInstanced = function (mode, first, count, copies) {
    drew(this, mode, count, copies);
    drawArraysInstanced.call(this, mode, first, count, copies);
  };

  // The camera, so the measurements can press on a checker without help from the game:
  // three.js names these two uniforms the same in every program it builds.
  const names = new WeakMap<WebGLUniformLocation, "projection" | "view">();
  const getUniformLocation = gl.getUniformLocation;
  gl.getUniformLocation = function (program, name) {
    const location = getUniformLocation.call(this, program, name);
    if (location && name === "projectionMatrix") names.set(location, "projection");
    if (location && name === "viewMatrix") names.set(location, "view");
    return location;
  };
  const uniformMatrix4fv = gl.uniformMatrix4fv;
  gl.uniformMatrix4fv = function (location, transpose, data) {
    if (probe.watchCamera && !offscreen && location) {
      const name = names.get(location);
      if (name) probe.camera[name] = Array.from(data as Iterable<number>);
    }
    uniformMatrix4fv.call(this, location, transpose, data);
  };

  // Each way of calling these is passed on as it came, without gathering the arguments
  // up: that would be garbage per call, and be counted as the game's.
  const flat = CanvasRenderingContext2D.prototype;
  type Draw = (this: CanvasRenderingContext2D, ...given: unknown[]) => void;
  const fill = flat.fill as Draw;
  flat.fill = function (this: CanvasRenderingContext2D, first?: unknown, second?: unknown) {
    probe.counters.canvasOps++;
    if (first === undefined) fill.call(this);
    else if (second === undefined) fill.call(this, first);
    else fill.call(this, first, second);
  };
  const stroke = flat.stroke;
  const nothing: [] = [];
  flat.stroke = function (this: CanvasRenderingContext2D, path?: Path2D) {
    probe.counters.canvasOps++;
    if (path === undefined) Reflect.apply(stroke, this, nothing);
    else stroke.call(this, path);
  };
}
