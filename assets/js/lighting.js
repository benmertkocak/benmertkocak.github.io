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

  const cord = handle.querySelector('.cord');
  let angle = 0, extension = 0, frame = 0;

  function pose(a, length) {
    angle = a;
    extension = length;
    cord.style.transform = 'rotate(' + a + 'rad)';
    cord.style.setProperty('--pull', length + 'px');
  }

  // The reel retracts faster than the bulb swings. Both decay independently.
  function settle(speed = 0) {
    cancelAnimationFrame(frame);
    if (reduced.matches) return pose(0, 0);
    const start = performance.now();
    const a = angle, stretch = extension;
    const frequency = Math.sqrt(9000 / (handle.offsetHeight - 16));
    function tick(now) {
      const t = Math.max(0, now - start) / 1000;
      if (t > (a || speed ? 1.8 : .7) || reduced.matches) return pose(0, 0);
      const swing = a * Math.cos(frequency * t) + (speed + 3.5 * a) / frequency * Math.sin(frequency * t);
      pose(swing * Math.exp(-3.5 * t), stretch * Math.exp(-10 * t) * Math.cos(17 * t));
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }

  handle.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || drag) return;
    cancelAnimationFrame(frame);
    ignoreClick = false;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false,
      time: event.timeStamp, speed: 0, angle, extension, radius: handle.offsetHeight - 16 };
    handle.setPointerCapture(event.pointerId);
    handle.classList.add('dragging');
  });

  handle.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) > 6) drag.moved = true;
    const limit = innerWidth < 1250 ? 24 : 52;
    const length = Math.min(limit, Math.max(0, drag.extension + dy * .75));
    const a = Math.max(-.55, Math.min(.55, drag.angle - Math.atan2(dx, drag.radius + length)));
    const dt = Math.max(8, event.timeStamp - drag.time);
    drag.speed = Math.max(-3, Math.min(3, (a - angle) * 1000 / dt));
    drag.time = event.timeStamp;
    pose(a, length);
  });

  function release(event) {
    if (event.pointerId !== drag?.id) return;
    const pulled = event.clientY - drag.y >= 18;
    ignoreClick = drag.moved || pulled;
    settle(event.timeStamp - drag.time < 80 ? drag.speed : 0);
    drag = null;
    handle.classList.remove('dragging');
    if (pulled && event.type === 'pointerup') toggle();
  }

  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    handle.addEventListener(type, release);
  }
  handle.addEventListener('click', event => {
    if (event.detail && ignoreClick) return;
    if (!reduced.matches) {
      pose(angle, 10);
      settle(.45);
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

  const portrait = document.querySelector('.avatar-box');
  let audio;
  async function scanSound() {
    if (!window.AudioContext || navigator.userActivation?.hasBeenActive === false) return;
    const started = performance.now();
    try {
      audio ??= new AudioContext();
      if (audio.state !== 'running') await audio.resume();
      // A blocked hover must never replay later when the page receives a click.
      if (performance.now() - started > 200 || document.hidden || reduced.matches) return;
      const now = audio.currentTime;
      const sweep = audio.createOscillator();
      const volume = audio.createGain();
      sweep.frequency.setValueAtTime(950, now);
      sweep.frequency.exponentialRampToValueAtTime(340, now + .91);
      sweep.frequency.setValueAtTime(790, now + .98);
      sweep.frequency.exponentialRampToValueAtTime(1080, now + 1.06);
      volume.gain.setValueAtTime(0, now);
      volume.gain.linearRampToValueAtTime(.018, now + .12);
      volume.gain.linearRampToValueAtTime(0, now + .94);
      volume.gain.setValueAtTime(0, now + .98);
      volume.gain.linearRampToValueAtTime(.014, now + 1);
      volume.gain.linearRampToValueAtTime(0, now + 1.14);
      sweep.connect(volume).connect(audio.destination);
      sweep.start(now);
      sweep.stop(now + 1.15);
    } catch {
      // The visual scan still works when the browser disallows audio.
    }
  }
  function scan() {
    if (reduced.matches || portrait.classList.contains('scanning')) return;
    portrait.classList.add('scanning');
    scanSound();
  }
  portrait.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') scan();
  });
  portrait.addEventListener('click', scan);
  function endScan(event) {
    if (event.animationName === 'scan-grid') portrait.classList.remove('scanning');
  }
  portrait.addEventListener('animationend', endScan);
  portrait.addEventListener('animationcancel', endScan);

  // Delegate to include project and blog cards loaded after the initial render.
  const panel = document.querySelector('.main-content');
  let litCard;
  function clearLight() {
    if (!litCard) return;
    litCard.style.removeProperty('--x');
    litCard.style.removeProperty('--y');
    litCard = null;
  }
  panel.addEventListener('pointermove', event => {
    if (reduced.matches || event.pointerType !== 'mouse') return;
    const card = event.target.closest('.service-item, .project-item > a, .blog-post-item > a, .tech-stack');
    if (litCard !== card) clearLight();
    if (!card) return;
    litCard = card;
    const bounds = card.getBoundingClientRect();
    card.style.setProperty('--x', (event.clientX - bounds.left) + 'px');
    card.style.setProperty('--y', (event.clientY - bounds.top) + 'px');
  });
  panel.addEventListener('pointerleave', clearLight);
  panel.addEventListener('scroll', clearLight, { passive: true });
  reduced.addEventListener('change', clearLight);
})();
