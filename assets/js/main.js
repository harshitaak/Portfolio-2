/*==============================================================
  TABLE OF CONTENTS — Ctrl+F the entry name to jump to it
  Entries are listed in file order, top to bottom.
================================================================

  reportThemeModeToGA .............. mirror the active theme into GA user properties

  MAIN IIFE ("use strict")
    toggleScrolled ................. .scrolled on <body> once past the fold
    Mobile nav toggle .............. GSAP open/close + icon morph, scroll-position restore
    Hide mobile nav ................ nav links close the mobile menu (egg excluded)
    initNavPill .................... sliding pill behind the desktop nav items
    Scroll top button
    Floating back button
    Floating theme toggle button
    aosInit ........................ Animate-On-Scroll
    Hero rotating word ............. letter cascade (GSAP), optional per-item links
    initGLightbox .................. lightbox, re-inits on popstate
    Init isotope layout and filters  portfolio grid
    custom-carousel-nav ............ swiper with real prev/next buttons

  TOP-LEVEL (each wires up its own DOMContentLoaded / load)
    Theme toggle ................... .light-mode + localStorage (early init in theme-init.js)
    Draw plugin .................... optional paid DrawSVGPlugin, registered only if present
    svgVariants .................... shared underline paths, indexed by attribute
    initDrawRandomUnderline ........ [draw-line] hover underlines
    initHeadlineDrawLines .......... stamps a variant into .headline-draw__line
    syncHeadlineDrawTitleGroupLineWidths  match SVG width to the rendered heading
    initHeroHeadline ............... SplitText word reveal on the index hero h1
    initVoices ..................... testimonial cards: a soft focus moves between them
    initJourney .................... About: the year that counts with the scroll
    initHobbies .................... About: each hobby icon acts out its hobby
    initPlayScale .................. About: the play button moves with the scale it plays
    initDiagramTrigger ............. plays each .diagram-build once on view
    initDiagramImages .............. loads the pictures inside a diagram as it comes near
    initBasicCustomCursor .......... GSAP quickTo cursor follower
    lenis .......................... smooth scroll, skipped for reduced motion
    initScrollPill ................. scroll bar that grows and glows as the pointer nears
    initLiquidDot .................. the blue cursor stretches and melts into blue shapes
    Slides easter egg .............. seven clicks on Philosophy reveal Slides
    Analytics events ............... contact clicks, portfolio cards/filters, case-study scroll depth

================================================================*/

function reportThemeModeToGA(theme) {
  if (typeof window.gtag !== 'function') return;
  window.gtag('set', 'user_properties', {
    theme_mode: theme
  });
}

