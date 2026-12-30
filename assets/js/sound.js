/*==============================================================
  UI SOUND — every sound is synthesised with the Web Audio API, no audio files.
  Off by default. The choice is kept in localStorage.

  MARKUP
    <button data-sound-toggle>   turns sound on/off (aria-pressed, or
                                 aria-checked when it is a role="switch"). Turning it
                                 on sends a wave of light over the page (sendWave)
    .btn-fly, .portfolio-link,   the CTAs, project cards and filters sound by themselves,
    .portfolio-filters li        and so do the lightbox and mobile menu as they open and
                                 close. Each filter is a step of the scale above the last,
                                 and the row pans from left to right.
    .navmenu a, .logo            each page has its own note, then a swish as it slides in
    browser back / forward       the arrival swish, from the left or the right
    #floating-back-button        a swish heading off to the right, as the page does, then
                                 the arrival swish from the left
    .post-list__item             the card sound, then the arrival swish
    .post__more a                the arrival swish from the left
    #theme-toggle,               a light switch click, its thump higher for light and
    #floating-theme-toggle       lower for dark
    .scroll-top                  a soft rise as it is pressed, a landing note at the top
    .custom-carousel-nav         each slide has its own note, heard at its place in the
                                 carousel (first left, last right), with a swish from
                                 the side the new slide comes in from
    data-sound="..."             opts any other element in: button | card | link |
                                 open | close | signature
                                 ("open" plays as "close" while aria-expanded="true")
    data-hover                   adds a faint hover tone
    data-play-scale              plays the scale when pressed, even while sound is off
    .index-page .header-tools    gets a handwritten note under its button (the menu on phones) until the
                                 visitor has turned sound on or off once
    <html data-sound-preview>    plays even while sound is off (the options page)

  SCRIPT — window.uiSound
    play(name, { el, pan, note, flat })
                                 el sets the stereo position, unless pan (-1 left to
                                 1 right) gives it; note (0 up) picks a
                                 step of the scale for "detent"; flat skips the
                                 pitch variation; force plays while sound is off, for
                                 something the visitor has asked to hear
    isOn(), toggle()
    get(key), set(key, value)    key: "volume" or "tone", 0 to 1; not remembered
    defaults                     { volume, tone }

  All pitches come from A major, so the sounds read as one instrument.
==============================================================*/
(function () {
  'use strict';

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const PREF_KEY = 'sound-preference';
  const DEFAULTS = { volume: 0.6, tone: 0.75 };

  // Sounds later than this after their trigger are dropped rather than played
  // out of step with what is on screen (the context can be slow to wake).
  const STALE_MS = 150;
  const ARRIVE_STALE_MS = 400;   // the slide it accompanies lasts 600

  // Shortest gap between two plays of the same sound, so sweeping across the
  // nav doesn't turn into a buzz. Not detent: it steps through the scale, and a
  // dropped one would skip a note.
  const MIN_GAP_MS = { hover: 60, section: 250, scale: 2000 };

  // What sounds without any markup, as [selector, sound]. data-sound wins over these.
  const AUTO = [
    ['.btn-fly', 'button'],
    ['.portfolio-link, .post-list__item', 'card'],
    ['.portfolio-filters li', 'detent'],
    ['.navmenu a[href], .logo', 'page'],
    ['#floating-back-button', 'back']
  ];

  // How far out the first and last filters sit, where 1 is one speaker only.
  const FILTER_PAN = 0.9;

  // A page's note is its place here: home on A, then up the scale in nav order.
  const PAGES = ['index', 'about', 'philosophy', 'projects', 'blog'];
  function pageNote(link) {
    const file = link.pathname.replace(/\/$/, '').split('/').pop().replace(/\.html$/, '') || 'index';
    return Math.max(0, PAGES.indexOf(file));
  }

  // A major: A B C# D E F# G#, as semitones above A.
  const SCALE = [0, 2, 4, 5, 7, 9, 11];
  function note(step, octave) {
    const wrapped = ((step % 7) + 7) % 7;
    const semitones = SCALE[wrapped] + 12 * (octave + Math.floor(step / 7));
    return 440 * Math.pow(2, (semitones - 48) / 12); // octave 4 starts at A4 = 440
  }

  /* ---- Preferences ---- */

  function read(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }

  function write(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* private mode */ }
  }

  let on = read(PREF_KEY) === 'on';
  const preview = document.documentElement.hasAttribute('data-sound-preview');
  const settings = Object.assign({}, DEFAULTS);

  /* ---- Audio graph: voice -> pan -> tone filter -> volume -> limiter -> out ---- */

  let ctx = null;
  let input, toneFilter, volumeGain, noiseBuffer;

  function toneHz() { return 500 * Math.pow(32, settings.tone); }  // 500 Hz to 16 kHz
  function gainFor() { return 1.6 * settings.volume * settings.volume; } // squared: closer to perceived loudness

  function ensureContext() {
    // Creating a context before the first click or key press only earns a
    // console warning; it would stay silent anyway.
    if (!ctx && navigator.userActivation && !navigator.userActivation.hasBeenActive) return null;
    return createContext();
  }

  function createContext() {
    if (ctx || !AudioCtx) return ctx;

    ctx = new AudioCtx({ latencyHint: 'interactive' });
    toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    toneFilter.Q.value = 0.5;
    toneFilter.frequency.value = toneHz();
    volumeGain = ctx.createGain();
    volumeGain.gain.value = gainFor();
    const limiter = ctx.createDynamicsCompressor();
    input = toneFilter;
    toneFilter.connect(volumeGain).connect(limiter).connect(ctx.destination);

    noiseBuffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.8), ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  // Up to 20 cents either way, so repeats don't sound machine-stamped.
  function vary() { return Math.pow(2, (Math.random() * 40 - 20) / 1200); }

  function envelope(t, peak, attack, length) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    return g;
  }

  function tone(out, t, o) {
    const osc = ctx.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.freq, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + o.length);
    osc.connect(envelope(t, o.peak, o.attack || 0.002, o.length)).connect(out);
    osc.start(t);
    osc.stop(t + o.length + 0.02);
  }

  function noise(out, t, o) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = o.filter || 'bandpass';
    filter.Q.value = o.q || 1;
    filter.frequency.setValueAtTime(o.freq, t);
    if (o.to) filter.frequency.exponentialRampToValueAtTime(o.to, t + o.length);
    src.connect(filter).connect(envelope(t, o.peak, o.attack || 0.001, o.length)).connect(out);
    src.start(t, Math.random() * 0.1, o.length + 0.02);
  }

  /* ---- The palette. v is this play's pitch variation. ---- */

  const SOUNDS = {
    press(out, t, v) {
      noise(out, t, { freq: 1800 * v, q: 0.8, peak: 0.35, length: 0.014 });
      tone(out, t, { type: 'triangle', freq: note(0, 3) * v, to: note(0, 3) * v * 0.82, peak: 0.4, length: 0.07 });
    },
    release(out, t, v) {
      noise(out, t, { freq: 3200 * v, q: 0.8, peak: 0.2, length: 0.01 });
      tone(out, t, { type: 'triangle', freq: note(4, 3) * v, peak: 0.26, length: 0.06 });
    },
    hover(out, t, v) {
      tone(out, t, { freq: note(4, 4) * v, peak: 0.045, attack: 0.006, length: 0.05 });
    },
    card(out, t, v) {
      // A crisp paper snap with a short wooden "tok" on E6 (1319 Hz), where small
      // speakers are clear. It used to sit on A3 falling to A2, which laptops and
      // phones barely play, and it is now well apart from the low CTA press.
      noise(out, t, { freq: 2400 * v, q: 0.8, peak: 0.45, length: 0.025 });
      noise(out, t + 0.015, { freq: 1200 * v, q: 0.6, peak: 0.2, length: 0.07 });
      tone(out, t, { freq: note(4, 5) * v, to: note(4, 5) * v * 0.94, peak: 0.3, attack: 0.002, length: 0.09 });
    },
    link(out, t, v) {
      noise(out, t, { freq: 3000 * v, q: 1, peak: 0.12, length: 0.01 });
      tone(out, t, { freq: note(5, 4) * v, peak: 0.14, length: 0.07 });
    },
    open(out, t, v) {
      noise(out, t, { freq: 500 * v, to: 3200 * v, q: 1.4, peak: 0.22, attack: 0.05, length: 0.2 });
      tone(out, t, { freq: note(0, 3) * v, to: note(4, 3) * v, peak: 0.1, attack: 0.04, length: 0.18 });
    },
    close(out, t, v) {
      noise(out, t, { freq: 3000 * v, to: 450 * v, q: 1.4, peak: 0.2, attack: 0.02, length: 0.17 });
      tone(out, t, { freq: note(4, 3) * v, to: note(0, 3) * v, peak: 0.1, attack: 0.02, length: 0.16 });
    },
    detent(out, t, v, opts) {
      // A little under the CTA press: filters are clicked more often. The note
      // rings long enough to be heard as a pitch, not just a tick.
      noise(out, t, { freq: 4200 * v, q: 1.2, peak: 0.3, length: 0.01 });
      tone(out, t, { type: 'triangle', freq: note(opts.note || 0, 4) * v, peak: 0.3, attack: 0.003, length: 0.12 });
    },
    page(out, t, v, opts) {
      noise(out, t, { freq: 2600 * v, q: 1, peak: 0.12, length: 0.012 });
      tone(out, t, { type: 'triangle', freq: note(opts.note || 0, 4) * v, peak: 0.2, attack: 0.003, length: 0.3 });
    },
    back(out, t, v) {
      // Leaving with the page: from the middle out to the right, on A4,
      // the note the home page has.
      let dest = out;
      if (ctx.createStereoPanner) {
        dest = ctx.createStereoPanner();
        dest.pan.setValueAtTime(0, t);
        dest.pan.linearRampToValueAtTime(0.8, t + 0.25);
        dest.connect(out);
      }
      noise(dest, t, { freq: 2200 * v, to: 800 * v, q: 0.9, peak: 0.25, attack: 0.03, length: 0.25 });
      tone(out, t, { type: 'triangle', freq: note(0, 4) * v, peak: 0.2, attack: 0.003, length: 0.2 });
    },
    arrive(out, t, v, opts) {
      // Follows the page: in from the right, or the left when going
      // back, settling in the middle.
      let dest = out;
      if (ctx.createStereoPanner) {
        dest = ctx.createStereoPanner();
        dest.pan.setValueAtTime(opts.back ? -0.8 : 0.8, t);
        dest.pan.linearRampToValueAtTime(0, t + 0.5);
        dest.connect(out);
      }
      noise(dest, t, { freq: 2200 * v, to: 600 * v, q: 0.9, peak: 0.16, attack: 0.14, length: 0.5 });
    },
    slide(out, t, v, opts) {
      // The note sits at the slide's place in the carousel (opts.at, -1 to 1).
      // The swish starts off to the side the slide comes in from (opts.dir:
      // next from the right, previous from the left) and lands on that place.
      const at = opts.at || 0;
      let swish = out, ring = out;
      if (ctx.createStereoPanner) {
        swish = ctx.createStereoPanner();
        swish.pan.setValueAtTime(Math.max(-1, Math.min(1, at + 0.5 * (opts.dir || 1))), t);
        swish.pan.linearRampToValueAtTime(at, t + 0.22);
        swish.connect(out);
        ring = ctx.createStereoPanner();
        ring.pan.value = at;
        ring.connect(out);
      }
      noise(swish, t, { freq: 1800 * v, to: 700 * v, q: 0.9, peak: 0.22, attack: 0.04, length: 0.24 });
      tone(ring, t + 0.05, { type: 'triangle', freq: note(opts.note || 0, 4) * v, peak: 0.26, attack: 0.004, length: 0.18 });
    },
    theme(out, t, v, opts) {
      // A plastic click and a small thump: E4 switching to light, A3 to dark.
      noise(out, t, { freq: 3200 * v, q: 0.8, peak: 0.45, length: 0.012 });
      noise(out, t + 0.018, { freq: 1500 * v, q: 0.8, peak: 0.2, length: 0.02 });
      tone(out, t, { type: 'triangle', freq: note(opts.to === 'light' ? 4 : 0, 3) * v, peak: 0.35, length: 0.08 });
    },
    lift(out, t, v) {
      // A3 gliding up to A4 as the page starts to climb.
      tone(out, t, { type: 'triangle', freq: note(0, 3) * v, to: note(0, 4) * v, peak: 0.12, attack: 0.08, length: 0.4 });
    },
    land(out, t, v) {
      noise(out, t, { freq: 1200 * v, q: 0.7, peak: 0.25, length: 0.03 });
      tone(out, t, { type: 'triangle', freq: note(0, 4) * v, peak: 0.25, length: 0.25 });
    },
    section(out, t, v) {
      noise(out, t, { freq: 2400 * v, q: 1.2, peak: 0.07, length: 0.012 });
      tone(out, t, { freq: note(1, 4) * v, peak: 0.03, length: 0.04 });
    },
    scale(out, t) {
      // A up to the next A, every note, running from left to right.
      for (let i = 0; i < 8; i++) {
        let dest = out;
        if (ctx.createStereoPanner) {
          dest = ctx.createStereoPanner();
          dest.pan.value = 0.8 * (2 * i / 7 - 1);
          dest.connect(out);
        }
        // 0.16 s apart, as initPlayScale in main.js moves
        tone(dest, t + i * 0.16, { type: 'triangle', freq: note(i, 4), peak: 0.24, attack: 0.004, length: i === 7 ? 0.6 : 0.3 });
      }
    },
    signature(out, t) {
      // A, C#, E. No variation: the motif should be the same every time.
      [0, 2, 4].forEach(function (step, i) {
        tone(out, t + i * 0.085, { type: 'triangle', freq: note(step, 4), peak: 0.2, attack: 0.004, length: 0.32 });
      });
    }
  };

  /* ---- Playing ---- */

  const lastPlayed = {};

  function panFor(el) {
    if (!el || !el.getBoundingClientRect) return 0;
    const box = el.getBoundingClientRect();
    const x = (box.left + box.width / 2) / window.innerWidth;
    return Math.max(-1, Math.min(1, x * 2 - 1)) * 0.6;
  }

  function fire(name, opts) {
    let out = input;
    if (ctx.createStereoPanner) {
      out = ctx.createStereoPanner();
      out.pan.value = 'pan' in opts ? opts.pan : panFor(opts.el);
      out.connect(input);
    }
    SOUNDS[name](out, ctx.currentTime + 0.002, opts.flat ? 1 : vary(), opts);
  }

  function play(name, opts) {
    opts = opts || {};
    if (!(on || preview || opts.force) || !SOUNDS[name] || document.hidden || !ensureContext()) return;

    const now = performance.now();
    if (now - (lastPlayed[name] || -1e4) < (MIN_GAP_MS[name] || 0)) return;
    lastPlayed[name] = now;

    if (ctx.state === 'running') {
      fire(name, opts);
      return;
    }
    ctx.resume().then(function () {
      if (opts.force) return fire(name, opts);
      if ((on || preview) && performance.now() - now < (name === 'arrive' ? ARRIVE_STALE_MS : STALE_MS)) fire(name, opts);
    }, function () { /* still blocked; stay silent */ });
  }

  function pressAndRelease(opts) {
    play('press', opts);
    setTimeout(function () { play('release', opts); }, 70);
  }

  /* ---- On / off ---- */

  function syncToggles() {
    document.querySelectorAll('[data-sound-toggle]').forEach(function (el) {
      const attr = el.getAttribute('role') === 'switch' ? 'aria-checked' : 'aria-pressed';
      el.setAttribute(attr, String(on));
    });
  }

  function toggle(el) {
    on = !on;
    write(PREF_KEY, on ? 'on' : 'off');
    syncToggles();
    dropNote();
    // Turning it on answers with the sound the CTAs will make, a ring to each tap.
    if (on) {
      RINGS.forEach(function (ring) {
        setTimeout(function () { play(ring.sound, { el: el }); }, ring.delay);
      });
      if (el && el.getBoundingClientRect) sendWave(el);
    }
  }

  /* Turning sound on: rings of light leave the button and cross the page, and
     the words they pass light up for a moment. */
  const WAVE_MS = 1150;                    // to reach the farthest corner
  // The two taps of the click, a little further apart than on a button so that
  // both rings can be seen: when each sets off, its band in px, its strength
  const RINGS = [
    { sound: 'press', delay: 0, band: 130, alpha: 0.65 },
    { sound: 'release', delay: 150, band: 90, alpha: 0.4 }
  ];
  // The outermost match takes the light, and what is inside inherits it
  const WAVE_PARTS = '.logo, .navmenu a, .heroword-mask, .heading-underline, .floating-slot, .btn-fly--outline, ' +
    '.portfolio-filters li, .features-item, .journey__stop, .design-tier__text, .log-card, .voice, ' +
    'main :is(h1:not(:has(.heroword-mask)), h2, h3, h4, p, li)';
  let waveCanvas = null;

  function sendWave(el) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (waveCanvas) waveCanvas.remove();   // on, off and on again: start over

    const w = window.innerWidth, h = window.innerHeight;
    const icon = el.querySelector('.sound-toggle__on') || el; // on phones the button is a whole row
    const box = icon.getBoundingClientRect();
    const x = box.left + box.width / 2, y = box.top + box.height / 2;
    const far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));

    // One soft-edged picture at screen size, so CSS pixels are plenty
    const canvas = waveCanvas = document.createElement('canvas');
    const c = canvas.getContext('2d');
    canvas.className = 'sound-wave';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.width = w;
    canvas.height = h;
    document.body.append(canvas);

    // The accent as plain numbers, so the gradients can fade it out
    c.fillStyle = getComputedStyle(canvas).color;
    c.fillRect(0, 0, 1, 1);
    const rgb = c.getImageData(0, 0, 1, 1).data.slice(0, 3).join(' ');

    document.querySelectorAll(WAVE_PARTS).forEach(function (part) {
      if (part.parentElement.closest(WAVE_PARTS)) return;
      const r = part.getBoundingClientRect();
      if (!r.width || r.bottom < 0 || r.top > h || r.right < 0 || r.left > w) return;
      // a tall part is met where it is on screen
      const dx = r.left + r.width / 2 - x;
      const dy = (Math.max(0, r.top) + Math.min(h, r.bottom)) / 2 - y;
      part.animate([{}, { color: 'var(--color)', offset: 0.2 }, {}], {
        duration: 850,
        delay: Math.hypot(dx, dy) / far * WAVE_MS * 0.9
      });
    });

    const started = performance.now(), life = WAVE_MS * 1.15;
    requestAnimationFrame(function draw() {
      if (canvas !== waveCanvas) return;
      const now = performance.now() - started;
      if (now > life + RINGS[RINGS.length - 1].delay) {
        canvas.remove();
        waveCanvas = null;
        return;
      }
      c.clearRect(0, 0, w, h);
      RINGS.forEach(function (ring) {
        const t = (now - ring.delay) / life;
        if (t <= 0 || t >= 1) return;
        const r = far * 1.15 * t, inner = Math.max(0, r - ring.band * t);
        const light = c.createRadialGradient(x, y, inner, x, y, r);
        light.addColorStop(0, 'rgb(' + rgb + ' / 0)');
        light.addColorStop(0.9, 'rgb(' + rgb + ' / ' + ring.alpha * Math.min(1, (1 - t) / 0.45) + ')');
        light.addColorStop(1, 'rgb(' + rgb + ' / 0)');
        c.fillStyle = light;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.arc(x, y, inner, 0, Math.PI * 2, true);
        c.fill();
      });
      requestAnimationFrame(draw);
    });
  }

  function set(key, value) {
    if (!(key in DEFAULTS)) return;
    settings[key] = Math.max(0, Math.min(1, value));
    if (!ctx) return;
    volumeGain.gain.setTargetAtTime(gainFor(), ctx.currentTime, 0.01);
    toneFilter.frequency.setTargetAtTime(toneHz(), ctx.currentTime, 0.01);
  }

  /* The note under the header's button on the home page, which loads its font,
     for visitors who have not chosen yet */
  let soundNote = null;

  function addNote() {
    const tools = document.querySelector('.index-page .header-tools');
    if (!tools || read(PREF_KEY) !== null) return;
    soundNote = document.createElement('span');
    soundNote.className = 'sound-note';
    soundNote.setAttribute('aria-hidden', 'true');
    soundNote.innerHTML = '<svg viewBox="0 0 44 48" fill="none"><path d="M41 42C24 45 9 34 12 7"/>' +
      '<path d="M4 15C7 12 10 9 12.5 5C15 9 18 12 22 14"/></svg><span>better with sound</span>';
    tools.appendChild(soundNote);
  }

  function dropNote() {
    if (soundNote) soundNote.classList.add('is-gone');
  }

  // Another tab, or a page restored from the back/forward cache.
  function refresh() {
    on = read(PREF_KEY) === 'on';
    syncToggles();
    if (read(PREF_KEY) !== null) dropNote();
  }
  window.addEventListener('storage', function (e) { if (e.key === PREF_KEY) refresh(); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) refresh(); });

  /* ---- Automatic sounds ----
     A mouse sounds on pointerdown / pointerup. Touch and keyboard sound on
     click instead, so a finger scrolling past a card stays silent. */

  function resolve(target) {
    if (!target || !target.closest) return null;
    let el = target.closest('[data-sound]');
    let name = el && el.getAttribute('data-sound');
    // A control nested inside a [data-sound] element keeps its own sound.
    const auto = AUTO.find(function (entry) { return target.closest(entry[0]); });
    if (auto) {
      const autoEl = target.closest(auto[0]);
      if (!el || (el !== autoEl && el.contains(autoEl))) {
        el = autoEl;
        name = auto[1];
      }
    }
    if (!el || el.disabled || el.matches('.nav-disabled, [aria-disabled="true"]')) return null;
    if (name === 'open' && el.getAttribute('aria-expanded') === 'true') name = 'close';
    const hit = { el: el, name: name };
    if (name === 'page') hit.note = pageNote(el);
    if (name === 'detent') {
      const row = Array.from(el.parentElement.children);
      hit.note = row.indexOf(el);
      // First filter left, last one right. By place in the row, not on the screen,
      // where the row sits too near the middle for the difference to be heard.
      if (row.length > 1) hit.pan = FILTER_PAN * (2 * hit.note / (row.length - 1) - 1);
    }
    return hit;
  }

  let heldButton = null;
  let soundedOnPress = false;

  document.addEventListener('pointerdown', function (e) {
    soundedOnPress = e.pointerType === 'mouse';
    if (!soundedOnPress || e.button !== 0) return;
    const hit = resolve(e.target);
    if (!hit) return;
    if (hit.name === 'button') {
      heldButton = hit.el;
      play('press', hit);
    } else {
      play(hit.name, hit);
    }
  }, true);

  document.addEventListener('pointerup', function () {
    if (heldButton) play('release', { el: heldButton });
    heldButton = null;
  }, true);
  document.addEventListener('pointercancel', function () { heldButton = null; }, true);

  document.addEventListener('click', function (e) {
    // detail is 0 for a click made with the keyboard
    if (soundedOnPress && e.detail !== 0) return;
    const hit = resolve(e.target);
    if (!hit) return;
    if (hit.name === 'button') {
      pressAndRelease(hit);
    } else {
      play(hit.name, hit);
    }
  }, true);

  document.addEventListener('click', function (e) {
    const btn = e.target.closest && e.target.closest('[data-sound-toggle]');
    if (btn) toggle(btn);
  });

  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-play-scale]')) play('scale', { pan: 0, flat: true, force: true });
  });

  document.addEventListener('pointerover', function (e) {
    if (e.pointerType !== 'mouse' || !e.target.closest) return;
    const el = e.target.closest('[data-hover]');
    if (!el || (e.relatedTarget && el.contains(e.relatedTarget))) return;
    play('hover', { el: el });
  });

  /* ---- Arriving on a page ----
     A page's audio stops when it unloads, so the swish is played by the page
     being opened. Browsers may refuse audio before a gesture there; then only
     the note is heard. No swish under reduced motion, as nothing slides. */
  const ARRIVE_KEY = 'sound-arrive';
  const ARRIVE_MS = 3000;

  document.addEventListener('click', function (e) {
    const link = e.target.closest && e.target.closest('.navmenu a[href], .logo, #floating-back-button, .post-list__item, .post__more a');
    if (!link || !on || link.matches('.js-deck-egg')) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const back = link.id === 'floating-back-button' ||
      (link.pathname === '/blog/' && /^\/blog\/[^/]+\//.test(location.pathname));
    try { sessionStorage.setItem(ARRIVE_KEY, Date.now() + (back ? ' back' : '')); } catch (err) { /* private mode */ }
  }, true);

  function playArrival() {
    let left = 0, back = false;
    try {
      const saved = (sessionStorage.getItem(ARRIVE_KEY) || '').split(' ');
      left = Number(saved[0]);
      back = saved[1] === 'back';
      sessionStorage.removeItem(ARRIVE_KEY);
    } catch (e) { /* private mode */ }
    let arrived = left > 0 && Date.now() - left <= ARRIVE_MS;

    // The browser's own back and forward buttons leave no click behind.
    const nav = window.navigation && navigation.activation;
    if (nav && nav.navigationType === 'traverse' && nav.from) {
      arrived = true;
      back = nav.entry.index < nav.from.index;
    }
    if (!on || !arrived) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (createContext()) play('arrive', { back: back });
  }
  // Going back usually restores the page from the back/forward cache, where
  // no script runs again, so the arrival is played from here too. A moment
  // later, once navigation.activation is about this visit.
  window.addEventListener('pageshow', function (e) { if (e.persisted) setTimeout(playArrival); });

  /* ---- Open and close ----
     Follows the state rather than the click, so every way of closing sounds:
     the button, Escape, a tap outside, a drag. */

  function watchLightbox() {
    let open = false;
    new MutationObserver(function () {
      const nowOpen = document.body.classList.contains('glightbox-open');
      if (nowOpen === open) return;
      open = nowOpen;
      if (!open) return;
      play('open');

      // The body class goes only after the closing animation; the modal is
      // marked as the closing starts.
      const modal = document.querySelector('.glightbox-container');
      if (!modal) return;
      const closing = new MutationObserver(function () {
        if (!modal.classList.contains('glightbox-closing')) return;
        closing.disconnect();
        play('close');
      });
      closing.observe(modal, { attributes: true, attributeFilter: ['class'] });
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  function watchMobileNav() {
    const btn = document.querySelector('.mobile-nav-toggle');
    if (!btn) return;
    new MutationObserver(function () {
      play(btn.getAttribute('aria-expanded') === 'true' ? 'open' : 'close', { el: btn });
    }).observe(btn, { attributes: true, attributeFilter: ['aria-expanded'] });
  }

  /* Carousels: follows the slide itself, so the arrows, a swipe, a drag and a
     pagination dot all sound. Each slide has its own step of the scale, wrapping
     at the octave; a dot that jumps several slides plays only where it lands. */
  function watchCarousels() {
    document.querySelectorAll('.custom-carousel-nav').forEach(function (el) {
      const swiper = el.swiper;
      if (!swiper) return;
      let last = swiper.realIndex;
      swiper.on('realIndexChange', function () {
        const now = swiper.realIndex;
        const count = swiper.slides.filter(function (s) {
          return !s.classList.contains('swiper-slide-duplicate');
        }).length || 1;
        // Shorter way round, so the loop's wrap from last to first counts as next.
        const ahead = (now - last + count) % count;
        last = now;
        play('slide', {
          pan: 0,   // the sound places itself; see slide above
          at: count > 1 ? 0.9 * (2 * now / (count - 1) - 1) : 0,
          note: now % 7,
          dir: ahead <= count / 2 ? 1 : -1
        });
      });
    });
  }

  /* Theme: capture phase, so the mode is read before main.js switches it. */
  document.addEventListener('click', function (e) {
    const btn = e.target.closest && e.target.closest('#theme-toggle, #floating-theme-toggle');
    if (!btn) return;
    play('theme', { el: btn, to: document.documentElement.classList.contains('light-mode') ? 'dark' : 'light' });
  }, true);

  /* Scroll to top: the rise as it is pressed, the landing once the page is
     there. Gives up after 4 s, in case the visitor scrolls away mid-way. */
  document.addEventListener('click', function (e) {
    const btn = e.target.closest && e.target.closest('.scroll-top');
    if (!btn) return;
    play('lift', { el: btn });
    const started = performance.now();
    (function watch() {
      if (window.scrollY <= 1) return play('land', { el: btn });
      if (performance.now() - started < 4000) requestAnimationFrame(watch);
    })();
  }, true);

  watchLightbox();
  // On load, because Lucide swaps the hamburger's <i> for an <svg> after this
  // runs, and main.js builds the carousels on load (its listener comes first).
  window.addEventListener('load', watchMobileNav);
  window.addEventListener('load', watchCarousels);

  syncToggles();
  addNote();
  playArrival();

  window.uiSound = {
    play: play,
    isOn: function () { return on; },
    toggle: toggle,
    get: function (key) { return settings[key]; },
    set: set,
    defaults: DEFAULTS
  };
})();
