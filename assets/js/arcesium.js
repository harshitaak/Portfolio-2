/*==============================================================
  ARCESIUM — home page only. Each hover over the company name plays
  the next of five market animations, then the plain word comes back.

  Every effect takes the word and returns { enter, leave }. All of them
  end with the letters exactly where they started.
================================================================*/
(function () {
  const company = document.querySelector('.credential__company');
  if (!company || !window.gsap || !window.SplitText || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const { random, clamp } = gsap.utils;
  const UP = 'var(--color-3)';
  const DOWN = 'var(--color-2)';

  function letters(word) {
    return SplitText.create(word, { type: 'chars', aria: 'none' }).chars;
  }

  function add(parent, tag, className) {
    const svg = tag === 'svg' || parent.namespaceURI.endsWith('svg');
    const el = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
    if (className) el.setAttribute('class', className);
    el.setAttribute('aria-hidden', 'true');
    parent.appendChild(el);
    return el;
  }

  // A Lucide icon by its name in the library
  function addIcon(parent, name) {
    const el = add(parent, 'span', 'fx-icon');
    add(el, 'span', 'fx-icon__float').appendChild(lucide.createElement(lucide.icons[name]));
    return el;
  }

  // Letters lift and tilt as something passes at x; lift 0 is at rest
  function ride(chars, middles, em, x, lift) {
    chars.forEach((char, i) => {
      const far = (x - middles[i]) / (em * 0.55);
      const push = Math.exp(-far * far) * lift;
      gsap.set(char, { y: -push * em * 0.3, rotation: -push * 8, scale: 1 + push * 0.12 });
    });
  }

  const effects = {
    /* 1. A trading board: whole quotes roll past, green up and red down, then the
       name lands. The figures are made up. */
    ticker(word) {
      const lines = [letters(word)];
      ['S&P +0.8%', 'EUR −0.3%', 'BTC +4.1%', 'OIL −1.6%', 'GBP +1.2%'].forEach((text) => {
        const line = add(word, 'span', 'fx-board__line');
        line.style.color = text.includes('+') ? UP : DOWN;
        lines.push([...text].map((letter) => {
          const char = add(line, 'span');
          char.textContent = letter === ' ' ? '\u00a0' : letter; // a plain space would collapse
          return char;
        }));
        gsap.set(lines[lines.length - 1], { yPercent: 110 });
      });
      word.classList.add('fx-board');
      const tl = gsap.timeline({ paused: true });
      const roll = { duration: 0.4, ease: 'power3.inOut', stagger: 0.025 };
      lines.forEach((line, i) => {
        const next = lines[(i + 1) % lines.length];
        const at = i * 0.7; // each quote stops just long enough to read
        tl.to(line, { yPercent: -110, ...roll }, at)
          .fromTo(next, { yPercent: 110 }, { yPercent: 0, immediateRender: false, ...roll }, at);
      });
      return {
        enter() {
          tl.timeScale(1);
          if (tl.progress() === 1) tl.restart();
          else tl.play();
        },
        leave: () => tl.timeScale(3) // hurries on to Arcesium
      };
    },

    /* 2. One number, the head of the line, drives the line, its glow and the letters. */
    market(word) {
      const chars = letters(word);
      const svg = add(word, 'svg', 'fx-layer');
      const id = 'market-fade';
      svg.innerHTML = `<defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stop-color="${UP}" stop-opacity="0.35"/><stop offset="1" stop-color="${UP}" stop-opacity="0"/>
        </linearGradient><clipPath id="${id}-clip"><rect y="-200" height="600" width="0"/></clipPath></defs>
        <path class="area" fill="url(#${id})" clip-path="url(#${id}-clip)"/>
        <path class="price" fill="none" stroke="${UP}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" clip-path="url(#${id}-clip)"/>
        <circle class="ping" r="6" fill="none" stroke="${UP}" stroke-width="2" opacity="0"/>
        <circle class="head" r="5" fill="${UP}" opacity="0"/>`;
      const [area, price, head, ping, reveal] = ['.area', '.price', '.head', '.ping', 'rect'].map((s) => svg.querySelector(s));
      const state = { x: 0, lift: 0 };
      let points = [];
      let middles = [];
      let em = 0;

      function build() {
        const w = word.offsetWidth;
        const h = word.offsetHeight;
        em = parseFloat(getComputedStyle(word).fontSize);
        middles = chars.map((c) => c.offsetLeft + c.offsetWidth / 2);
        const steps = 22;
        const end = w - 5; // the head dot (r 5) stops flush with the last letter
        points = Array.from({ length: steps + 1 }, (_, i) => {
          const t = i / steps;
          const trend = h * 0.95 - t * h * 0.87;
          return { x: t * end, y: trend + (i && i < steps ? random(-0.17, 0.17) * em : 0) };
        });
        const d = points.map((p, i) => (i ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1)).join('');
        price.setAttribute('d', d);
        area.setAttribute('d', d + `L${points[steps].x} ${h * 1.15}L0 ${h * 1.15}Z`);
      }

      function priceAt(x) {
        const i = clamp(0, points.length - 2, points.findIndex((p) => p.x >= x) - 1);
        const a = points[i];
        const b = points[i + 1];
        return a.y + (b.y - a.y) * clamp(0, 1, (x - a.x) / (b.x - a.x));
      }

      function draw() {
        const y = priceAt(state.x);
        gsap.set([head, ping], { attr: { cx: state.x, cy: y } });
        gsap.set(reveal, { attr: { width: Math.max(0, state.x) } });
        ride(chars, middles, em, state.x, state.lift);
      }

      const pulse = gsap.fromTo(ping, { attr: { r: 5 }, opacity: 0.9 }, { attr: { r: 15 }, opacity: 0, duration: 1.1, ease: 'power2.out', repeat: -1, paused: true });
      return {
        enter() {
          if (state.x <= 0) build();
          gsap.to([head, area, price], { opacity: 1, duration: 0.15, overwrite: true });
          gsap.to(state, {
            x: points[points.length - 1].x, duration: 1.3, ease: 'power1.inOut', overwrite: true,
            onUpdate: draw,
            onComplete() {
              pulse.restart();
              gsap.to(state, { lift: 0, duration: 0.5, ease: 'back.out(2)', onUpdate: draw }); // the last letter sits back down
            }
          });
          gsap.to(state, { lift: 1, duration: 0.2 });
        },
        leave() {
          if (!points.length) return;
          pulse.pause();
          gsap.set(ping, { opacity: 0 });
          gsap.to(state, { x: 0, lift: 0, duration: 0.6, ease: 'power2.inOut', overwrite: true, onUpdate: draw });
          gsap.to([head, area, price], { opacity: 0, duration: 0.2, delay: 0.45, overwrite: true });
        }
      };
    },

    /* 3. One icon per letter, fanned out in an arc above and below the word. */
    burst(word) {
      const chars = letters(word);
      const names = ['TrendingUp', 'Database', 'ChartCandlestick', 'Landmark', 'Coins', 'ChartPie', 'ChartLine', 'Wallet'];
      const BLUE = 'var(--color)';
      const ORANGE = 'var(--accent-fabrication)';
      const colours = [UP, BLUE, DOWN, ORANGE, ORANGE, UP, BLUE, DOWN]; // all four above the word, all four below
      const icons = chars.map((char, i) => {
        const icon = addIcon(char, names[i]);
        gsap.set(icon, { scale: 0, opacity: 0, color: colours[i] });
        return icon;
      });
      const bob = gsap.timeline({ paused: true });
      icons.forEach((icon) => {
        bob.to(icon.firstElementChild, { y: random(5, 9), rotation: random(-10, 10), duration: random(0.9, 1.4), ease: 'sine.inOut', repeat: -1, yoyo: true }, random(0, 0.4));
      });
      return {
        enter() {
          const em = parseFloat(getComputedStyle(word).fontSize);
          const mid = (chars.length - 1) / 2;
          // On a phone the name wraps under other words: both rows then go below it
          const wrapped = word.getBoundingClientRect().top - word.closest('.credential').getBoundingClientRect().top > em * 0.5;
          bob.play();
          gsap.timeline()
            .to(chars, { scaleY: 0.7, transformOrigin: '50% 80%', duration: 0.12, ease: 'power2.in', stagger: 0.035, overwrite: true })
            .to(chars, { scaleY: 1, duration: 0.7, ease: 'elastic.out(1.2, 0.4)', stagger: 0.035 }, 0.12);
          icons.forEach((icon, i) => {
            const side = (i - mid) / mid;
            const above = i % 2 === 0;
            gsap.to(icon, {
              x: side * em * 0.7,
              y: (above && !wrapped ? -1 : 1) * em * (1.35 - 0.3 * side * side) + (above && wrapped ? em * 1.05 : 0),
              scale: 1, opacity: 1, rotation: 0,
              duration: 0.75, delay: 0.1 + i * 0.035, ease: 'back.out(2)', overwrite: true
            });
          });
        },
        leave() {
          gsap.to(icons, {
            x: 0, y: 0, scale: 0, opacity: 0, rotation: () => random(-90, 90),
            duration: 0.35, ease: 'power2.in', stagger: 0.02, overwrite: true, onComplete: () => bob.pause()
          });
        }
      };
    },

    /* 4. One simulated price runs through time and the candles are read off it:
       open is the last close, high and low are the furthest the price went, and
       the colour is close against open. Only the newest candle moves. When the row
       is full the chart scrolls left. */
    candles(word) {
      const chars = letters(word);
      const svg = add(word, 'svg', 'fx-layer');
      const SHOWN = 12;  // candles across the word
      const STEPS = 16;  // price moves inside one candle
      const pool = Array.from({ length: SHOWN + 1 }, () => {
        const g = add(svg, 'g');
        const wick = add(g, 'line');
        const body = add(g, 'rect');
        wick.setAttribute('stroke-width', 2);
        body.setAttribute('rx', 1.5);
        return { g, wick, body };
      });
      const gauss = () => random(-1, 1) + random(-1, 1) + random(-1, 1);
      const time = { now: 0, lift: 0 }; // now is in candles
      const view = { low: 0, high: 1 };
      let prices, drift, driftLeft, size;

      function reset() {
        prices = [0];
        drift = random(0.02, 0.05);
        driftLeft = 5;
        time.now = 0;
        time.lift = 0;
        view.low = view.high = null;
        size = {
          w: word.offsetWidth,
          h: word.offsetHeight,
          em: parseFloat(getComputedStyle(word).fontSize),
          middles: chars.map((c) => c.offsetLeft + c.offsetWidth / 2)
        };
      }

      // Quiet and wild candles, in runs that trend up or down for a while
      function printCandle() {
        if (driftLeft-- <= 0) {
          drift = random(-0.05, 0.06);
          driftLeft = Math.round(random(2, 5));
        }
        const wildness = Math.exp(random(-0.6, 0.8));
        for (let n = 0; n < STEPS; n++) {
          const last = prices[prices.length - 1];
          // The pull back to 0 keeps the range tight, so each candle draws large
          prices.push(last + drift - last * 0.02 + gauss() * 0.3 * wildness);
        }
      }

      function readCandle(k, part) {
        while (prices.length <= (k + 1) * STEPS) printCandle();
        const from = k * STEPS;
        const seen = prices.slice(from, from + Math.floor(part * STEPS) + 1);
        const step = part * STEPS - Math.floor(part * STEPS);
        if (step) seen.push(seen[seen.length - 1] + (prices[from + seen.length] - seen[seen.length - 1]) * step);
        return { open: seen[0], close: seen[seen.length - 1], high: Math.max(...seen), low: Math.min(...seen) };
      }

      function draw() {
        const newest = Math.floor(time.now);
        const scroll = Math.max(0, time.now - SHOWN);
        const first = Math.floor(scroll);
        const slot = size.w / (SHOWN + 1); // room for the candle being printed
        const candles = [];
        for (let k = first; k <= newest; k++) candles.push({ k, ...readCandle(k, k < newest ? 1 : time.now - newest) });

        // The scale opens at once for a new high or low, so nothing leaves the
        // chart's box, and eases back in when the old ones scroll away
        const low = Math.min(...candles.map((c) => c.low));
        const high = Math.max(...candles.map((c) => c.high), low + 3);
        view.low = view.low === null ? low : Math.min(low, view.low + (low - view.low) * 0.12);
        view.high = view.high === null ? high : Math.max(high, view.high + (high - view.high) * 0.12);
        const top = -size.em * 0.6; // the chart's box: a little taller than the word
        const bottom = size.h + size.em * 0.3;
        const y = (price) => top + (view.high - price) / (view.high - view.low) * (bottom - top);

        pool.forEach(({ g, wick, body }, i) => {
          const c = candles[i];
          g.style.display = c ? '' : 'none';
          if (!c) return;
          const x = (c.k - scroll + 0.5) * slot;
          const colour = c.close >= c.open ? UP : DOWN;
          g.style.opacity = clamp(0, 1, 1 + (c.k - scroll) / 0.18); // gone before it touches the left edge
          wick.style.stroke = body.style.fill = colour;
          gsap.set(wick, { attr: { x1: x, x2: x, y1: y(c.high), y2: y(c.low) } });
          const upper = Math.min(y(Math.max(c.open, c.close)), bottom - 2);
          gsap.set(body, { attr: { x: x - slot * 0.32, width: slot * 0.64, y: upper, height: Math.max(2, y(Math.min(c.open, c.close)) - upper) } });
        });

        rideNewest();
      }

      // The letters ride the newest candle as they ride the head of the market line
      function rideNewest() {
        ride(chars, size.middles, size.em, time.now * size.w / (SHOWN + 1), time.lift);
      }

      let run;
      return {
        enter() {
          if (!run) {
            reset();
            run = gsap.timeline({ onUpdate: draw })
              .to(time, { now: SHOWN, duration: 1.3, ease: 'power1.inOut' })
              .to(time, { now: SHOWN + 600, duration: 500, ease: 'none' }) // then about one a second
              .to(time, { lift: 1, duration: 0.2 }, 0)
              .to(time, { lift: 0, duration: 0.5, ease: 'back.out(2)' }, 1.3); // the last letter sits back down
          }
          run.play();
          gsap.to(svg, { opacity: 0.6, duration: 0.2, overwrite: true });
        },
        leave() {
          if (!run) return;
          gsap.to(time, { lift: 0, duration: 0.3, onUpdate: rideNewest });
          gsap.to(svg, { opacity: 0, duration: 0.35, overwrite: true, onComplete() { run.kill(); run = null; } });
          run.pause();
        }
      };
    },

    /* 5. Two half turns with a hop: letter, currency, letter. */
    coins(word) {
      const chars = letters(word);
      const currencies = [
        ['DollarSign', 'var(--color-3)'],
        ['Euro', 'var(--color)'],
        ['IndianRupee', 'var(--accent-fabrication)'],
        ['PoundSterling', 'var(--accent-otg)'],
        ['SwissFranc', 'var(--color-2)'],
        ['JapaneseYen', 'var(--color-3)'],
        ['Bitcoin', 'var(--accent-fabrication)'],
        ['TurkishLira', 'var(--color)']
      ];
      chars.forEach((char, i) => {
        const letter = document.createElement('span');
        letter.className = 'fx-toss__letter';
        letter.textContent = char.textContent;
        char.textContent = '';
        char.classList.add('fx-toss');
        char.appendChild(letter);
        const icon = addIcon(char, currencies[i][0]);
        icon.style.color = currencies[i][1];
        gsap.set(icon, { rotationY: 180 });
        gsap.set(char, { transformPerspective: 500 });
      });
      let tl;
      return {
        enter() {
          if (tl && tl.isActive()) return;
          tl = gsap.timeline();
          const em = parseFloat(getComputedStyle(word).fontSize);
          chars.forEach((char, i) => {
            const at = i * 0.07;
            tl.set(char, { rotationY: 0 }, at)
              .to(char, { rotationY: 180, duration: 0.45, ease: 'power2.out' }, at)
              .to(char, { y: -0.62 * em, duration: 0.3, ease: 'power2.out' }, at)
              .to(char, { y: 0, duration: 0.45, ease: 'bounce.out' }, at + 0.3)
              .to(char, { rotationY: 360, duration: 0.6, ease: 'back.out(1.6)' }, at + 1.05)
              .to(char, { y: -0.26 * em, duration: 0.2, ease: 'power2.out', yoyo: true, repeat: 1 }, at + 1.05);
          });
        },
        leave() {}
      };
    }
  };

  const name = company.textContent;
  const order = [effects.market, effects.burst, effects.candles, effects.coins, effects.ticker];
  let turn = 0;
  let context; // holds everything the current effect made, so it can be undone at once
  let current;
  let tidy;

  function reset() {
    if (tidy) tidy.kill();
    if (context) context.revert();
    context = null;
    company.classList.remove('fx-board');
    company.textContent = name;
  }

  function play() {
    reset();
    context = gsap.context(() => {
      current = order[turn](company);
      current.enter();
    });
    turn = (turn + 1) % order.length;
  }

  function stop() {
    if (!context) return;
    context.add(() => current.leave());
    tidy = gsap.delayedCall(2.6, reset); // longer than the slowest way out
  }

  // A handwritten note, added a moment after the name is in view. Shown only where the
  // effects run, and gone for good once one has been seen
  const hint = document.querySelector('.credential__hint');
  const note = hint.querySelector('.credential__note');
  const strokes = hint.querySelectorAll('path');
  hint.hidden = false;
  strokes.forEach((path) => {
    const length = path.getTotalLength();
    // opacity too: a round cap shows as a dot before its line starts
    gsap.set(path, { strokeDasharray: length, strokeDashoffset: length, opacity: 0 });
  });
  gsap.set(note, { clipPath: 'inset(-20% 100% -20% 0%)' });
  const writing = gsap.timeline({ paused: true, delay: 0.7 })
    .to(note, { clipPath: 'inset(-20% 0% -20% 0%)', duration: 1.1, ease: 'none' })
    .set(strokes[0], { opacity: 1 }, '+=0.15')
    .to(strokes[0], { strokeDashoffset: 0, duration: 0.4, ease: 'power1.inOut' })
    .set(strokes[1], { opacity: 1 }, '+=0.08')
    .to(strokes[1], { strokeDashoffset: 0, duration: 0.25, ease: 'power1.out' });
  const inView = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    inView.disconnect();
    writing.restart(true);
  }, { rootMargin: '0px 0px -30% 0px' });
  inView.observe(company);

  function dismissHint() {
    inView.disconnect();
    writing.kill();
    gsap.to(hint, { opacity: 0, duration: 0.3, onComplete: () => { hint.hidden = true; } });
  }

  company.addEventListener('pointerenter', (e) => {
    if (!hint.hidden) dismissHint();
    play();
    // A tap has no hover to end, so it gets a fixed time
    if (e.pointerType === 'touch') tidy = gsap.delayedCall(2.8, stop);
  });
  company.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'touch') stop();
  });
})();
