(() => {
  const vertexSource = `
    attribute vec2 position;
    varying vec2 screen;
    void main() {
      screen = vec2(position.x + 1.0, 1.0 - position.y) * 0.5;
      gl_Position = vec4(position, 0.0, 1.0);
    }
  `;

  const fragmentSource = `
    precision highp float;

    uniform sampler2D previousFrame;
    uniform sampler2D currentFrame;
    uniform float dissolve;
    uniform vec2 crop;
    uniform vec2 cropCenter;
    uniform vec2 viewport;
    uniform float aspect;
    uniform vec2 cursor;
    uniform vec2 stroke;
    uniform float pressure;
    varying vec2 screen;

    float hash(vec2 point) {
      return fract(sin(dot(point, vec2(117.3, 271.9))) * 43758.5453);
    }

    float noise(vec2 point) {
      vec2 cell = floor(point);
      vec2 f = fract(point);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(cell), hash(cell + vec2(1, 0)), f.x),
                 mix(hash(cell + vec2(0, 1)), hash(cell + vec2(1, 1)), f.x), f.y);
    }

    vec3 pigment(vec2 point) {
      return mix(texture2D(previousFrame, point).rgb, texture2D(currentFrame, point).rgb, dissolve);
    }

    float value(vec3 pigmentColor) {
      return dot(pigmentColor, vec3(0.299, 0.587, 0.114));
    }

    // Sample four small patches along and across the local brush direction.
    // Prefer patches with consistent color so ridges remain close to edges in the image.
    vec4 paintPatch(vec2 origin, vec2 along, vec2 across, vec3 center) {
      vec3 a = pigment(origin + along * 0.65 + across * 0.23);
      vec3 b = pigment(origin + along * 1.47 + across * 0.46);
      vec3 c = pigment(origin + along * 0.38 + across * 1.2);
      vec3 d = pigment(origin + along * 1.24 + across * 1.43);
      vec3 mean = (a + b + c + d + center * 0.4) / 4.4;
      vec4 tones = vec4(value(a), value(b), value(c), value(d));
      vec4 delta = tones - value(mean);
      float deviation = dot(delta, delta) * 0.25;
      float weight = 1.0 / (0.0028 + deviation + abs(value(mean) - value(center)) * 0.015);
      return vec4(mean * weight, weight);
    }

    void main() {
      vec2 scale = vec2(aspect, 1.0);
      vec2 offset = (screen - cursor) * scale;
      float distanceToBrush = length(offset);
      float falloff = (1.0 - smoothstep(0.025, 0.46, distanceToBrush)) * pressure;
      float depth = smoothstep(0.18, 0.96, screen.y);
      vec2 pan = (cursor - vec2(0.5)) * pressure * mix(0.020, 0.052, depth);
      vec2 curl = vec2(-offset.y, offset.x) * 0.17;
      vec2 wakes = stroke * (0.64 + depth * 0.38) + curl + offset * 0.14;
      vec2 warped = screen - pan - wakes / scale * falloff;
      vec2 uv = cropCenter + (warped - 0.5) * crop * 0.895;

      // Work in image space so the grain follows the same paint as it moves.
      vec2 board = uv * vec2(1.7777778, 1.0);
      vec3 center = pigment(uv);
      float light = value(center);
      vec2 gradient = vec2(
        value(pigment(uv + vec2(0.0035, 0))) - value(pigment(uv - vec2(0.0035, 0))),
        value(pigment(uv + vec2(0, 0.0055))) - value(pigment(uv - vec2(0, 0.0055)))
      );
      float angle = noise(board * 8.4) * 1.25 - 0.58;
      vec2 base = vec2(cos(angle), sin(angle));
      vec2 tangent = normalize(vec2(-gradient.y, gradient.x) + 0.0001);
      tangent *= dot(base, tangent) < 0.0 ? -1.0 : 1.0;
      float detail = smoothstep(0.014, 0.14, length(gradient));
      vec2 direction = normalize(mix(base, tangent, detail * 0.72));
      vec2 normal = vec2(-direction.y, direction.x);
      float dab = noise(board * 66.0);
      // Anchor the brush to CSS pixels so mobile crops and GPU scaling keep the same texture.
      vec2 canvasPixel = crop * 0.895 / viewport;
      vec2 along = direction * canvasPixel * mix(8.5, 12.2, dab) * mix(1.0, 0.72, detail);
      vec2 across = normal * canvasPixel * mix(2.5, 3.5, dab) * mix(1.0, 0.78, detail);
      vec2 bristleUv = uv + (dab - 0.5) * along * 0.8;
      vec4 paint = paintPatch(bristleUv, along, across, center)
        + paintPatch(bristleUv, -along, across, center)
        + paintPatch(bristleUv, along, -across, center)
        + paintPatch(bristleUv, -along, -across, center);
      vec3 color = mix(paint.rgb / paint.a, center, mix(0.13, 0.27, detail));

      // Fine ridges sit on broad irregular dabs, like bristles dragging through impasto.
      vec2 paper = warped * viewport;
      float curve = sin(board.x * 8.0 + board.y * 5.0) * 13.0 + noise(board * 7.0) * 21.0;
      vec2 comb = vec2(paper.x, paper.y + curve);
      vec2 broadDab = comb / vec2(22.0, 6.8);
      float body = noise(broadDab);
      vec2 grooves = comb / vec2(13.0, 2.4) + body * 1.3;
      float raisedPaint = noise(grooves);
      float raisedShadow = noise(grooves + vec2(0.08, 0.36));
      float weave = (noise(board * 530.0) - 0.5) * 0.025;
      float dabEdge = body - noise(broadDab + vec2(0.10, 0.31));
      float impasto = (raisedPaint - raisedShadow) * (0.105 + falloff * 0.065) + dabEdge * 0.114;
      color += (impasto + weave) * (0.63 + light * 0.5);
      color += vec3(0.032, 0.021, 0.007) * falloff * (0.4 + light);
      color = mix(vec3(value(color)), color, 1.12);
      gl_FragColor = vec4(color, 1.0);
    }
  `;

  const speed = 0.16;
  const defaultDissolve = 1000 / (24 * speed);
  const canvas = document.getElementById('hero-painting');
  const video = document.getElementById('hero-video');
  const playback = document.getElementById('painting-playback');
  if (!canvas || !video || !playback) return;

  const illustration = canvas.parentElement;
  const hero = illustration.parentElement;
  const pauseLabel = playback.querySelector('[data-pause-label]');
  const playLabel = playback.querySelector('[data-play-label]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: 0.5, y: 0.5, dx: 0, dy: 0, active: false, until: 0 };
  const brush = { x: 0.5, y: 0.5, dx: 0, dy: 0, pressure: 0 };
  let visible = false;
  let wantsPlayback = !reducedMotion.matches;
  let painter = createPainter();
  let scheduled = 0;
  let lastDraw;
  let lastMediaTime;
  let lastCapture;
  let transitionStart;
  let transitionDuration = defaultDissolve;

  video.playbackRate = speed;
  video.defaultPlaybackRate = speed;

  function createPainter() {
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
    if (!gl) return null;

    function compile(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(shader));
      }
      return shader;
    }

    let program;
    try {
      program = gl.createProgram();
      gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource));
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSource));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    } catch (error) {
      console.warn('The painting effect could not start.', error);
      return null;
    }

    gl.useProgram(program);
    const uniforms = Object.fromEntries([
      'previousFrame', 'currentFrame', 'dissolve', 'crop', 'cropCenter', 'viewport', 'aspect', 'cursor', 'stroke', 'pressure',
    ].map((name) => [name, gl.getUniformLocation(program, name)]));
    const geometry = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, geometry);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const textures = [0, 1].map(() => {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return texture;
    });
    let current = 0;
    let frames = 0;
    let sourceAspect = 16 / 9;

    return {
      hasFrame() { return frames > 0; },
      upload(source) {
        current = 1 - current;
        gl.activeTexture(gl.TEXTURE0 + current);
        gl.bindTexture(gl.TEXTURE_2D, textures[current]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
        sourceAspect = (source.videoWidth || source.naturalWidth) / (source.videoHeight || source.naturalHeight);
        frames += 1;
      },
      draw(blend) {
        const viewAspect = canvas.width / canvas.height;
        const cropX = Math.min(1, viewAspect / sourceAspect);
        const cropY = Math.min(1, sourceAspect / viewAspect);
        const positionX = illustration.clientWidth < 760 ? 0.28 : 0.5;

        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform1i(uniforms.previousFrame, frames > 1 ? 1 - current : current);
        gl.uniform1i(uniforms.currentFrame, current);
        gl.uniform1f(uniforms.dissolve, blend);
        gl.uniform2f(uniforms.crop, cropX, cropY);
        gl.uniform2f(uniforms.cropCenter, cropX * 0.5 + (1 - cropX) * positionX, cropY * 0.5 + (1 - cropY) * 0.53);
        gl.uniform2f(uniforms.viewport, illustration.clientWidth, illustration.clientHeight);
        gl.uniform1f(uniforms.aspect, viewAspect);
        gl.uniform2f(uniforms.cursor, brush.x, brush.y);
        gl.uniform2f(uniforms.stroke, brush.dx, brush.dy);
        gl.uniform1f(uniforms.pressure, brush.pressure);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
    };
  }

  function updatePlayback() {
    const shouldPlay = wantsPlayback && visible && !document.hidden;
    if (shouldPlay && video.paused) {
      video.play().catch(() => {
        if (visible && !document.hidden && video.paused) wantsPlayback = false;
        updatePlaybackLabel();
      });
    } else if (!shouldPlay) {
      video.pause();
    }
    updatePlaybackLabel();
  }

  function updatePlaybackLabel() {
    pauseLabel.hidden = !wantsPlayback;
    playLabel.hidden = wantsPlayback;
  }

  function scheduleDraw() {
    if (!scheduled) scheduled = requestAnimationFrame(draw);
  }

  function ease(current, target, elapsed) {
    return Math.abs(current - target) < 0.0003
      ? target
      : current + (target - current) * (1 - Math.exp(-elapsed / 84));
  }

  function draw(now) {
    scheduled = 0;
    if (painter && !painter.hasFrame()) return;

    const elapsed = Math.min(45, lastDraw ? now - lastDraw : 17);
    lastDraw = now;
    const engaged = !reducedMotion.matches && (pointer.active || pointer.until > now);
    const pressure = engaged ? 1 : 0;
    brush.pressure = ease(brush.pressure, pressure, elapsed);
    brush.x = ease(brush.x, pointer.x, elapsed);
    brush.y = ease(brush.y, pointer.y, elapsed);
    brush.dx = ease(brush.dx, pointer.dx, elapsed);
    brush.dy = ease(brush.dy, pointer.dy, elapsed);
    pointer.dx *= Math.exp(-elapsed / 200);
    pointer.dy *= Math.exp(-elapsed / 200);

    const blend = transitionStart === undefined ? 1 : Math.min(1, Math.max(0, (now - transitionStart) / transitionDuration));
    if (painter) {
      painter.draw(blend);
      illustration.classList.add('has-painter');
    } else {
      const x = ((0.5 - brush.x) * 26 - brush.dx * 65) * brush.pressure;
      const y = ((0.5 - brush.y) * 20 - brush.dy * 65) * brush.pressure;
      illustration.style.setProperty('--painting-x', `${x}px`);
      illustration.style.setProperty('--painting-y', `${y}px`);
      illustration.style.setProperty('--painting-scale', 1 + 0.085 * brush.pressure);
    }

    const settling = brush.pressure !== pressure || (engaged && (
      brush.x !== pointer.x || brush.y !== pointer.y || Math.abs(brush.dx) + Math.abs(brush.dy) > 0.001
    ));
    if (blend < 1 || settling || pointer.until > now) scheduleDraw();
    else lastDraw = undefined;
  }

  function captureFrame(now, mediaTime) {
    if (!painter || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || mediaTime === lastMediaTime) return;
    const interval = (mediaTime - lastMediaTime) * 1000 / speed;
    transitionDuration = interval > 50 && interval < 350 ? interval : defaultDissolve;
    transitionStart = painter.hasFrame() && !reducedMotion.matches ? now : undefined;
    lastMediaTime = mediaTime;
    lastCapture = now;
    painter.upload(video);
    scheduleDraw();
  }

  const hasFrameCallback = 'requestVideoFrameCallback' in video;
  if (hasFrameCallback) {
    const onFrame = (now, { mediaTime }) => {
      captureFrame(now, mediaTime);
      if (painter) video.requestVideoFrameCallback(onFrame);
    };
    if (painter) video.requestVideoFrameCallback(onFrame);
  }
  video.addEventListener('timeupdate', () => {
    const now = performance.now();
    if (!hasFrameCallback || lastCapture === undefined || now - lastCapture > 330) captureFrame(now, video.currentTime);
  });
  video.addEventListener('seeked', () => captureFrame(performance.now(), video.currentTime));

  function resize() {
    const bounds = illustration.getBoundingClientRect();
    const scale = Math.min(1, 1000 / bounds.width, 625 / bounds.height);
    canvas.width = Math.max(1, Math.round(bounds.width * scale));
    canvas.height = Math.max(1, Math.round(bounds.height * scale));
    scheduleDraw();
  }

  function pointAt(event) {
    if (reducedMotion.matches) return;
    const bounds = illustration.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    const y = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
    if (!pointer.active && brush.pressure < 0.1) {
      brush.x = x;
      brush.y = y;
    }
    if (pointer.active) {
      const limit = (value) => Math.max(-0.13, Math.min(0.13, value));
      pointer.dx = limit((x - pointer.x) * bounds.width / bounds.height + pointer.dx * 0.6);
      pointer.dy = limit(y - pointer.y + pointer.dy * 0.6);
    }
    pointer.x = x;
    pointer.y = y;
    pointer.active = true;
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
    if (event.pointerType === 'mouse' || reducedMotion.matches) return;
    pointer.until = performance.now() + 380;
    release();
  });
  canvas.addEventListener('webglcontextlost', () => {
    painter = null;
    transitionStart = undefined;
    illustration.classList.remove('has-painter');
    scheduleDraw();
  });
  reducedMotion.addEventListener('change', () => {
    pointer.active = false;
    pointer.until = 0;
    brush.pressure = 0;
    transitionStart = undefined;
    wantsPlayback = !reducedMotion.matches;
    updatePlayback();
    scheduleDraw();
  });
  video.addEventListener('loadeddata', () => captureFrame(performance.now(), video.currentTime));
  video.addEventListener('loadedmetadata', () => {
    playback.hidden = false;
    updatePlayback();
  });
  video.addEventListener('error', () => { playback.hidden = true; });
  playback.addEventListener('click', () => {
    wantsPlayback = !wantsPlayback;
    updatePlayback();
  });
  document.addEventListener('visibilitychange', updatePlayback);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updatePlayback();
  }).observe(hero);
  new ResizeObserver(resize).observe(illustration);

  if (painter) {
    const poster = new Image();
    poster.onload = () => {
      if (!painter || painter.hasFrame()) return;
      painter.upload(poster);
      scheduleDraw();
    };
    poster.src = video.poster;
  }
  resize();
  updatePlaybackLabel();
  illustration.classList.add('is-ready');
})();
