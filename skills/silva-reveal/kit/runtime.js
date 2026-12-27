/* silva-reveal runtime. One timeline, two players: render (seek per frame) and present (real time).
 *
 * Every visual state is a pure function of t. Nothing here uses CSS transitions, CSS animations,
 * setTimeout or Date for animation: the renderer seeks to arbitrary times and must get the same pixels
 * every run. Author CSS keyframes only for things that never move on the timeline.
 *
 * Markup contract (all times in seconds):
 *   <main class="stage" data-w="1920" data-h="1080">          one stage per file
 *     <section class="scene" data-at="0" data-dur="4"
 *              data-enter="dip|cut" data-exit="dip|cut">    scenes never overlap
 *       <h1 data-move="mask" data-in="0.2">                   in: relative to scene start
 *       <p  data-move="rise" data-in="0.6" data-out="3.4">   out: optional, default = scene end
 *       <ul data-stagger="0.08" data-move="rise" data-in="1"> children inherit move, staggered
 *       <span data-move="count" data-to="1200" data-source="Stripe dashboard, Nov 2026">
 *       <div class="cam" data-cam="0:0,0,1; 1.5:-120,40,1.6; 3:-120,40,1.6">  x,y,scale keyframes
 *       <i class="cursor" data-path="0.4:900,700; 1.2:1210,412,click">        pointer + click rings
 *       <video src="footage/a.mp4" data-from="2.1" data-rate="0.5">           real footage, frame-exact
 *                (encode all-intra for fast exact seeks: ffmpeg -i in.mp4 -g 1 -crf 14 -an clip.mp4)
 *
 * Moves: fade rise drop mask slide-l slide-r scale blur type count draw
 * Easing tokens: --ease-out (default in), --ease-in (default out), --ease-io (cam, cursor)
 */
