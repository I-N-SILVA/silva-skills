#!/usr/bin/env node
// Story-led product demos, v2 production layer.
// One person, one moment, the real product in use. The footage sits on a studio canvas (rounded,
// shadowed screen over an animated brand background with grain). A virtual camera eases in where the
// action is, with motion blur during moves and a press-in on taps. Captions land word by word, with
// the emphasis word in big Newsreader italic. A music bed plays under synthesised sound effects.
// Sizes: v 1080x1920 (Reels/TikTok/Shorts), sq 1080x1080 (feeds), yt 1920x1080 (YouTube).
//   node story.mjs [id] [size]  ->  projects/story-<id>-<size>/index.html
import { cpSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
const HERE = dirname(fileURLToPath(import.meta.url));
const FONTS = join(HERE, "..", "v2", "fonts");

// cam: [t, cx, cy, z] output seconds from clip start, footage pixels after crop; z=1 covers the screen.
// caps: [t0, t1, html]. <em> marks the emphasis words. sfx: [t, name].
const STORIES = {
  snaqr: {
    music: "snaqr",
    beats: [
      {
        kind: "clip", src: "snaqr-allergy.mp4", from: 0, to: 12.4, speed: 0.85, fw: 1170, fh: 2532,
        cam: [[0, 585, 640, 1.22], [2.0, 585, 760, 1.12], [3.6, 760, 420, 1.35], [4.5, 760, 420, 1.45], [5.1, 560, 900, 1.04],
              [6.3, 585, 720, 1.12], [7.9, 585, 720, 1.12], [8.4, 700, 2050, 1.3], [9.0, 585, 600, 1.15], [10.0, 585, 900, 1.05], [14.59, 585, 1100, 1.05]],
        caps: [
          [0, 2.6, "Sofia can't eat <em>gluten.</em>"],
          [2.65, 4.75, "Eating out means <em>quizzing the waiter.</em>"],
          [4.85, 6.6, "Here, the menu <em>asks first.</em>"],
          [6.65, 8.3, "<em>One tap.</em>"],
          [8.9, 11.6, "Every dish with gluten <em>disappears.</em>"],
          [11.7, 14.59, "No awkward questions. <em>Just dinner.</em>"],
        ],
        sfx: [[4.5, "tap"], [6.74, "tap"], [8.48, "tap"]],
      },
      { kind: "end", d: 5.6, name: "SNAQR", line: "Menus that look after <em>your guests.</em>", cta: "Comment <b>MENU</b> for the checklist", foot: "Building in public" },
    ],
  },
  notchy: {
    music: "notchy",
    beats: [
      { kind: "card", d: 1.9, text: "Two hours into <em>a build.</em>" },
      { kind: "card", d: 2.2, text: "Then the limit hits. <em>No warning.</em>", sub: "Flow gone." },
      {
        kind: "clip", src: "notchy-panel.mp4", from: 0.4, to: 5.6, speed: 0.8, fw: 1492, fh: 1312,
        cam: [[0, 746, 300, 1.0], [1.9, 746, 200, 1.12], [2.5, 746, 600, 1.0], [3.6, 560, 430, 1.32], [6.5, 560, 430, 1.38]],
        caps: [
          [0, 2.4, "So I put it <em>in the notch.</em>"],
          [2.5, 4.4, "<em>81%.</em> Resets in 1h&nbsp;17m."],
          [4.5, 6.5, "Now I know <em>when to stop.</em>"],
        ],
        sfx: [[1.95, "whoosh"]],
      },
      {
        kind: "clip", src: "notchy-switch.mp4", from: 8.2, to: 12.2, fw: 1120, fh: 950, crop: "1120:950:220:0",
        cam: [[0, 560, 400, 1.0], [1.2, 560, 380, 1.08], [2.1, 560, 520, 1.2], [4.0, 560, 520, 1.24]],
        caps: [
          [0, 1.9, "Codex, Claude, Gemini. <em>One glance.</em>"],
          [2.0, 4.0, "Claude maxed out? <em>Codex is ready.</em>"],
        ],
        sfx: [[0.7, "click"], [1.7, "click"]],
      },
      { kind: "end", d: 5.6, name: "NOTCHY", line: "Your AI limits, <em>in the notch.</em>", cta: "Free and open source, for Mac", foot: "github.com/I-N-SILVA/NOTCHY" },
    ],
  },
  mc: {
    music: "mc",
    beats: [
      { kind: "card", d: 2.2, text: "795 notes. <em>I couldn't find a thing.</em>" },
      { kind: "card", d: 2.4, text: "So I built my own <em>mission control.</em>" },
      {
        kind: "clip", src: "mc-overview.mp4", from: 0, to: 2.95, speed: 0.9, fw: 1170, fh: 2532,
        cam: [[0, 585, 800, 1.12], [2.2, 585, 880, 1.16], [2.92, 840, 1385, 1.55], [3.28, 840, 1385, 1.6]],
        caps: [[0, 3.28, "Every morning it hands me <em>the one thing.</em>"]],
        sfx: [[2.92, "tap"]],
      },
      {
        kind: "clip", src: "mc-inbox.mp4", from: 0.5, to: 5.36, speed: 0.75, fw: 1170, fh: 2532,
        cam: [[0, 585, 1150, 1.2], [1.25, 585, 1150, 1.22], [2.83, 585, 820, 1.2], [4.8, 801, 2400, 1.5], [5.55, 585, 2300, 1.1], [6.48, 585, 2300, 1.12]],
        caps: [
          [0, 2.45, "Overnight, Claude drafts <em>the outreach.</em>"],
          [2.5, 4.82, "Nothing goes out <em>until I say so.</em>"],
          [4.88, 6.48, "<em>Sent.</em> Coffee's still hot."],
        ],
        sfx: [[4.87, "tap"], [5.1, "chime"]],
      },
      { kind: "end", d: 5.8, name: "MISSION CONTROL", line: "Built for an audience <em>of one.</em>", cta: "Want one for your business? <b>DM me</b>", foot: "iamnsilva.me" },
    ],
  },
};

// Layout per size: caption zone and screen rect for clip beats, plus type scale.
const SIZES = {
  v: { W: 1080, H: 1920, cap: { x: 76, y: 130, w: 928, h: 360, align: "end" }, screen: { x: 60, y: 530, w: 960, h: 1300 }, f: 78, fe: 120, card: 116, end: 116 },
  sq: { W: 1080, H: 1080, cap: { x: 64, y: 44, w: 952, h: 200, align: "end" }, screen: { x: 64, y: 270, w: 952, h: 760 }, f: 50, fe: 74, card: 96, end: 96 },
  yt: { W: 1920, H: 1080, cap: { x: 140, y: 120, w: 860, h: 840, align: "center" }, screen: { x: 920, y: 70, w: 900, h: 940 }, tall: { x: 1150, y: 60, w: 560, h: 960 }, f: 64, fe: 104, card: 128, end: 124 },
};

function prepareAudio() {
  // music: loudness-normalised once to -16 LUFS integrated, written as WAV
  mkdirSync(join(HERE, "music", "_norm"), { recursive: true });
  for (const id of Object.keys(STORIES)) {
    const src = join(HERE, "music", `${STORIES[id].music}.mp3`), out = join(HERE, "music", "_norm", `${STORIES[id].music}.wav`);
    if (existsSync(src) && !existsSync(out)) execFileSync("ffmpeg", ["-v", "error", "-y", "-i", src, "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "48000", out]);
  }
}

function cut(id, i, b) {
  const out = join(HERE, "footage", "_cut", `story-${id}-${i}.mp4`);
  mkdirSync(dirname(out), { recursive: true });
  const vf = `${b.crop ? `crop=${b.crop},` : ""}setpts=(PTS-STARTPTS)/${b.speed || 1},fps=30,format=yuv420p`;
  execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", String(b.from), "-to", String(b.to), "-i", join(HERE, "footage", b.src), "-an", "-vf", vf, "-c:v", "libx264", "-crf", "15", "-preset", "medium", out]);
  return out;
}

function camXform(b, vp, [, cx, cy, z]) {
  const s = Math.max(vp.w / b.fw, vp.h / b.fh) * z;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  return {
    x: +clamp(vp.w / 2 - cx * s, vp.w - b.fw * s, 0).toFixed(1),
    y: +clamp(vp.h / 2 - cy * s, vp.h - b.fh * s, 0).toFixed(1),
    s: +s.toFixed(4),
  };
}

// "<em>One tap.</em> rest" -> [{w:"One", e:true}, {w:"tap.", e:true}, {w:"rest", e:false}]
function words(html) {
  const out = [];
  html.split(/(<em>.*?<\/em>)/).forEach((part) => {
    const e = part.startsWith("<em>");
    part.replace(/<\/?em>/g, "").split(/\s+/).filter(Boolean).forEach((w) => out.push({ w, e }));
  });
  return out;
}
const wordsHTML = (id, html) => words(html).map((t, k) => `<span class="w${t.e ? " e" : ""}" id="${id}-w${k}">${t.w}</span>`).join(" ");

const cutCache = {};
function build(id, story, size) {
  const L = SIZES[size], { W, H } = L, yt = size === "yt";
  const dir = join(HERE, "projects", `story-${id}-${size}`);
  mkdirSync(join(dir, "assets", "fonts"), { recursive: true });
  cpSync(FONTS, join(dir, "assets", "fonts"), { recursive: true });
  cpSync(join(HERE, "..", "v2", "assets", "aa-mark.png"), join(dir, "assets", "aa-mark.png"));
  cpSync(join(HERE, "sfx"), join(dir, "assets", "sfx"), { recursive: true });
  const music = join(HERE, "music", "_norm", `${story.music}.wav`);
  if (existsSync(music)) cpSync(music, join(dir, "assets", "music.wav"));

  let t = 0; const html = [], tl = [], sfx = [];
  // kinetic line: words rise in with blur, then leave upward
  const kinetic = (sel, n, a, z, instant) => {
    for (let k = 0; k < n; k++) {
      if (instant) tl.push(`tl.set("${sel}-w${k}",{opacity:1,y:0,filter:"blur(0px)"},0);`);
      else tl.push(`tl.fromTo("${sel}-w${k}",{opacity:0,y:44,filter:"blur(10px)"},{opacity:1,y:0,filter:"blur(0px)",duration:0.42,ease:"expo.out"},${(a + k * 0.07).toFixed(2)});`);
      if (z != null) tl.push(`tl.to("${sel}-w${k}",{opacity:0,y:-26,filter:"blur(8px)",duration:0.22,ease:"power2.in"},${(z - 0.24 + k * 0.015).toFixed(2)});`);
    }
  };

  story.beats.forEach((b, i) => {
    b.d = b.kind === "clip" ? +((b.to - b.from) / (b.speed || 1)).toFixed(2) : b.d;
    const t0 = +t.toFixed(2), first = i === 0, last = i === story.beats.length - 1, sid = `b${i}`;
    tl.push(`tl.set("#${sid}",{opacity:1},${t0});`);
    if (!last) tl.push(`tl.set("#${sid}",{opacity:0},${(t0 + b.d).toFixed(2)});`);
    if (!first) sfx.push([t0 - 0.12, "whoosh", 0.28]);
    for (const [st, name] of b.sfx || []) sfx.push([t0 + st, name, name === "chime" ? 0.5 : name === "whoosh" ? 0.28 : 0.6]);

    if (b.kind === "clip") {
      const file = `story-${id}-${i}.mp4`, key = `${id}-${i}`;
      cutCache[key] ||= cut(id, i, b);
      cpSync(cutCache[key], join(dir, "assets", file));
      const vp = b.fh / b.fw > 1.3 && L.tall ? L.tall : L.screen, k0 = camXform(b, vp, b.cam[0]);
      html.push(`<div class="beat" id="${sid}">
        <div class="screen" id="${sid}-sc" style="left:${vp.x}px;top:${vp.y}px;width:${vp.w}px;height:${vp.h}px">
          <div class="cam" id="${sid}-cam" style="width:${b.fw}px;height:${b.fh}px">
            <video id="${sid}-vid" class="clip" src="assets/${file}" data-start="${t0}" data-duration="${b.d}" data-track-index="${i + 1}" muted playsinline></video>
          </div>
          <div class="glass"></div>
        </div>
        ${b.caps.map((c, j) => `<div class="cap" id="${sid}-c${j}">${wordsHTML(`${sid}-c${j}`, c[2])}</div>`).join("")}
      </div>`);
      // the screen lifts in after a text card; back-to-back clips cut straight across
      if (!first && story.beats[i - 1].kind !== "clip") tl.push(`tl.fromTo("#${sid}-sc",{y:70,opacity:0,scale:.965},{y:0,opacity:1,scale:1,duration:0.7,ease:"expo.out"},${t0});`);
      tl.push(`gsap.set("#${sid}-cam",{x:${k0.x},y:${k0.y},scale:${k0.s},transformOrigin:"0 0"});`);
      for (let k = 1; k < b.cam.length; k++) {
        const [ta] = b.cam[k - 1], [tb] = b.cam[k];
        const prev = camXform(b, vp, b.cam[k - 1]), x = camXform(b, vp, b.cam[k]);
        const gap = tb - ta, drift = gap > 2.5, dur = drift ? gap : Math.min(gap, 0.8), st = t0 + tb - dur;
        tl.push(`tl.to("#${sid}-cam",{x:${x.x},y:${x.y},scale:${x.s},duration:${dur.toFixed(2)},ease:"${drift ? "sine.inOut" : "expo.inOut"}"},${st.toFixed(2)});`);
        // motion blur scaled to how far the frame travels, peaking mid-move
        const travel = Math.hypot(x.x - prev.x, x.y - prev.y) + Math.abs(x.s - prev.s) * 900;
        const blur = drift ? 0 : Math.min(5, travel / 160);
        if (blur > 0.6) {
          tl.push(`tl.to("#${sid}-cam",{filter:"blur(${blur.toFixed(1)}px)",duration:${(dur / 2).toFixed(2)},ease:"power2.in"},${st.toFixed(2)});`);
          tl.push(`tl.to("#${sid}-cam",{filter:"blur(0px)",duration:${(dur / 2).toFixed(2)},ease:"power2.out"},${(st + dur / 2).toFixed(2)});`);
        }
      }
      // press-in on taps: the whole screen dips a touch, like a finger landing
      for (const [st, name] of b.sfx || []) if (name === "tap" || name === "click") {
        tl.push(`tl.to("#${sid}-sc",{scale:.985,duration:0.09,ease:"power2.out"},${(t0 + st).toFixed(2)});`);
        tl.push(`tl.to("#${sid}-sc",{scale:1,duration:0.35,ease:"back.out(2.4)"},${(t0 + st + 0.09).toFixed(2)});`);
      }
      b.caps.forEach((c, j) => kinetic(`#${sid}-c${j}`, words(c[2]).length, t0 + c[0], t0 + c[1], first && c[0] === 0));
    } else if (b.kind === "card") {
      html.push(`<div class="beat" id="${sid}"><div class="story"><h1>${wordsHTML(`${sid}-t`, b.text)}</h1>${b.sub ? `<p id="${sid}-s">${b.sub}</p>` : ""}</div></div>`);
      kinetic(`#${sid}-t`, words(b.text).length, t0 + 0.05, t0 + b.d, first);
      if (b.sub) {
        tl.push(`tl.fromTo("#${sid}-s",{opacity:0,x:-30},{opacity:1,x:0,duration:0.6,ease:"expo.out"},${(t0 + 0.9).toFixed(2)});`);
        tl.push(`tl.to("#${sid}-s",{opacity:0,duration:0.2},${(t0 + b.d - 0.22).toFixed(2)});`);
      }
    } else if (b.kind === "end") {
      html.push(`<div class="beat" id="${sid}"><div class="end">
        <div class="name" id="${sid}-n">${b.name}</div>
        <h2>${wordsHTML(`${sid}-l`, b.line)}</h2>
        <div class="cta" id="${sid}-c">${b.cta}</div>
        <div class="foot" id="${sid}-f"><img src="assets/aa-mark.png" alt="" /><span>Ian N. Silva</span><i></i><span>${b.foot}</span></div>
      </div></div>`);
      tl.push(`tl.fromTo("#${sid}-n",{opacity:0,y:18},{opacity:1,y:0,duration:0.8,ease:"expo.out"},${t0});`);
      kinetic(`#${sid}-l`, words(b.line).length, t0 + 0.25, null, false);
      tl.push(`tl.fromTo("#${sid}-c",{y:24,opacity:0,scale:.94},{y:0,opacity:1,scale:1,duration:0.6,ease:"back.out(1.8)"},${(t0 + 0.9).toFixed(2)});`);
      tl.push(`tl.fromTo("#${sid}-f",{opacity:0},{opacity:1,duration:0.5},${(t0 + 1.2).toFixed(2)});`);
    }
    t += b.d;
  });
  const total = +t.toFixed(2);
  const C = L.cap;
  const page = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${W}, height=${H}" />
    <title>${id} story ${size}</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
    <style>
      @font-face { font-family: "Newsreader"; src: url("assets/fonts/newsreader-latin-opsz-normal.woff2") format("woff2"); font-weight: 200 800; font-style: normal; }
      @font-face { font-family: "Newsreader"; src: url("assets/fonts/newsreader-latin-opsz-italic.woff2") format("woff2"); font-weight: 200 800; font-style: italic; }
      @font-face { font-family: "Inter"; src: url("assets/fonts/inter-latin-wght-normal.woff2") format("woff2"); font-weight: 100 900; }
      @font-face { font-family: "Geist Mono"; src: url("assets/fonts/geist-mono-latin-wght-normal.woff2") format("woff2"); font-weight: 100 900; }
      :root { --ink:#080808; --cream:#F0EAD6; --sand:#AFA898; --dim:#828282; --line:#262626; --signal:#CC1122; }
      * { box-sizing:border-box; margin:0; padding:0; }
      body { background:var(--ink); }
      #root { position:relative; width:${W}px; height:${H}px; overflow:hidden; background:var(--ink); color:var(--cream); font-family:"Inter", sans-serif; -webkit-font-smoothing:antialiased; }
      .bg { position:absolute; inset:0; overflow:hidden; }
      .blob { position:absolute; border-radius:50%; }
      .blob.a { width:${Math.round(Math.max(W, H) * 1.1)}px; height:${Math.round(Math.max(W, H) * 1.1)}px; left:${Math.round(-W * 0.35)}px; top:${Math.round(-H * 0.45)}px; background:radial-gradient(closest-side, rgba(204,17,34,.22), rgba(204,17,34,0)); }
      .blob.b { width:${Math.round(Math.max(W, H) * 0.9)}px; height:${Math.round(Math.max(W, H) * 0.9)}px; right:${Math.round(-W * 0.4)}px; bottom:${Math.round(-H * 0.35)}px; background:radial-gradient(closest-side, rgba(175,168,152,.10), rgba(175,168,152,0)); }
      .vignette { position:absolute; inset:0; background:radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,.55) 100%); }
      .grain { position:absolute; inset:-100px; opacity:.07; mix-blend-mode:overlay; pointer-events:none; z-index:50;
        background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' seed='7'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>"); }
      .beat { position:absolute; inset:0; opacity:0; }
      .screen { position:absolute; overflow:hidden; border-radius:${yt ? 34 : 38}px; background:#000; box-shadow:0 0 0 1px rgba(255,255,255,.09), 0 50px 140px rgba(0,0,0,.75), 0 0 120px rgba(204,17,34,.10); transform-origin:50% 50%; }
      .glass { position:absolute; inset:0; border-radius:inherit; pointer-events:none; background:linear-gradient(160deg, rgba(255,255,255,.07), rgba(255,255,255,0) 38%); box-shadow:inset 0 0 0 1px rgba(255,255,255,.06); }
      .cam { position:absolute; left:0; top:0; transform-origin:0 0; will-change:transform, filter; }
      .cam video { display:block; width:100%; height:100%; }
      .cap { position:absolute; left:${C.x}px; top:${C.y}px; width:${C.w}px; height:${C.h}px; display:flex; flex-wrap:wrap; align-content:${C.align === "end" ? "flex-end" : "center"}; align-items:baseline; column-gap:.28em; font-size:${L.f}px; line-height:1.12; }
      .w { display:inline-block; font-family:"Inter", sans-serif; font-weight:600; letter-spacing:-.025em; color:var(--cream); opacity:0; will-change:transform, opacity, filter; }
      .w.e { font-family:"Newsreader", serif; font-weight:400; font-style:italic; font-size:${(L.fe / L.f).toFixed(3)}em; letter-spacing:-.02em; line-height:1; }
      .story, .end { position:absolute; left:${yt ? 160 : 84}px; right:${yt ? 160 : 84}px; top:50%; transform:translateY(-50%); }
      .story h1 { display:flex; flex-wrap:wrap; align-items:baseline; column-gap:.26em; font-size:${Math.round(L.card * 0.62)}px; line-height:1.08; }
      .story h1 .w.e { font-size:${(1 / 0.62).toFixed(3)}em; }
      .story p { margin-top:40px; font:500 30px/1 "Geist Mono", monospace; letter-spacing:.22em; text-transform:uppercase; color:var(--signal); }
      .end .name { font:500 30px/1 "Geist Mono", monospace; letter-spacing:.32em; color:var(--dim); margin-bottom:${yt ? 34 : 30}px; }
      .end h2 { display:flex; flex-wrap:wrap; align-items:baseline; column-gap:.26em; font-size:${Math.round(L.end * 0.6)}px; line-height:1.06; margin-bottom:56px; }
      .end h2 .w.e { font-size:${(1 / 0.6).toFixed(3)}em; }
      .end .cta { display:inline-block; background:var(--signal); color:var(--cream); font:500 ${size === "sq" ? 32 : 38}px/1.2 "Inter", sans-serif; padding:${size === "sq" ? "20px 30px" : "26px 40px"}; border-radius:999px; box-shadow:0 20px 60px rgba(204,17,34,.35); }
      .end .cta b { font-weight:800; letter-spacing:.04em; }
      .end .foot { display:flex; align-items:center; gap:16px; margin-top:${size === "sq" ? 44 : 64}px; font:500 28px/1 "Geist Mono", monospace; letter-spacing:.1em; color:var(--dim); }
      .end .foot img { width:56px; height:56px; border-radius:50%; object-fit:cover; }
      .end .foot i { width:6px; height:6px; border-radius:50%; background:var(--line); }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-width="${W}" data-height="${H}" data-duration="${total}">
      <div class="bg"><div class="blob a" id="blobA"></div><div class="blob b" id="blobB"></div><div class="vignette"></div></div>
      ${html.join("\n      ")}
      <div class="grain" id="grain"></div>
      ${existsSync(music) ? `<audio id="music" src="assets/music.wav" data-start="0" data-duration="${total}" data-track-index="20" data-volume="0.42"></audio>` : ""}
      ${sfx.map(([st, name, vol], k) => `<audio id="sfx-${k}" src="assets/sfx/${name}.wav" data-start="${Math.max(0, st).toFixed(2)}" data-duration="${name === "chime" ? 0.9 : name === "whoosh" ? 0.42 : 0.12}" data-track-index="${30 + k}" data-volume="${vol}"></audio>`).join("\n      ")}
    </div>
    <script>
      const tl = gsap.timeline({ paused: true });
      tl.fromTo("#blobA", { x: 0, y: 0 }, { x: ${Math.round(W * 0.12)}, y: ${Math.round(H * 0.06)}, duration: ${total}, ease: "sine.inOut" }, 0);
      tl.fromTo("#blobB", { x: 0, y: 0 }, { x: ${-Math.round(W * 0.1)}, y: ${-Math.round(H * 0.05)}, duration: ${total}, ease: "sine.inOut" }, 0);
      tl.fromTo("#grain", { x: 0, y: 0 }, { x: 60, y: 40, duration: ${total}, ease: "steps(${Math.round(total * 12)})" }, 0);
      ${existsSync(music) ? `tl.fromTo("#music", { volume: 0 }, { volume: 0.42, duration: 0.8, ease: "none" }, 0);
      tl.to("#music", { volume: 0, duration: 1.6, ease: "none" }, ${(total - 1.6).toFixed(2)});` : ""}
      ${tl.join("\n      ")}
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`;
  writeFileSync(join(dir, "index.html"), page);
  if (!existsSync(join(dir, "hyperframes.json"))) {
    writeFileSync(join(dir, "hyperframes.json"), JSON.stringify({ $schema: "https://hyperframes.heygen.com/schema/hyperframes.json", paths: { blocks: "compositions", components: "compositions/components", assets: "assets" }, media: { autoProxy: true } }, null, 2));
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name: `story-${id}-${size}`, private: true, type: "module" }, null, 2));
  }
  console.log(`story-${id}-${size}`, total + "s");
}

prepareAudio();
const want = process.argv[2] && process.argv[2] !== "all" ? [process.argv[2]] : Object.keys(STORIES);
const sizes = process.argv[3] ? [process.argv[3]] : Object.keys(SIZES);
for (const id of want) for (const size of sizes) build(id, STORIES[id], size);
