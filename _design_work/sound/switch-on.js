/* Options for what happens when the visitor turns sound on. Each one is a
   function of (W, from): the page's window, and where the sound button is.
   They are silent: the button already answers with its own click. */
const STEP = 0.12; // s between beats
const LAST = 7;    // eight beats, 0 to 7

function layer(W, css) {
  const el = W.document.createElement('div');
  el.className = 'switch-on';
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:var(--z-float);' + (css || '');
  W.document.body.append(el);
  return el;
}

const reach = (W, from) => Math.hypot(Math.max(from.x, W.innerWidth - from.x), Math.max(from.y, W.innerHeight - from.y));

/* 1: a ring of light crosses the page, and what it passes is pushed and lit */
function wave(W, from) {
  const far = reach(W, from), time = 1150;
  const box = layer(W);
  [0, 170, 340].forEach((delay, i) => {
    const ring = W.document.createElement('div');
    const size = far * 2.3;
    ring.style.cssText = `position:absolute;left:${from.x - size / 2}px;top:${from.y - size / 2}px;width:${size}px;height:${size}px;border-radius:50%;
      background:radial-gradient(circle closest-side, transparent calc(100% - ${[150, 110, 80][i]}px), color-mix(in srgb, var(--color), transparent ${[35, 60, 75][i]}%) calc(100% - 14px), transparent 100%)`;
    box.append(ring);
    ring.animate([{ scale: 0, opacity: 1 }, { opacity: 1, offset: 0.55 }, { scale: 1, opacity: 0 }], { duration: time * 1.15, delay, fill: 'both' });
  });
  const parts = '.logo, .navmenu > ul > li:not(.nav-sound), .hero h1 > div, .hero h1 .heading-underline, .hero p, .hero-actions > *, .hero-image .image-container img, .floating-slot, .header-tools > button, main section h2, .features-item, .portfolio-content';
  const seen = new Set();
  W.document.querySelectorAll(parts).forEach((el) => {
    const r = el.getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.top > W.innerHeight) return;
    if ([...seen].some((s) => s.contains(el) || el.contains(s))) return;
    seen.add(el);
    const dx = r.left + r.width / 2 - from.x, dy = r.top + r.height / 2 - from.y, d = Math.hypot(dx, dy) || 1;
    const push = 24 * (1 - 0.45 * d / far), x = dx / d * push, y = dy / d * push;
    const delay = d / (far * 1.12) * time;
    el.animate([
      { translate: '0 0', easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
      { translate: `${x}px ${y}px`, offset: 0.2, easing: 'ease-in-out' },
      { translate: `${-x * 0.35}px ${-y * 0.35}px`, offset: 0.5, easing: 'ease-in-out' },
      { translate: `${x * 0.1}px ${y * 0.1}px`, offset: 0.75, easing: 'ease-in-out' },
      { translate: '0 0' }
    ], { duration: 850, delay });
    el.animate([{}, { color: 'var(--color)', offset: 0.2 }, {}], { duration: 850, delay });
  });
  return { box, time: 2100 };
}