(function() {
  "use strict";

  /**
   * Apply .scrolled class to the body as the page is scrolled down
   */
  function toggleScrolled() {
    const selectBody = document.querySelector('body');
    const selectHeader = document.querySelector('#header');
    if (!selectHeader) return;
    if (!selectHeader.classList.contains('scroll-up-sticky') && !selectHeader.classList.contains('sticky-top') && !selectHeader.classList.contains('fixed-top')) return;
    window.scrollY > 100 ? selectBody.classList.add('scrolled') : selectBody.classList.remove('scrolled');
  }

  document.addEventListener('scroll', toggleScrolled);
  window.addEventListener('load', toggleScrolled);


  /**
   * Mobile nav toggle
   */
  let mobileNavScrollY = 0;
  let mobileNavOpen = false;
  let mobileNavTl = null;

  // A body-level tint behind the menu card (see .mobile-nav-backdrop in
  // main.css), so it also covers the floating buttons, which sit outside
  // the header.
  const mobileNavBackdrop = document.createElement('div');
  mobileNavBackdrop.className = 'mobile-nav-backdrop';
  mobileNavBackdrop.setAttribute('aria-hidden', 'true');
  document.body.appendChild(mobileNavBackdrop);

  // GSAP takes a function as an ease, so the menu can move on the same
  // cubic-bezier tokens as the CSS (--ease-smooth etc. in main.css) without
  // the CustomEase plugin. x(t) is monotonic for these curves, so bisection
  // finds t for a given progress.
  function cssEase(name, fallback) {
    let m = getComputedStyle(document.documentElement).getPropertyValue(name).match(/cubic-bezier\(([^)]+)\)/);
    if (!m) return fallback;
    let [x1, y1, x2, y2] = m[1].split(',').map(parseFloat);
    let bez = (a, b, t) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
    return function(x) {
      if (x <= 0 || x >= 1) return x;
      let lo = 0, hi = 1, t = x;
      for (let i = 0; i < 20; i++) {
        let dx = bez(x1, x2, t) - x;
        if (Math.abs(dx) < 1e-5) break;
        if (dx > 0) hi = t; else lo = t;
        t = (lo + hi) / 2;
      }
      return bez(y1, y2, t);
    };
  }
  const easeSmooth = cssEase('--ease-smooth', 'power2.inOut');
  const easeSnap = cssEase('--ease-snap', 'expo.out');

  // Open: the tint fades in, the bottom sheet slides up, the links fade in one
  // after another, and the Lucide "menu" lines fold into an X. Close is its own
  // tween rather than the open one reversed — a reversed ease-out idles before
  // it moves, which read as a delay. Both tween .to() from wherever things are,
  // so a toggle mid-animation (or after a drag) carries on without a jump.
  // Links only fade (no y): the sheet scrolls (overflow-y: auto), and a link
  // moving inside it could flash a scroll bar.
  function playMobileNavOpen(toggle, fresh) {
    let lines = toggle.querySelectorAll('path, line');
    if (fresh) {
      gsap.set(mobileNavBackdrop, { opacity: 0 });
      gsap.set('#navmenu > ul', { yPercent: 100 });
      gsap.set('#navmenu > ul > li', { opacity: 0 });
    }
    let tl = gsap.timeline()
      .to(mobileNavBackdrop, { opacity: 1, duration: 0.35, ease: easeSmooth }, 0)
      .to('#navmenu > ul', { yPercent: 0, y: 0, duration: 0.55, ease: easeSnap }, 0)
      .to('#navmenu > ul > li', { opacity: 1, duration: 0.4, ease: easeSmooth, stagger: 0.05 }, 0.12);

    if (lines.length === 3) {
      tl.to(lines[0], { y: 7, duration: 0.2, ease: easeSmooth }, 0)
        .to(lines[2], { y: -7, duration: 0.2, ease: easeSmooth }, 0)
        .to(lines[1], { scaleX: 0, opacity: 0, transformOrigin: '50% 50%', duration: 0.2, ease: easeSmooth }, 0)
        .to(lines[0], { rotation: 45, transformOrigin: '50% 50%', duration: 0.4, ease: easeSmooth }, 0.18)
        .to(lines[2], { rotation: -45, transformOrigin: '50% 50%', duration: 0.4, ease: easeSmooth }, 0.18);
    }
    return tl;
  }

  // The sheet leaves by yPercent only, so one already dragged down (a GSAP y)
  // keeps going from where the finger let go.
  function playMobileNavClose(toggle, onDone) {
    let lines = toggle.querySelectorAll('path, line');
    let tl = gsap.timeline({
      onComplete: function() {
        finishMobileNavClose();
        if (onDone) onDone();
      }
    })
      .to(mobileNavBackdrop, { opacity: 0, duration: 0.35, ease: easeSmooth }, 0)
      .to('#navmenu > ul', { yPercent: 100, duration: 0.35, ease: easeSmooth }, 0);

    if (lines.length === 3) {
      tl.to([lines[0], lines[2]], { rotation: 0, duration: 0.2, ease: easeSmooth }, 0)
        .to([lines[0], lines[2]], { y: 0, duration: 0.15, ease: easeSmooth }, 0.15)
        .to(lines[1], { scaleX: 1, opacity: 1, duration: 0.15, ease: easeSmooth }, 0.15);
    }
    return tl;
  }

  function finishMobileNavClose() {
    if (mobileNavOpen) return; // re-opened mid-close
    const body = document.querySelector('body');
    if (mobileNavTl) {
      mobileNavTl.kill();
      mobileNavTl = null;
      gsap.set([mobileNavBackdrop, '#navmenu > ul', '#navmenu > ul > li', '.mobile-nav-toggle path, .mobile-nav-toggle line'], { clearProps: 'all' });
    }
    body.style.top = '';
    body.classList.remove('mobile-nav-active');
    requestAnimationFrame(function () {
      window.scrollTo(0, mobileNavScrollY);
    });
  }

  // onClosed runs once the sheet has fully left (used to navigate after it).
  function mobileNavToogle(onClosed) {
    const mobileNavToggleBtn = document.querySelector('.mobile-nav-toggle');
    if (!mobileNavToggleBtn) return;

    const body = document.querySelector('body');
    const opening = !mobileNavOpen;
    const hasGsap = typeof gsap !== 'undefined';
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    mobileNavOpen = opening;

    mobileNavToggleBtn.classList.toggle('menu', !opening);
    mobileNavToggleBtn.classList.toggle('close', opening);
    mobileNavToggleBtn.setAttribute('aria-label', opening ? 'Close menu' : 'Open menu');
    mobileNavToggleBtn.setAttribute('aria-expanded', String(opening));

    if (opening) {
      // Not yet closed from a previous open? Then the page is still pinned.
      const fresh = !body.classList.contains('mobile-nav-active');
      if (fresh) {
        mobileNavScrollY = window.scrollY;
        body.style.top = '-' + mobileNavScrollY + 'px';
        body.classList.add('mobile-nav-active');
      }
      if (hasGsap) {
        if (mobileNavTl) mobileNavTl.kill();
        mobileNavTl = playMobileNavOpen(mobileNavToggleBtn, fresh);
        // Reduced motion: jump straight to the open state (X icon included)
        if (reduced) mobileNavTl.progress(1);
      }
    } else if (hasGsap && mobileNavTl && !reduced) {
      mobileNavTl.kill();
      mobileNavTl = playMobileNavClose(mobileNavToggleBtn, onClosed);
    } else {
      finishMobileNavClose();
      if (onClosed) onClosed();
    }
  }
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && mobileNavOpen) mobileNavToogle();
  });
  document.addEventListener('click', function(e) {
    if (!e.target.closest('.mobile-nav-toggle')) return;
    mobileNavToogle();
  });

  /**
   * Close the mobile nav on a click outside the menu panel.
   *
   * The open overlay is .navmenu stretched over the viewport, with the links
   * in its > ul; everything between the two is backdrop, so a tap there reads
   * as "dismiss". Clicks on .mobile-nav-toggle are left alone — the listener
   * above already toggles those, and closing here too would cancel it out.
   */
  document.addEventListener('click', function (e) {
    if (!mobileNavOpen) return;
    if (e.target.closest('.mobile-nav-toggle')) return;
    if (e.target.closest('#navmenu > ul')) return;
    mobileNavToogle();
  });

  /**
   * Drag the bottom sheet down to dismiss it.
   *
   * Plain pointer events rather than GSAP's Draggable, which would need a
   * script tag on every page. The drag offset is a GSAP `y` on top of the
   * timeline's yPercent; finishMobileNavClose clears it with the rest.
   */
  function initMobileNavDrag() {
    const sheet = document.querySelector('#navmenu > ul');
    if (!sheet || typeof gsap === 'undefined') return;

    const THRESHOLD = 6;      // px before a press counts as a drag, so taps stay taps
    const DISMISS_RATIO = 0.3; // of the sheet's height
    const FLICK_SPEED = 0.4;   // px/ms downward...
    const FLICK_MIN = 20;      // ...over at least this many px
    let pointerId = null;
    let startY = 0, lastY = 0, lastT = 0, speed = 0, dy = 0;
    let dragging = false;
    let swallowClick = false;

    function reduced() {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    sheet.addEventListener('pointerdown', function(e) {
      if (!mobileNavOpen || pointerId !== null) return;
      swallowClick = false;
      if (mobileNavTl && mobileNavTl.progress() < 1) mobileNavTl.progress(1);
      pointerId = e.pointerId;
      startY = lastY = e.clientY;
      lastT = e.timeStamp;
      speed = dy = 0;
      dragging = false;
    });

    sheet.addEventListener('pointermove', function(e) {
      if (e.pointerId !== pointerId) return;
      if (!dragging) {
        if (Math.abs(e.clientY - startY) < THRESHOLD) return;
        dragging = true;
        sheet.setPointerCapture(pointerId);
      }
      dy = Math.max(0, e.clientY - startY);
      let dt = e.timeStamp - lastT;
      if (dt > 0) speed = (e.clientY - lastY) / dt;
      lastY = e.clientY;
      lastT = e.timeStamp;
      gsap.set(sheet, { y: dy });
      gsap.set(mobileNavBackdrop, { opacity: 1 - dy / sheet.offsetHeight });
    });

    function release(e) {
      if (e.pointerId !== pointerId) return;
      pointerId = null;
      if (!dragging) return;
      dragging = false;
      // The click that follows a drag isn't a tap. On touch it can arrive a
      // beat later, so the flag holds until the next press or 400ms.
      swallowClick = true;
      setTimeout(function() { swallowClick = false; }, 400);

      let height = sheet.offsetHeight;
      let instant = reduced();
      if (dy > height * DISMISS_RATIO || (speed > FLICK_SPEED && dy > FLICK_MIN)) {
        // The close tween carries the sheet out from its dragged position.
        mobileNavToogle();
      } else if (instant) {
        gsap.set(sheet, { y: 0 });
        gsap.set(mobileNavBackdrop, { opacity: 1 });
      } else {
        gsap.to(sheet, { y: 0, duration: 0.35, ease: 'power3.out' });
        gsap.to(mobileNavBackdrop, { opacity: 1, duration: 0.35, ease: 'power3.out' });
      }
    }
    sheet.addEventListener('pointerup', release);
    sheet.addEventListener('pointercancel', release);

    // Capture phase, so a drag that starts on a link neither opens it nor
    // reaches the outside-click handler.
    sheet.addEventListener('click', function(e) {
      if (!swallowClick) return;
      e.preventDefault();
      e.stopPropagation();
    }, true);
  }
  initMobileNavDrag();

  /**
   * Hide mobile nav on same-page/hash links
   *
   * .js-deck-egg is excluded: it needs seven clicks to do anything, and
   * closing the menu on the first one would make it unreachable on mobile.
   * Excluding it here rather than stopping propagation from the egg's own
   * handler keeps this independent of listener registration order.
   *
   * A plain click to another page waits for the sheet to slide away before
   * navigating. Otherwise the header's view-transition snapshot (animation:
   * none) freezes the open sheet until the new page swaps it out of existence.
   */
  document.querySelectorAll('#navmenu a:not(.js-deck-egg)').forEach(link => {
    link.addEventListener('click', (e) => {
      if (!mobileNavOpen) return;
      const plain = e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && link.target !== '_blank';
      const samePage = link.pathname === location.pathname && link.hash;
      if (plain && !samePage) {
        e.preventDefault();
        mobileNavToogle(() => { location.href = link.href; });
      } else {
        mobileNavToogle();
      }
    });
  });

  /**
   * Sliding surface behind the desktop nav items.
   * One shadowed pill glides to whichever item is hovered or focused, and
   * returns to the current page's .active item (or hides) when the nav is left.
   */
  function initNavPill() {
    const list = document.querySelector('#navmenu > ul');
    if (!list) return;

    const desktop = window.matchMedia('(min-width: 768px)');

    // Idempotent: a re-run must not stack pills.
    list.querySelectorAll(':scope > .nav-pill').forEach(el => el.remove());

    const pill = document.createElement('span');
    pill.className = 'nav-pill no-anim';
    pill.setAttribute('aria-hidden', 'true');
    list.prepend(pill);

    function isTrackable(li) {
      if (!li || li.parentElement !== list) return false;
      if (li.offsetParent === null) return false; // hidden, e.g. the d-md-none theme toggle
      const link = li.querySelector('a');
      return !!link && !link.classList.contains('nav-disabled');
    }

    function restingItem() {
      const active = list.querySelector(':scope > li > a.active');
      const li = active ? active.closest('li') : null;
      return isTrackable(li) ? li : null;
    }

    function place(li) {
      pill.style.setProperty('--nav-x', li.offsetLeft + 'px');
      pill.style.setProperty('--nav-w', li.offsetWidth + 'px');
    }

    // Stretch the surface along its direction of travel, then let it settle.
    let travelTimer = 0;
    function flagTravel() {
      pill.classList.add('is-travelling');
      clearTimeout(travelTimer);
      travelTimer = setTimeout(function() {
        pill.classList.remove('is-travelling');
      }, 170);
    }

    let currentLi = null;

    function moveTo(li) {
      if (li === currentLi) return; // pointerover re-fires on every child element
      currentLi = li;

      if (!li) {
        pill.classList.remove('is-visible');
        return;
      }
      if (pill.classList.contains('is-visible')) {
        place(li); // already on screen: glide across
        flagTravel();
        return;
      }
      // Appearing from nothing: land on the item first, then fade in, so the
      // pill never slides in from the left edge of the nav.
      pill.classList.add('no-anim');
      place(li);
      void pill.offsetWidth; // flush the jump before transitions resume
      pill.classList.remove('no-anim');
      pill.classList.add('is-visible');
    }

    // Re-anchor without animating: initial paint, resize, font swap.
    function settle() {
      const li = restingItem();
      currentLi = li;
      pill.classList.add('no-anim');
      pill.classList.remove('is-travelling');
      if (li) {
        place(li);
        pill.classList.add('is-visible');
      } else {
        pill.classList.remove('is-visible');
      }
      void pill.offsetWidth;
      pill.classList.remove('no-anim');
    }

    list.addEventListener('pointerover', function(e) {
      if (!desktop.matches) return;
      const li = e.target.closest('li');
      if (isTrackable(li)) moveTo(li);
    });

    list.addEventListener('focusin', function(e) {
      if (!desktop.matches) return;
      const li = e.target.closest('li');
      if (isTrackable(li)) moveTo(li);
    });

    list.addEventListener('pointerleave', function() {
      if (!desktop.matches) return;
      moveTo(restingItem());
    });

    list.addEventListener('focusout', function(e) {
      if (!desktop.matches) return;
      if (list.contains(e.relatedTarget)) return; // focus is still inside the nav
      moveTo(restingItem());
    });

    settle();

    if (typeof ResizeObserver === 'function') {
      let firstObservation = true;
      new ResizeObserver(function() {
        if (firstObservation) {
          firstObservation = false;
          return;
        }
        settle();
      }).observe(list);
    } else {
      window.addEventListener('resize', settle);
    }

    // Satoshi loads async; nav item widths shift once it lands.
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(settle);
    }

    desktop.addEventListener('change', settle);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initNavPill);
  } else {
    initNavPill();
  }



  /**
   * Scroll top button
   */
  let scrollTop = document.querySelector('.scroll-top');

  function toggleScrollTop() {
    if (scrollTop) {
      window.scrollY > 100 ? scrollTop.classList.add('active') : scrollTop.classList.remove('active');
    }
  }
  if (scrollTop) {
    scrollTop.addEventListener('click', (e) => {
      e.preventDefault();
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    });
  }

  window.addEventListener('load', toggleScrollTop);
  document.addEventListener('scroll', toggleScrollTop);

  /**
   * Floating back button
   */
  let floatingBackButton = document.querySelector('#floating-back-button');

  function toggleFloatingBackButton() {
    if (floatingBackButton) {
      // Show floating back button when user has scrolled down
      const hasScrolled = window.scrollY > 100;
      
      if (hasScrolled) {
        floatingBackButton.classList.add('active');
      } else {
        floatingBackButton.classList.remove('active');
      }
    }
  }

  // Add click listener to floating back button
  if (floatingBackButton) {
    floatingBackButton.addEventListener('click', (e) => {
      e.preventDefault();
      // Go back in browser history
      window.history.back();
    });
  }

  window.addEventListener('load', toggleFloatingBackButton);
  document.addEventListener('scroll', toggleFloatingBackButton);

  /**
   * Floating theme toggle button
   */
  let floatingThemeToggle = document.querySelector('#floating-theme-toggle');

  function toggleFloatingThemeToggle() {
    if (floatingThemeToggle) {
      // Show floating toggle when user has scrolled down (navbar is now part of scrollable area)
      const hasScrolled = window.scrollY > 100;
      
      if (hasScrolled) {
        floatingThemeToggle.classList.add('active');
      } else {
        floatingThemeToggle.classList.remove('active');
      }
    }
  }

  // Add click listener to floating theme toggle
  if (floatingThemeToggle) {
    floatingThemeToggle.addEventListener('click', (e) => {
      e.preventDefault();
      const root = document.documentElement;
      const body = document.body;
      const currentTheme = root.classList.contains('light-mode') ? 'light' : 'dark';
      const newTheme = currentTheme === 'light' ? 'dark' : 'light';

      if (newTheme === 'light') {
        root.classList.add('light-mode');
        body.classList.add('light-mode');
      } else {
        root.classList.remove('light-mode');
        body.classList.remove('light-mode');
      }

      localStorage.setItem('theme-preference', newTheme);
      reportThemeModeToGA(newTheme);

      floatingThemeToggle.setAttribute('aria-label', `Switch to ${newTheme === 'light' ? 'dark' : 'light'} mode`);

      const navThemeToggle = document.getElementById('theme-toggle');
      if (navThemeToggle) {
        navThemeToggle.setAttribute('aria-label', `Switch to ${newTheme === 'light' ? 'dark' : 'light'} mode`);
      }
    });
  }

  window.addEventListener('load', toggleFloatingThemeToggle);
  document.addEventListener('scroll', toggleFloatingThemeToggle);

  /**
   * Animation on scroll function and init
   */
  function aosInit() {
    // Pages with no [data-aos] markup do not ship aos.js, so guard the global
    // the way initGLightbox does — an unguarded call would halt the rest of main.js.
    if (typeof AOS === 'undefined') return;

    AOS.init({
      duration: 600,
      easing: 'ease-in-out',
      once: true,
      mirror: false
    });
  }
  window.addEventListener('load', aosInit);

  /**
   * Navbar and footer intro — both fire on the same tick as the hero stagger.
   * They are the last beat of the ladder, not the first: the class swaps in a
   * longer-delayed animation that lands 1s after the final floating card. The
   * footer mirrors the header, rising from below as the header drops from
   * above. Timings, the hidden state and the reduced-motion / no-JS fallbacks
   * all live in main.css.
   */
  window.addEventListener('load', function () {
    // On a slow load the JS-free fallback animation may already have played
    // out. Restarting the clock then would yank a settled bar back off screen
    // and re-slide it, so leave it where it is.
    const settled = (el, name) =>
      typeof el.getAnimations === 'function' &&
      el.getAnimations().some(
        (a) => a.animationName === name && a.playState === 'finished'
      );

    const header = document.getElementById('header');
    if (header && !settled(header, 'nav-slide-down')) {
      header.classList.add('nav-intro');
    }

    // The footer's transform runs on its inner container (see main.css), so
    // that is where the fallback animation has to be checked for.
    const footer = document.getElementById('footer');
    const footerInner = footer && footer.querySelector(':scope > .container');
    if (footerInner && !settled(footerInner, 'footer-slide-up')) {
      footer.classList.add('footer-intro');
    }
  }, { once: true });

  /**
   * Hero rotating word: letter cascade (GSAP)
   * The word's letters drop out one after another, the underline resizes to
   * the next word, and its letters rise in. Markup contract is unchanged:
   * .typed carries data-typed-items (+ optional data-typed-links, same order;
   * "#" means "no link yet") inside an a.typed-link.
   */
  const selectTyped = document.querySelector('.typed');
  if (selectTyped) {
    const items = selectTyped.getAttribute('data-typed-items').split(',').map(s => s.trim());
    const links = (selectTyped.getAttribute('data-typed-links') ?? '').split(',').map(s => s.trim());
    const typedLink = selectTyped.closest('.typed-link');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const HOLD = 2.2; // seconds each word stays put

    let index = 0;
    let nextCall = null;
    let hovering = false;

    // Measured rather than set in ch units: Satoshi at a clamp() size with
    // letter-spacing is only approximated by ch.
    const probe = document.createElement('span');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;';
    function measure(text) {
      let styles = getComputedStyle(selectTyped);
      // Set individually: the `font` shorthand reads back empty in some engines.
      ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing'].forEach(function(prop) {
        probe.style[prop] = styles[prop];
      });
      probe.textContent = text;
      return probe.getBoundingClientRect().width;
    }

    function setLink(i) {
      if (!typedLink) return;
      let href = links[i] || '#';
      typedLink.setAttribute('href', href);
      typedLink.setAttribute('aria-label', items[i]);
      if (href === '#') {
        typedLink.setAttribute('tabindex', '-1');
        typedLink.setAttribute('aria-disabled', 'true');
      } else {
        typedLink.removeAttribute('tabindex');
        typedLink.removeAttribute('aria-disabled');
      }
    }

    function letters(text) {
      selectTyped.textContent = '';
      return Array.from(text).map(function(char) {
        let span = document.createElement('span');
        span.className = 'typed__ch';
        span.textContent = char;
        selectTyped.appendChild(span);
        return span;
      });
    }

    // A swap that starts while the visitor is on the link still finishes;
    // the next one is simply never scheduled until they leave.
    function schedule() {
      nextCall = gsap.delayedCall(HOLD, swap);
      if (hovering) nextCall.pause();
    }

    function swap() {
      index = (index + 1) % items.length;
      let word = items[index];
      setLink(index);

      if (reduceMotion) {
        selectTyped.textContent = word;
        gsap.set(selectTyped, { width: measure(word) });
        schedule();
        return;
      }

      // The new word starts rising as soon as the last old letter is out,
      // while the underline is still resizing, so there is no empty beat.
      let outgoing = selectTyped.querySelectorAll('.typed__ch');
      let outEnd = 0.35 + 0.02 * Math.max(outgoing.length - 1, 0);
      gsap.timeline()
        .to(outgoing, { yPercent: -110, duration: 0.35, ease: 'power2.in', stagger: 0.02 }, 0)
        .to(selectTyped, { width: measure(word), duration: 0.6, ease: 'power3.inOut' }, 0.15)
        .add(function() {
          gsap.fromTo(letters(word), { yPercent: 110 }, {
            yPercent: 0, duration: 0.5, ease: 'power3.out', stagger: 0.025,
            onComplete: schedule
          });
        }, outEnd);
    }

    // The anchor's hit box stays at the widest word so it never sweeps across
    // the pointer; the anchor ends the paragraph, so the space costs nothing.
    function reserveWidth() {
      selectTyped.parentNode.appendChild(probe);
      if (typedLink) {
        typedLink.style.minWidth = Math.ceil(Math.max.apply(null, items.map(measure))) + 'px';
      }
      gsap.set(selectTyped, { width: measure(items[index]) });
    }

    if (typeof gsap !== 'undefined') {
      letters(items[0]);
      setLink(0);
      // Wait for Satoshi: measuring against the fallback font sizes it wrong.
      (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function() {
        reserveWidth();
        schedule();
      });

      // --hero-body is viewport-relative, so the measurements are width-dependent.
      let resizeTimer = null;
      window.addEventListener('resize', function() {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(reserveWidth, 150);
      });
    }

    if (typedLink && typeof gsap !== 'undefined') {
      function hold() {
        hovering = true;
        if (nextCall) nextCall.pause();
      }
      function release() {
        hovering = false;
        if (nextCall) nextCall.resume();
      }
      typedLink.addEventListener('focus', hold);
      typedLink.addEventListener('blur', release);

      // A short grace period absorbs a stray pixel across the edge.
      // Keyboard focus has none, so focus/blur above release immediately.
      let leaveTimer = null;
      typedLink.addEventListener('mouseenter', function() {
        clearTimeout(leaveTimer);
        hold();
      });
      typedLink.addEventListener('mouseleave', function() {
        clearTimeout(leaveTimer);
        leaveTimer = setTimeout(release, 120);
      });
    }
  }

  /**
   * Initiate glightbox with proper configuration
   */
  let glightbox = null;

  function initGLightbox() {
    if (typeof GLightbox !== 'function') return;
    
    // Destroy existing instance if any
    if (glightbox && typeof glightbox.destroy === 'function') {
      glightbox.destroy();
    }

    // Initialize with proper settings
    glightbox = GLightbox({
      selector: '.glightbox',
      touchNavigation: true,
      loop: true,
      autoplayVideos: false,
      moreText: 'Read more',
      moreLength: 60,
      zoomable: true,
      draggable: true,
      dragTolerance: 40,
      preload: true,
      svg: {
        arrows: {
          prev: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15,18 9,12 15,6"></polyline></svg>',
          next: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9,18 15,12 9,6"></polyline></svg>',
          close: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>'
        }
      }
    });
  }

  // Initialize on page load
  window.addEventListener('load', initGLightbox);

  // Re-initialize when navigating (for SPA-like behavior)
  window.addEventListener('popstate', initGLightbox);

  /**
   * Init isotope layout and filters
   */
  document.querySelectorAll('.isotope-layout').forEach(function(isotopeItem) {
    let layout = isotopeItem.getAttribute('data-layout') ?? 'masonry';
    let filter = isotopeItem.getAttribute('data-default-filter') ?? '*';
    let sort = isotopeItem.getAttribute('data-sort') ?? 'original-order';

    // Deep link support: projects.html#filter-product opens on the Furniture filter.
    // The hash is the data-filter class without its leading dot; an empty hash means "All".
    function filterButtonFromHash() {
      let selector = location.hash ? '.' + location.hash.slice(1) : '*';
      return isotopeItem.querySelector('.isotope-filters li[data-filter="' + selector + '"]');
    }

    function setActiveFilter(button) {
      let activeButton = isotopeItem.querySelector('.isotope-filters .filter-active');
      if (activeButton) {
        activeButton.classList.remove('filter-active');
      }
      button.classList.add('filter-active');
      placePill(true);
    }

    // The pill behind the chosen filter: CSS slides it, one edge ahead of the other
    function placePill(slide) {
      const bar = isotopeItem.querySelector('.isotope-filters');
      const button = bar && bar.querySelector('.filter-active');
      if (!button) {
        return;
      }
      const around = bar.getBoundingClientRect(), at = button.getBoundingClientRect();
      bar.classList.toggle('is-leftward', at.left - around.left < parseFloat(bar.style.getPropertyValue('--pill-left')));
      bar.classList.toggle('no-anim', !slide);
      bar.style.setProperty('--pill-left', at.left - around.left + 'px');
      bar.style.setProperty('--pill-right', around.right - at.right + 'px');
    }
    // Now, and again as the icons and font arrive or the window changes
    const filterBar = isotopeItem.querySelector('.isotope-filters');
    if (filterBar) new ResizeObserver(() => placePill(false)).observe(filterBar);

    // An unknown hash leaves the default filter untouched
    let hashButton = location.hash ? filterButtonFromHash() : null;
    if (hashButton) {
      filter = hashButton.getAttribute('data-filter');
      setActiveFilter(hashButton);
    }

    // The covers load lazily and carry their width and height, so there is no need to wait for them
    let initIsotope = new Isotope(isotopeItem.querySelector('.isotope-container'), {
      itemSelector: '.isotope-item',
      layoutMode: layout,
      filter: filter,
      sortBy: sort
    });

    isotopeItem.querySelectorAll('.isotope-filters li').forEach(function(filters) {
      function choose() {
        if (filters.classList.contains('filter-active')) {
          return;
        }
        setActiveFilter(filters);
        initIsotope.arrange({
          filter: filters.getAttribute('data-filter')
        });
        if (typeof aosInit === 'function') {
          aosInit();
        }
      }
      // A mouse chooses on the press, with the sound. Touch waits for the tap, so a scroll doesn't.
      filters.addEventListener('pointerdown', function(event) {
        if (event.pointerType === 'mouse' && event.button === 0) {
          choose();
        }
      });
      filters.addEventListener('click', choose);
    });

    // Hash links followed from this same page don't reload it, so re-filter on hashchange too
    window.addEventListener('hashchange', function() {
      let button = filterButtonFromHash();
      if (!button) {
        return;
      }
      setActiveFilter(button);
      initIsotope.arrange({
        filter: button.getAttribute('data-filter')
      });
      if (typeof aosInit === 'function') {
        aosInit();
      }
    });

  });


  
  window.addEventListener('load', function() {
    // Initialize all custom carousels with their own prev/next buttons
    const customCarousels = document.querySelectorAll('.custom-carousel-nav');
    customCarousels.forEach(function(customCarousel) {
      const swiper = new Swiper(customCarousel, {
        loop: true,
        pagination: {
          el: customCarousel.querySelector('.swiper-pagination'),
          clickable: true
        },
        slidesPerView: 1,
        spaceBetween: 30
      });

      // Real buttons replaced the old left-20%/right-20% coordinate hit test,
      // so the arrows are now keyboard operable. stopPropagation keeps a click
      // from also reaching any handler bound further up the tree.
      const prevBtn = customCarousel.querySelector('.carousel-nav-btn--prev');
      const nextBtn = customCarousel.querySelector('.carousel-nav-btn--next');

      if (prevBtn) {
        prevBtn.addEventListener('click', function(e) {
          e.stopPropagation();
          swiper.slidePrev();
        });
      }

      if (nextBtn) {
        nextBtn.addEventListener('click', function(e) {
          e.stopPropagation();
          swiper.slideNext();
        });
      }
    });
  });

})();

