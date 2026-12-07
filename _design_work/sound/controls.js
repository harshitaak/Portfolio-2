/*==============================================================
  PHYSICAL CONTROLS — behaviour for the knob, fader and guarded button.
  Styles: controls.css. Sounds: sound.js (load it first).
  The toggle switch needs nothing here: it is a data-sound-toggle button.

  KNOB / FADER   <div data-control="knob|fader" data-setting="volume|tone">
    drag up/down, wheel, arrow keys   Shift makes any of them fine
    double-click                      back to the default
  GUARD          <div data-control="guard">  lifting the cover arms the button

  The value changes at once; the part you see follows it on a spring, so a
  heavier control moves later and settles slower.
==============================================================*/
(function () {
  'use strict';

  const sound = window.uiSound;
  if (!sound) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const FINE = 0.1;

  const KINDS = {
    knob: {
      travel: 220,          // px of drag for the full range
      stiffness: 220, damping: 19,
      ticks: 10,            // clicks as it passes each, never holds
      snap: 0
    },
    fader: {
      travel: 144,          // matches the cap's travel in controls.css, so it tracks 1:1
      stiffness: 620, damping: 32,
      ticks: 4,
      snap: 0.05            // caught by a mark within this distance
    }
  };

  const clamp = (n) => Math.max(0, Math.min(1, n));

  /* A damped spring that chases a target and calls draw() each frame. */
  function makeSpring(kind, start, draw) {
    let x = start, v = 0, target = start, frame = 0, last = 0;

    function step(now) {
      // Fixed small steps keep it stable when a frame is late.
      let left = Math.min(0.05, (now - last) / 1000);
      last = now;
      while (left > 0) {
        const dt = Math.min(left, 0.004);
        v += ((target - x) * kind.stiffness - v * kind.damping) * dt;
        x += v * dt;
        left -= dt;
      }
      if (Math.abs(target - x) < 0.0005 && Math.abs(v) < 0.005) {
        x = target;
        v = 0;
        frame = 0;
      } else {
        frame = requestAnimationFrame(step);
      }
      draw(x);
    }

    draw(x);
    return function (next) {
      target = next;
      if (reducedMotion.matches) {
        cancelAnimationFrame(frame);
        frame = 0;
        v = 0;
        x = next;
        draw(x);
      } else if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(step);
      }
    };
  }

  function addKnobTicks(el, count) {
    const svg = el.querySelector('.knob__scale');
    const ticks = [];
    for (let i = 0; i <= count; i++) {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', '50');
      line.setAttribute('x2', '50');
      line.setAttribute('y1', '2');
      line.setAttribute('y2', '8');
      line.setAttribute('transform', 'rotate(' + (-135 + (270 * i) / count) + ' 50 50)');
      svg.appendChild(line);
      ticks.push(line);
    }
    return ticks;
  }

  function addFaderTicks(el, count) {
    const track = el.querySelector('.fader__track');
    const ticks = [];
    for (let i = 0; i <= count; i++) {
      const mark = document.createElement('span');
      mark.className = 'fader__mark';
      mark.style.setProperty('--mark', i / count);
      track.appendChild(mark);
      ticks.push(mark);
    }
    return ticks;
  }

  function initSlider(el) {
    const name = el.dataset.control;
    const kind = KINDS[name];
    const setting = el.dataset.setting;
    const readout = el.closest('.control').querySelector('.control__value');
    const ticks = (name === 'knob' ? addKnobTicks : addFaderTicks)(el, kind.ticks);

    let value = sound.get(setting);
    let raw = value;   // where the hand is, before a mark catches it

    const moveTo = makeSpring(kind, value, function (x) {
      el.style.setProperty('--at', x.toFixed(4));
    });

    function paint() {
      const percent = Math.round(value * 100);
      el.setAttribute('aria-valuenow', percent);
      readout.textContent = percent;
      ticks.forEach(function (t, i) {
        t.classList.toggle('is-lit', i / kind.ticks <= value + 0.001);
      });
    }

    function snapped(n) {
      const mark = Math.round(n * kind.ticks) / kind.ticks;
      return Math.abs(mark - n) <= kind.snap ? mark : n;
    }

    // Every mark passed plays its own step of the scale, in order. A fast move
    // passes several at once, so they are spaced out rather than dropped.
    const NOTE_GAP_MS = 30;
    const queue = [];
    let queueTimer = 0;
    function playNext() {
      if (!queue.length) {
        queueTimer = 0;
        return;
      }
      sound.play('detent', { el: el, note: queue.shift() });
      queueTimer = setTimeout(playNext, NOTE_GAP_MS);
    }

    function queueMarks(from, to) {
      const near = 0.0001;   // 0.3 * 10 is 2.9999...
      const up = to > from;
      for (let i = 0; i <= kind.ticks; i++) {
        const mark = up ? i : kind.ticks - i;
        const at = mark / kind.ticks;
        const passed = up ? at > from + near && at <= to + near : at < from - near && at >= to - near;
        if (passed) queue.push(mark);
      }
      if (!queueTimer) playNext();
    }

    function setValue(next) {
      const before = value;
      value = next;
      if (value === before) return;
      sound.set(setting, value);
      moveTo(value);
      paint();
      queueMarks(before, value);
      if (value === 0 || value === 1) sound.play('press', { el: el });   // the end stop
    }

    function nudge(delta, fine) {
      raw = clamp(raw + delta * (fine ? FINE : 1));
      // Fine moves slip past the marks, so you can rest between them.
      setValue(fine ? raw : snapped(raw));
    }

    function reset() {
      raw = sound.defaults[setting];
      setValue(raw);
    }

    let lastY = null;
    el.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      lastY = e.clientY;
      raw = value;
      el.setPointerCapture(e.pointerId);
      el.classList.add('is-held');
      sound.play('hover', { el: el });
    });
    el.addEventListener('pointermove', function (e) {
      if (lastY === null) return;
      nudge((lastY - e.clientY) / kind.travel, e.shiftKey);
      lastY = e.clientY;
    });
    function drop() {
      lastY = null;
      el.classList.remove('is-held');
    }
    el.addEventListener('pointerup', drop);
    el.addEventListener('pointercancel', drop);

    el.addEventListener('dblclick', reset);

    // Where the hand was is forgotten once the wheel rests, as it is on release.
    let wheelTimer = 0;
    el.addEventListener('wheel', function (e) {
      e.preventDefault();
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(function () { raw = value; }, 250);
      // Shift turns a vertical wheel into deltaX in most browsers.
      const delta = (e.deltaY || e.deltaX) * (e.deltaMode === 1 ? 33 : 1);
      nudge(-delta / 2000, e.shiftKey);
    }, { passive: false });

    el.addEventListener('keydown', function (e) {
      const steps = {
        ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05,
        PageUp: 0.25, PageDown: -0.25, Home: -1, End: 1
      };
      if (!(e.key in steps)) return;
      e.preventDefault();
      // No snapping: a key step as small as the snap distance would never escape.
      raw = clamp(value + steps[e.key] * (e.shiftKey && Math.abs(steps[e.key]) < 1 ? FINE : 1));
      // Whole percents, so steps land on the same values in both directions.
      raw = e.shiftKey ? raw : Math.round(raw * 100) / 100;
      setValue(raw);
    });

    paint();
    return { reset: reset };
  }

  /* Lifting the cover arms the button. Pressing it, or leaving it, drops the
     cover again: the spring return that makes a confirmation popup unnecessary. */
  function initGuard(el, onPress) {
    const IDLE_MS = 5000;
    const cover = el.querySelector('.guard__cover');
    const button = el.querySelector('.guard__button');
    const readout = el.closest('.control').querySelector('.control__value');
    let timer = 0;

    function setOpen(open) {
      clearTimeout(timer);
      if (!open && document.activeElement === button) cover.focus({ preventScroll: true });
      cover.setAttribute('aria-expanded', String(open));
      el.classList.toggle('is-open', open);
      button.disabled = !open;
      readout.textContent = open ? 'Armed' : 'Guarded';
      if (open) timer = setTimeout(drop, IDLE_MS);
    }

    function drop() {
      sound.play('close', { el: el });
      setOpen(false);
    }

    cover.addEventListener('click', function () {
      setOpen(cover.getAttribute('aria-expanded') !== 'true');
    });

    button.addEventListener('click', function () {
      onPress();
      clearTimeout(timer);
      timer = setTimeout(drop, 600);
    });
  }

  function init() {
    const sliders = Array.from(document.querySelectorAll('[data-control="knob"], [data-control="fader"]')).map(initSlider);
    document.querySelectorAll('[data-control="guard"]').forEach(function (el) {
      initGuard(el, function () {
        sliders.forEach(function (s) { s.reset(); });
      });
    });
  }

  init();
})();
