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
    uniform sampler2D oilPainting;
    uniform sampler2D videoPoster;
    uniform bool hasOilPainting;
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

    vec3 lightPainting(vec2 point) {
      // Take the changing light from the video and the pigment from the painting.
      vec3 oil = texture2D(oilPainting, point).rgb;
      vec3 localChange = pigment(point) - texture2D(videoPoster, point).rgb;
      vec3 live = vec3(0.0);
      vec3 reference = vec3(0.0);
      for (int y = -1; y <= 1; y += 2) {
        for (int x = -1; x <= 1; x += 2) {
          vec2 samplePoint = point + vec2(float(x) * 0.014, float(y) * 0.024);
          live += pigment(samplePoint) * 0.25;
          reference += texture2D(videoPoster, samplePoint).rgb * 0.25;
        }
      }
      vec3 exposure = clamp((live + 0.085) / (reference + 0.085), 0.25, 2.7);
      vec3 movement = localChange - (live - reference);
      return oil * exposure + (live - reference) * 0.13 + movement * 0.27;
    }

    vec2 brushDirection(vec2 point, vec2 pixelUv, vec2 paperPoint, out float detail) {
      vec2 dx = vec2(pixelUv.x * 5.0, 0.0);
      vec2 dy = vec2(0.0, pixelUv.y * 5.0);
      vec3 gx = pigment(point + dx) - pigment(point - dx);
      vec3 gy = pigment(point + dy) - pigment(point - dy);
      float xx = dot(gx, gx);
      float yy = dot(gy, gy);
      float xy = dot(gx, gy);

      // The dominant normal comes from the color gradients. Turn it along the contour.
      vec2 tensor = vec2(xx - yy, 2.0 * xy);
      detail = smoothstep(0.001, 0.035, length(tensor));
      float contour = 0.5 * atan(tensor.y, tensor.x + 0.000001) + 1.5707963;
      float wash = (noise(paperPoint / 115.0) - 0.5) * 1.35;
      vec2 base = vec2(cos(wash), sin(wash));
      vec2 tangent = vec2(cos(contour), sin(contour));
      tangent *= dot(base, tangent) < 0.0 ? -1.0 : 1.0;
      return normalize(mix(base, tangent, detail));
    }

    vec3 layPaint(vec2 paper, vec2 uv, vec2 pixelUv, vec3 ground) {
      const float spacing = 20.0;
      vec2 cell = floor(paper / spacing);
      vec3 accumulated = vec3(0.0);
      float total = 0.0;

      // Each stroke has one center, direction and footprint across all its pixels.
      for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
          vec2 id = cell + vec2(float(x), float(y));
          vec2 variation = vec2(hash(id), hash(id + 27.1));
          vec2 anchor = (id + mix(vec2(0.29), vec2(0.71), variation)) * spacing;
          vec2 delta = paper - anchor;
          if (dot(delta, delta) > 625.0) continue;

          vec2 point = uv - delta * pixelUv;
          float detail;
          vec2 along = brushDirection(point, pixelUv, anchor, detail);
          vec2 across = vec2(-along.y, along.x);
          float halfLength = mix(17.0, 23.0, variation.x) * mix(1.0, 0.82, detail);
          float halfWidth = mix(6.0, 10.0, variation.y) * mix(1.0, 0.73, detail);
          float lengthwise = dot(delta, along) / halfLength;
          float taper = mix(1.0, 0.6, smoothstep(0.1, 1.0, lengthwise));
          float crosswise = dot(delta, across) / (halfWidth * taper);
          vec2 local = vec2(lengthwise, crosswise);
          float edge = pow(abs(lengthwise), 2.8) + crosswise * crosswise;
          edge += (noise(local * vec2(4.0, 9.0) + id) - 0.5) * 0.2;
          float coverage = 1.0 - smoothstep(0.61, 1.05, edge);
          if (coverage <= 0.0) continue;

          vec2 sampleStep = along * pixelUv * halfLength * 0.46;
          vec3 color = pigment(point) * 0.6
            + (pigment(point + sampleStep) + pigment(point - sampleStep)) * 0.2;
          float tooth = noise(local * vec2(2.7, 12.0) + id);
          float shadow = noise(local * vec2(2.7, 12.0) + id + vec2(0.12, 0.38));
          float litEdge = (crosswise + 0.7) * 4.5;
          float shadedEdge = (crosswise - 0.76) * 5.0;
          float rim = exp(-litEdge * litEdge) - exp(-shadedEdge * shadedEdge);
          color += (tooth - shadow) * 0.048 + rim * 0.027;
          float weight = coverage * mix(0.72, 1.45, hash(id + 9.8))
            * (1.0 - 0.62 * smoothstep(0.026, 0.20, length(ground - color)));
          accumulated += color * weight;
          total += weight;
        }
      }

      return mix(ground, accumulated / max(total, 0.001), min(total, 1.0) * 0.86);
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

      if (hasOilPainting) {
        vec3 color = lightPainting(uv);
        gl_FragColor = vec4(color, 1.0);
        return;
      }

      // Move both the pigment and stroke footprints with the pointer.
      vec2 paper = warped * viewport;
      vec3 ground = pigment(uv);
      vec3 color = layPaint(paper, uv, crop * 0.895 / viewport, ground);
      color += (noise(paper * 0.68) - 0.5) * 0.012;
      color += vec3(0.032, 0.021, 0.007) * falloff * (0.4 + value(ground));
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
      'previousFrame', 'currentFrame', 'oilPainting', 'videoPoster', 'hasOilPainting',
      'dissolve', 'crop', 'cropCenter', 'viewport', 'aspect', 'cursor', 'stroke', 'pressure',
    ].map((name) => [name, gl.getUniformLocation(program, name)]));
    const geometry = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, geometry);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const textures = [0, 1, 2, 3].map((unit) => {
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, null);
      return texture;
    });
    let current = 0;
    let frames = 0;
    let hasOilPainting = false;
    let sourceAspect = 16 / 9;

    return {
      hasFrame() { return frames > 0; },
      setOilPainting(painting, poster) {
        [painting, poster].forEach((source, index) => {
          const unit = index + 2;
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
        });
        hasOilPainting = true;
      },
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
        gl.uniform1i(uniforms.oilPainting, 2);
        gl.uniform1i(uniforms.videoPoster, 3);
        gl.uniform1i(uniforms.hasOilPainting, hasOilPainting ? 1 : 0);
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
    const painting = new Image();
    poster.onload = () => {
      if (!painter || painter.hasFrame()) return;
      painter.upload(poster);
      scheduleDraw();
    };
    poster.src = video.poster;
    painting.src = illustration.dataset.paintingSrc;
    Promise.all([painting.decode(), poster.decode()]).then(() => {
      if (!painter) return;
      painter.setOilPainting(painting, poster);
      scheduleDraw();
    }).catch(() => {
      // The video can still use the procedural strokes if either image fails.
    });
  }
  resize();
  updatePlaybackLabel();
  illustration.classList.add('is-ready');
})();