// Theme toggle using .light-mode on <html> and <body> (early init in theme-init.js)
document.addEventListener('DOMContentLoaded', function() {
  const themeToggle = document.getElementById('theme-toggle');
  const root = document.documentElement;
  const body = document.body;
  const storageKey = 'theme-preference';

  function getThemePreference() {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      return saved;
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function applyTheme(theme) {
    if (theme === 'light') {
      root.classList.add('light-mode');
      body.classList.add('light-mode');
    } else {
      root.classList.remove('light-mode');
      body.classList.remove('light-mode');
    }

    if (themeToggle) {
      themeToggle.setAttribute('aria-label', `Switch to ${theme === 'light' ? 'dark' : 'light'} mode`);
    }

    const floatingThemeToggle = document.querySelector('#floating-theme-toggle');
    if (floatingThemeToggle) {
      floatingThemeToggle.setAttribute('aria-label', `Switch to ${theme === 'light' ? 'dark' : 'light'} mode`);
    }

    reportThemeModeToGA(theme);
  }

  function saveTheme(theme) {
    localStorage.setItem(storageKey, theme);
  }

  function toggleTheme() {
    const currentTheme = root.classList.contains('light-mode') ? 'light' : 'dark';
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';

    applyTheme(newTheme);
    saveTheme(newTheme);
  }

  const initialTheme = getThemePreference();
  applyTheme(initialTheme);

  if (themeToggle) {
    themeToggle.addEventListener('click', toggleTheme);
  }

  // Only follow OS theme when user has not chosen a stored preference.
  // Otherwise spurious "change" events would flash dark then re-apply light and could overwrite localStorage.
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    if (localStorage.getItem(storageKey)) return;
    const systemTheme = e.matches ? 'dark' : 'light';
    applyTheme(systemTheme);
  });
});
        

//Draw plugin - only register if available (DrawSVGPlugin is a paid Club GreenSock plugin)
var hasDrawSVGPlugin = typeof DrawSVGPlugin !== 'undefined';
if (hasDrawSVGPlugin) {
  gsap.registerPlugin(DrawSVGPlugin);
}