/* 2: lights out, two flickers, then light opens from the button */
function lights(W, from) {
  const far = reach(W, from) + 260;
  try { W.CSS.registerProperty({ name: '--lit', syntax: '<length>', inherits: true, initialValue: '0px' }); } catch (e) { /* already there */ }
  const box = layer(W, `z-index:var(--z-nav);`);
  const at = `${from.x}px ${from.y}px`;
  const dark = W.document.createElement('div'), rim = W.document.createElement('div');
  dark.style.cssText = `position:absolute;inset:0;background:var(--shadow-color);-webkit-mask:radial-gradient(circle at ${at}, transparent calc(var(--lit) - 240px), black var(--lit));mask:radial-gradient(circle at ${at}, transparent calc(var(--lit) - 240px), black var(--lit))`;
  rim.style.cssText = `position:absolute;inset:0;background:radial-gradient(circle at ${at}, transparent calc(var(--lit) - 300px), color-mix(in srgb, var(--color), transparent 45%) calc(var(--lit) - 110px), transparent var(--lit))`;
  box.append(dark, rim);
  const open = [{ '--lit': '0px' }, { '--lit': '90px', offset: 0.24 }, { '--lit': '30px', offset: 0.27 }, { '--lit': '150px', offset: 0.33 }, { '--lit': '110px', offset: 0.37, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' }, { '--lit': far + 300 + 'px' }];
  dark.animate(open, { duration: 1900, fill: 'both' });
  rim.animate(open, { duration: 1900, fill: 'both' });
  dark.animate([{ opacity: 0 }, { opacity: 0.86, offset: 0.13 }, { opacity: 0.86, offset: 0.7 }, { opacity: 0.6 }], { duration: 1900, fill: 'both' });
  rim.animate([{ opacity: 0 }, { opacity: 0, offset: 0.13 }, { opacity: 1, offset: 0.2 }, { opacity: 0.25, offset: 0.27 }, { opacity: 1, offset: 0.33 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: 1900, fill: 'both' });
  return { box, time: 1950 };
}

/* 3: the page as an equaliser, each beat lifting its stretch of bars */
function bars(W) {
  const box = layer(W, '-webkit-mask:linear-gradient(transparent, black 70%);mask:linear-gradient(transparent, black 70%);inset:auto 0 0;height:62vh;display:flex;align-items:flex-end;gap:6px;padding:0 6px;');
  const per = W.innerWidth < 600 ? 2 : 5, n = per * (LAST + 1);
  for (let i = 0; i < n; i++) {
    const bar = W.document.createElement('div');
    bar.style.cssText = 'flex:1;height:100%;transform-origin:bottom;border-radius:8px 8px 0 0;background:linear-gradient(var(--color), color-mix(in srgb, var(--color), transparent 75%));';
    box.append(bar);
    const step = Math.floor(i / per), inStep = (i % per) - (per - 1) / 2;
    const peak = (0.42 + 0.55 * step / LAST) * (1 - 0.13 * Math.abs(inStep)), wob = 0.75 + 0.25 * Math.sin(i * 2.4);
    const e = 'cubic-bezier(0.23, 1, 0.32, 1)', s = 'ease-in-out';
    bar.animate([{ scale: '1 0', easing: e }, { scale: `1 ${peak}`, offset: 0.14, easing: s }, { scale: `1 ${peak * 0.35 * wob}`, offset: 0.36, easing: s }, { scale: `1 ${peak * 0.62 * wob}`, offset: 0.52, easing: s }, { scale: `1 ${peak * 0.2 * wob}`, offset: 0.7, easing: s }, { scale: `1 ${peak * 0.28}`, offset: 0.8, easing: s }, { scale: '1 0' }],
      { duration: 1500, delay: 100 + step * STEP * 1000 + Math.abs(inStep) * 14, fill: 'both' });
  }
  return { box, time: 2700 };
}

/* 4: a string under the header. It shakes in more, shorter parts as it goes. */
function string(W, from) {
  const header = W.document.querySelector('#header').getBoundingClientRect();
  const H = 260, w = W.innerWidth, dpr = Math.min(2, W.devicePixelRatio || 1), mid = H / 2;
  const box = layer(W, `inset:${header.bottom - mid}px 0 auto;height:${H}px;color:var(--color);`);
  const cv = W.document.createElement('canvas');
  cv.width = w * dpr; cv.height = H * dpr; cv.style.cssText = `width:${w}px;height:${H}px;filter:drop-shadow(0 0 8px var(--color))`;
  box.append(cv);
  const c = cv.getContext('2d'); c.scale(dpr, dpr);
  const color = W.getComputedStyle(box).color, total = 2.5, smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
  function draw(t) {
    c.clearRect(0, 0, w, H);
    const drawn = smooth(t / 0.16), left = from.x * (1 - drawn), right = from.x + (w - from.x) * drawn;
    const s = Math.min(LAST, Math.max(0, (t - 0.12) / STEP)), k = Math.floor(s), mix = smooth((s - k) * 2.2);
    const swing = t < 0.12 ? 0 : (t < 0.12 + LAST * STEP ? 1 : Math.exp(-(t - 0.12 - LAST * STEP) * 3.2));
    const parts = (n) => 1 + n;
    const shape = (x) => { const u = x / w * Math.PI; const a = Math.sin(u * parts(Math.max(0, k - 1))), b = Math.sin(u * parts(k)); return (a * (1 - mix) + b * mix) * (74 - 5.5 * s) * swing; };
    c.strokeStyle = c.fillStyle = color; c.lineJoin = 'round';
    const fade = 1 - smooth((t - total + 0.6) / 0.6);
    c.globalAlpha = 0.16 * fade; c.beginPath();
    for (let x = left; x <= right; x += 4) c.lineTo(x, mid + shape(x));
    for (let x = right; x >= left; x -= 4) c.lineTo(x, mid - shape(x));
    c.fill();
    [[0, 1, 2.5], [0.012, 0.45, 1.5], [0.024, 0.22, 1.5]].forEach(([lag, a, lw]) => {
      c.globalAlpha = a * fade; c.lineWidth = lw; c.beginPath();
      for (let x = left; x <= right; x += 4) c.lineTo(x, mid + shape(x) * Math.cos((t - lag) * 46));
      c.stroke();
    });
  }
  const t0 = W.performance.now();
  (function tick() { const t = (W.performance.now() - t0) / 1000; draw(t); if (t < total && box.isConnected) W.requestAnimationFrame(tick); })();
  box.draw = draw;
  return { box, time: total * 1000 };
}

const OPTIONS = [
  { name: 'Sound wave', run: wave },
  { name: 'Lights on', run: lights },
  { name: 'Equalizer', run: bars },
  { name: 'String', run: string }
];
