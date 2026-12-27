'use strict';

(() => {
  const container = document.getElementById('particles-js');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const gold = ['#ffce75', '#f5b746', '#ffe29c'];
  const bronze = ['#a65d25', '#8b4e20', '#bd7738'];
  const stars = [];
  let width = 0, height = 0, baseCount = 0, frame, last = 0;
  let pointer = null;

  function particle(x, y) {
    // Original speed 5, converted from per-frame steps at 60 Hz to pixels/second.
    return {
      x, y, vx: (Math.random() - .5) * 150, vy: (Math.random() - .5) * 150,
      r: 1 + Math.random() * 6, shade: Math.floor(Math.random() * gold.length)
    };
  }

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    for (const star of stars) {
      star.x *= w / width;
      star.y *= h / height;
    }
    width = w;
    height = h;
    const scale = Math.min(1.5, devicePixelRatio);
    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const count = Math.min(240, Math.ceil(width * height / 10000));
    const target = count + stars.length - baseCount;
    if (stars.length > target) stars.splice(0, stars.length - target);
    while (stars.length < target) stars.push(particle(Math.random() * width, Math.random() * height));
    baseCount = count;
  }

  function advance(star, dt) {
    star.x += star.vx * dt;
    star.y += star.vy * dt;
    if (pointer) {
      const dx = star.x - pointer.x, dy = star.y - pointer.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 0 && distance < 60) {
        const push = 600 * dt * (1 - (distance / 60) ** 2) / distance;
        star.x += dx * push;
        star.y += dy * push;
      }
    }
    const r = star.r;
    if (star.x < -r || star.x > width + r) {
      star.x = star.x < 0 ? width + r : -r;
      star.y = Math.random() * height;
    } else if (star.y < -r || star.y > height + r) {
      star.y = star.y < 0 ? height + r : -r;
      star.x = Math.random() * width;
    }
  }

  // Let a sample of the background particles travel over the opaque contact panel.
  const mark = document.querySelector('.sent-mark');
  let celebration;
  function finishCheck() {
    if (!celebration) return;
    celebration.overlay.remove();
    mark.classList.remove('gathering');
    celebration = null;
  }

  document.querySelector('.form-message').addEventListener('message-sent', () => {
    if (!canvas.isConnected || reduce.matches || !stars.length) return;
    finishCheck();
    const overlay = document.createElement('canvas');
    overlay.className = 'sent-particles';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.width = canvas.width;
    overlay.height = canvas.height;
    overlay.style.width = width + 'px';
    overlay.style.height = height + 'px';
    const pen = overlay.getContext('2d');
    if (!pen) return;
    pen.setTransform(overlay.width / width, 0, 0, overlay.height / height, 0, 0);
    document.body.append(overlay);
    const path = mark.querySelector('path');
    const length = path.getTotalLength();
    const count = Math.min(stars.length, 32);
    const points = Array.from({ length: count }, (_, i) =>
      path.getPointAtLength(length * i / Math.max(count - 1, 1)));
    celebration = { overlay, pen, points, start: performance.now() };
    mark.classList.add('gathering');
  });

  function drawCheck(now, palette) {
    const { pen, points, start } = celebration;
    const elapsed = now - start;
    const rect = mark.getBoundingClientRect();
    if (elapsed >= 1850 || !rect.width) return finishCheck();
    const phase = Math.max(0, Math.min(1, elapsed / 720, (1850 - elapsed) / 500));
    const mix = phase * phase * (3 - 2 * phase);
    if (elapsed > 1350) mark.classList.remove('gathering');
    pen.clearRect(0, 0, width, height);
    pen.globalAlpha = Math.min(1, mix * 4);
    pen.strokeStyle = palette[0];
    pen.lineWidth = 3.5;
    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    pen.beginPath();
    for (const [i, point] of points.entries()) {
      const star = stars[i];
      const x = star.x + (rect.left + point.x * rect.width / 100 - star.x) * mix;
      const y = star.y + (rect.top + point.y * rect.height / 100 - star.y) * mix;
      pen.fillStyle = palette[star.shade];
      const radius = star.r + (3.5 - star.r) * mix;
      const dot = new Path2D();
      dot.arc(x, y, radius, 0, Math.PI * 2);
      pen.fill(dot);
      pen.lineTo(x, y);
    }
    if (mix > .98) pen.stroke();
  }

  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (now - last < 15) return;
    const dt = Math.min((now - last) / 1000, .05);
    last = now;
    const day = document.documentElement.dataset.theme === 'day';
    const palette = day ? bronze : gold;
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = day ? '#a5632e' : '#e9b953';
    const gathered = celebration?.points.length || 0;
    for (let i = 0; i < stars.length; i++) {
      const star = stars[i];
      advance(star, dt);
      for (let j = gathered; j < i; j++) {
        const other = stars[j];
        const d2 = (other.x - star.x) ** 2 + (other.y - star.y) ** 2;
        if (d2 >= 150 ** 2) continue;
        ctx.globalAlpha = (1 - Math.sqrt(d2) / 150) * (day ? .65 : .8);
        ctx.beginPath();
        ctx.moveTo(star.x, star.y);
        ctx.lineTo(other.x, other.y);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    for (let i = gathered; i < stars.length; i++) {
      const star = stars[i];
      ctx.fillStyle = palette[star.shade];
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, 2 * Math.PI);
      ctx.fill();
    }
    if (celebration) drawCheck(now, palette);
  }

  function refresh() {
    finishCheck();
    cancelAnimationFrame(frame);
    pointer = null;
    if (reduce.matches || document.hidden) {
      canvas.remove();
      return;
    }
    container.append(canvas);
    resize();
    last = performance.now();
    frame = requestAnimationFrame(draw);
  }

  window.addEventListener('pointermove', event => {
    if (event.pointerType !== 'touch') pointer = { x: event.clientX, y: event.clientY };
  });
  document.addEventListener('pointerleave', () => { pointer = null; });
  window.addEventListener('click', event => {
    if (!canvas.isConnected || !baseCount || !event.detail) return;
    // Retire the oldest particles after 30 clicks to bound the cost of linking pairs.
    if (stars.length >= baseCount + 90) stars.splice(0, 3);
    for (let i = 0; i < 3; i++) stars.push(particle(event.clientX, event.clientY));
  });
  window.addEventListener('resize', () => { finishCheck(); resize(); });
  document.addEventListener('visibilitychange', refresh);
  reduce.addEventListener('change', refresh);
  refresh();
})();