// Shared SVG line variants used by both [draw-line] (hover/GSAP) and
// .headline-draw__line (CSS scroll-driven). Index via attribute:
//   draw-line-style="N"  on [draw-line-box]
//   data-line-style="N"  on .headline-draw__line
const svgVariants = [
  `<svg width="310" height="40" viewBox="0 0 310 40" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M5 20.9999C26.7762 16.2245 49.5532 11.5572 71.7979 14.6666C84.9553 16.5057 97.0392 21.8432 109.987 24.3888C116.413 25.6523 123.012 25.5143 129.042 22.6388C135.981 19.3303 142.586 15.1422 150.092 13.3333C156.799 11.7168 161.702 14.6225 167.887 16.8333C181.562 21.7212 194.975 22.6234 209.252 21.3888C224.678 20.0548 239.912 17.991 255.42 18.3055C272.027 18.6422 288.409 18.867 305 17.9999" stroke="currentColor" stroke-width="10" stroke-linecap="round"/></svg>`,
  `<svg width="310" height="40" viewBox="0 0 310 40" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M5 24.2592C26.233 20.2879 47.7083 16.9968 69.135 13.8421C98.0469 9.5853 128.407 4.02322 158.059 5.14674C172.583 5.69708 187.686 8.66104 201.598 11.9696C207.232 13.3093 215.437 14.9471 220.137 18.3619C224.401 21.4596 220.737 25.6575 217.184 27.6168C208.309 32.5097 197.199 34.281 186.698 34.8486C183.159 35.0399 147.197 36.2657 155.105 26.5837C158.11 22.9053 162.993 20.6229 167.764 18.7924C178.386 14.7164 190.115 12.1115 201.624 10.3984C218.367 7.90626 235.528 7.06127 252.521 7.49276C258.455 7.64343 264.389 7.92791 270.295 8.41825C280.321 9.25056 296 10.8932 305 13.0242" stroke="#E55050" stroke-width="10" stroke-linecap="round"/></svg>`,
  `<svg width="310" height="40" viewBox="0 0 310 40" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M5 29.5014C9.61174 24.4515 12.9521 17.9873 20.9532 17.5292C23.7742 17.3676 27.0987 17.7897 29.6575 19.0014C33.2644 20.7093 35.6481 24.0004 39.4178 25.5014C48.3911 29.0744 55.7503 25.7731 63.3048 21.0292C67.9902 18.0869 73.7668 16.1366 79.3721 17.8903C85.1682 19.7036 88.2173 26.2464 94.4121 27.2514C102.584 28.5771 107.023 25.5064 113.276 20.6125C119.927 15.4067 128.83 12.3333 137.249 15.0014C141.418 16.3225 143.116 18.7528 146.581 21.0014C149.621 22.9736 152.78 23.6197 156.284 24.2514C165.142 25.8479 172.315 17.5185 179.144 13.5014C184.459 10.3746 191.785 8.74853 195.868 14.5292C199.252 19.3205 205.597 22.9057 211.621 22.5014C215.553 22.2374 220.183 17.8356 222.979 15.5569C225.4 13.5845 227.457 11.1105 230.742 10.5292C232.718 10.1794 234.784 12.9691 236.164 14.0014C238.543 15.7801 240.717 18.4775 243.356 19.8903C249.488 23.1729 255.706 21.2551 261.079 18.0014C266.571 14.6754 270.439 11.5202 277.146 13.6125C280.725 14.7289 283.221 17.209 286.393 19.0014C292.321 22.3517 298.255 22.5014 305 22.5014" stroke="#E55050" stroke-width="10" stroke-linecap="round"/></svg>`,
  `<svg width="310" height="40" viewBox="0 0 310 40" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M17.0039 32.6826C32.2307 32.8412 47.4552 32.8277 62.676 32.8118C67.3044 32.807 96.546 33.0555 104.728 32.0775C113.615 31.0152 104.516 28.3028 102.022 27.2826C89.9573 22.3465 77.3751 19.0254 65.0451 15.0552C57.8987 12.7542 37.2813 8.49399 44.2314 6.10216C50.9667 3.78422 64.2873 5.81914 70.4249 5.96641C105.866 6.81677 141.306 7.58809 176.75 8.59886C217.874 9.77162 258.906 11.0553 300 14.4892" stroke="#E55050" stroke-width="10" stroke-linecap="round"/></svg>`,
  `<svg width="310" height="40" viewBox="0 0 310 40" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4.99805 20.9998C65.6267 17.4649 126.268 13.845 187.208 12.8887C226.483 12.2723 265.751 13.2796 304.998 13.9998" stroke="currentColor" stroke-width="10" stroke-linecap="round"/></svg>`,
  `<svg width="310" height="40" viewBox="0 0 310 40" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M5 29.8857C52.3147 26.9322 99.4329 21.6611 146.503 17.1765C151.753 16.6763 157.115 15.9505 162.415 15.6551C163.28 15.6069 165.074 15.4123 164.383 16.4275C161.704 20.3627 157.134 23.7551 153.95 27.4983C153.209 28.3702 148.194 33.4751 150.669 34.6605C153.638 36.0819 163.621 32.6063 165.039 32.2029C178.55 28.3608 191.49 23.5968 204.869 19.5404C231.903 11.3436 259.347 5.83254 288.793 5.12258C294.094 4.99476 299.722 4.82265 305 5.45025" stroke="#E55050" stroke-width="10" stroke-linecap="round"/></svg>`
];

function initDrawRandomUnderline() {
  function decorateSVG(svgEl) {
    svgEl.setAttribute('class', 'text-draw__box-svg');
    svgEl.setAttribute('preserveAspectRatio', 'none');
    svgEl.querySelectorAll('path').forEach(path => {
      path.setAttribute('stroke', 'currentColor');
    });
  }
  const containers = document.querySelectorAll('[draw-line]');
  containers.forEach((container) => {
    const box = container.querySelector('[draw-line-box]');
    if (!box) return;
    if (box.dataset.lineScheduled === '1') return; // draw once, ever
    box.dataset.lineScheduled = '1';

    const drawOnce = () => {
      // Get the specified line style from attribute
      const lineStyle = parseInt(box.getAttribute('draw-line-style')) || 0;
      const selectedIndex = lineStyle % svgVariants.length; // Ensure it's within bounds

      // Animate Draw
      box.innerHTML = svgVariants[selectedIndex];
      const svg = box.querySelector('svg');
      if (!svg) return;
      decorateSVG(svg);
      const path = svg.querySelector('path');
      if (!path) return;
      if (hasDrawSVGPlugin) {
        gsap.set(path, { drawSVG: '0%' });
        gsap.to(path, { duration: 0.5, drawSVG: '100%', ease: 'power2.inOut' });
      } else {
        var len = path.getTotalLength();
        gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(path, { duration: 0.5, strokeDashoffset: 0, ease: 'power2.inOut' });
      }
    };

    setTimeout(drawOnce, 2000);
  });
}
// Initialize Draw Random Underline
document.addEventListener('DOMContentLoaded', initDrawRandomUnderline);
setTimeout(initDrawRandomUnderline, 100); // fallback if DOMContentLoaded already fired

/**
 * Stamp one of the shared svgVariants into every .headline-draw__line.
 * CSS then handles the scroll-driven draw via animation-timeline: view().
 * Pick a variant per instance with: <div class="headline-draw__line" data-line-style="0..5">
 */
function initHeadlineDrawLines() {
  const lines = document.querySelectorAll('.headline-draw__line');
  lines.forEach((box) => {
    if (box.dataset.lineStamped === '1') return;
    const raw = parseInt(box.getAttribute('data-line-style'), 10);
    const idx = (Number.isFinite(raw) ? raw : 0) % svgVariants.length;
    box.innerHTML = svgVariants[idx];
    const svg = box.querySelector('svg');
    if (!svg) return;
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.removeAttribute('width');
    svg.removeAttribute('height');
    const path = svg.querySelector('path');
    if (path) {
      path.setAttribute('pathLength', '1');
      path.setAttribute('stroke', 'currentColor');
    }
    box.dataset.lineStamped = '1';
  });
  if (typeof syncHeadlineDrawTitleGroupLineWidths === 'function') {
    syncHeadlineDrawTitleGroupLineWidths();
  }
}

/**
 * Match .headline-draw__line width to the heading’s rendered width.
 * Pairs with .headline-draw__title-group; fixes SVG min-intrinsic width and text-wrap: balance drift.
 */
function syncHeadlineDrawTitleGroupLineWidths() {
  document.querySelectorAll('.headline-draw__title-group').forEach((group) => {
    const title = group.querySelector('.headline-draw__title');
    const line = group.querySelector('.headline-draw__line');
    if (!title || !line) return;
    const w = title.getBoundingClientRect().width;
    if (w > 0) {
      line.style.width = `${Math.round(w * 100) / 100}px`;
    }
  });
}

function initHeadlineDrawTitleGroupLineWidths() {
  if (!document.querySelectorAll('.headline-draw__title-group').length) return;
  const run = () => {
    syncHeadlineDrawTitleGroupLineWidths();
  };
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(run);
    document.querySelectorAll('.headline-draw__title-group .headline-draw__title').forEach((el) => {
      ro.observe(el);
    });
  } else {
    let t;
    window.addEventListener('resize', () => {
      clearTimeout(t);
      t = setTimeout(run, 100);
    });
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(run);
  }
  run();
  setTimeout(run, 0);
  setTimeout(run, 200);
}

document.addEventListener('DOMContentLoaded', initHeadlineDrawTitleGroupLineWidths);
setTimeout(initHeadlineDrawTitleGroupLineWidths, 100);
document.addEventListener('DOMContentLoaded', initHeadlineDrawLines);
setTimeout(initHeadlineDrawLines, 100);

/**
 * Hero headline: words rise out of a mask (SplitText, index only).
 * Words, not chars, so the link inside the h1 stays readable.
 * The underline then draws on its own 2s timer (initDrawRandomUnderline).
 */
function initHeroHeadline() {
  const h1 = document.querySelector('.hero h1');
  if (!h1 || !document.documentElement.classList.contains('hero-split')) return;
  document.fonts.ready.then(() => {
    try {
      SplitText.create(h1, {
        type: 'words',
        mask: 'words',
        // No hyphen: SplitText suffixes every \w+ run, so "hero-word" would become "hero-mask-word-mask"
        wordsClass: 'heroword', // masks get .heroword-mask (descender padding in main.css)
        aria: 'none',
        onSplit(self) {
          return gsap.from(self.words, { yPercent: 130, duration: 0.9, ease: 'power4.out', stagger: 0.08, delay: 0.2 });
        }
      });
    } finally {
      h1.style.visibility = 'visible';
    }
  });
}
document.addEventListener('DOMContentLoaded', initHeroHeadline);

/**
 * Quiet lines: the words around each key phrase (<em>) rest as soft bars until their
 * card has the focus (main.css). Wrapped here, so without this script, or with
 * reduced motion, everything is plain text.
 */
function quietLines(texts) {
  texts.forEach((text) => {
    [...text.childNodes].forEach((node) => {
      if (node.nodeType !== Node.TEXT_NODE || !node.data.trim()) return;
      const [, before, words, after] = node.data.match(/^(\s*)([\s\S]*?)(\s*)$/);
      const line = document.createElement('span');
      line.className = 'quiet-line';
      line.textContent = words;
      node.replaceWith(before, line, after); // spaces stay outside, clear of the bar
    });
  });
}

/**
 * Testimonials (home and About): a soft focus moves from card to card, and the others
 * rest as their key phrase among soft bars (their entrance is .autoShow, on the slot round each card). Hover or keyboard focus takes it over,
 * and so does a tap, until a tap elsewhere or the row leaves the screen.
 * On phones, where the cards stack, the card nearest mid-screen has the focus.
 * Without GSAP, or under reduced motion, the cards are simply there.
 */
function initVoices() {
  const row = document.querySelector('.voices');
  if (!row || typeof gsap === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const HOLD = 4.5; // seconds each card keeps the focus
  const cards = Array.from(row.querySelectorAll('.voice'));
  const stacked = window.matchMedia('(max-width: 767px)');
  let current = -1;
  let inView = false;
  let held = false;

  quietLines(row.querySelectorAll('.voice__quote'));

  function focusCard(i) {
    if (i === current) return;
    current = i;
    cards.forEach((card, n) => {
      card.classList.toggle('is-focused', n === i);
      gsap.to(card, { y: n === i ? -4 : 0, duration: 0.4, ease: 'power2.inOut', overwrite: true });
    });
  }

  const next = gsap.delayedCall(HOLD, () => {
    focusCard((current + 1) % cards.length);
    next.restart(true);
  }).pause();

  function updateTimer() {
    if (inView && !held && !stacked.matches) next.restart(true);
    else next.pause();
  }

  function focusMiddle() {
    if (!stacked.matches || !inView) return;
    const distance = cards.map((card) => {
      const r = card.getBoundingClientRect();
      return Math.abs(r.top + r.height / 2 - window.innerHeight / 2);
    });
    focusCard(distance.indexOf(Math.min(...distance)));
  }

  cards.forEach((card, i) => {
    card.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') take(i); // a finger may only be scrolling: a tap is the click below
    });
    card.addEventListener('click', () => take(i));
    card.addEventListener('focusin', () => take(i));
  });
  function take(i) { held = true; focusCard(i); updateTimer(); }
  function release() { held = false; updateTimer(); }
  // a finger "leaves" as soon as it lifts, so a tapped card is let go by a touch elsewhere
  row.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') release(); });
  document.addEventListener('pointerdown', (e) => { if (held && !row.contains(e.target)) release(); });
  row.addEventListener('focusout', release);
  window.addEventListener('scroll', focusMiddle, { passive: true });
  stacked.addEventListener('change', () => { updateTimer(); focusMiddle(); });

  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (!inView) held = false;
    if (inView && current < 0 && !stacked.matches) focusCard(0);
    updateTimer();
    focusMiddle();
  }, { rootMargin: '-15% 0px' }).observe(row);
}
document.addEventListener('DOMContentLoaded', initVoices);

