(() => {
  const canvas = document.getElementById('hero-ink');
  if (!canvas) return;
  const ink = canvas.getContext('2d');
  if (!ink) return;

  const illustration = canvas.parentElement;
  const hero = illustration.parentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: 0, y: 0, active: false, until: 0 };
  const scene = { x: 0, y: 0 };
  let width;
  let height;
  let stems;
  let fireflies;
  let palette;
  let frame = 0;
  let renderedAt = 0;

  function refreshPalette() {
    const style = getComputedStyle(illustration);
    palette = ['front', 'back', 'moon', 'firefly'].map((color) =>
      style.getPropertyValue(`--ink-${color}`).trim()
    );
    scheduleDraw();
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    ink.setTransform(scale, 0, 0, scale, 0, 0);

    // Seed the sketch so resizing and changing themes keep the same landscape.
    let seed = 7163;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const count = Math.ceil(width / 5.5);
    stems = Array.from({ length: count }, (_, index) => {
      const x = (index + random()) * width / count;
      const depth = random();
      const ridge = Math.sin(x / width * Math.PI * 3 + 0.7);
      return {
        x,
        y: height * (0.93 + depth * 0.09 + ridge * 0.04),
        length: Math.min(110, height * 0.22) * (0.22 + random() * 0.83),
        lean: (random() - 0.45) * 26,
        depth,
        seedHead: random() < 0.24,
        bend: 0,
      };
    }).sort((a, b) => a.depth - b.depth);
    fireflies = Array.from({ length: Math.ceil(width / 48) + 4 }, () => ({
      x: width * (0.03 + random() * 0.94),
      y: height * (0.52 + random() * 0.39),
      radius: 1 + random() * 1.9,
      dx: 0,
      dy: 0,
    }));
    scheduleDraw();
  }

  function drawMoon(color) {
    const compact = width < 660;
    const radius = compact ? 12 : 19;
    const x = Math.round(width * (compact ? 0.24 : 0.49) + scene.x * 2.1);
    const y = Math.round(height * (compact ? 0.58 : 0.38) + scene.y * 2.1);
    const halo = ink.createRadialGradient(x, y, radius * 0.55, x, y, radius * 4.1);
    halo.addColorStop(0, '#fff0b9ad');
    halo.addColorStop(0.29, '#dccff453');
    halo.addColorStop(1, '#c6d8ff00');
    ink.fillStyle = halo;
    ink.fillRect(x - radius * 5, y - radius * 5, radius * 10, radius * 10);
    ink.fillStyle = color;
    const step = compact ? 2 : 3;
    for (let row = -radius; row < radius; row += step) {
      const halfWidth = Math.floor(Math.sqrt(radius * radius - row * row) / step) * step;
      ink.fillRect(x - halfWidth, y + row, halfWidth * 2, step);
    }
  }

  function approach(value, target, spacing) {
    return Math.abs(target - value) < 0.11 ? target : value + (target - value) * spacing;
  }

  function draw(now) {
    frame = 0;
    const elapsed = renderedAt ? Math.min(40, now - renderedAt) : 16;
    renderedAt = now;
    const [front, back, moonlight, firelight] = palette;
    const reach = Math.min(115, Math.max(70, width * 0.24));
    const spacing = 1 - Math.exp(-elapsed / 85);
    let moving = now < pointer.until;
    const interaction = pointer.active || moving;
    const targetX = interaction ? (0.5 - pointer.x / width) * 17 : 0;
    const targetY = interaction ? (0.5 - pointer.y / height) * 11 : 0;
    scene.x = approach(scene.x, targetX, spacing);
    scene.y = approach(scene.y, targetY, spacing);
    if (scene.x !== targetX || scene.y !== targetY) moving = true;
    illustration.style.setProperty('--scene-x', `${scene.x.toFixed(2)}px`);
    illustration.style.setProperty('--scene-y', `${scene.y.toFixed(2)}px`);

    ink.clearRect(0, 0, width, height);
    ink.lineCap = 'round';
    drawMoon(moonlight);
    const grassReach = reach * 1.05;
    for (const stem of stems) {
      const { x, y, length, lean, depth, seedHead } = stem;
      const dx = x + lean - pointer.x;
      const dy = (y - length * 0.65 - pointer.y) * 0.55;
      const weight = interaction ? Math.max(0, 1 - Math.hypot(dx, dy) / grassReach) : 0;
      const target = (dx < 0 ? -1 : 1) * weight * weight * 68;
      stem.bend = approach(stem.bend, target, spacing);
      if (stem.bend !== target) moving = true;
      const tipX = x + lean + stem.bend;
      const tipY = y - length + Math.abs(stem.bend) * 0.25;
      ink.strokeStyle = depth > 0.48 ? front : back;
      ink.globalAlpha = 0.26 + depth * 0.48;
      ink.lineWidth = 0.9 + depth * 1.3;
      ink.beginPath();
      ink.moveTo(x, y);
      ink.quadraticCurveTo(x + stem.bend * 0.16, y - length * 0.59, tipX, tipY);
      ink.stroke();

      if (seedHead) {
        const direction = lean < 0 ? -1 : 1;
        ink.beginPath();
        ink.moveTo(tipX, tipY);
        ink.quadraticCurveTo(tipX + direction * 5, tipY - 1, tipX + direction * 7, tipY - 8);
        ink.moveTo(tipX, tipY);
        ink.quadraticCurveTo(tipX - direction * 3, tipY - 4, tipX - direction * 3, tipY - 9);
        ink.stroke();
        ink.fillStyle = depth > 0.6 ? '#d2b975' : back;
        ink.beginPath();
        ink.ellipse(tipX, tipY - 2, 1.8, 3.2, Math.atan((lean + stem.bend) / length), 0, Math.PI * 2);
        ink.fill();
      }
    }

    for (const fly of fireflies) {
      const dx = fly.x - pointer.x;
      const dy = fly.y - pointer.y;
      const distance = Math.hypot(dx, dy);
      const strength = interaction ? Math.max(0, 1 - distance / (reach * 1.7)) : 0;
      const driftX = strength * (dx * 0.53 + 19);
      const driftY = strength * (dy * 0.45 - 36);
      fly.dx = approach(fly.dx, driftX, spacing * 0.78);
      fly.dy = approach(fly.dy, driftY, spacing * 0.78);
      if (fly.dx !== driftX || fly.dy !== driftY) moving = true;
      const x = Math.round(fly.x + fly.dx);
      const y = Math.round(fly.y + fly.dy);
      const radius = fly.radius + strength * 1.5;
      ink.globalAlpha = 0.75 + strength * 0.25;
      ink.fillStyle = firelight;
      ink.shadowColor = firelight;
      ink.shadowBlur = 8 + strength * 9;
      ink.fillRect(x, y, radius, radius);
    }
    ink.shadowBlur = 0;
    ink.globalAlpha = 1;
    if (moving) scheduleDraw();
    else renderedAt = 0;
  }

  function scheduleDraw() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function pointAt(event) {
    if (reducedMotion.matches) return;
    const bounds = canvas.getBoundingClientRect();
    pointer.x = event.clientX - bounds.left;
    pointer.y = event.clientY - bounds.top;
    pointer.active = true;
    pointer.until = event.pointerType === 'touch' ? performance.now() + 190 : 0;
    scheduleDraw();
  }

  function release() {
    pointer.active = false;
    scheduleDraw();
  }

  hero.addEventListener('pointermove', pointAt);
  hero.addEventListener('pointerdown', pointAt);
  hero.addEventListener('pointerleave', release);
  hero.addEventListener('pointercancel', release);
  hero.addEventListener('pointerup', (event) => {
    if (event.pointerType !== 'mouse') release();
  });
  reducedMotion.addEventListener('change', () => {
    pointer.active = false;
    pointer.until = 0;
    scene.x = 0;
    scene.y = 0;
    resize();
  });
  new ResizeObserver(resize).observe(illustration);
  new MutationObserver(refreshPalette).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
  illustration.classList.add('is-ready');
  refreshPalette();
  resize();
})();