(() => {
  const EASE = {
    out: [0.16, 1, 0.3, 1],
    in: [0.7, 0, 0.84, 0],
    io: [0.65, 0, 0.35, 1],
    linear: null,
  };
  const DUR_IN = 0.7;
  const DUR_OUT = 0.35;
  const SCENE_DIP = 0.3;

  function bezier([x1, y1, x2, y2]) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const sx = (t) => ((ax * t + bx) * t + cx) * t;
    const sy = (t) => ((ay * t + by) * t + cy) * t;
    const dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
    return (x) => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 8; i++) {
        const e = sx(t) - x;
        if (Math.abs(e) < 1e-6) break;
        const d = dx(t);
        if (Math.abs(d) < 1e-6) break;
        t -= e / d;
      }
      return sy(Math.min(1, Math.max(0, t)));
    };
  }
  const EASES = Object.fromEntries(Object.entries(EASE).map(([k, v]) => [k, v ? bezier(v) : (x) => x]));
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const lerp = (a, b, p) => a + (b - a) * p;
  const num = (v, d) => (v === undefined || v === "" || isNaN(+v) ? d : +v);

  // Each move maps progress p (0 hidden, 1 settled) to inline styles.
  const MOVES = {
    fade: (p) => ({ opacity: p }),
    rise: (p) => ({ opacity: p, transform: `translate3d(0,${lerp(28, 0, p)}px,0)` }),
    drop: (p) => ({ opacity: p, transform: `translate3d(0,${lerp(-28, 0, p)}px,0)` }),
    "slide-l": (p) => ({ opacity: p, transform: `translate3d(${lerp(-48, 0, p)}px,0,0)` }),
    "slide-r": (p) => ({ opacity: p, transform: `translate3d(${lerp(48, 0, p)}px,0,0)` }),
    scale: (p) => ({ opacity: p, transform: `scale(${lerp(0.94, 1, p)})` }),
    blur: (p) => ({ opacity: p, filter: `blur(${lerp(14, 0, p)}px)` }),
    // Line reveal: the text rises out of its own baseline. Needs no wrapper; clip-path does the mask.
    mask: (p) => ({
      opacity: p > 0 ? 1 : 0,
      clipPath: `inset(${lerp(100, -20, p)}% -20% -20% -20%)`,
      transform: `translate3d(0,${lerp(40, 0, p)}%,0)`,
    }),
  };

  const state = { t: 0, duration: 0, scenes: [], items: [], cams: [], cursors: [], videos: [], format: "landscape", render: false, playing: false };

  function readFormat(stage) {
    const q = new URLSearchParams(location.search);
    const f = q.get("format") || "landscape";
    const sizes = { landscape: [1920, 1080], vertical: [1080, 1920], square: [1080, 1080], portrait: [1080, 1350] };
    const [w, h] = sizes[f] || sizes.landscape;
    stage.dataset.w = w;
    stage.dataset.h = h;
    document.documentElement.dataset.format = f;
    state.format = f;
    stage.style.width = w + "px";
    stage.style.height = h + "px";
    return { w, h, render: q.has("render"), t: q.get("t") };
  }

  function collect(stage) {
    state.scenes = [...stage.querySelectorAll(".scene")].map((el, i) => ({
      el,
      i,
      at: num(el.dataset.at, 0),
      dur: num(el.dataset.dur, 3),
      enter: el.dataset.enter || "dip",
      exit: el.dataset.exit || "dip",
      label: el.dataset.label || el.querySelector("h1,h2,h3")?.textContent?.trim().slice(0, 40) || `scene ${i + 1}`,
    }));
    // Scenes are laid end to end when data-at is omitted after the first.
    let cursor = 0;
    for (const s of state.scenes) {
      if (s.el.dataset.at === undefined) s.at = cursor;
      cursor = s.at + s.dur;
    }
    state.duration = Math.max(0, ...state.scenes.map((s) => s.at + s.dur));

    state.items = [];
    for (const s of state.scenes) {
      // Stagger groups hand their move down to children.
      for (const g of s.el.querySelectorAll("[data-stagger]")) {
        const step = num(g.dataset.stagger, 0.08);
        const base = num(g.dataset.in, 0);
        [...g.children].forEach((c, k) => {
          if (!c.dataset.move) c.dataset.move = g.dataset.move || "rise";
          if (c.dataset.in === undefined) c.dataset.in = String(base + k * step);
          if (c.dataset.out === undefined && g.dataset.out !== undefined) c.dataset.out = g.dataset.out;
        });
        if (g.dataset.move) g.dataset.groupMove = g.dataset.move;
        delete g.dataset.move;
      }
      for (const el of s.el.querySelectorAll("[data-move]")) {
        const move = el.dataset.move;
        const inAt = s.at + num(el.dataset.in, 0);
        const durIn = num(el.dataset.durIn, move === "type" ? Math.max(0.4, (el.dataset.text || el.textContent).length * 0.035) : DUR_IN);
        const hasOut = el.dataset.out !== undefined;
        const durOut = num(el.dataset.durOut, DUR_OUT);
        const outAt = hasOut ? s.at + num(el.dataset.out, s.dur) : s.at + s.dur;
        if (move === "type" && !el.dataset.text) el.dataset.text = el.textContent;
        if (move === "count" && el.dataset.from === undefined) el.dataset.from = "0";
        state.items.push({
          el, move, scene: s, inAt, durIn, outAt, durOut, hasOut,
          ease: EASES[el.dataset.ease || "out"] || EASES.out,
          moveOut: el.dataset.moveOut || (move === "type" || move === "count" || move === "draw" ? "fade" : move),
        });
      }
    }
    state.cams = [...stage.querySelectorAll("[data-cam]")].map((el) => ({
      el, scene: sceneOf(el), keys: parseKeys(el.dataset.cam),
    }));
    state.cursors = [...stage.querySelectorAll("[data-path]")].map((el) => ({
      el, scene: sceneOf(el), keys: parseKeys(el.dataset.path),
    }));
    // Real footage: <video src data-from="2.1" data-rate="0.5">. Its time is derived from the timeline, never free-running.
    state.videos = [...stage.querySelectorAll("video")].map((el) => {
      el.muted = true; el.playsInline = true; el.preload = "auto"; el.loop = false;
      return { el, scene: sceneOf(el), from: num(el.dataset.from, 0), rate: num(el.dataset.rate, 1) };
    });
  }

  const sceneOf = (el) => state.scenes.find((s) => s.el.contains(el));
  // "0:0,0,1; 1.5:-120,40,1.6,click" -> [{t, v:[...], flag}]
  function parseKeys(src) {
    return src.split(";").map((k) => k.trim()).filter(Boolean).map((k) => {
      const [t, rest] = k.split(":");
      const parts = rest.split(",").map((x) => x.trim());
      const flag = isNaN(+parts[parts.length - 1]) ? parts.pop() : null;
      return { t: +t, v: parts.map(Number), flag };
    }).sort((a, b) => a.t - b.t);
  }
  function sampleKeys(keys, t, ease) {
    if (!keys.length) return null;
    if (t <= keys[0].t) return keys[0].v;
    for (let i = 1; i < keys.length; i++) {
      const a = keys[i - 1], b = keys[i];
      if (t <= b.t) {
        const p = ease((t - a.t) / Math.max(1e-6, b.t - a.t));
        return a.v.map((x, j) => lerp(x, b.v[j] ?? x, p));
      }
    }
    return keys[keys.length - 1].v;
  }

  function fmtCount(el, v) {
    const dec = num(el.dataset.decimals, 0);
    const s = v.toLocaleString("en-GB", { minimumFractionDigits: dec, maximumFractionDigits: dec });
    return (el.dataset.prefix || "") + s + (el.dataset.suffix || "");
  }

  function apply(styleTarget, styles) {
    styleTarget.style.opacity = styles.opacity ?? "";
    styleTarget.style.transform = styles.transform ?? "";
    styleTarget.style.filter = styles.filter ?? "";
    styleTarget.style.clipPath = styles.clipPath ?? "";
  }

  function seek(t) {
    state.t = Math.max(0, Math.min(t, state.duration));
    t = state.t;
    for (const s of state.scenes) {
      const end = s.at + s.dur;
      const last = s === state.scenes[state.scenes.length - 1];
      const on = t >= s.at && (t < end || (last && t <= end));
      s.el.style.display = on ? "" : "none";
      if (!on) continue;
      let o = 1;
      if (s.enter === "dip") o = Math.min(o, EASES.out(clamp01((t - s.at) / SCENE_DIP)));
      if (s.exit === "dip" && !last) o = Math.min(o, 1 - EASES.in(clamp01((t - (end - SCENE_DIP)) / SCENE_DIP)));
      s.el.style.opacity = o;
    }
    for (const it of state.items) {
      if (it.el.closest(".scene").style.display === "none") continue;
      const pin = it.ease(clamp01((t - it.inAt) / it.durIn));
      const exiting = it.hasOut && t > it.outAt - it.durOut;
      const pout = exiting ? 1 - EASES.in(clamp01((t - (it.outAt - it.durOut)) / it.durOut)) : 1;
      if (it.move === "type") {
        const full = it.el.dataset.text;
        const n = Math.round(full.length * clamp01((t - it.inAt) / it.durIn));
        it.el.textContent = full.slice(0, n);
        it.el.dataset.caret = n < full.length && t >= it.inAt ? "on" : "off";
        apply(it.el, MOVES.fade(Math.min(t >= it.inAt ? 1 : 0, pout)));
      } else if (it.move === "count") {
        const from = num(it.el.dataset.from, 0), to = num(it.el.dataset.to, 0);
        it.el.textContent = fmtCount(it.el, lerp(from, to, pin));
        apply(it.el, MOVES.fade(Math.min(pin > 0 ? 1 : 0, pout)));
      } else if (it.move === "draw") {
        const paths = it.el.matches("path,line,polyline,circle,rect") ? [it.el] : it.el.querySelectorAll("path,line,polyline,circle,rect");
        for (const p of paths) {
          const len = p.__len || (p.__len = p.getTotalLength ? p.getTotalLength() : 1000);
          p.style.strokeDasharray = len;
          p.style.strokeDashoffset = lerp(len, 0, pin);
        }
        apply(it.el, MOVES.fade(pout));
      } else {
        const fn = MOVES[it.move] || MOVES.fade;
        const outFn = MOVES[it.moveOut] || MOVES.fade;
        apply(it.el, exiting ? outFn(pout) : fn(pin));
      }
    }
    for (const c of state.cams) {
      if (!c.scene || c.scene.el.style.display === "none") continue;
      const v = sampleKeys(c.keys, t - c.scene.at, EASES.io);
      if (v) c.el.style.transform = `translate3d(${v[0]}px,${v[1]}px,0) scale(${v[2] ?? 1})`;
    }
    for (const c of state.cursors) {
      if (!c.scene || c.scene.el.style.display === "none") continue;
      const local = t - c.scene.at;
      const v = sampleKeys(c.keys, local, EASES.io);
      if (v) c.el.style.transform = `translate3d(${v[0]}px,${v[1]}px,0)`;
      // A click ring lasts 0.45s from its keyframe; the pointer dips while it is pressed.
      let ring = 0;
      for (const k of c.keys) if (k.flag === "click" && local >= k.t && local < k.t + 0.45) ring = (local - k.t) / 0.45;
      c.el.style.setProperty("--ring", ring ? EASES.out(ring).toFixed(3) : "0");
      c.el.style.setProperty("--press", ring && ring < 0.3 ? "0.88" : "1");
      c.el.style.opacity = local >= c.keys[0].t ? "" : "0";
    }
    const waits = [];
    for (const v of state.videos) {
      const on = v.scene && v.scene.el.style.display !== "none";
      const dur = isFinite(v.el.duration) ? v.el.duration : Infinity;
      const target = Math.max(0, Math.min(v.from + (t - (v.scene ? v.scene.at : 0)) * v.rate, dur - 0.04));
      if (state.render) {
        if (!on) continue;
        if (Math.abs(v.el.currentTime - target) > 0.001) {
          waits.push(new Promise((ok) => { v.el.addEventListener("seeked", ok, { once: true }); setTimeout(ok, 3000); }));
          v.el.currentTime = target;
        }
      } else if (!on) {
        if (!v.el.paused) v.el.pause();
      } else {
        v.el.playbackRate = v.rate || 1;
        if (Math.abs(v.el.currentTime - target) > 0.25 || !state.playing) v.el.currentTime = target;
        if (state.playing && v.el.paused && v.rate > 0) v.el.play().catch(() => {});
        if (!state.playing && !v.el.paused) v.el.pause();
      }
    }
    const bar = document.querySelector(".reveal-progress > i");
    if (bar) bar.style.transform = `scaleX(${state.duration ? t / state.duration : 0})`;
    document.dispatchEvent(new CustomEvent("reveal:seek", { detail: { t } }));
    return Promise.all(waits);
  }

  // The QA script reads this: every timed element, when it is fully settled, and its words.
  function timeline() {
    return {
      duration: state.duration,
      format: state.format,
      scenes: state.scenes.map((s) => ({ i: s.i, label: s.label, at: s.at, dur: s.dur })),
      items: state.items.map((it, idx) => {
        // Only the element's OWN words count: text inside a nested timed element belongs to that one.
        const own = [];
        if (it.el.dataset.text) own.push(it.el.dataset.text);
        else {
          const w = document.createTreeWalker(it.el, NodeFilter.SHOW_TEXT);
          let n;
          while ((n = w.nextNode())) if (n.parentElement.closest("[data-move]") === it.el) own.push(n.textContent);
        }
        const text = own.join(" ").replace(/\s+/g, " ").trim();
        it.el.dataset.revealId = String(idx);
        return {
          id: idx, move: it.move, scene: it.scene.i, text,
          words: text ? text.split(" ").length : 0,
          container: !!it.el.querySelector("[data-move]"),
          settledAt: it.inAt + it.durIn,
          leavesAt: it.hasOut ? it.outAt - it.durOut : it.scene.at + it.scene.dur - (it.scene.exit === "dip" ? SCENE_DIP : 0),
          source: it.el.dataset.source || it.el.closest("[data-source]")?.dataset.source || null,
          decorative: it.el.hasAttribute("data-decor") || !!it.el.closest("[data-decor]"),
          quoted: !!it.el.closest("[data-quoted]"),
        };
      }),
    };
  }

  // ---- present mode -------------------------------------------------------------------------
  function fit(stage, w, h) {
    const s = Math.min(innerWidth / w, innerHeight / h);
    stage.style.transform = `scale(${s})`;
    stage.style.left = `${(innerWidth - w * s) / 2}px`;
    stage.style.top = `${(innerHeight - h * s) / 2}px`;
  }

  function present(stage, w, h, startAt) {
    document.documentElement.classList.add("reveal-present");
    stage.style.position = "absolute";
    stage.style.transformOrigin = "0 0";
    fit(stage, w, h);
    addEventListener("resize", () => fit(stage, w, h));
    const ui = document.createElement("div");
    ui.className = "reveal-progress";
    ui.innerHTML = "<i></i>" + state.scenes.map((s) => `<b style="left:${(s.at / state.duration) * 100}%"></b>`).join("");
    document.body.appendChild(ui);

    let playing = true, last = performance.now(), t = startAt || 0;
    const loop = (now) => {
      if (playing) t += (now - last) / 1000;
      last = now;
      if (t >= state.duration) { t = state.duration; playing = false; }
      state.playing = playing;
      seek(t);
      requestAnimationFrame(loop);
    };
    const sceneIndexAt = (x) => Math.max(0, state.scenes.findIndex((s) => x >= s.at && x < s.at + s.dur));
    addEventListener("keydown", (e) => {
      if (e.key === " ") { playing = !playing; if (t >= state.duration) { t = 0; playing = true; } e.preventDefault(); }
      if (e.key === "ArrowRight") { const n = state.scenes[sceneIndexAt(t) + 1]; if (n) t = n.at; playing = true; }
      if (e.key === "ArrowLeft") { const i = sceneIndexAt(t); const p = state.scenes[t - state.scenes[i].at > 1 ? i : i - 1]; t = p ? p.at : 0; playing = true; }
      if (e.key === "r" || e.key === "R") { t = 0; playing = true; }
      if (e.key === "f" || e.key === "F") document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    });
    ui.addEventListener("click", (e) => { t = (e.clientX / innerWidth) * state.duration; });
    requestAnimationFrame(loop);
  }

  function boot() {
    const stage = document.querySelector(".stage");
    if (!stage) return;
    const { w, h, render, t } = readFormat(stage);
    state.render = render;
    collect(stage);
    window.__reveal = { seek, timeline, get duration() { return state.duration; }, ready: false };
    seek(0);
    const videoReady = state.videos.map((v) => v.el.readyState >= 2 ? null : new Promise((ok) => { v.el.addEventListener("loadeddata", ok, { once: true }); v.el.addEventListener("error", ok, { once: true }); }));
    Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode().catch(() => {})), ...videoReady]).then(async () => {
      window.__reveal.ready = true;
      if (render) await seek(num(t, 0));
      else present(stage, w, h, num(t, 0));
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
