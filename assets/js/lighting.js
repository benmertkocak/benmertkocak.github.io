'use strict';

(() => {
  const root = document.documentElement;
  const handle = document.querySelector('.light-pull');
  const pendant = handle.querySelector('.pendant');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let drag = null;
  let ignoreClick = false;
  let switching = false;

  function describe() {
    const day = root.dataset.theme === 'day';
    handle.setAttribute('aria-pressed', String(day));
    handle.title = 'Pull or click to switch to ' + (day ? 'night' : 'day') + ' mode';
  }

  function change() {
    const theme = root.dataset.theme === 'day' ? 'night' : 'day';
    root.dataset.theme = theme;
    describe();
    try { localStorage.setItem('mert-theme', theme); } catch { /* Private browsing */ }
  }

  async function toggle() {
    if (switching) return;
    if (reduced.matches || !document.startViewTransition) return change();
    switching = true;
    const rect = pendant.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const transition = document.startViewTransition(change);
    try {
      await transition.ready;
      const at = 'px at ' + x + 'px ' + y + 'px)';
      root.animate({ clipPath: ['circle(0' + at, 'circle(' + radius + at] }, {
        pseudoElement: '::view-transition-new(root)', duration: 570, easing: 'cubic-bezier(.2,.65,.24,1)'
      });
    } catch { /* The browser may skip the transition when the tab is hidden. */ }
    finally { await transition.finished; switching = false; }
  }

  handle.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || drag) return;
    ignoreClick = false;
    drag = { id: event.pointerId, y: event.clientY, moved: false };
    handle.setPointerCapture(event.pointerId);
    handle.classList.add('dragging');
  });

  handle.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const distance = event.clientY - drag.y;
    if (Math.abs(distance) > 6) drag.moved = true;
    const limit = innerWidth < 1250 ? 24 : 52;
    handle.style.setProperty('--pull', Math.min(limit, Math.max(0, distance * .75)) + 'px');
  });

  function release(event) {
    if (event.pointerId !== drag?.id) return;
    const pulled = event.clientY - drag.y >= 18;
    ignoreClick = drag.moved || pulled;
    drag = null;
    handle.classList.remove('dragging');
    handle.style.removeProperty('--pull');
    if (pulled && event.type === 'pointerup') toggle();
  }

  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    handle.addEventListener(type, release);
  }
  handle.addEventListener('click', event => {
    if (event.detail && ignoreClick) return;
    if (!reduced.matches) {
      pendant.animate({ transform: ['translateY(0)', 'translateY(9px)', 'translateY(0)'] },
        { duration: 280, easing: 'ease-out' });
    }
    toggle();
  });
  describe();

  // Move the glyphs only, leaving the clickable areas in place.
  const social = document.querySelector('.social-links');
  const icons = social.querySelectorAll('a');
  function resetIcons() {
    for (const link of icons) link.style.removeProperty('--magnet');
  }
  social.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || reduced.matches) return;
    for (const link of icons) {
      const rect = link.getBoundingClientRect();
      const x = event.clientX - rect.left - rect.width / 2;
      const y = event.clientY - rect.top - rect.height / 2;
      const strength = .44 * Math.max(0, 1 - Math.hypot(x, y) / 50);
      link.style.setProperty('--magnet', 'translate(' + x * strength + 'px,' + y * strength + 'px)');
    }
  });
  social.addEventListener('pointerleave', resetIcons);
  social.addEventListener('pointercancel', resetIcons);
  reduced.addEventListener('change', resetIcons);

  for (const card of document.querySelectorAll('.service-item')) {
    card.addEventListener('pointermove', event => {
      if (reduced.matches || event.pointerType !== 'mouse') return;
      const bounds = card.getBoundingClientRect();
      card.style.setProperty('--x', (event.clientX - bounds.left) + 'px');
      card.style.setProperty('--y', (event.clientY - bounds.top) + 'px');
    });
    card.addEventListener('pointerleave', () => {
      card.style.removeProperty('--x');
      card.style.removeProperty('--y');
    });
  }
})();