/**
 * Journeys (About): each stage counts through its own years as it crosses the reading
 * line, and is lifted meanwhile. Stages come in readable and rest as quiet lines once
 * passed. The year, the group, the bar and the focus all come from one scroll position,
 * so they agree at any size.
 */
function initJourney() {
  const root = document.querySelector('.journey');
  if (!root || typeof gsap === 'undefined') return;

  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NOW = new Date().getFullYear() + 1; // the end of this year
  const face = root.querySelector('.journey__face');
  const count = root.querySelector('.journey__count');
  const year = root.querySelector('.journey__year');
  const slots = [...root.querySelectorAll('.journey__slot')];
  const legend = [...root.querySelectorAll('.journey__legend li')];
  const list = root.querySelector('.journey__list');
  const stops = [...root.querySelectorAll('.journey__stop')];
  const froms = stops.map((stop) => parseFloat(stop.dataset.from));
  const bars = [...root.querySelectorAll('.journey__bar span')].map((bar) => {
    const from = Number(bar.dataset.from);
    const to = Number(bar.dataset.to) || NOW;
    bar.style.setProperty('--len', to - from);
    return { bar, from, to };
  });
  const HUES = ['journey--bachelors', 'journey--masters', 'journey--brillio', 'journey--arcesium'];
  let current = -1;
  let reading = '2011';

  root.classList.add('is-live');
  if (!calm) quietLines(root.querySelectorAll('.journey__words, .journey__done li'));

  // Like the Arcesium ticker: only the characters that change roll, up going
  // forward in time and down going back. Each slot is a reel: its characters sit on
  // numbered rows and the reel turns to one of them, so a change that comes mid-roll
  // only moves the goal and the turn carries on from where it is.
  const reels = slots.map((slot) => ({ slot, at: 0, goal: 0, rows: [{ el: slot.firstElementChild, row: 0 }] }));

  function place(reel) {
    const { at, goal } = reel;
    reel.rows = reel.rows.filter(({ el, row }) => {
      const passed = row <= Math.min(at, goal) - 1 || row >= Math.max(at, goal) + 1;
      if (passed) el.remove();
      else gsap.set(el, { yPercent: (row - at) * 110 });
      return !passed;
    });
  }

  function roll(text) {
    if (text === reading) return;
    const way = text === 'Now' || (reading !== 'Now' && text > reading) ? 1 : -1;
    const resize = text === 'Now' || reading === 'Now'; // digits are all one width, letters are not
    reels.forEach((reel, n) => {
      const next = text[n] || '';
      if (next === (reading[n] || '')) return;
      if (calm) { reel.slot.firstElementChild.textContent = next; return; }
      const turning = reel.at !== reel.goal;
      reel.goal += way;
      let to = reel.rows.find(({ row }) => row === reel.goal); // turning back to one still in view
      if (!to) {
        to = { el: document.createElement('span'), row: reel.goal };
        reel.slot.append(to.el);
        reel.rows.push(to);
      }
      to.el.textContent = next;
      place(reel);
      const move = { duration: 0.5, ease: turning ? 'power3.out' : 'power3.inOut', delay: turning ? 0 : (reels.length - 1 - n) * 0.05, overwrite: true };
      gsap.to(reel, { at: reel.goal, ...move, onUpdate: place, onUpdateParams: [reel] });
      if (resize) gsap.to(reel.slot, { width: `${to.el.offsetWidth / parseFloat(getComputedStyle(to.el).fontSize)}em`, ...move });
    });
    reading = text;
  }

  function update() {
    // a stage takes over as it draws level with the year; on phones, where the year is above, at 60% of the screen
    const pin = parseFloat(getComputedStyle(face).top);
    face.classList.toggle('is-stuck', face.getBoundingClientRect().top <= pin + 1);
    const level = pin + count.offsetTop;
    const line = level > window.innerHeight * 0.3 ? level + 8 : window.innerHeight * 0.6;
    const read = line - list.getBoundingClientRect().top; // the reading line, inside the list
    const tops = stops.map((stop) => stop.offsetTop); // the list is their offset parent
    const last = stops.length - 1;
    const i = Math.max(0, tops.filter((top) => top <= read).length - 1);
    const end = i === last ? tops[last] + window.innerHeight * 0.2 : tops[i + 1]; // the last one counts on as it leaves
    const part = gsap.utils.clamp(0, 1, (read - tops[i]) / (end - tops[i]));
    const now = froms[i] + ((i === last ? NOW : froms[i + 1]) - froms[i]) * part;

    if (i !== current) {
      current = i;
      stops.forEach((stop, n) => {
        stop.classList.toggle('is-focused', n === i);
        stop.classList.toggle('is-passed', n < i);
      });
      const hue = HUES.find((name) => stops[i].classList.contains(name));
      year.classList.remove(...HUES);
      year.classList.add(hue);
      legend.forEach((li) => li.classList.toggle('is-current', li.classList.contains(hue)));
    }
    roll(now >= NOW ? 'Now' : String(Math.floor(now)));
    const lit = bars.filter(({ from }) => from <= now).length - 1; // a gap year belongs to the stage before it
    bars.forEach(({ bar, from, to }, n) => {
      bar.style.setProperty('--done', gsap.utils.clamp(0, 1, (now - from) / (to - from)));
      bar.classList.toggle('is-current', n === lit);
    });
  }

  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  const sizes = new ResizeObserver(() => { // fonts, rotation
    root.style.setProperty('--start', `${count.offsetTop}px`);
    root.style.setProperty('--end', `${count.offsetHeight - stops[stops.length - 1].offsetHeight}px`);
    update();
  });
  sizes.observe(list);
  sizes.observe(face);
  sizes.observe(count);
  update();
}
document.addEventListener('DOMContentLoaded', initJourney);

// A ring of light (.ripple in main.css) spreading from its middle, on a timeline
const RIPPLE_TRAVEL = 0.78; // seconds it takes to spread and settle
function sendRipple(tl, ripple, size, at) {
  tl.fromTo(ripple, { scale: 0.22 }, { scale: size, duration: RIPPLE_TRAVEL, ease: 'sine.out' }, at)
    .fromTo(ripple, { opacity: 1 }, { opacity: 0, duration: RIPPLE_TRAVEL, ease: 'power1.in', immediateRender: false }, at);
}

/**
 * About, Hobbies: each icon acts out its hobby, once when its card scrolls into
 * view and again under the pointer or a tap. The builders get the Lucide svg and
 * an empty timeline; coordinates are in the icon's own 24 x 24 grid. Anything they
 * add is invisible at rest, so the icon always comes back to how Lucide drew it.
 * Pivots are set once, up front: changed mid-move, GSAP shifts the part to make up for it.
 */
