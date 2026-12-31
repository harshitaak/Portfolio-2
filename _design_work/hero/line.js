/* The underline under "Digital Tools" is a curve with three points, like a pen tool's.
   Pull the line anywhere, or its points and handles; double-click puts it back. */
(function () {
  const tool = document.querySelector('.line-tool');
  if (!tool || !window.gsap) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const svg = tool.querySelector('svg');
  const [line, grab, points] = ['.line-tool__line', '.line-tool__grab', '.line-tool__points'].map((s) => tool.querySelector(s));
  const hint = tool.querySelector('.line-tool__hint');
  const hero = document.querySelector('.hero');

  // svgVariants[4] in main.js, as nodes: point, handle, handle, point, handle, handle, point
  const HOME = [[5, 21], [65.6, 17.5], [126.3, 13.8], [187.2, 12.9], [226.5, 12.3], [265.8, 13.3], [305, 14]];
  const nodes = HOME.map(([x, y]) => ({ x, y }));
  const ANCHORS = [0, 3, 6];
  const ARMS = [[0, 1], [3, 2], [3, 4], [6, 5]]; // which point each handle belongs to

  const make = (tag, className) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (className) el.setAttribute('class', className);
    points.appendChild(el);
    return el;
  };
  const arms = ARMS.map(() => make('line'));
  const marks = nodes.map((_, i) => make(ANCHORS.includes(i) ? 'rect' : 'circle'));
  const hits = nodes.map(() => make('circle', 'hit'));

  let px = 1; // one screen pixel in the drawing's own units
  function draw() {
    const n = nodes.map((p) => p.x.toFixed(2) + ' ' + p.y.toFixed(2));
    const d = `M${n[0]}C${n[1]} ${n[2]} ${n[3]}C${n[4]} ${n[5]} ${n[6]}`;
    line.setAttribute('d', d);
    grab.setAttribute('d', d);
    ARMS.forEach(([a, h], i) => gsap.set(arms[i], { attr: { x1: nodes[a].x, y1: nodes[a].y, x2: nodes[h].x, y2: nodes[h].y } }));
    nodes.forEach((p, i) => {
      const r = (ANCHORS.includes(i) ? 5.5 : 4.5) * px;
      gsap.set(marks[i], { attr: ANCHORS.includes(i) ? { x: p.x - r, y: p.y - r, width: r * 2, height: r * 2 } : { cx: p.x, cy: p.y, r } });
      // smaller while the points are close together, so the line between them can still be pulled
      const gap = Math.min(...nodes.map((q, k) => (k === i ? Infinity : Math.hypot(q.x - p.x, q.y - p.y))));
      gsap.set(hits[i], { attr: { cx: p.x, cy: p.y, r: gsap.utils.clamp(6 * px, 16 * px, gap * 0.28) } });
    });
  }
  new ResizeObserver(() => { px = 310 / (svg.clientWidth || 310); draw(); }).observe(tool);
  draw();

  function moveTo(goals, vars) {
    nodes.forEach((p, i) => { if (goals[i]) gsap.to(p, { x: goals[i].x, y: goals[i].y, overwrite: true, onUpdate: draw, ...vars }); });
  }

  // The points show while the pointer is on the line, and a little after
  let pulling = false;
  const show = gsap.timeline({ paused: true })
    .set(points, { visibility: 'visible' })
    .from([...marks], { scale: 0, transformOrigin: '50% 50%', duration: 0.35, ease: 'back.out(2.5)', stagger: 0.025 })
    .from(arms, { opacity: 0, duration: 0.2 }, 0.1);
  const hide = gsap.delayedCall(1.2, () => show.timeScale(2).reverse()).pause();
  svg.addEventListener('pointerover', () => { hide.pause(); show.timeScale(1).play(); });
  svg.addEventListener('pointerout', () => { if (!pulling) hide.restart(true); });

  function at(e) {
    const box = hero.getBoundingClientRect();
    const keep = gsap.utils.clamp;
    const p = new DOMPoint(keep(box.left + 12, box.right - 12, e.clientX), keep(box.top + 12, box.bottom - 12, e.clientY));
    return p.matrixTransform(svg.getScreenCTM().inverse());
  }

  // How far each node goes when the line is pulled at p, so that the line stays under the pointer
  function pullAt(p) {
    let best = { far: Infinity };
    for (let k = 0; k <= 120; k++) {
      const first = k < 60 ? 0 : 3;
      const t = k < 60 ? k / 60 : (k - 60) / 60;
      const share = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3];
      const x = share.reduce((sum, s, i) => sum + s * nodes[first + i].x, 0);
      const y = share.reduce((sum, s, i) => sum + s * nodes[first + i].y, 0);
      const far = Math.hypot(x - p.x, y - p.y);
      if (far < best.far) best = { far, first, share, x, y };
    }
    const give = nodes.map((n) => Math.exp(-(((n.x - best.x) ** 2 + (n.y - best.y) ** 2) / 8000)));
    // the middle point stays between its handles, or the line would get a corner
    const span = Math.hypot(nodes[4].x - nodes[2].x, nodes[4].y - nodes[2].y) || 1;
    const part = Math.hypot(nodes[3].x - nodes[2].x, nodes[3].y - nodes[2].y) / span;
    give[3] = give[2] + (give[4] - give[2]) * part;
    const total = best.share.reduce((sum, s, i) => sum + s * give[best.first + i], 0);
    return give.map((g) => g / total);
  }

  function pull(el, plan) {
    el.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      e.preventDefault();
      e.stopPropagation();
      el.setPointerCapture(e.pointerId);
      intro.progress(1);
      gsap.killTweensOf(nodes);
      pulling = true;
      hide.pause();
      show.timeScale(1).play();
      document.documentElement.classList.add('is-pulling');
      gsap.to(hint, { autoAlpha: 0, duration: 0.3 });
      const from = at(e);
      const start = nodes.map((n) => ({ ...n }));
      const goal = plan(from, start);
      const move = (ev) => {
        const p = at(ev);
        moveTo(goal(p.x - from.x, p.y - from.y), { duration: calm ? 0 : 0.35, ease: 'power3.out' });
      };
      const drop = () => {
        pulling = false;
        document.documentElement.classList.remove('is-pulling');
        hide.restart(true);
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', drop);
        el.removeEventListener('pointercancel', drop);
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', drop);
      el.addEventListener('pointercancel', drop);
    });
  }

  pull(grab, (from, start) => {
    const give = pullAt(from);
    return (dx, dy) => start.map((n, i) => ({ x: n.x + dx * give[i], y: n.y + dy * give[i] }));
  });

  hits.forEach((hit, i) => pull(hit, (from, start) => (dx, dy) => {
    const goals = [];
    const shift = (k) => { goals[k] = { x: start[k].x + dx, y: start[k].y + dy }; };
    shift(i);
    if (ANCHORS.includes(i)) ARMS.forEach(([a, h]) => { if (a === i) shift(h); }); // handles travel with their point
    if (i === 2 || i === 4) { // the opposite handle turns with this one and keeps its length
      const other = 6 - i;
      const mid = start[3];
      const reach = Math.hypot(start[other].x - mid.x, start[other].y - mid.y);
      const turn = Math.atan2(mid.y - goals[i].y, mid.x - goals[i].x);
      goals[other] = { x: mid.x + Math.cos(turn) * reach, y: mid.y + Math.sin(turn) * reach };
    }
    return goals;
  }));

  svg.addEventListener('dblclick', (e) => {
    e.preventDefault();
    moveTo(HOME.map(([x, y]) => ({ x, y })), { duration: calm ? 0 : 1.1, ease: 'elastic.out(1, 0.4)' });
  });

  // The line draws after the headline, gives a twang as if plucked, then the note is written
  const strokes = hint.querySelectorAll('path');
  const words = hint.querySelector('b');
  const intro = gsap.timeline({ delay: calm ? 0 : 1.2 });
  const long = line.getTotalLength();
  gsap.set(strokes, { strokeDasharray: 60, strokeDashoffset: 60, opacity: 0 });
  intro
    .fromTo(line, { strokeDasharray: long, strokeDashoffset: long, opacity: 0 }, { strokeDashoffset: 0, duration: 0.6, ease: 'power2.inOut' })
    .set(line, { opacity: 1 }, 0.01)
    .set(line, { strokeDasharray: 'none' })
    .to([nodes[2], nodes[3], nodes[4]], { y: '+=16', duration: 0.18, ease: 'power2.out', onUpdate: draw }, '+=0.9')
    .to([nodes[2], nodes[3], nodes[4]], { y: (i) => HOME[i + 2][1], duration: 1.2, ease: 'elastic.out(1.3, 0.25)', onUpdate: draw })
    .fromTo(words, { clipPath: 'inset(-20% 100% -20% 0%)' }, { clipPath: 'inset(-20% 0% -20% 0%)', duration: 0.6, ease: 'none' }, '-=0.7')
    .set(strokes[0], { opacity: 1 })
    .to(strokes[0], { strokeDashoffset: 0, duration: 0.4, ease: 'power1.inOut' })
    .set(strokes[1], { opacity: 1 })
    .to(strokes[1], { strokeDashoffset: 0, duration: 0.25, ease: 'power1.out' });
  if (calm) intro.progress(1);
})();
