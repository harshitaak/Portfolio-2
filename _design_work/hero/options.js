lucide.createIcons();
const words = [...document.querySelectorAll('[data-cover]')].map((c) => c.dataset.cover);
const covers = [...document.querySelectorAll('[data-cover]')];
let at = 0;
function show(before) {
  document.querySelectorAll('[data-word]').forEach((w) => { w.textContent = words[at]; });
  covers.forEach((c, i) => {
    const place = (i - at + covers.length) % covers.length;
    c.className = i === before ? 'out' : place < 3 ? 'at' + place : '';
  });
}
show();
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(() => { const before = at; at = (at + 1) % words.length; show(before); }, 2600);

const buttons = [...document.querySelectorAll('[data-go]')];
buttons.forEach((b) => b.addEventListener('click', () => document.getElementById(b.dataset.go).scrollIntoView({ behavior: 'smooth' })));
const seen = new IntersectionObserver((list) => list.forEach((e) => {
  if (e.isIntersecting) buttons.forEach((b) => b.classList.toggle('on', b.dataset.go === e.target.id));
}), { rootMargin: '-50% 0px -50% 0px' });
document.querySelectorAll('.hero').forEach((h) => seen.observe(h));
document.querySelector('[data-theme]').addEventListener('click', () => document.documentElement.classList.toggle('light-mode'));

const size = document.querySelector('[data-size]');
new ResizeObserver(([e]) => { size.textContent = Math.round(e.contentRect.width) + ' × ' + Math.round(e.contentRect.height); }).observe(size.parentElement);
