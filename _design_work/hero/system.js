/* A working board that thinks for about 50 seconds: the last words of the headline walk out of it, then what is behind them, the pieces sorted into
   sections, how the sections depend on each other, and at last the possibilities that come out of it.
   The picture steps back as it grows, so Harshit gets smaller and the board gets the room. */
(function () {
  const svg = document.querySelector('.system__map');
  if (!svg) return;
  const lead = document.querySelector('.system__lead');
  const leaves = document.querySelector('.system__leaves');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 1199px)');
  const [ORANGE, BLUE, RED, PURPLE, GREEN] = ['--accent-fabrication', '--color', '--color-2', '--accent-otg', '--color-3'].map((v) => `var(${v})`);

  // Every place is [desktop, phone]. An item is [icon, where it first lands]; without a phone place it
  // turns up in its section there.
  const START = [[980, 572], [172, 318]];
  const SECTIONS = {
    People: {
      hue: ORANGE, icon: 'Smile', at: [[780, 520], [62, 282]], box: [[346, 398, 274, 154, 2], [6, 196, 162, 84, 2]],
      items: { Roles: ['User', [626, 478], [30, 236]], Permissions: ['Lock', [590, 424], [92, 244]], Habits: ['Repeat', [722, 400], [140, 222]], Teams: ['Users', [484, 522]], 'Old tools': ['Wrench', [476, 372]], Shortcuts: ['Keyboard', [560, 300]] },
    },
    Data: {
      hue: BLUE, icon: 'ChartColumn', at: [[876, 440], [90, 164]], box: [[416, 220, 420, 120, 3], [6, 84, 162, 84, 2]],
      items: { Sources: ['Database', [728, 340], [36, 106]], Freshness: ['RefreshCw', [826, 300], [94, 88]], Currencies: ['Coins', [936, 340], [140, 118]], Formats: ['FileText', [690, 214]], Vendors: ['Store', [590, 232]], Calculations: ['Calculator', [842, 180]] },
    },
    Mistakes: {
      hue: RED, icon: 'Bug', at: [[1090, 440], [254, 164]], box: [[896, 200, 264, 154, 2], [176, 84, 162, 84, 2]],
      items: { Errors: ['TriangleAlert', [1044, 340], [206, 88]], Undo: ['Undo2', [1128, 300], [254, 78]], 'Edge cases': ['Shapes', [1226, 340], [300, 108]], Retry: ['RotateCw', [1010, 220]], 'Partial data': ['CircleDashed', [1216, 214]], Alerts: ['Bell', [1110, 180]] },
    },
    Decisions: {
      hue: PURPLE, icon: 'Split', at: [[1194, 520], [280, 282]], box: [[1146, 398, 264, 154, 2], [176, 196, 162, 84, 2]],
      items: { Handoffs: ['ArrowLeftRight', [1306, 400], [208, 236]], Reports: ['ClipboardList', [1340, 470], [270, 222]], Clients: ['Briefcase', [1340, 552], [314, 242]], Regulators: ['Landmark', [1330, 640]], 'Time zones': ['Globe', [1360, 316]] },
    },
  };
  // How the sections depend on each other: [kind, hue, desktop from, to, bend, phone from, to, bend, word]
  const LINKS = [
    ['arrow', ORANGE, [470, 398], [520, 340], -0.12, [60, 196], [60, 168], 0, 'enter'],
    ['arrow', BLUE, [836, 268], [896, 268], -0.2, [168, 116], [176, 116], 0],
    ['maybe', RED, [896, 312], [836, 312], -0.2, [176, 140], [168, 140], 0],
    ['arrow', RED, [1160, 286], [1224, 398], -0.3, [290, 168], [290, 196], 0, 'escalate'],
    ['maybe', ORANGE, [620, 440], [960, 354], 0.16, [150, 196], [200, 168], 0.1, 'cause?'],
    ['flow', BLUE, [700, 340], [1146, 446], 0.14, [140, 168], [204, 196], -0.1, 'inform'],
    ['flow', PURPLE, [1146, 488], [620, 488], 0.07, [176, 240], [168, 240], 0],
  ];
  // What the tool could become: [icon, hue, mark, kind of route, desktop box, route from x y, phone box]
  const OPTIONS = {
    'One screen': ['AppWindow', RED, 'X', 'maybe', [440, 100, 178, 46], [470, 220], [6, 8, 162, 25]],
    'Guided steps': ['Footprints', ORANGE, 'FlaskConical', 'maybe', [672, 100, 178, 46], [760, 220], [176, 8, 162, 25]],
    'Open canvas': ['LayoutDashboard', GREEN, 'Check', 'route', [904, 100, 178, 46], [993, 200], [6, 42, 162, 25]],
    Autopilot: ['Bot', BLUE, 'Clock', 'flow', [1136, 100, 178, 46], [1296, 398], [176, 42, 162, 25]],
  };

  let play;
  let settle;
  function build() {
    if (play) play.kill();
    svg.replaceChildren();
    const phone = small.matches;
    const pick = (pair) => pair[phone ? 1 : 0];
    svg.setAttribute('viewBox', phone ? '0 0 344 480' : '0 0 1440 900');
    svg.setAttribute('preserveAspectRatio', phone ? 'xMidYMid meet' : 'xMaxYMax meet');
    const add = (tag, attrs, parent) => {
      const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
      return parent.appendChild(el);
    };
    const world = add('g', {}, svg);
    const [under, boxes, pieces] = [0, 0, 0].map(() => add('g', {}, world));
    const photo = phone ? [97, 330, 150] : [838, 600, 300];
    add('image', { href: 'assets/img/Hero/2.1.png', x: photo[0], y: photo[1], width: photo[2], height: photo[2] }, world);
    if (!window.gsap || !window.lucide) return;
    svg.parentNode.classList.add('is-alive');

    /* ---- parts ---- */
    const icon = (name, x, y, size, parent) => {
      const g = add('g', { class: 'icon', transform: `translate(${x} ${y - size / 2}) scale(${size / 24})` }, parent);
      const nodes = lucide.icons[name];
      (Array.isArray(nodes[0]) ? nodes : nodes[2]).forEach(([tag, { key, ...attrs }]) => add(tag, attrs, g));
      return g;
    };
    // an icon and a word that travel together; x and y are its left edge and middle
    const piece = (name, iconName, size, hue, className) => {
      const g = add('g', { class: 'piece ' + className, style: `--hue: ${hue}` }, pieces);
      const inner = add('g', {}, g);
      let left = 0;
      if (iconName) { icon(iconName, 0, 0, size * 1.1, inner); left = size * 1.5; }
      const text = add('text', { x: left, y: 0, 'font-size': size }, inner);
      text.textContent = name;
      return { g, inner, w: left + text.getBBox().width, h: size * 1.3 };
    };
    const middle = (p, [x, y]) => ({ x: x - p.w / 2, y });

    let seed = 7;
    const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
    const curve = ([ax, ay], [bx, by], bend, rough = 0) => {
      const on = (t, lean) => [ax + (bx - ax) * t - (by - ay) * lean, ay + (by - ay) * t + (bx - ax) * lean];
      return [[ax, ay], on(0.3, bend + chance() * rough), on(0.7, bend + chance() * rough), [bx, by]];
    };
    // a pen stroke: it lands thin, presses, wavers a little and lifts off again
    const STEPS = 28;
    const ink = (line, hue, weight, layer = under) => {
      const nib = weight * (phone ? 0.6 : 1);
      const waver = chance() * 6;
      const path = add('path', { class: 'ink', style: `--hue: ${hue}` }, layer);
      let spine;
      let drawn = 0;
      const stroke = {
        aim(c) {
          spine = Array.from({ length: STEPS + 1 }, (_, i) => {
            const t = i / STEPS;
            const u = 1 - t;
            const mix = (k) => u * u * u * c[0][k] + 3 * u * u * t * c[1][k] + 3 * u * t * t * c[2][k] + t * t * t * c[3][k];
            const tilt = (k) => u * u * (c[1][k] - c[0][k]) + 2 * u * t * (c[2][k] - c[1][k]) + t * t * (c[3][k] - c[2][k]);
            const run = Math.hypot(tilt(0), tilt(1)) || 1;
            const wide = nib * (0.35 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)) + 0.12 * Math.sin(t * 9 + waver));
            return [mix(0), mix(1), (-tilt(1) / run) * wide, (tilt(0) / run) * wide];
          });
          stroke.amount = drawn;
        },
        get amount() { return drawn; },
        set amount(value) {
          drawn = value;
          const end = value * STEPS;
          if (end <= 0) { path.setAttribute('d', ''); return; }
          const whole = Math.floor(end);
          const pts = spine.slice(0, whole + 1);
          if (end > whole) pts.push(spine[whole].map((v, k) => v + (spine[whole + 1][k] - v) * (end - whole)));
          const side = (q, s) => `${(q[0] + q[2] * s).toFixed(2)} ${(q[1] + q[3] * s).toFixed(2)}`;
          path.setAttribute('d', 'M' + pts.map((q) => side(q, 1)).join('L') + 'L' + pts.reverse().map((q) => side(q, -1)).join('L') + 'Z');
        },
      };
      stroke.aim(line);
      return stroke;
    };
    const edge = (from, to, w, h) => { // where a line leaves the middle of a word
      const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
      const k = Math.min((w / 2 + (phone ? 4 : 9)) / Math.abs(dx || 1e-6), (h / 2 + (phone ? 2 : 4)) / Math.abs(dy || 1e-6), 0.45);
      return [from[0] + dx * k, from[1] + dy * k];
    };

    /* ---- the story ---- */
    play = gsap.timeline();
    // the camera steps back from the foot of the picture; whatever hangs on to the page follows it
    const [footX, footY] = phone ? [172, 480] : [980, 900];
    let zoom;
    let follow = () => {};
    const camera = {
      get zoom() { return zoom; },
      set zoom(k) {
        zoom = k;
        world.setAttribute('transform', `translate(${footX * (1 - k)} ${footY * (1 - k)}) scale(${k})`);
        follow();
      },
    };
    camera.zoom = phone ? 1.9 : 2.05;
    let last = zoom;
    const step = (to, from, until, ease) => {
      play.fromTo(camera, { zoom: last }, { zoom: to, duration: until - from, ease, immediateRender: false }, from);
      last = to;
    };
    if (phone) step(1, 1.6, 3.6, 'power2.inOut');
    else { step(1.42, 3.4, 9.5, 'sine.inOut'); step(1.06, 9.5, 19, 'sine.inOut'); step(1, 19, 25, 'sine.inOut'); }

    const draw = (stroke, when, time = 0.7) => play.fromTo(stroke, { amount: 0 }, { amount: 1, duration: time, ease: 'power2.inOut' }, when);
    const lift = (stroke, when) => play.to(stroke, { amount: 0, duration: 0.5, ease: 'power2.in' }, when);
    const appear = (p, when) => {
      play.fromTo(p.inner, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' }, when);
      play.fromTo(p.g, { '--new': 100 }, { '--new': 0, duration: 1.8, ease: 'power1.in' }, when); // the newest piece is lit
    };

    // 1. The last words of the headline walk out of it, and "I design" moves down to where they were
    const size = phone ? 17 : 24;
    const start = piece('digital tools', null, size, 'var(--ink)', 'start');
    const home = pick(START);
    const local = (el, x, y) => { const p = new DOMPoint(x, y).matrixTransform(el.getScreenCTM().inverse()); return [p.x, p.y]; };
    gsap.set(lead, { y: 0 });
    const from = leaves.getBoundingClientRect();
    const down = from.top - lead.getBoundingClientRect().top;
    const [fromX, fromY] = local(world, from.left, from.top + from.height / 2);
    const grown = parseFloat(getComputedStyle(leaves).fontSize) / (size * world.getScreenCTM().a);
    play.fromTo(start.g, { x: fromX, y: fromY, scale: grown, svgOrigin: '0 0' }, { ...middle(start, home), scale: 1, duration: 1.7, ease: 'power3.inOut' }, 1.5);
    play.fromTo(lead, { y: 0 }, { y: down, duration: 1, ease: 'power3.inOut' }, 2.1);

    // a line keeps the sentence together, whatever the picture does
    let tail;
    const board = add('g', {}, svg);
    svg.insertBefore(board, world);
    const measure = (moved) => {
      const b = lead.getBoundingClientRect();
      const y = b.top + b.height / 2 + moved;
      tail = local(svg, phone ? b.left - 4 : b.right + 14, y);
    };
    measure(down);
    const target = () => [
      footX + (home[0] - start.w / 2 - 12 - footX) * zoom,
      footY + (home[1] + 7 - footY) * zoom,
    ];
    let tether;
    if (phone) { // round the outside, clear of everything in between
      const [[x, y], [tx, ty]] = [tail, [home[0] - start.w / 2 - 5, home[1]]];
      const side = -14;
      const line = add('path', { d: `M${x} ${y}H${side + 8}q-8 0 -8 8V${ty - 8}q0 8 8 8H${tx}`, class: 'tether', pathLength: 1 }, board);
      play.fromTo(line, { strokeDasharray: 1, strokeDashoffset: 1, visibility: 'hidden' }, { strokeDashoffset: 0, visibility: 'visible', duration: 1.4, ease: 'power2.inOut' }, 3.5);
    } else {
      const swing = () => curve(tail, target(), 0.1);
      tether = ink(swing(), 'var(--ink)', 1.5, board);
      play.fromTo(tether, { amount: 0 }, { amount: 1, duration: 1, ease: 'power2.inOut' }, 3.1);
      follow = () => tether.aim(swing());
    }
    settle = () => { if (tether) { measure(0); follow(); } };

    // 2. What is behind it, wherever it lands
    const font = phone ? 10.3 : 16;
    const all = Object.entries(SECTIONS).map(([name, s], i) => {
      const at = pick(s.at);
      const title = piece(name, s.icon, phone ? 13 : 18, s.hue, 'title');
      gsap.set(title.g, middle(title, at));
      const when = 3.8 + i * 1.4;
      const stem = ink(curve(edge(home, at, start.w, start.h), edge(at, home, title.w, title.h), i < 2 ? 0.07 : -0.07, 0.08), s.hue, 1.5);
      draw(stem, when, 1);
      appear(title, when + 0.6);
      const items = Object.entries(s.items).map(([label, [iconName, ...places]]) => {
        const p = piece(label, iconName, font, s.hue, 'item');
        return { ...p, label, place: pick(places) };
      });
      return { name, ...s, at, title, stem, items };
    });
    let when = 9.6;
    const landing = all.flatMap((s) => s.items.filter((p) => p.place).map((p) => ({ s, p })));
    const pace = 9.4 / landing.length;
    landing.forEach(({ s, p }) => {
      gsap.set(p.g, middle(p, p.place));
      p.line = ink(curve(edge(s.at, p.place, s.title.w, s.title.h), edge(p.place, s.at, p.w, p.h), p.place[0] < home[0] ? 0.07 : -0.07, 0.1), s.hue, 0.9);
      draw(p.line, when, 0.6);
      appear(p, when + 0.3);
      when += pace;
    });

    // 3. Sort it: everything moves into its section
    const cell = ([x, y, w, h, columns], i) => {
      const [pad, head] = phone ? [9, 24] : [18, 46];
      const rows = Math.ceil(6 / columns);
      return { x: x + pad + (i % columns) * ((w - pad) / columns), y: y + head + (Math.floor(i / columns) + 0.5) * ((h - head - (phone ? 4 : 8)) / rows) };
    };
    const outline = (x, y, w, h, hue, className, parent = boxes) => add('rect', { x, y, width: w, height: h, rx: phone ? 8 : 14, pathLength: 1, class: className, style: `--hue: ${hue}` }, parent);
    all.forEach((s, i) => {
      const t = 20 + i * 1.5;
      const b = pick(s.box);
      const box = outline(...b.slice(0, 4), s.hue, 'section');
      play.fromTo(box, { strokeDasharray: 1, strokeDashoffset: 1, fillOpacity: 0, visibility: 'hidden' }, { strokeDashoffset: 0, fillOpacity: 1, visibility: 'visible', duration: 1.1, ease: 'power2.inOut' }, t);
      lift(s.stem, t - 0.1);
      play.to(s.title.g, { x: b[0] + (phone ? 9 : 18), y: b[1] + (phone ? 14 : 27), duration: 1.1, ease: 'power3.inOut' }, t);
      s.items.forEach((p, k) => {
        const to = cell(b, k);
        if (p.line) {
          lift(p.line, t - 0.1);
          play.fromTo(p.g, { '--loose': 1 }, { '--loose': 0, duration: 0.6 }, t);
          play.to(p.g, { ...to, duration: 1.1, ease: 'power3.inOut' }, t + 0.1 + k * 0.07);
        } else {
          gsap.set(p.g, to);
          appear(p, t + 0.8 + k * 0.07);
        }
      });
      // and the thing itself holds on to the section, with a heavier hand
      const [bx, by, bw, bh] = b;
      const left = bx + bw / 2 < home[0];
      const side = phone ? [left ? 120 : 224, by + bh] : [left ? 780 : 1050, by + bh];
      if (!phone && by > 390) side[1] = by + bh - 26;
      if (!phone && by > 390) side[0] = left ? bx + bw : bx;
      if (phone && by < 190) return; // no way through between the lower sections
      draw(ink(curve(edge(home, side, start.w, start.h), side, left ? 0.08 : -0.08, 0.06), s.hue, 2.4), t + 0.9, 0.9);
    });

    // 4. How the sections depend on each other
    const plain = (d, kind, hue) => add('path', { d, class: kind, style: `--hue: ${hue}` }, under);
    const head = (c, hue) => { // two quick strokes
      const [[px, py], [x, y]] = [c[2], c[3]];
      const turn = Math.atan2(y - py, x - px);
      const r = phone ? 5 : 10;
      const wing = (a) => `${(x - Math.cos(turn + a) * r).toFixed(1)} ${(y - Math.sin(turn + a) * r).toFixed(1)}`;
      return plain(`M${wing(0.5)}L${x} ${y}L${wing(-0.5)}`, 'tip', hue);
    };
    const show = (el, at) => play.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.6 }, at);
    LINKS.forEach(([kind, hue, a, b, bend, pa, pb, pbend, label], i) => {
      const t = 27 + i * 1.05;
      const c = phone ? curve(pa, pb, pbend) : curve(a, b, bend);
      if (kind === 'arrow') draw(ink(c, hue, 1.5), t, 0.7);
      else show(plain(`M${c[0]}C${c[1]} ${c[2]} ${c[3]}`, kind, hue), t);
      show(head(c, hue), t + 0.5);
      const on = (k) => (c[0][k] + c[3][k]) * 0.125 + (c[1][k] + c[2][k]) * 0.375; // its middle
      if (label && !phone) {
        const word = add('text', { x: on(0), y: on(1), 'font-size': 14, class: 'word', style: `--hue: ${hue}` }, under);
        word.textContent = label;
        show(word, t + 0.4);
      }
    });

    // 5. Think again: one piece belongs somewhere else, and leaves room for a better one
    const [wrong, right] = [all[2], all[3]];
    const moved = wrong.items.find((p) => p.label === 'Alerts');
    play.fromTo(moved.g, { '--new': 0 }, { '--new': 100, duration: 0.4 }, 35);
    play.to(moved.g, { ...cell(pick(right.box), 5), duration: 1.3, ease: 'power3.inOut' }, 35.4);
    play.set(moved.g, { '--hue': PURPLE }, 36);
    play.to(moved.g, { '--new': 0, duration: 1 }, 36.9);
    const better = piece('Recovery', 'LifeBuoy', font, RED, 'item');
    gsap.set(better.g, cell(pick(wrong.box), 5));
    appear(better, 36.6);

    // 6. The possibilities, and what becomes of each
    Object.entries(OPTIONS).forEach(([name, [iconName, hue, mark, kind, box, from, phoneBox]], i) => {
      const t = 38 + i * 1.3;
      const [x, y, w, h] = phone ? phoneBox : box;
      if (!phone) {
        const [cx, top] = [x + w / 2, y + h];
        const turn = from[0] < cx ? 1 : -1;
        const mid = top + 27 + (i % 2) * 10;
        const r = Math.min(10, Math.abs(cx - from[0]) / 2);
        const d = Math.abs(cx - from[0]) < 2 ? `M${from}V${top}` : i === 3
          ? `M${from}V${top}`
          : `M${from}V${mid + r}q0 ${-r} ${r * turn} ${-r}H${cx - r * turn}q${r * turn} 0 ${r * turn} ${-r}V${top}`;
        show(plain(d, kind, hue), t);
      }
      const g = add('g', { class: 'option', style: `--hue: ${hue}` }, pieces);
      outline(x, y, w, h, hue, 'option__box', g);
      const size = phone ? 11.5 : 16;
      icon(iconName, x + size * 0.8, y + h / 2, size * 1.15, g);
      add('text', { x: x + size * 2.4, y: y + h / 2, 'font-size': size }, g).textContent = name;
      play.fromTo(g, { opacity: 0, y: phone ? 5 : 10 }, { opacity: 1, y: 0, duration: 0.6, ease: 'back.out(1.6)' }, t + 0.35);

      const done = 44 + i * 1.15;
      const r = phone ? 8 : 13;
      const badge = add('g', { class: 'badge' }, g);
      add('circle', { cx: x + w - (phone ? 13 : 22), cy: y + h / 2, r }, badge);
      icon(mark, x + w - (phone ? 13 : 22) - r * 0.62, y + h / 2, r * 1.24, badge);
      play.fromTo(badge, { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.5, ease: 'back.out(2.2)' }, done);
      if (mark === 'X') play.to(g, { opacity: 0.55, duration: 0.6 }, done + 0.3);
      if (mark === 'Check') play.fromTo(g, { '--chosen': 0 }, { '--chosen': 100, duration: 0.8 }, done + 0.2);
    });
    play.to({}, { duration: 0.4 }, 49.2);
    if (calm) play.progress(1).pause();
  }

  // It only runs while someone can see it
  new IntersectionObserver(([e]) => { if (play && !calm) play.paused(!e.isIntersecting); }).observe(svg);
  document.fonts.ready.then(build);
  small.addEventListener('change', build);
  let width = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === width && small.matches) return; // only the phone's address bar
    width = innerWidth;
    if (!play) return;
    if (small.matches || play.time() < 4) build(); else settle();
  });
  window.heroSystem = { get play() { return play; } };
})();
