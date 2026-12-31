document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => scrollTo({ top: document.getElementById(b.dataset.go).offsetTop, behavior: 'instant' })));
document.querySelector('[data-theme]').addEventListener('click', () => document.documentElement.classList.toggle('light-mode'));

// Each hero makes one entrance when it is first seen. Without GSAP everything is simply there.
if (window.gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const enter = {
    last: (q) => gsap.timeline()
      .from(q('.bar'), { scaleX: 0, duration: 1.1, ease: 'power3.out', stagger: 0.09 })
      .from(q('.when'), { opacity: 0, duration: 0.4, stagger: 0.09 }, 0.6),
    hands: (q) => gsap.from(q('.pair img'), { clipPath: 'inset(100% 0% 0% 0% round 16px)', duration: 1, ease: 'power3.inOut', stagger: 0.25 }),
    plain: (q) => gsap.from(q('dl > div'), { y: 20, opacity: 0, duration: 0.7, ease: 'power3.out', stagger: 0.12, delay: 0.3 }),
  };
  const seen = new IntersectionObserver((all) => all.forEach((e) => {
    if (!e.isIntersecting) return;
    seen.unobserve(e.target);
    const q = gsap.utils.selector(e.target);
    gsap.from(q('h1'), { y: 32, opacity: 0, duration: 0.8, ease: 'power3.out' });
    enter[e.target.id](q);
  }), { threshold: 0.3 });
  document.querySelectorAll('.view').forEach((v) => seen.observe(v));
}