function initHobbies() {
  const cards = document.querySelectorAll('.interests .features-item');
  if (!cards.length || typeof gsap === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  function add(parent, tag, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(attrs).forEach(function (key) { el.setAttribute(key, attrs[key]); });
    parent.appendChild(el);
    return el;
  }

  const HOBBIES = {
    // A strum: the guitar kicks and settles, and its strings shake across the neck
    'lucide-guitar': function (svg, tl) {
      const parts = svg.querySelectorAll('path');
      const all = Array.from(parts);
      const string = parts[0];
      gsap.set(all, { svgOrigin: '8 16' });
      tl.to(all, { rotation: -9, duration: 0.14, ease: 'power2.out' }, 0)
        .to(all, { rotation: 0, duration: 1.1, ease: 'elastic.out(1.1, 0.35)' }, 0.14);
      for (let i = 0; i < 12; i++) {
        const swing = (i % 2 ? -1 : 1) * 0.9 * (1 - i / 12);
        tl.to(string, { x: swing, y: swing, duration: 0.045, ease: 'sine.inOut' }, 0.14 + i * 0.045);
      }
      tl.to(string, { x: 0, y: 0, duration: 0.05 });
      // two waves on each side of the neck, the second pair mirrored across it
      [5, 8].forEach(function (r, i) {
        const a = [13.5 + r * 0.94, 17.5 - r * 0.34];
        const b = [13.5 + r * 0.34, 17.5 + r * 0.94];
        [
          { d: 'M' + a + 'A' + r + ' ' + r + ' 0 0 1 ' + b, x: 1, y: 0.5 },
          { d: 'M' + [24 - a[1], 24 - a[0]] + 'A' + r + ' ' + r + ' 0 0 0 ' + [24 - b[1], 24 - b[0]], x: -0.5, y: -1 }
        ].forEach(function (side) {
          const wave = add(svg, 'path', { d: side.d, opacity: 0 });
          tl.fromTo(wave, { x: -2 * side.x, y: -2 * side.y, opacity: 0 }, { x: 0, y: 0, opacity: 1, duration: 0.18, ease: 'power2.out' }, 0.16 + i * 0.1)
            .to(wave, { x: side.x, y: side.y, opacity: 0, duration: 0.45, ease: 'power1.in' }, 0.4 + i * 0.1);
        });
      });
    },

    // Across the card and out, back in from the other side, and a nod over the
    // front wheel on braking
    'lucide-bike': function (svg, tl, card) {
      const bike = add(svg, 'g', {});
      Array.from(svg.children).forEach(function (el) { if (el !== bike) bike.appendChild(el); });
      gsap.set(bike, { svgOrigin: '18.5 21' });
      // from the middle of the card to just past its edge, in the icon's units
      function out() {
        return (card.offsetWidth / 2 + svg.clientWidth) * 24 / svg.clientWidth;
      }
      tl.to(bike, { x: -2, duration: 0.18, ease: 'power2.out' }, 0)
        .to(bike, { x: out, duration: 0.75, ease: 'power2.in' }, 0.18)
        .fromTo(bike, { x: function () { return -out(); } }, { x: 0, duration: 1.05, ease: 'power2.out', immediateRender: false }, 1)
        .to(bike, { rotation: 9, duration: 0.16, ease: 'power2.out' }, 1.8)
        .to(bike, { rotation: 0, duration: 0.34, ease: 'bounce.out' }, 1.96);
    },

    // The palette tips, and its wells fill with the site's colors one after another
    'lucide-palette': function (svg, tl) {
      const parts = Array.from(svg.children);
      // round the rim, from the left
      const wells = parts.slice(1).sort(function (a, b) { return a.getAttribute('cx') - b.getAttribute('cx'); });
      const paints = wells.map(function (well, i) {
        const color = 'var(' + ['--color-2', '--color', '--color-3', '--ink'][i] + ')';
        return add(svg, 'circle', {
          cx: well.getAttribute('cx'), cy: well.getAttribute('cy'), r: 2,
          style: 'fill: ' + color + '; stroke: none', opacity: 0
        });
      });
      gsap.set(parts.concat(paints), { svgOrigin: '12 12' });
      tl.to(parts.concat(paints), { rotation: -14, duration: 0.3, ease: 'power2.out' }, 0)
        .to(parts.concat(paints), { rotation: 0, duration: 0.9, ease: 'elastic.out(1, 0.45)' }, 0.75);
      paints.forEach(function (paint, i) {
        tl.set(paint, { opacity: 1 }, 0.12 + i * 0.11)
          .fromTo(paint, { attr: { r: 0 } }, { attr: { r: 2 }, duration: 0.4, ease: 'back.out(3)' }, 0.12 + i * 0.11)
          .to(paint, { attr: { r: 0 }, duration: 0.25, ease: 'power2.in' }, 1.35 + i * 0.07)
          .set(paint, { opacity: 0 }, 1.6 + i * 0.07);
      });
    },

    // The hand lifts the heart, which beats twice, lub-dub, lub-dub, and sends out
    // the play button's rings of light
    'lucide-hand-heart': function (svg, tl, card) {
      const parts = svg.querySelectorAll('path');
      const heart = parts[1];
      const hand = [parts[0], parts[2], parts[3]];
      const glow = add(svg, 'path', { d: heart.getAttribute('d'), fill: 'currentColor', stroke: 'none', opacity: 0 });
      const both = [heart, glow];
      gsap.set(both, { svgOrigin: '16 8' });
      tl.to(hand, { y: 1, duration: 0.25, ease: 'power2.out' }, 0)
        .to(both, { y: -1.2, duration: 0.25, ease: 'power2.out' }, 0);
      [0.25, 0.85].forEach(function (at) {
        [[0, 1.2, 0.5], [0.17, 1.12, 0.3]].forEach(function (beat) {
          tl.to(both, { scale: beat[1], duration: 0.08, ease: 'power2.out' }, at + beat[0])
            .to(both, { scale: 1, duration: 0.09, ease: 'power1.in' }, at + beat[0] + 0.08)
            .to(glow, { opacity: beat[2], duration: 0.08 }, at + beat[0])
            .to(glow, { opacity: 0.12, duration: 0.09 }, at + beat[0] + 0.08);
          const ripple = document.createElement('span');
          ripple.className = 'ripple';
          card.appendChild(ripple);
          // from the middle of the heart, wherever the icon sits in the card
          tl.set(ripple, {
            left: function () { return svg.getBoundingClientRect().left - card.getBoundingClientRect().left + svg.clientWidth * 16 / 24; },
            top: function () { return svg.getBoundingClientRect().top - card.getBoundingClientRect().top + svg.clientHeight * 7 / 24; }
          }, 0);
          sendRipple(tl, ripple, beat[0] ? 0.4 : 0.5, at + beat[0]); // small enough for the card
        });
      });
      tl.to(glow, { opacity: 0, duration: 0.3 }, 1.3)
        .to(hand.concat(both), { y: 0, duration: 0.4, ease: 'power2.inOut' }, 1.3);
    },

    // Four beats: the headphones nod, levels jump between the cups, and the sound
    // pans from ear to ear
    'lucide-headphones': function (svg, tl) {
      const BEAT = 0.36;
      const phones = svg.querySelector('path');
      const levels = [10.2, 12, 13.8].map(function (x) {
        return add(svg, 'path', { d: 'M' + x + ' 20.5v-6', 'stroke-width': 1.2, opacity: 0 });
      });
      const all = [phones].concat(levels);
      gsap.set(phones, { svgOrigin: '12 14' });
      gsap.set(levels, { svgOrigin: '12 20.5', scaleY: 0 });
      tl.to(levels, { opacity: 1, duration: 0.08 }, 0);
      for (let i = 0; i < 4; i++) {
        const at = i * BEAT;
        const side = i % 2 ? 1 : -1;
        tl.to(all, { y: 1.4, duration: 0.1, ease: 'power2.out' }, at)
          .to(all, { y: 0, duration: BEAT - 0.1, ease: 'power1.inOut' }, at + 0.1)
          .to(phones, { rotation: 5 * side, duration: 0.12, ease: 'power2.out' }, at)
          .to(phones, { rotation: 0, duration: BEAT - 0.12, ease: 'power1.inOut' }, at + 0.12);
        levels.forEach(function (level, b) {
          tl.to(level, { scaleY: [1, 0.55, 0.8][(b + i) % 3], duration: 0.09, ease: 'power2.out' }, at)
            .to(level, { scaleY: 0.25, duration: 0.09, ease: 'power1.in' }, at + 0.09)
            .to(level, { scaleY: [0.4, 0.75, 0.5][(b + i) % 3], duration: 0.08, ease: 'power2.out' }, at + 0.18)
            .to(level, { scaleY: 0.2, duration: 0.1, ease: 'power1.in' }, at + 0.26);
        });
        const x = 12 + 12.5 * side;
        const wave = add(svg, 'path', { d: 'M' + x + ' 14.5a4.5 4.5 0 0 ' + (side > 0 ? 1 : 0) + ' 0 6', opacity: 0 });
        tl.fromTo(wave, { x: -0.5 * side, opacity: 1 }, { x: 2.5 * side, opacity: 0, duration: 0.5, ease: 'power1.out', immediateRender: false }, at + 0.05);
      }
      tl.to(levels, { scaleY: 0, duration: 0.12, ease: 'power2.in' }, 4 * BEAT)
        .set(levels, { opacity: 0 }, 4 * BEAT + 0.12);
    },

    // A slow breath: the lid comes down, rests, and lifts on a widening ring of light
    'lucide-eye': function (svg, tl) {
      const lids = svg.querySelector('path');
      const iris = svg.querySelector('circle');
      const drawn = lids.getAttribute('d');
      const open = 'M2.06 12C5.72 2.8 18.28 2.8 21.94 12C18.28 21.2 5.72 21.2 2.06 12';
      const shut = 'M2.06 12C5.72 20 18.28 20 21.94 12C18.28 20 5.72 20 2.06 12';
      const rings = [0, 1].map(function () { return add(svg, 'circle', { cx: 12, cy: 12, r: 3, 'stroke-width': 1, opacity: 0 }); });
      tl.set(lids, { attr: { d: open } }, 0)
        .to(lids, { attr: { d: shut }, duration: 0.5, ease: 'sine.inOut' }, 0)
        .to(iris, { attr: { r: 0 }, duration: 0.22, ease: 'power2.in' }, 0.08)
        .set(iris, { opacity: 0 }, 0.3)
        .to(lids, { attr: { d: open }, duration: 0.5, ease: 'sine.inOut' }, 0.85)
        .set(iris, { opacity: 1 }, 1.05)
        .to(iris, { attr: { r: 3 }, duration: 0.5, ease: 'back.out(2.5)' }, 1.05)
        .set(lids, { attr: { d: drawn } }, 1.36);
      rings.forEach(function (ring, i) {
        tl.fromTo(ring, { attr: { r: 3 }, opacity: 0.9 }, { attr: { r: 17 }, opacity: 0, duration: 1.1, ease: 'power1.out', immediateRender: false }, 1.15 + i * 0.25);
      });
    }
  };

  const io = 'IntersectionObserver' in window && new IntersectionObserver(function (entries) {
    let turn = 0;
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      io.unobserve(entry.target);
      // after the card has faded in, one after another along the row
      gsap.delayedCall(0.6 + 0.25 * turn++, entry.target.playHobby);
    });
  }, { threshold: 0.8 });

  cards.forEach(function (card) {
    const svg = card.querySelector('svg');
    const name = svg && Object.keys(HOBBIES).find(function (key) { return svg.classList.contains(key); });
    if (!name) return;
    const tl = gsap.timeline({ paused: true });
    HOBBIES[name](svg, tl, card);
    // invalidate: the bike and the ripples measure the card afresh
    card.playHobby = function () { if (!tl.isActive()) tl.invalidate().restart(); };
    card.addEventListener('pointerenter', card.playHobby);
    if (io) io.observe(card);
  });
}

document.addEventListener('DOMContentLoaded', initHobbies);

/**
 * About, "Built with": the play button moves in time with the scale that
 * sound.js plays from it. The triangle gives way to three bars that jump and a
 * ring that fills. Each note dips the button, which sends a ring of light out,
 * further as the pitch climbs.
 */
function initPlayScale() {
  const button = document.querySelector('[data-play-scale]');
  if (!button || typeof gsap === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const NOTES = 8;
  const STEP = 0.16; // seconds between notes, as in sound.js
  let tl;

  function build() {
    const icon = button.querySelector('.lucide'); // Lucide swaps the <i> after load
    const ring = button.querySelector('.ring');
    const circle = ring.querySelector('circle');
    const bars = button.querySelectorAll('.bars span');
    // enough waves for the ones still travelling when the next note plays
    const ripples = Array.from({ length: Math.ceil(RIPPLE_TRAVEL / STEP) }, function () {
      const ripple = document.createElement('span');
      ripple.className = 'ripple';
      button.before(ripple);
      return ripple;
    });
    const end = NOTES * STEP;

    // .is-playing rests the hover's own waves
    const player = button.parentElement;
    tl = gsap.timeline({
      paused: true,
      onStart: function () { player.classList.add('is-playing'); },
      onComplete: function () { player.classList.remove('is-playing'); }
    });
    // the bars wait for the triangle to go, and the triangle for the bars
    tl.to(icon, { scale: 0, rotation: 90, duration: 0.08, ease: 'power2.in' }, 0)
      .fromTo(bars, { opacity: 0 }, { opacity: 1, duration: 0.04 }, 0.08)
      .set(ring, { opacity: 1 }, 0)
      .fromTo(circle, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: end, ease: 'none', autoRound: false }, 0);

    for (let i = 0; i < NOTES; i++) {
      const at = i * STEP;
      const climb = i / (NOTES - 1);
      const ripple = ripples[i % ripples.length];
      tl.to(button, { scale: 0.9, duration: 0.04, ease: 'power2.out' }, at)
        .to(button, { scale: 1, duration: 0.11, ease: 'power2.out' }, at + 0.04);
      sendRipple(tl, ripple, 0.7 + 0.3 * climb, at);
      bars.forEach(function (bar, b) {
        const peak = 0.5 + 0.5 * climb - 0.15 * ((b + i) % 3);
        tl.to(bar, { scaleY: peak, duration: 0.06, ease: 'power2.out' }, at)
          .to(bar, { scaleY: 0.25, duration: 0.09, ease: 'power1.in' }, at + 0.06);
      });
    }

    tl.to(bars, { scaleY: 0, duration: 0.1, stagger: 0.02 }, end)
      .to(ring, { opacity: 0, scale: 1.25, duration: 0.3, ease: 'power2.out' }, end)
      .fromTo(icon, { scale: 0, rotation: -90 },
        { scale: 1, rotation: 0, duration: 0.4, ease: 'back.out(2.5)', immediateRender: false }, end + 0.14);
  }

  button.addEventListener('click', function () {
    if (!tl) build();
    if (!tl.isActive()) tl.restart();
  });
}

document.addEventListener('DOMContentLoaded', initPlayScale);

/**
 * .diagram-build: play the build once, on a clock, when the figure scrolls
 * into view (main.css holds it paused under .is-armed until .is-built).
 * --scrub diagrams run off scroll position instead and are left alone.
 */
function initDiagramTrigger() {
  const svgs = document.querySelectorAll('.diagram-build:not(.diagram-build--scrub)');
  if (!svgs.length) return;
  if (!('IntersectionObserver' in window)) {
    svgs.forEach((svg) => svg.classList.add('is-armed', 'is-built'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      // a diagram taller than the screen may never show 40% of itself, so
      // filling 40% of the screen counts too
      const fillsScreen = entry.intersectionRect.height >= window.innerHeight * 0.4;
      if (entry.intersectionRatio < 0.4 && !fillsScreen) return;
      entry.target.classList.add('is-built');
      io.unobserve(entry.target);
    });
  }, { threshold: [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4] });
  svgs.forEach((svg) => {
    svg.classList.add('is-armed');
    io.observe(svg);
  });
}
document.addEventListener('DOMContentLoaded', initDiagramTrigger);

/**
 * Pictures inside an inline SVG (<image data-href>) have no loading="lazy" of their
 * own, so fetch them when their diagram is within two screens of the view.
 */
function initDiagramImages() {
  const load = (svg) => svg.querySelectorAll('image[data-href]').forEach((image) => {
    image.setAttribute('href', image.dataset.href);
    image.removeAttribute('data-href');
  });
  const svgs = [...document.querySelectorAll('svg')].filter((svg) => svg.querySelector('image[data-href]'));
  if (!('IntersectionObserver' in window)) return svgs.forEach(load);
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      load(entry.target);
      io.unobserve(entry.target);
    });
  }, { rootMargin: '200% 0px' });
  svgs.forEach((svg) => io.observe(svg));
}
document.addEventListener('DOMContentLoaded', initDiagramImages);

/* For basic custom cursor */
function initBasicCustomCursor() {  
  
  gsap.set(".cursor", {xPercent:-50, yPercent: -50});

  let xTo = gsap.quickTo(".cursor", "x", {duration: 0.1, ease: "power3"});
  let yTo = gsap.quickTo(".cursor", "y", {duration: 0.1, ease: "power2"});

  window.addEventListener("mousemove", e => {
    xTo(e.clientX);
    yTo(e.clientY);
  });
}

// Initialize Basic Custom Cursor
document.addEventListener('DOMContentLoaded', () => {
  initBasicCustomCursor();
});

/* For smooth scroll */
// Lenis Link:https://github.com/darkroomengineering/lenis
// Skipped when the visitor asks for reduced motion, so the whole page
// (including the scroll-driven essay animations) stays consistent.
const lenis = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ? null
  : new Lenis({ autoRaf: true });

/**
 * Scroll pill: our own page scroll bar, so it can answer before it is touched.
 *
 * It swells and lights up as the pointer nears, a little more when pressed,
 * stretches with speed, and squashes when dragged past either end. Each of
 * those is a spring, so it can be interrupted at any point without a jump.
 * Each h1 and h2 gets a mark. The label names the section you are in, or over
 * the track, the one a click would take you to. Dragging plays a note a section.
 * main.css shows it only for a mouse or trackpad; touch keeps the native bar.
 */
