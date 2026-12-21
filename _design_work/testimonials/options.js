/* Testimonial card studies. The quotes are read from the home page, so they
   always match it. Each effect builds its stage and returns focus(i). */
const HOLD = 4.5; // seconds each quote keeps the focus, as on the home page
const QUICK = { duration: 0.4, ease: 'power2.inOut', overwrite: true };
const phone = matchMedia('(max-width: 767px)').matches;

const effects = {
  /* 1. The key phrase alone, swapped for the whole quote in the same spot. */
  key(stage, cards) {
    stage.append(...cards);
    const quotes = cards.map((card) => card.querySelector('.voice__quote'));
    const keys = quotes.map((quote) => {
      const key = document.createElement('p');
      key.className = 'voice__quote key';
      key.setAttribute('aria-hidden', 'true'); // the full quote is what gets read out
      key.append(quote.querySelector('em').cloneNode(true));
      const swap = document.createElement('div');
      swap.className = 'swap';
      quote.replaceWith(swap);
      swap.append(quote, key);
      return key;
    });
    return (i) => cards.forEach((card, n) => {
      const on = n === i;
      card.classList.toggle('is-focused', on);
      gsap.to(card, { scale: on ? 1.03 : 1, ...QUICK });
      gsap.to(quotes[n], { opacity: on ? 1 : 0, ...QUICK, duration: on ? 0.3 : 0.15, delay: on ? 0.12 : 0 });
      gsap.to(keys[n], { opacity: on ? 0 : 1, ...QUICK, duration: on ? 0.15 : 0.3, delay: on ? 0 : 0.12 });
    });
  },

  /* 2. Widths trade places on a desktop, heights on a phone. */
  open(stage, cards) {
    stage.append(...cards);
    const quotes = cards.map((card) => card.querySelector('.voice__quote'));
    const names = cards.map((card) => card.querySelector('.voice__by > :not(img)'));
    if (phone) {
      stage.style.flexDirection = 'column';
      return (i) => cards.forEach((card, n) => {
        const on = n === i;
        card.classList.toggle('is-focused', on);
        gsap.to(quotes[n], { height: on ? 'auto' : 0, opacity: on ? 1 : 0, marginTop: on ? '' : 0, ...QUICK });
      });
    }
    const CLOSED = 48 + 40; // the face and the card's padding
    let open;
    function measure() {
      open = stage.clientWidth - (CLOSED + 16) * (cards.length - 1);
      quotes.forEach((quote) => { quote.style.width = Math.min(open - 40, 560) + 'px'; }); // fixed, so the text never re-wraps
    }
    measure();
    let current = 0;
    const focus = (i) => {
      current = i;
      cards.forEach((card, n) => {
        const on = n === i;
        card.classList.toggle('is-focused', on);
        gsap.to(card, { width: on ? open : CLOSED, ...QUICK, duration: 0.5 });
        gsap.to([names[n], quotes[n]], { opacity: on ? 1 : 0, ...QUICK, duration: on ? 0.35 : 0.15, delay: on ? 0.2 : 0 });
      });
    };
    addEventListener('resize', () => { measure(); focus(current); });
    return focus;
  },

  /* 3. */
  faces(stage, cards) {
    const row = document.createElement('div');
    row.className = 'faces';
    const faces = cards.map((card) => {
      const img = card.querySelector('.voice__img');
      row.append(img);
      return img;
    });
    const pile = document.createElement('div');
    pile.className = 'pile';
    pile.append(...cards);
    stage.append(row, pile);
    gsap.set(cards, { autoAlpha: 0 });
    let last = -1;
    const focus = (i) => {
      const from = i > last ? 16 : -16; // comes in from the side of its face
      last = i;
      faces.forEach((face, n) => gsap.to(face, { scale: n === i ? 1.15 : 0.85, opacity: n === i ? 1 : 0.4, ...QUICK }));
      cards.forEach((card, n) => {
        card.classList.toggle('is-focused', n === i);
        if (n === i) gsap.fromTo(card, { x: from }, { x: 0, autoAlpha: 1, ...QUICK, delay: 0.1 });
        else gsap.to(card, { autoAlpha: 0, ...QUICK, duration: 0.2 });
      });
    };
    focus.targets = faces;
    return focus;
  },

  /* 4. The front card slips down and away, and the rest step forward. */
  stack(stage, cards) {
    const pile = document.createElement('div');
    pile.className = 'pile';
    pile.append(...cards);
    stage.append(pile);
    const place = (depth) => ({ y: -depth * 18, scale: 1 - depth * 0.06, opacity: 1 - depth * 0.25 });
    let first = true;
    const focus = (i) => {
      cards.forEach((card, n) => {
        const depth = (n - i + cards.length) % cards.length;
        card.classList.toggle('is-focused', depth === 0);
        const words = card.querySelectorAll('.voice__by, .voice__quote');
        gsap.to(words, { opacity: depth ? 0 : 1, ...QUICK });
        if (!first && depth === cards.length - 1) {
          gsap.timeline({ defaults: { overwrite: true } })
            .to(card, { y: 40, opacity: 0, duration: 0.25, ease: 'power2.in' })
            .set(card, { zIndex: 0, ...place(depth), opacity: 0 })
            .to(card, { opacity: place(depth).opacity, duration: 0.25, overwrite: false });
        } else {
          gsap.set(card, { zIndex: cards.length - depth });
          gsap.to(card, { transformOrigin: '50% 0%', ...place(depth), ...QUICK, delay: first ? 0 : 0.12 });
        }
      });
      first = false;
    };
    focus.targets = [];
    return focus;
  },

  /* 5. All in CSS, off .is-focused. */
  lines(stage, cards) {
    stage.append(...cards);
    cards.forEach((card) => {
      const quote = card.querySelector('.voice__quote');
      const line = document.createElement('span');
      line.className = 'line';
      line.append(...quote.childNodes);
      quote.append(line);
    });
    return (i) => cards.forEach((card, n) => {
      card.classList.toggle('is-focused', n === i);
      gsap.to(card, { scale: n === i ? 1.03 : 1, ...QUICK });
    });
  }
};

// Moves on by itself; the pointer picks a card and holds it
function run(stage, cards, focus) {
  let current = 0;
  const show = (i) => { if (i !== current) { current = i; focus(i); } };
  focus(0);
  const next = gsap.delayedCall(HOLD, () => { show((current + 1) % cards.length); next.restart(true); }).pause();
  (focus.targets || cards).forEach((target, i) => target.addEventListener('pointerenter', () => show(i)));
  stage.addEventListener('pointerenter', () => next.pause());
  stage.addEventListener('pointerleave', () => next.restart(true));
  new IntersectionObserver(([entry]) => (entry.isIntersecting ? next.restart(true) : next.pause()), { threshold: 0.5 }).observe(stage);
}

(async () => {
  const home = new DOMParser().parseFromString(await (await fetch('index.html')).text(), 'text/html');
  const figures = [...home.querySelectorAll('.voice')];
  await document.fonts.ready;
  document.querySelectorAll('.stage').forEach((stage) => {
    const cards = figures.map((figure) => document.importNode(figure, true));
    run(stage, cards, effects[stage.dataset.fx](stage, cards));
  });
  lucide.createIcons();
})();

document.getElementById('theme').addEventListener('click', () => {
  document.documentElement.classList.toggle('light-mode');
});
