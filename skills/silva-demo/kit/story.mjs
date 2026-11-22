#!/usr/bin/env node
// Story-led product demos: one person, one moment, the real product in use.
// Real footage fills the frame; a virtual camera (Screen Studio style) pushes in where the
// action is; captions tell the story, never the stack. iamnsilva brand on cards and end frame.
//   node story.mjs [id]   ->  projects/story-<id>-<v|sq>/index.html   (render with render-story.sh)
import { cpSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
const HERE = dirname(fileURLToPath(import.meta.url));
const FONTS = join(HERE, "..", "v2", "fonts");

// cam: [t, cx, cy, z] in output seconds from clip start and footage pixels (after crop).
// z = 1 is "cover the viewport". caps: [t0, t1, html, pos] with pos top|bottom.
const STORIES = {
  snaqr: {
    beats: [
      {
        kind: "clip", src: "snaqr-allergy.mp4", from: 0, to: 12.4, speed: 0.85, fw: 1170, fh: 2532, view: "full",
        cam: [[0, 585, 640, 1.22], [2.0, 585, 760, 1.12], [3.6, 760, 420, 1.35], [4.5, 760, 420, 1.45], [5.1, 560, 900, 1.04],
              [6.3, 640, 720, 1.25], [7.9, 640, 720, 1.25], [8.4, 700, 2050, 1.3], [9.0, 585, 600, 1.15], [10.0, 585, 900, 1.05], [14.59, 585, 1100, 1.05]],
        caps: [
          [0, 2.6, "Sofia can't eat <em>gluten.</em>", "bottom"],
          [2.65, 4.75, "Eating out usually means <em>quizzing the waiter.</em>", "bottom"],
          [4.85, 6.6, "Here, the menu <em>asks first.</em>", "bottom"],
          [6.65, 8.3, "<em>One tap.</em>", "bottom"],
          [8.9, 11.6, "The dishes with gluten <em>disappear.</em>", "bottom"],
          [11.7, 14.59, "No awkward questions. <em>Just dinner.</em>", "bottom"],
        ],
        sfx: [[4.5, "tap"], [6.74, "tap"], [8.48, "tap"]],
      },
      { kind: "end", d: 5.6, name: "SNAQR", line: "Menus that look after <em>your guests.</em>", cta: "Comment <b>MENU</b> for the checklist", foot: "Building in public" },
    ],
  },
  notchy: {
    beats: [
      { kind: "card", d: 1.9, text: "Two hours into <em>a build.</em>" },
      { kind: "card", d: 2.2, text: "Then the limit hits. <em>No warning.</em>", sub: "Flow gone." },
      {
        kind: "clip", src: "notchy-panel.mp4", from: 0.4, to: 5.6, speed: 0.8, fw: 1492, fh: 1312, view: "card",
        cam: [[0, 746, 300, 1.0], [1.9, 746, 200, 1.12], [2.5, 746, 600, 1.0], [3.6, 500, 430, 1.4], [6.5, 500, 430, 1.46]],
        caps: [
          [0, 2.4, "So I put it <em>in the notch.</em>", "top"],
          [2.5, 4.4, "<em>81%.</em> Resets in 1h 17m.", "top"],
          [4.5, 6.5, "Now I know <em>when to stop.</em>", "top"],
        ],
        sfx: [[1.95, "whoosh"]],
      },
      {
        kind: "clip", src: "notchy-switch.mp4", from: 8.2, to: 12.2, fw: 1120, fh: 950, crop: "1120:950:220:0", view: "card",
        cam: [[0, 560, 400, 1.0], [1.2, 560, 380, 1.08], [2.1, 560, 520, 1.2], [4.0, 560, 520, 1.24]],
        caps: [
          [0, 1.9, "Codex, Claude, Gemini. <em>One glance.</em>", "top"],
          [2.0, 4.0, "Claude's week maxed out? <em>Codex is ready.</em>", "top"],
        ],
        sfx: [[0.7, "click"], [1.7, "click"]],
      },
      { kind: "end", d: 5.6, name: "NOTCHY", line: "Your AI limits, <em>in the notch.</em>", cta: "Free and open source, for Mac", foot: "github.com/I-N-SILVA/NOTCHY" },
    ],
  },
  mc: {
    beats: [
      { kind: "card", d: 2.2, text: "795 notes. <em>I couldn't find a thing.</em>" },
      { kind: "card", d: 2.4, text: "So I built my own <em>mission control.</em>" },
      {
        kind: "clip", src: "mc-overview.mp4", from: 0, to: 2.95, speed: 0.9, fw: 1170, fh: 2532, view: "full",
        cam: [[0, 585, 800, 1.12], [2.2, 585, 880, 1.16], [2.92, 840, 1385, 1.55], [3.28, 840, 1385, 1.6]],
        caps: [[0, 3.28, "Every morning it hands me <em>the one thing.</em>", "top"]],
        sfx: [[2.92, "tap"]],
      },
      {
        kind: "clip", src: "mc-inbox.mp4", from: 0.5, to: 5.36, speed: 0.75, fw: 1170, fh: 2532, view: "full",
        cam: [[0, 585, 1150, 1.2], [1.25, 585, 1150, 1.22], [2.83, 585, 820, 1.2], [4.8, 801, 2400, 1.5], [5.55, 585, 2300, 1.1], [6.48, 585, 2300, 1.12]],
        caps: [
          [0, 2.45, "Overnight, Claude drafts <em>the outreach.</em>", "top"],
          [2.5, 4.82, "Nothing goes out <em>until I say so.</em>", "top"],
          [4.88, 6.48, "<em>Sent.</em> Coffee's still hot.", "top"],
        ],
        sfx: [[4.87, "tap"], [5.1, "chime"]],
      },
      { kind: "end", d: 5.8, name: "MISSION CONTROL", line: "Built for an audience <em>of one.</em>", cta: "Want one for your business? <b>DM me</b>", foot: "iamnsilva.me" },
    ],
  },
};

const SIZES = { v: [1080, 1920], sq: [1080, 1080] };

function cut(id, i, b) {
  const out = join(HERE, "footage", "_cut", `story-${id}-${i}.mp4`);
  mkdirSync(dirname(out), { recursive: true });
  const sp = b.speed || 1;
  const vf = `${b.crop ? `crop=${b.crop},` : ""}setpts=(PTS-STARTPTS)/${sp},fps=30,format=yuv420p`;
  execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", String(b.from), "-to", String(b.to), "-i", join(HERE, "footage", b.src), "-an", "-vf", vf, "-c:v", "libx264", "-crf", "15", "-preset", "medium", out]);
  return out;
}

function viewport(b, W, H, sq) {
  if (b.view === "full") return { x: 0, y: 0, w: W, h: H };
  return sq ? { x: 60, y: 300, w: W - 120, h: 720 } : { x: 48, y: 620, w: W - 96, h: 960 };
}

// camera keyframe -> transform of the footage layer inside its viewport
function camXform(b, vp, [, cx, cy, z], sq) {
  const zz = b.view === "full" && sq ? Math.max(1, z * 0.92) : z;
  const s = Math.max(vp.w / b.fw, vp.h / b.fh) * zz;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const x = clamp(vp.w / 2 - cx * s, vp.w - b.fw * s, 0);
  const y = clamp(vp.h / 2 - cy * s, vp.h - b.fh * s, 0);
  return { x: +x.toFixed(1), y: +y.toFixed(1), s: +s.toFixed(4) };
}

function build(id, story, size) {
  const [W, H] = SIZES[size], sq = size === "sq";
  const dir = join(HERE, "projects", `story-${id}-${size}`);
  mkdirSync(join(dir, "assets", "fonts"), { recursive: true });
  cpSync(FONTS, join(dir, "assets", "fonts"), { recursive: true });
  cpSync(join(HERE, "..", "v2", "assets", "aa-mark.png"), join(dir, "assets", "aa-mark.png"));
  let t = 0; const html = [], tl = [], sfx = [];
  cpSync(join(HERE, "sfx"), join(dir, "assets", "sfx"), { recursive: true });
  story.beats.forEach((b, i) => {
    b.d = b.kind === "clip" ? +((b.to - b.from) / (b.speed || 1)).toFixed(2) : b.d;
    const t0 = +t.toFixed(2), first = i === 0, last = i === story.beats.length - 1;
    const sid = `b${i}`;
    if (!first) sfx.push([t0 - 0.12, "whoosh", 0.32]);
    for (const [st, name] of b.sfx || []) sfx.push([t0 + st, name, name === "chime" ? 0.55 : name === "whoosh" ? 0.3 : 0.7]);
    tl.push(`tl.set("#${sid}",{opacity:1},${t0});`);
    if (!last) tl.push(`tl.to("#${sid}",{opacity:0,duration:0.18,ease:"power1.in"},${(t0 + b.d - 0.18).toFixed(2)});`);
    if (b.kind === "clip") {
      const file = `story-${id}-${i}.mp4`;
      if (!b._cut) b._cut = cut(id, i, b);
      cpSync(b._cut, join(dir, "assets", file));
      const vp = viewport(b, W, H, sq);
      const k0 = camXform(b, vp, b.cam[0], sq);
      const card = b.view === "card";
      html.push(`<div class="beat" id="${sid}">
        <div class="vp${card ? " card" : ""}" id="${sid}-vp" style="left:${vp.x}px;top:${vp.y}px;width:${vp.w}px;height:${vp.h}px">
          <div class="cam" id="${sid}-cam" style="width:${b.fw}px;height:${b.fh}px">
            <video id="${sid}-vid" class="clip" src="assets/${file}" data-start="${t0}" data-duration="${b.d}" data-track-index="${i + 1}" muted playsinline></video>
          </div>
        </div>
        ${!card ? `<div class="scrim top"></div><div class="scrim bottom"></div>` : ""}
        ${b.caps.map((c, j) => `<div class="cap ${card ? "plain" : "boxed"} ${c[3]}" id="${sid}-c${j}"><span>${c[2]}</span></div>`).join("")}
      </div>`);
      if (card) tl.push(`tl.fromTo("#${sid}-vp",{y:60,opacity:0},{y:0,opacity:1,duration:0.5,ease:"power3.out"},${t0});`);
      for (let k = 1; k < b.cam.length; k++) {
        const [ta] = b.cam[k - 1], [tb] = b.cam[k];
        const x = camXform(b, vp, b.cam[k], sq);
        // arrive on the keyframe's time and hold before it; long gaps become a slow drift
        const gap = tb - ta, drift = gap > 2.5, dur = drift ? gap : Math.min(gap, 0.85);
        tl.push(`tl.to("#${sid}-cam",{x:${x.x},y:${x.y},scale:${x.s},duration:${dur.toFixed(2)},ease:"${drift ? "sine.inOut" : "power2.inOut"}"},${(t0 + tb - dur).toFixed(2)});`);
      }
      tl.push(`gsap.set("#${sid}-cam",{x:${k0.x},y:${k0.y},scale:${k0.s},transformOrigin:"0 0"});`);
      b.caps.forEach((c, j) => {
        const a = t0 + c[0], z = t0 + c[1];
        if (first && c[0] === 0) tl.push(`tl.set("#${sid}-c${j}",{opacity:1,y:0},0);`);
        else tl.push(`tl.fromTo("#${sid}-c${j}",{opacity:0,y:${c[3] === "top" ? -18 : 18},scale:.97},{opacity:1,y:0,scale:1,duration:0.32,ease:"power3.out"},${a.toFixed(2)});`);
        tl.push(`tl.to("#${sid}-c${j}",{opacity:0,duration:0.16},${(z - 0.16).toFixed(2)});`);
      });
    } else if (b.kind === "card") {
      html.push(`<div class="beat solid" id="${sid}"><div class="story"><h1 id="${sid}-t">${b.text}</h1>${b.sub ? `<p id="${sid}-s">${b.sub}</p>` : ""}</div></div>`);
      if (!first) tl.push(`tl.fromTo("#${sid}-t",{y:30,opacity:0,filter:"blur(8px)"},{y:0,opacity:1,filter:"blur(0px)",duration:0.5,ease:"expo.out"},${t0});`);
      if (b.sub) tl.push(`tl.fromTo("#${sid}-s",{opacity:0},{opacity:1,duration:0.4},${(t0 + 0.9).toFixed(2)});`);
    } else if (b.kind === "end") {
      html.push(`<div class="beat solid" id="${sid}"><div class="end">
        <div class="name" id="${sid}-n">${b.name}</div>
        <h2 id="${sid}-l">${b.line}</h2>
        <div class="cta" id="${sid}-c">${b.cta}</div>
        <div class="foot" id="${sid}-f"><img src="assets/aa-mark.png" alt="" /><span>Ian N. Silva</span><i></i><span>${b.foot}</span></div>
      </div></div>`);
      tl.push(`tl.fromTo("#${sid}-n",{y:40,opacity:0},{y:0,opacity:1,duration:0.6,ease:"expo.out"},${t0});`);
      tl.push(`tl.fromTo("#${sid}-l",{y:30,opacity:0},{y:0,opacity:1,duration:0.5,ease:"power3.out"},${(t0 + 0.3).toFixed(2)});`);
      tl.push(`tl.fromTo("#${sid}-c",{y:20,opacity:0},{y:0,opacity:1,duration:0.45,ease:"power3.out"},${(t0 + 0.7).toFixed(2)});`);
      tl.push(`tl.fromTo("#${sid}-f",{opacity:0},{opacity:1,duration:0.4},${(t0 + 1.0).toFixed(2)});`);
    }
    t += b.d;
  });
  const total = +t.toFixed(2);
  const cap = sq ? 54 : 76, h1 = sq ? 92 : 112;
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
      :root { --ink:#080808; --surface:#0E0E0E; --line:#262626; --cream:#F0EAD6; --sand:#AFA898; --dim:#828282; --signal:#CC1122; }
      * { box-sizing:border-box; margin:0; padding:0; }
      body { background:var(--ink); }
      #root { position:relative; width:${W}px; height:${H}px; overflow:hidden; background:var(--ink); color:var(--cream); font-family:"Inter", sans-serif; -webkit-font-smoothing:antialiased; }
      .beat { position:absolute; inset:0; opacity:0; }
      .solid { background:var(--ink); }
      .solid::before { content:""; position:absolute; width:${W * 1.3}px; height:${W * 1.3}px; left:${-W * 0.15}px; top:${-W * 0.85}px; border-radius:50%; background:radial-gradient(closest-side, rgba(204,17,34,.16), rgba(204,17,34,0)); }
      .vp { position:absolute; overflow:hidden; background:#000; }
      .vp.card { border-radius:22px; border:1px solid #333; box-shadow:0 50px 140px rgba(0,0,0,.8); overflow:visible; }
      .vp.card .cam { border-radius:0; }
      .vp.card > .cam { position:absolute; }
      .vp.card { clip-path: inset(0 round 22px); }
      .cam { position:absolute; left:0; top:0; transform-origin:0 0; will-change:transform; }
      .cam video { display:block; width:100%; height:100%; }
      .scrim { position:absolute; left:0; right:0; height:${sq ? 300 : 520}px; pointer-events:none; }
      .scrim.top { top:0; background:linear-gradient(rgba(8,8,8,.55), rgba(8,8,8,0)); }
      .scrim.bottom { bottom:0; background:linear-gradient(rgba(8,8,8,0), rgba(8,8,8,.6)); }
      .cap { position:absolute; left:${sq ? 56 : 64}px; right:${sq ? 56 : 64}px; opacity:0; display:flex; }
      .cap.boxed.bottom { bottom:${sq ? 64 : 300}px; justify-content:flex-start; }
      .cap.boxed.top { top:${sq ? 64 : 230}px; justify-content:flex-start; }
      .cap.boxed span { display:inline-block; background:rgba(8,8,8,.9); color:var(--cream); font-family:"Newsreader", serif; font-weight:400; font-size:${cap}px; line-height:1.08; letter-spacing:-.015em; padding:${sq ? "20px 28px 24px" : "26px 36px 30px"}; border-radius:6px; border-left:4px solid var(--signal); max-width:${sq ? 900 : 920}px; text-wrap:balance; box-shadow:0 20px 60px rgba(0,0,0,.45); }
      .cap.plain.top { top:${sq ? 86 : 250}px; height:${sq ? 190 : 340}px; align-items:center; }
      .cap.plain span { font-family:"Newsreader", serif; font-weight:400; font-size:${sq ? 64 : 88}px; line-height:1.04; letter-spacing:-.02em; text-wrap:balance; }
      em { font-style:italic; color:var(--sand); }
      .story { position:absolute; left:${sq ? 72 : 84}px; right:${sq ? 72 : 84}px; top:50%; transform:translateY(-50%); }
      .story h1 { font-family:"Newsreader", serif; font-weight:400; font-size:${h1}px; line-height:1.02; letter-spacing:-.025em; text-wrap:balance; }
      .story p { margin-top:36px; font:500 30px/1 "Geist Mono", monospace; letter-spacing:.2em; text-transform:uppercase; color:var(--signal); }
      .ticks::before, .ticks::after { content:""; position:absolute; width:30px; height:30px; border-color:var(--signal); border-style:solid; z-index:3; }
      .end { position:absolute; left:${sq ? 72 : 84}px; right:${sq ? 72 : 84}px; top:50%; transform:translateY(-50%); }
      .end .name { font:500 30px/1 "Geist Mono", monospace; letter-spacing:.32em; color:var(--dim); margin-bottom:${sq ? 26 : 36}px; }
      .end h2 { font-family:"Newsreader", serif; font-weight:400; font-size:${sq ? 96 : 116}px; line-height:1.02; letter-spacing:-.025em; text-wrap:balance; margin-bottom:${sq ? 44 : 64}px; }
      .end .cta { display:inline-block; background:var(--signal); color:var(--cream); font:500 ${sq ? 32 : 38}px/1.2 "Inter", sans-serif; padding:${sq ? "20px 30px" : "26px 38px"}; border-radius:999px; }
      .end .cta b { font-weight:800; letter-spacing:.04em; }
      .end .foot { display:flex; align-items:center; gap:16px; margin-top:${sq ? 44 : 70}px; font:500 28px/1 "Geist Mono", monospace; letter-spacing:.1em; color:var(--dim); }
      .end .foot img { width:56px; height:56px; border-radius:50%; object-fit:cover; }
      .end .foot i { width:6px; height:6px; border-radius:50%; background:var(--line); }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-width="${W}" data-height="${H}" data-duration="${total}">
      ${html.join("\n      ")}
      ${sfx.map(([st, name, vol], k) => `<audio id="sfx-${k}" src="assets/sfx/${name}.wav" data-start="${Math.max(0, st).toFixed(2)}" data-duration="${name === "chime" ? 0.9 : name === "whoosh" ? 0.42 : 0.12}" data-track-index="${30 + k}" data-volume="${vol}"></audio>`).join("\n      ")}
    </div>
    <script>
      const tl = gsap.timeline({ paused: true });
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

const want = process.argv[2] ? [process.argv[2]] : Object.keys(STORIES);
for (const id of want) for (const size of Object.keys(SIZES)) build(id, STORIES[id], size);