(function initScrollPill() {
  const REACH = 140; // px from the edge where it starts to notice the pointer
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;
  const bar = document.createElement('div');
  const thumb = document.createElement('div');
  const label = document.createElement('div');
  bar.className = 'scroll-pill';
  thumb.className = 'scroll-pill__thumb';
  label.className = 'scroll-pill__label';
  bar.setAttribute('aria-hidden', 'true');
  bar.append(thumb, label);
  document.body.append(bar);

  // value, speed, target, and how close to it counts as there
  const spring = function (stiffness, damping, close) { return { x: 0, v: 0, to: 0, stiffness: stiffness, damping: damping, close: close }; };
  const near = spring(320, 22, 0.005);
  const press = spring(520, 20, 0.005);
  const stretch = spring(260, 24, 0.1); // px
  const squash = spring(420, 24, 0.1);  // px
  const springs = [near, press, stretch, squash];

  let pointer = null;   // last mouse position, null once it leaves the window
  let grab = null;      // where on the thumb it is held, null when it isn't
  let moving = false;   // the page is scrolling
  let over = false;     // the pointer is on the bar
  let pulledDown = false; // last dragged past the bottom rather than the top
  let sections = [];    // { name, top: scroll position, mark }
  let noted = 0, noteTimer = null;
  let idle, frame, last;
  let lastTop = window.scrollY;
  let barHeight = 0, range = 0, length = 0;

  function measure() {
    barHeight = bar.clientHeight;
    range = root.scrollHeight - root.clientHeight;
    length = Math.round(Math.max(48, barHeight * root.clientHeight / root.scrollHeight));
    bar.hidden = range < 1;
    findSections();
    wake();
  }

  // place in the layout, so headings still sliding into view don't throw it off
  function pageTop(el) {
    let y = 0;
    for (; el; el = el.offsetParent) y += el.offsetTop;
    return y;
  }

  function findSections() {
    sections.forEach(function (s) { s.mark.remove(); });
    sections = [];
    document.querySelectorAll(':is(h1, h2):not(.visually-hidden, header *, footer *)').forEach(function (heading) {
      const name = heading.textContent.trim().replace(/\s+/g, ' ');
      // a pinned heading moves with the page, so go by the block it is pinned in
      let start = pageTop(heading);
      for (let el = heading; el && el.tagName !== 'MAIN'; el = el.parentElement) {
        if (getComputedStyle(el).position === 'sticky') start = pageTop(el.parentElement);
      }
      const top = Math.min(range, Math.max(0, start - 96));
      const before = sections[sections.length - 1];
      // skips the ones too close together to tell apart on the bar
      // and a heading repeated straight after itself, which is the same section
      if (!name || !heading.offsetHeight || (before && before.name === name) || (before && (top - before.top) / range * (barHeight - length) < 10)) return;
      sections.push({ name: name, top: sections.length ? top : 0 });
    });
    if (sections.length < 2) sections = [];
    sections.forEach(function (s) {
      s.mark = document.createElement('span');
      s.mark.className = 'scroll-pill__mark';
      s.mark.style.top = Math.round(markAt(s)) + 'px';
      bar.prepend(s.mark);
    });
  }

  // where the middle of the thumb sits when the page is at that section
  const markAt = function (s) { return s.top / range * (barHeight - length) + length / 2; };

  // a section counts once its heading is in the upper part of the window
  function sectionAt(top) {
    let i = sections.length - 1;
    if (top > range - 2) return i;
    while (i > 0 && sections[i].top > top + root.clientHeight * 0.3) i--;
    return i;
  }

  // the section a press at y goes to: right on it when y is close to its mark
  function nearMark(y) {
    return sections.find(function (s) { return Math.abs(markAt(s) - (y - bar.offsetTop)) < 8; });
  }

  // One note at a time, so a quick drag still plays every step of the scale
  function playSections() {
    const now = sectionAt(window.scrollY);
    if (noteTimer || !window.uiSound || now < 0 || now === noted) return;
    noted += now > noted ? 1 : -1;
    window.uiSound.play('detent', { el: bar, note: noted });
    noteTimer = setTimeout(function () {
      noteTimer = null;
      playSections();
    }, 60);
  }

  const thumbTop = function () { return Math.min(1, Math.max(0, window.scrollY / range)) * (barHeight - length); };

  function aim() {
    let to = moving ? 0.35 : 0;
    if (pointer) {
      const edge = Math.min(1, Math.max(0, (REACH - (window.innerWidth - pointer.x)) / (REACH - bar.offsetWidth)));
      const top = bar.offsetTop + thumbTop();
      const away = Math.max(top - pointer.y, 0, pointer.y - top - length);
      // half for reaching the edge, the rest for being level with the thumb
      to = Math.max(to, edge * (0.5 + 0.5 * Math.max(0, 1 - away / REACH)));
    }
    near.to = grab === null ? to : 1;
    press.to = grab === null ? 0 : 1;
  }

  function draw(settled) {
    const grown = Math.max(0, near.x);
    // whole pixels once it stops, so both ends are crisp
    const snap = settled ? Math.round : function (n) { return n; };
    const full = snap(length + grown * 8 + stretch.x);
    const height = snap(Math.max(24, full - squash.x));
    // grows from its middle, but never past the ends of the bar
    let top = snap(Math.min(barHeight - full, Math.max(0, thumbTop() + (length - full) / 2)));
    // squashed against the end it is pulled into: that side stays put
    if (pulledDown) top += full - height;
    // Scaled from its middle rather than resized: the browser rounds widths to
    // whole pixels, which made it lean to one side. The radius undoes the squeeze.
    const width = 6 + grown * 4 + press.x * 2;
    thumb.style.borderRadius = '6px / ' + width / 2 + 'px';
    thumb.style.height = height + 'px';
    thumb.style.transform = 'translateY(' + top + 'px) scaleX(' + width / 12 + ')';
    bar.style.setProperty('--near', Math.min(1, grown).toFixed(3));

    const naming = sections.length > 0 && (grab !== null || over);
    label.classList.toggle('is-shown', naming);
    if (!naming) return;
    const y = pointer ? pointer.y - bar.offsetTop : 0;
    const away = grab === null && pointer && (y < top || y > top + height);
    const mark = away && nearMark(pointer.y);
    const target = away ? (y - length / 2) / (barHeight - length) * range : window.scrollY;
    label.textContent = (mark || sections[sectionAt(target)]).name;
    const at = mark ? markAt(mark) : away ? y : top + height / 2;
    label.style.top = Math.min(barHeight - 20, Math.max(20, at)) + 'px';
  }

  function tick(now) {
    const dt = Math.min(0.032, (now - last) / 1000);
    last = now;
    aim();
    let busy = false;
    springs.forEach(function (s) {
      if (calm) {
        s.x = s.to;
        return;
      }
      s.v += ((s.to - s.x) * s.stiffness - s.v * s.damping) * dt;
      s.x += s.v * dt;
      if (Math.abs(s.to - s.x) < s.close && Math.abs(s.v) < s.close * 10) {
        s.x = s.to;
        s.v = 0;
      } else {
        busy = true;
      }
    });
    draw(!busy);
    frame = busy ? requestAnimationFrame(tick) : null;
  }

  function wake() {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function scrollPage(top, glide) {
    if (lenis) lenis.scrollTo(top, glide ? { duration: 0.6 } : { immediate: true });
    // Lenis ignores a move to where it last meant to go, even if the page has
    // since been scrolled away from there, so a drag always sets it as well
    if (!lenis || !glide) window.scrollTo({ top: top, behavior: 'instant' });
  }

  function dragTo(y, glide) {
    const room = barHeight - length;
    const top = y - bar.offsetTop - grab;
    const over = Math.max(-top, 0, top - room);
    if (over) pulledDown = top > 0;
    squash.to = calm ? 0 : 60 * over / (over + 120); // resists more the further it is pulled
    const mark = glide && nearMark(y);
    scrollPage(mark ? mark.top : Math.min(1, Math.max(0, top / room)) * range, glide);
  }

  window.addEventListener('scroll', function () {
    const top = window.scrollY;
    stretch.to = calm ? 0 : Math.min(28, Math.abs(top - lastTop) * 0.25);
    lastTop = top;
    moving = true;
    if (grab !== null) playSections();
    clearTimeout(idle);
    idle = setTimeout(function () {
      moving = false;
      stretch.to = 0;
      wake();
    }, 140);
    wake();
  }, { passive: true });

  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    if (!(e.buttons & 1)) release();
    pointer = { x: e.clientX, y: e.clientY };
    if (window.innerWidth - pointer.x < REACH || near.to) wake();
  }, { passive: true });
  root.addEventListener('pointerleave', function () {
    pointer = null;
    wake();
  });

  bar.addEventListener('pointerenter', function () {
    over = true;
    wake();
  });
  bar.addEventListener('pointerleave', function () {
    over = false;
    wake();
  });

  // Stops text being selected. Done here, as on pointerdown it would also stop
  // the mousemoves the blue cursor follows, leaving it behind until release
  bar.addEventListener('mousedown', function (e) { e.preventDefault(); });

  // Hold the thumb to drag it; press anywhere else and the page glides there
  bar.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    bar.setPointerCapture(e.pointerId);
    const at = e.clientY - bar.offsetTop - thumbTop();
    const onThumb = at >= 0 && at <= length;
    grab = onThumb ? at : length / 2;
    noted = sectionAt(window.scrollY);
    bar.classList.add('is-held');
    if (!onThumb) dragTo(e.clientY, true);
    wake();
  });
  bar.addEventListener('pointermove', function (e) {
    if (grab !== null && (e.buttons & 1) && (e.movementY || e.movementX)) dragTo(e.clientY);
  });
  function release() {
    if (grab === null) return;
    grab = null;
    squash.to = 0;
    bar.classList.remove('is-held');
    wake();
  }
  // Any of these can be the only one to arrive: a quick press and release can
  // end before the capture has begun, and then it is never reported as lost
  bar.addEventListener('lostpointercapture', release);
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);

  const watch = new ResizeObserver(measure);
  watch.observe(bar);
  watch.observe(document.body);
  measure();
})();

/**
 * Liquid dot: the blue cursor as a drop of water.
 *
 * It trails a tail when it moves, and melts into solid blue shapes it comes
 * near (SOLID below, and the scroll pill). In the filter bar on Projects it spreads
 * into a wash behind the filter it is on. Every shape is a distance function,
 * and a smooth minimum between two of them grows the neck that joins them. It
 * is drawn on a small canvas that follows the dot. Alone and at rest, the plain
 * .cursor element shows instead and nothing runs.
 */
