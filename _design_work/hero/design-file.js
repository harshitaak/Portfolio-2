lucide.createIcons();
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const photo = document.querySelector('.photo');
const pick = document.querySelector('.pick');
const [name, size] = [pick.querySelector('em'), pick.querySelector('strong')];
const rows = [...document.querySelectorAll('[data-part]')];

// Choosing a skill moves the selection to the part of the photo it stands for
function select(row) {
  const [left, top, right, bottom] = row.dataset.part.split(' ').map(Number);
  Object.assign(pick.style, { left: left + '%', top: top + '%', right: 100 - right + '%', bottom: 100 - bottom + '%' });
  name.textContent = row.textContent;
  rows.forEach((r) => r.setAttribute('aria-pressed', r === row));
}
setTimeout(() => select(rows[0]), calm ? 0 : 500);

// It goes through them by itself until someone takes over
let at = 0;
const tour = calm ? 0 : setInterval(() => select(rows[at = (at + 1) % rows.length]), 2600);
const takeOver = () => clearInterval(tour);
rows.forEach((row) => {
  const use = () => { takeOver(); select(row); };
  row.addEventListener('click', use);
  row.addEventListener('focus', use);
  row.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') use(); });
});

// The tag always shows the real size, also halfway through a move or a stretch
gsap.ticker.add(() => {
  const box = pick.getBoundingClientRect();
  const text = Math.round(box.width) + ' × ' + Math.round(box.height);
  if (size.textContent !== text) size.textContent = text;
});

// Any corner stretches the photo; let go and it springs back
const stretch = { k: 1 };
const draw = () => photo.style.setProperty('--k', stretch.k);
pick.querySelectorAll('s').forEach((corner) => {
  let from = 0;
  const reach = (e) => {
    const box = photo.getBoundingClientRect(); // its middle stays put while it stretches
    return Math.hypot(e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height / 2);
  };
  corner.addEventListener('pointerdown', (e) => {
    takeOver();
    e.preventDefault();
    corner.setPointerCapture(e.pointerId);
    gsap.killTweensOf(stretch);
    from = Math.max(reach(e), 24) / stretch.k;
  });
  corner.addEventListener('pointermove', (e) => {
    if (!from) return;
    stretch.k = gsap.utils.clamp(0.6, 1.35, reach(e) / from);
    draw();
  });
  const drop = () => {
    if (!from) return;
    from = 0;
    gsap.to(stretch, { k: 1, duration: calm ? 0 : 0.9, ease: 'elastic.out(1, 0.45)', onUpdate: draw });
  };
  corner.addEventListener('pointerup', drop);
  corner.addEventListener('pointercancel', drop);
});

const words = ['Apps', 'Data Platform', 'Furniture', 'Speculative Design', 'Branding', 'Cycles'];
let w = 0;
if (!calm) setInterval(() => { document.querySelector('[data-word]').textContent = words[w = (w + 1) % words.length]; }, 2600);
document.querySelector('.theme').addEventListener('click', () => document.documentElement.classList.toggle('light-mode'));
