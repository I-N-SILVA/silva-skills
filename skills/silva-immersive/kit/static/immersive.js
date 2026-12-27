/*
 * silva-immersive, static flavour. For plain HTML pages (web-studio preview-kit, one-pagers).
 * Needs window.gsap + window.ScrollTrigger from a CDN. No build step, no SplitText required.
 *
 *   <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>
 *   <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js"></script>
 *   <script src="immersive.js" defer></script>
 *
 * Same data attributes as the module runtime: data-reveal, data-stagger, data-split,
 * data-scrub-words, data-clip, data-count, data-draw, data-speed, data-img-parallax, data-magnetic.
 * Calm mode for healer / wellness sites: <html data-motion-mood="calm"> slows everything 1.4x.
 * If GSAP fails to load, nothing is hidden and the page stays complete.
 */
(function () {
  var g = window.gsap, ST = window.ScrollTrigger;
  if (!g || !ST) return;
  g.registerPlugin(ST);

  var calm = document.documentElement.getAttribute('data-motion-mood') === 'calm';
  var k = calm ? 1.4 : 1;
  var EASE = calm ? 'sine.inOut' : 'expo.out';
  var START = 'top 85%';
  g.defaults({ ease: EASE, duration: 0.8 * k });

  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // Accessible word splitter: the parent keeps the real sentence in aria-label.
  function splitWords(el, masked) {
    if (el.__split) return el.__split;
    var text = el.textContent.replace(/\s+/g, ' ').trim();
    el.setAttribute('aria-label', text);
    var out = [];
    var walk = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            var w = document.createElement('span');
            w.setAttribute('aria-hidden', 'true');
            w.style.display = 'inline-block';
            if (masked) {
              w.style.overflow = 'hidden';
              w.style.verticalAlign = 'top';
              w.style.paddingBottom = '0.08em';
              var inner = document.createElement('span');
              inner.style.display = 'inline-block';
              inner.textContent = part;
              w.appendChild(inner);
              out.push(inner);
            } else {
              w.textContent = part;
              out.push(w);
            }
            frag.appendChild(w);
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1) {
          walk(n);
        }
      });
    };
    walk(el);
    el.__split = out;
    return out;
  }

  var ready = document.fonts && document.fonts.ready
    ? Promise.race([document.fonts.ready, new Promise(function (r) { setTimeout(r, 1500); })])
    : Promise.resolve();

  ready.then(function () {
    var mm = g.matchMedia();
    mm.add({
      motion: '(prefers-reduced-motion: no-preference)',
      desktop: '(min-width: 1024px)',
      fine: '(hover: hover) and (pointer: fine)'
    }, function (ctx) {
      var c = ctx.conditions;
      if (!c.motion) return;

      $$('[data-reveal]').forEach(function (el) {
        g.from(el, { y: 30, autoAlpha: 0, delay: +(el.dataset.delay || 0), scrollTrigger: { trigger: el, start: START, once: true } });
      });
      $$('[data-stagger]').forEach(function (gr) {
        g.from(gr.children, { y: 30, autoAlpha: 0, stagger: 0.09 * k, scrollTrigger: { trigger: gr, start: START, once: true } });
      });
      $$('[data-split]').forEach(function (el) {
        g.from(splitWords(el, true), { yPercent: 110, duration: 1.1 * k, stagger: 0.035 * k, scrollTrigger: { trigger: el, start: START, once: true } });
      });
      $$('[data-scrub-words]').forEach(function (el) {
        g.fromTo(splitWords(el, false), { opacity: 0.14 }, { opacity: 1, ease: 'none', stagger: 0.1, scrollTrigger: { trigger: el, start: 'top 82%', end: 'bottom 48%', scrub: true } });
      });
      $$('[data-clip]').forEach(function (el) {
        var from = el.dataset.clip === 'left' ? 'inset(0% 100% 0% 0%)' : 'inset(100% 0% 0% 0%)';
        g.fromTo(el, { clipPath: from }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3 * k, ease: 'power3.inOut', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
      });
      $$('[data-count]').forEach(function (el) {
        var s = { v: 0 };
        g.to(s, { v: +el.dataset.count, duration: 1.8 * k, ease: 'power2.out', scrollTrigger: { trigger: el, start: START, once: true },
          onUpdate: function () { el.textContent = (el.dataset.prefix || '') + Math.round(s.v) + (el.dataset.suffix || ''); } });
      });
      $$('[data-draw]').forEach(function (el) {
        if (!el.getTotalLength) return;
        var len = el.getTotalLength();
        var trig = el.closest('[data-draw-trigger]') || el.closest('section') || el;
        g.set(el, { strokeDasharray: len });
        var st = el.getAttribute('data-draw') === 'scrub'
          ? { trigger: trig, start: 'top 75%', end: 'bottom 60%', scrub: 0.6 }
          : { trigger: trig, start: 'top 80%', once: true };
        g.fromTo(el, { strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1.6 * k, ease: st.scrub ? 'none' : 'power3.inOut', scrollTrigger: st });
      });

      if (c.desktop) {
        $$('[data-speed]').forEach(function (el) {
          var d = (1 - +el.dataset.speed) * 260;
          g.fromTo(el, { y: -d }, { y: d, ease: 'none', scrollTrigger: { trigger: el.closest('section') || el, start: 'top bottom', end: 'bottom top', scrub: 0.6 } });
        });
        $$('[data-img-parallax]').forEach(function (f) {
          var img = f.querySelector('img'); if (!img) return;
          g.set(img, { scale: 1.16 });
          g.fromTo(img, { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: f, start: 'top bottom', end: 'bottom top', scrub: 0.6 } });
        });
      }

      if (!c.fine) return;
      var off = [];
      $$('[data-magnetic]').forEach(function (el) {
        var xTo = g.quickTo(el, 'x', { duration: 0.4, ease: 'power3.out' });
        var yTo = g.quickTo(el, 'y', { duration: 0.4, ease: 'power3.out' });
        var mv = function (e) { var r = el.getBoundingClientRect(); xTo(((e.clientX - r.left) / r.width - 0.5) * 12); yTo(((e.clientY - r.top) / r.height - 0.5) * 12); };
        var lv = function () { xTo(0); yTo(0); };
        el.addEventListener('pointermove', mv); el.addEventListener('pointerleave', lv);
        off.push(function () { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerleave', lv); });
      });
      return function () { off.forEach(function (f) { f(); }); };
    });
    setTimeout(function () { ST.refresh(); }, 150);
  });
  window.addEventListener('load', function () { ST.refresh(); }, { once: true });
})();