(function initLiquidDot() {
  const SOLID = '.btn-fly:not(.btn-fly--outline), .scroll-top.active, .swiper-pagination-bullet-active';
  // cards take the dot in whole and glow with it, from the side it is on
  const CARDS = '.interests .features-item, .journey__stop:not(.journey--event), .design-tier__text, .portfolio-content, .log-card';
  const SIZE = 160;  // px, the canvas, as in main.css
  const NECK = 22;   // px apart at which two shapes start to reach for each other
  const TAIL = 32;   // px, the longest it stretches
  const root = document.documentElement;
  const dot = document.querySelector('.cursor');
  if (!dot || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  canvas.className = 'cursor-liquid';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);

  const bar = document.querySelector('.scroll-pill');
  const pill = document.querySelector('.scroll-pill__thumb');
  let here = false, onControl = false;  // pointer in the window; on a link or button
  let tail = null, pull = 0;
  let card = null, given = 0;           // the card being charged; how much of the dot it has taken
  let dipped = null, bath = null;       // the filter the dot has sunk into, and its bar
  let frame = null, last = 0, wokenAt = 0;

  const clamp = function (n) { return Math.min(1, Math.max(0, n)); };
  const ease = function (t) { t = clamp(t); return t * t * (3 - 2 * t); };

  function boxOf(el) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const half = { x: r.width / 2, y: r.height / 2 };
    const radius = el === pill ? half.x : parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    return { x: r.left + half.x, y: r.top + half.y, half: half, radius: Math.min(radius, half.x, half.y), isPill: el === pill };
  }

  // distance from a point to a rounded box, negative inside
  function toBox(b, x, y) {
    const dx = Math.abs(x - b.x) - b.half.x + b.radius;
    const dy = Math.abs(y - b.y) - b.half.y + b.radius;
    const ox = Math.max(dx, 0), oy = Math.max(dy, 0);
    return Math.sqrt(ox * ox + oy * oy) + Math.min(Math.max(dx, dy), 0) - b.radius;
  }

  function charge(next, e) {
    if (card && card !== next) card.classList.remove('is-charged');
    card = next;
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--glow-x', ((e.clientX - r.left) / r.width * 24 - 12).toFixed(1) + 'px');
    card.style.setProperty('--glow-y', ((e.clientY - r.top) / r.height * 24 - 12).toFixed(1) + 'px');
    card.classList.add('is-charged');
  }

  // The filter bar: the wash (::after in main.css) starts as the dot, glides from
  // filter to filter, and gathers into the dot again on the way out
  function dip(li, e) {
    const next = li ? li.parentElement : null;
    if (li === dipped) return;
    const to = next || bath;
    const around = to.getBoundingClientRect();
    const size = parseFloat(getComputedStyle(dot).width) || 0;
    const x = Math.min(around.width, Math.max(0, e.clientX - around.left));
    const y = Math.min(around.height, Math.max(0, e.clientY - around.top));
    const drop = [y - size / 2, around.width - x - size / 2, around.height - y - size / 2, x - size / 2];
    const inset = function (sides) { to.style.setProperty('--dip', sides.map(function (n) { return n.toFixed(1) + 'px'; }).join(' ')); };
    if (!next) {
      to.classList.remove('is-dipped', 'is-gliding');
      inset(drop);
    } else {
      if (!bath) {
        to.classList.add('no-dip');
        inset(drop);
        getComputedStyle(to, '::after').left; // start from the dot, then spread
        to.classList.remove('no-dip');
        given = 1;
      }
      const at = li.getBoundingClientRect();
      const leftward = dipped && at.left < dipped.getBoundingClientRect().left;
      to.style.setProperty('--dip-left', leftward ? '0.3s' : '0.5s');
      to.style.setProperty('--dip-right', leftward ? '0.5s' : '0.3s');
      to.classList.toggle('is-gliding', !!bath);
      to.classList.add('is-dipped');
      inset([0, around.right - at.right, 0, at.left - around.left]);
    }
    dipped = li;
    bath = next;
  }

  function hide() {
    canvas.style.display = 'none';
    dot.style.opacity = '';
  }

  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const style = getComputedStyle(dot);
    const at = dot.getBoundingClientRect();
    let r = at.width / 2, x = at.left + r, y = at.top + r;
    if (!here || !r || style.visibility === 'hidden') {
      hide();
      tail = null;
      pull = 0;
      frame = now - wokenAt < 700 ? requestAnimationFrame(tick) : null;
      return;
    }

    // the scroll bar draws the dot in: it vanishes into the pill, or sits in the track as a bead
    const hasBar = bar && bar.offsetWidth > 0;
    pull += ((hasBar && !onControl ? 1 : 0) - pull) * (1 - Math.exp(-dt * 14));
    if (hasBar) {
      const center = window.innerWidth - bar.offsetWidth / 2;
      const amount = ease((30 - (center - x)) / 22) * pull;
      x += (center - x) * amount;
      r += (pill.getBoundingClientRect().width / 2 - r) * amount;
    }

    given += ((card || dipped ? 1 : 0) - given) * (1 - Math.exp(-dt * 16));
    r *= 1 - given;

    tail = tail || { x: x, y: y };
    const follow = 1 - Math.exp(-dt * 18);
    tail.x += (x - tail.x) * follow;
    tail.y += (y - tail.y) * follow;
    let length = Math.hypot(tail.x - x, tail.y - y);
    if (length > TAIL) {
      tail.x = x + (tail.x - x) * TAIL / length;
      tail.y = y + (tail.y - y) * TAIL / length;
      length = TAIL;
    }

    const near = [];
    if (!root.classList.contains('glightbox-open') && !document.body.classList.contains('glightbox-open')) {
      const shapes = Array.from(document.querySelectorAll(SOLID));
      if (hasBar && !bar.classList.contains('is-held')) shapes.push(pill);
      shapes.forEach(function (el) {
        const b = boxOf(el);
        const away = b && toBox(b, x, y);
        if (!b || away > NECK + r + length) return;
        // the neck lets go once the dot is well inside
        b.neck = NECK * clamp((away + 5) / 14);
        near.push(b);
      });
    }

    if (r < 0.4) {
      hide();
      dot.style.opacity = 0;
    } else if (length < 0.4 && !near.length && given < 0.02) hide();
    else draw(x, y, r, length, near, style.backgroundColor);
    frame = now - wokenAt < 700 || length > 0.4 ? requestAnimationFrame(tick) : null;
  }

  function draw(x, y, r, length, near, color) {
    const dpr = window.devicePixelRatio || 1;
    const size = Math.round(SIZE * dpr);
    if (canvas.width !== size) canvas.width = canvas.height = size;
    const left = Math.round((x - SIZE / 2) * dpr) / dpr, top = Math.round((y - SIZE / 2) * dpr) / dpr;
    canvas.style.display = 'block';
    canvas.style.transform = 'translate(' + left + 'px, ' + top + 'px)';
    dot.style.opacity = 0;

    // a drop: round at the dot, thinning toward the tail, about the same amount of water
    const stretch = length / TAIL;
    const front = r * (1 - 0.15 * stretch), back = r * (1 - 0.7 * stretch);
    const ux = length ? (tail.x - x) / length : 0, uy = length ? (tail.y - y) / length : 0;
    const slope = length > front - back ? (front - back) / length : 1;
    const flat = Math.sqrt(1 - slope * slope);
    function toDrop(px, py) {
      const along = px * ux + py * uy, across = Math.abs(px * uy - py * ux);
      const side = along * flat - across * slope;
      if (slope === 1 || side < 0) return Math.sqrt(px * px + py * py) - front;
      if (side > flat * length) return Math.sqrt((along - length) * (along - length) + across * across) - back;
      return across * flat + along * slope - front;
    }

    const image = ctx.createImageData(size, size);
    for (let j = 0, i = 3; j < size; j++) {
      const py = top + (j + 0.5) / dpr;
      for (let c = 0; c < size; c++, i += 4) {
        const px = left + (c + 0.5) / dpr;
        const drop = toDrop(px - x, py - y);
        if (drop > NECK) continue;
        let both = drop, ink = 1;
        for (let n = 0; n < near.length; n++) {
          const b = near[n], to = toBox(b, px, py), k = b.neck;
          const mix = k > 0 ? Math.max(0, k - Math.abs(to - drop)) / k : 0;
          both = Math.min(both, Math.min(to, drop) - mix * mix * k / 4);
          // Leave the shape itself alone, so its label stays readable. The pill can
          // be greyer than the dot, so there the blue fades out into it instead.
          let own = clamp(to + 2); // overlaps by a pixel, so no seam shows
          if (b.isPill) own = Math.max(own, clamp(1 - Math.max(0, drop) / (k + 1)));
          ink = Math.min(ink, own);
        }
        const inside = clamp(0.5 - both * dpr);
        if (inside) image.data[i] = 255 * inside * ink;
      }
    }
    ctx.putImageData(image, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, size, size);
    ctx.globalCompositeOperation = 'source-over';
  }

  function wake() {
    wokenAt = performance.now();
    if (frame) return;
    last = wokenAt;
    frame = requestAnimationFrame(tick);
  }

  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    here = true;
    onControl = !!(e.target.closest && e.target.closest('a, button'));
    charge(e.target.closest ? e.target.closest(CARDS) : null, e);
    dip(e.target.closest ? e.target.closest('.portfolio-filters li') : null, e);
    wake();
  }, { passive: true });
  // a still dot can have shapes move or change color under it
  ['scroll', 'click', 'pointerup'].forEach(function (type) {
    window.addEventListener(type, function () { if (here) wake(); }, { passive: true });
  });
  root.addEventListener('pointerleave', function (e) {
    here = false;
    charge(null);
    dip(null, e);
    wake();
  });
})();

/**
 * Slides easter egg — a restaging of Android's developer-mode unlock.
 *
 * Seven clicks on the already-active "Philosophy" nav item reveal a "Slides"
 * item beside it, the way seven taps on Build number reveal Developer options.
 * Follows AOSP BuildNumberPreferenceController: seven taps, the countdown only
 * starts once fewer than TAPS - 2 remain (so the first two clicks are silent,
 * which is what makes the third one land), and there is no time-based reset —
 * the count lives until the page is reloaded.
 *
 * Only philosophy.html carries the hooks, so this no-ops on every other page.
 */
(function () {
  const TAPS = 7;

  // COPY SLOT: the three toast strings.
  const UNLOCKED = 'You are now a presenter!';
  const ALREADY = 'No need, you already have the slides.';
  function countdownMessage(n) {
    // AOSP uses an ICU plural here; "1 steps" reads broken.
    return 'You are now ' + n + (n === 1 ? ' step' : ' steps') + ' away from the slides.';
  }

  function initDeckEgg() {
    const trigger = document.querySelector('.js-deck-egg');
    const item = document.getElementById('deck-egg');
    const toast = document.getElementById('egg-toast');
    if (!trigger || !item || !toast) return;

    let countdown = TAPS;
    let hideTimer = 0;

    function say(message) {
      toast.textContent = message;
      toast.classList.add('is-visible');
      // Restart the dismissal rather than letting messages stack.
      clearTimeout(hideTimer);
      hideTimer = setTimeout(function () {
        toast.classList.remove('is-visible');
      }, 2000);
    }

    function reveal() {
      // Lifts the toast clear of the button — they share the bottom-centre slot.
      document.body.classList.add('deck-unlocked');
      item.classList.add('is-revealed');
    }

    trigger.addEventListener('click', function (e) {
      // It links to the page you are already on, and the reload would reset
      // the count on every click. Suppressing it is the whole mechanism.
      e.preventDefault();

      if (countdown < 0) {
        say(ALREADY);
        return;
      }

      countdown--;

      if (countdown === 0) {
        countdown = -1;
        reveal();
        say(UNLOCKED);
        if (typeof gtag === 'function') {
          gtag('event', 'easter_egg_deck');
        }
      } else if (countdown < TAPS - 2) {
        say(countdownMessage(countdown));
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDeckEgg);
  } else {
    initDeckEgg();
  }
})();

/**
 * Analytics events
 * contact_click      method (email | linkedin | instagram), link_location (header | footer | page)
 * select_content     a portfolio card was opened; item_id is the case-study filename
 * portfolio_filter   filter_name is the filter's label (All, Digital, Furniture, ...)
 * case_study_scroll  percent_scrolled 25/50/75/100, once each per page view
 * project_name comes from the gtag('config') call in each case-study page's <head>.
 */
(function () {
  function track(name, params) {
    if (typeof window.gtag === 'function') {
      window.gtag('event', name, params);
    }
  }

  const CONTACT_METHODS = [
    ['mail.google.com', 'email'],
    ['mailto:', 'email'],
    ['linkedin.com/in/harshitaak', 'linkedin'],
    ['instagram.com/harshittaak', 'instagram']
  ];

  document.addEventListener('click', function (e) {
    const link = e.target.closest('a[href]');
    if (link) {
      const href = link.getAttribute('href');
      const match = CONTACT_METHODS.find(function (m) { return href.includes(m[0]); });
      if (match) {
        track('contact_click', {
          method: match[1],
          link_location: link.closest('#footer') ? 'footer' : link.closest('#header') ? 'header' : 'page'
        });
      }
      if (link.classList.contains('portfolio-link')) {
        // "Samsung%20Fam.html" -> "Samsung Fam", matching project_name on that page
        track('select_content', {
          content_type: 'case_study',
          item_id: decodeURIComponent(href.split('/').pop().replace(/\.html$/, ''))
        });
      }
    }

    const filter = e.target.closest('.isotope-filters li');
    if (filter) {
      track('portfolio_filter', { filter_name: filter.textContent.trim() });
    }
  });

  // Case-study scroll depth. GA4's built-in scroll event only fires at 90%.
  const config = (window.dataLayer || []).find(function (args) {
    return args[0] === 'config' && args[2] && args[2].project_name;
  });
  if (!config) return;

  const projectName = config[2].project_name;
  const thresholds = [25, 50, 75, 100];

  function checkScrollDepth() {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const percent = scrollable > 0 ? (window.scrollY / scrollable) * 100 : 100;
    while (thresholds.length && percent >= thresholds[0] - 1) {
      track('case_study_scroll', {
        project_name: projectName,
        percent_scrolled: thresholds.shift()
      });
    }
    if (!thresholds.length) {
      window.removeEventListener('scroll', checkScrollDepth);
    }
  }

  window.addEventListener('scroll', checkScrollDepth, { passive: true });
})();
