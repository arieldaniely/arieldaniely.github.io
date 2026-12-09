(() => {
  const vertexSource = `
    attribute vec2 position;
    varying vec2 screen;
    void main() {
      screen = vec2(position.x + 1.0, 1.0 - position.y) * 0.5;
      gl_Position = vec4(position, 0.0, 1.0);
    }
  `;

  const warpSource = `
    precision highp float;
    uniform sampler2D previousFrame;
    uniform sampler2D currentFrame;
    uniform sampler2D terrainMap;
    uniform float dissolve;
    uniform vec2 crop;
    uniform vec2 cropCenter;
    uniform float aspect;
    uniform vec2 cursor;
    uniform vec2 stroke;
    uniform float pressure;
    varying vec2 screen;

    vec2 sourceAt(vec2 point) {
      return cropCenter + (point - 0.5) * crop * 0.895;
    }

    float materialFalloff(float here, float underCursor, float distance, float radius) {
      return here * mix(0.22, 1.0, underCursor) * (1.0 - smoothstep(0.018, radius, distance));
    }

    void main() {
      vec2 scale = vec2(aspect, 1.0);
      vec2 source = sourceAt(screen);
      vec3 terrain = texture2D(terrainMap, source).rgb;
      vec3 touched = texture2D(terrainMap, sourceAt(cursor)).rgb;
      vec2 offset = (screen - cursor) * scale;
      // The influence extends behind the gesture and is tighter across its path.
      vec2 trail = stroke * 0.74;
      float behind = clamp(dot(-offset, trail) / max(dot(trail, trail), 0.0001), 0.0, 1.0);
      float distance = length(offset + trail * behind) + behind * 0.032;
      vec2 sweep = clamp(stroke * 1.24 + offset * 0.16, vec2(-0.089), vec2(0.089));
      // White in the map pins the trunks through every pass of the gesture.
      float trunk = smoothstep(0.09, 0.76, min(terrain.r, min(terrain.g, terrain.b)));
      float grass = materialFalloff(terrain.r * (1.0 - trunk), touched.r, distance, 0.29);
      float trees = materialFalloff(terrain.g * (1.0 - trunk), touched.g, distance, 0.26);
      float ridge = materialFalloff(terrain.b * (1.0 - trunk), touched.b, distance, 0.37);
      float sky = (1.0 - max(terrain.r, max(terrain.g, terrain.b)))
        * (1.0 - smoothstep(0.0, 0.43, distance));

      // Let the grass yield at the tips and shorten as it bends. Its base moves less.
      float tufts = 0.87 + 0.13 * sin(source.x * 102.0 + source.y * 31.0);
      float rooted = 1.0 - smoothstep(0.89, 1.0, source.y) * 0.72;
      vec2 bend = vec2(sweep.x * 1.18, sweep.y * 0.49 + abs(sweep.x) * 0.30) * grass * tufts * rooted;
      float branches = 0.77 + 0.23 * sin(source.x * 47.0 - source.y * 33.0);
      vec2 sway = (vec2(sweep.x * 0.52, sweep.y * 0.25)
        + vec2(-offset.y, offset.x) * sweep.x * 0.53) * trees * branches;
      float alongRidge = dot(sweep, vec2(0.94, -0.34));
      vec2 moveRidge = vec2(0.94, -0.34) * clamp(alongRidge, -0.025, 0.025) * ridge * 0.055;
      vec2 drift = sweep * sky * 0.11;
      vec2 displacement = (bend + sway + moveRidge + drift) * (1.0 - trunk);
      vec2 uv = sourceAt(screen - displacement * pressure / scale);
      vec3 frame = mix(texture2D(previousFrame, uv).rgb, texture2D(currentFrame, uv).rgb, dissolve);
      float brushMaterial = dot(terrain, vec3(0.25, 0.65, 1.0));
      gl_FragColor = vec4(frame, mix(brushMaterial, 0.65, trunk));
    }
  `;

  const brushSpacing = 15;
  const brushCommon = `
    precision highp float;
    uniform sampler2D warpedFrame;
    uniform vec2 viewport;
    uniform vec2 brushGrid;
    varying vec2 screen;
    const float spacing = ${brushSpacing.toFixed(1)};

    vec2 framebufferUv(vec2 point) { return vec2(point.x, 1.0 - point.y); }
    vec4 scene(vec2 point) { return texture2D(warpedFrame, framebufferUv(point)); }

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(117.3, 271.9))) * 43758.5453);
    }

    vec2 variation(vec2 id) { return vec2(hash(id + 4.1), hash(id + 27.1)); }

    vec2 anchor(vec2 id) {
      return (id + mix(vec2(0.30), vec2(0.70), variation(id))) * spacing;
    }
  `;

  const brushSource = brushCommon + `
    void main() {
      vec2 id = floor(screen * brushGrid);
      vec2 point = anchor(id) / viewport;
      vec2 px = vec2(5.0, 0.0) / viewport;
      vec2 py = vec2(0.0, 5.0) / viewport;
      vec4 ink = scene(point);
      vec3 gx = scene(point + px).rgb - scene(point - px).rgb;
      vec3 gy = scene(point + py).rgb - scene(point - py).rgb;
      vec2 tensor = vec2(dot(gx, gx) - dot(gy, gy), 2.0 * dot(gx, gy));
      float contour = 0.5 * atan(tensor.y, tensor.x + 0.000001) + 1.5707963;
      float grass = 1.0 - smoothstep(0.12, 0.24, abs(ink.a - 0.25));
      float foliage = 1.0 - smoothstep(0.10, 0.20, abs(ink.a - 0.65));
      float regionalAngle = mix(-0.18, -1.05, grass) + foliage * 0.60;
      regionalAngle += (hash(floor(id / 3.0)) - 0.5) * 0.58;
      vec2 regional = vec2(cos(regionalAngle), sin(regionalAngle));
      vec2 tangent = vec2(cos(contour), sin(contour));
      tangent *= dot(tangent, regional) < 0.0 ? -1.0 : 1.0;
      vec2 along = normalize(mix(regional, tangent, smoothstep(0.004, 0.09, length(tensor)) * 0.91));
      vec2 stepAlong = along * 6.0 / viewport;
      vec3 color = ink.rgb * 0.54
        + (scene(point + stepAlong).rgb + scene(point - stepAlong).rgb) * 0.23;
      // Softly group similar values into the flatter tones of opaque gouache.
      vec3 steps = color * 22.0;
      color = (floor(steps) + smoothstep(0.19, 0.81, fract(steps))) / 22.0;
      // Cache the brush family alongside the direction in the single-byte alpha channel.
      float family = foliage > 0.53 ? 2.0 : (grass > 0.40 ? 1.0 : 0.0);
      float angleStep = floor((atan(along.y, along.x) + 3.1415927) * (63.0 / 6.2831853) + 0.5);
      gl_FragColor = vec4(color, (family * 64.0 + angleStep) / 255.0);
    }
  `;

  const paintSource = brushCommon + `
    uniform sampler2D brushTable;
    uniform sampler2D brushAtlas;
    uniform bool hasBrushAtlas;

    void main() {
      vec2 paper = screen * viewport;
      vec2 cell = floor(paper / spacing);
      vec3 underpaint = scene(screen).rgb;
      vec3 colors = vec3(0.0);
      float total = 0.0;
      for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
          vec2 id = clamp(cell + vec2(float(x), float(y)), vec2(0.0), brushGrid - 1.0);
          if (any(notEqual(id, cell + vec2(float(x), float(y))))) continue;
          vec2 offset = paper - anchor(id);
          if (dot(offset, offset) > 380.0) continue;
          vec4 brush = texture2D(brushTable, framebufferUv((id + 0.5) / brushGrid));
          float encoded = floor(brush.a * 255.0 + 0.5);
          float angle = mod(encoded, 64.0) * (6.2831853 / 63.0) - 3.1415927;
          vec2 along = vec2(cos(angle), sin(angle));
          vec2 across = vec2(-along.y, along.x);
          vec2 seed = variation(id);
          float row = floor(encoded / 64.0);
          float grass = 1.0 - step(0.5, abs(row - 1.0));
          float foliage = step(1.5, row);
          float column = floor(hash(id + vec2(71.2, 14.7)) * 4.0);
          float t = dot(offset, along) / (mix(13.8, 17.0, seed.x) * mix(1.0, 0.78, foliage));
          float b = dot(offset, across) / (mix(6.0, 8.1, seed.y) * mix(1.0, 0.73, grass));
          if (max(abs(t), abs(b)) > 1.0) continue;
          vec2 local = vec2(seed.x < 0.5 ? -t : t, b);
          vec2 atlasUv = (vec2(column, row) + 0.5 + local * vec2(0.45, 0.42)) / vec2(4.0, 3.0);
          float ink = texture2D(brushAtlas, atlasUv).r;
          float opacity = hasBrushAtlas
            ? smoothstep(0.035, 0.82, ink)
            : 1.0 - smoothstep(0.62, 1.0, t * t * abs(t) + b * b);
          if (opacity <= 0.0) continue;
          vec3 pigment = brush.rgb + (ink - 0.55) * 0.032;
          float weight = opacity * mix(0.72, 1.35, seed.x);
          weight *= 1.0 - 0.60 * smoothstep(0.12, 0.47, length(underpaint - pigment));
          colors += pigment * weight;
          total += weight;
        }
      }

      vec3 color = mix(underpaint, colors / max(total, 0.001), min(1.0, total) * 0.9);
      float paperTooth = (hash(floor(paper * 0.85)) - 0.5) * 0.013;
      gl_FragColor = vec4(color + paperTooth, 1.0);
    }
  `;

  function makeTerrainMap() {
    const map = document.createElement('canvas');
    map.width = 512;
    map.height = 288;
    const ctx = map.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, map.width, map.height);
    ctx.filter = 'blur(5px)';

    function region(color, points) {
      ctx.fillStyle = color;
      ctx.beginPath();
      points.forEach(([x, y], index) => {
        if (index === 0) ctx.moveTo(x * map.width, y * map.height);
        else ctx.lineTo(x * map.width, y * map.height);
      });
      ctx.closePath();
      ctx.fill();
    }

    // These boundaries use normalized coordinates of the original video, before cropping.
    region('#00f', [[-.1,.54],[.11,.47],[.30,.43],[.46,.45],[.64,.49],
      [.77,.43],[.89,.41],[1.1,.34],[1.1,1.1],[-.1,1.1]]);
    region('#f00', [[-.1,.66],[.10,.69],[.27,.70],[.44,.75],[.65,.77],
      [.83,.75],[1.1,.68],[1.1,1.1],[-.1,1.1]]);
    region('#0f0', [[-.04,.32],[.04,.30],[.10,.36],[.11,.40],[.16,.40],
      [.20,.43],[.18,.49],[.13,.53],[.09,.53],[.04,.49],[-.04,.47]]);
    region('#0f0', [[.18,.51],[.21,.47],[.27,.47],[.31,.49],[.31,.54],
      [.28,.57],[.25,.59],[.20,.57]]);
    region('#0b0', [[.328,.61],[.34,.56],[.35,.575],[.365,.55],[.38,.57],
      [.39,.54],[.41,.57],[.42,.64],[.36,.65]]);
    // Keep the two olive trunks planted, including the bases where they meet the stone wall.
    ctx.filter = 'blur(2px)';
    region('#fff', [[.101,.482],[.119,.487],[.107,.550],[.112,.577],
      [.093,.596],[.074,.592],[.084,.570],[.090,.529]]);
    region('#fff', [[.239,.538],[.254,.542],[.243,.585],[.252,.621],
      [.226,.632],[.216,.625],[.224,.600],[.227,.564]]);
    return map;
  }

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
    gl.disable(gl.DITHER);

    function compile(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(shader));
      }
      return shader;
    }

    function pass(vertex, source, names) {
      const program = gl.createProgram();
      const fragment = compile(gl.FRAGMENT_SHADER, source);
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.bindAttribLocation(program, 0, 'position');
      gl.linkProgram(program);
      gl.deleteShader(fragment);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
      return { program, uniforms: Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)])) };
    }

    let warp, brushes, paint;
    try {
      const vertex = compile(gl.VERTEX_SHADER, vertexSource);
      warp = pass(vertex, warpSource, [
        'previousFrame', 'currentFrame', 'terrainMap', 'dissolve', 'crop', 'cropCenter',
        'aspect', 'cursor', 'stroke', 'pressure',
      ]);
      brushes = pass(vertex, brushSource, ['warpedFrame', 'viewport', 'brushGrid']);
      paint = pass(vertex, paintSource, ['warpedFrame', 'brushTable', 'brushAtlas', 'hasBrushAtlas', 'viewport', 'brushGrid']);
      gl.deleteShader(vertex);
    } catch (error) {
      console.warn('The painting effect could not start.', error);
      return null;
    }

    const geometry = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, geometry);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    function texture(unit, filter = gl.LINEAR) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      const image = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      return image;
    }

    const videoTextures = [texture(0), texture(1)];
    texture(2);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, makeTerrainMap());

    function target(unit, filter) {
      const image = texture(unit, filter);
      const framebuffer = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, image, 0);
      return { unit, framebuffer, width: 0, height: 0 };
    }

    function sizeTarget(target, width, height) {
      if (target.width === width && target.height === height) return;
      target.width = width;
      target.height = height;
      gl.activeTexture(gl.TEXTURE0 + target.unit);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }

    const warpedFrame = target(3, gl.LINEAR);
    const brushTable = target(4, gl.NEAREST);
    texture(5);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, null);
    const atlas = new Image();
    let hasBrushAtlas = false;
    atlas.onload = () => {
      if (gl.isContextLost()) return;
      gl.activeTexture(gl.TEXTURE5);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, atlas);
      hasBrushAtlas = true;
      scheduleDraw();
    };
    atlas.src = 'assets/gouache-brush-atlas.png';
    let current = 0;
    let frames = 0;
    let sourceAspect = 16 / 9;

    return {
      hasFrame() { return frames > 0; },
      upload(source) {
        current = 1 - current;
        gl.activeTexture(gl.TEXTURE0 + current);
        gl.bindTexture(gl.TEXTURE_2D, videoTextures[current]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
        sourceAspect = (source.videoWidth || source.naturalWidth) / (source.videoHeight || source.naturalHeight);
        frames += 1;
      },
      draw(blend) {
        const width = illustration.clientWidth;
        const height = illustration.clientHeight;
        if (!width || !height) return;
        const gridWidth = Math.ceil(width / brushSpacing);
        const gridHeight = Math.ceil(height / brushSpacing);
        const viewAspect = width / height;
        const cropX = Math.min(1, viewAspect / sourceAspect);
        const cropY = Math.min(1, sourceAspect / viewAspect);
        const positionX = width < 760 ? 0.28 : 0.5;

        sizeTarget(warpedFrame, canvas.width, canvas.height);
        sizeTarget(brushTable, gridWidth, gridHeight);

        // Warp the interpolated video before extracting any brush color or direction.
        gl.bindFramebuffer(gl.FRAMEBUFFER, warpedFrame.framebuffer);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.useProgram(warp.program);
        const u = warp.uniforms;
        gl.uniform1i(u.previousFrame, frames > 1 ? 1 - current : current);
        gl.uniform1i(u.currentFrame, current);
        gl.uniform1i(u.terrainMap, 2);
        gl.uniform1f(u.dissolve, blend);
        gl.uniform2f(u.crop, cropX, cropY);
        gl.uniform2f(u.cropCenter, cropX * 0.5 + (1 - cropX) * positionX, cropY * 0.5 + (1 - cropY) * 0.53);
        gl.uniform1f(u.aspect, viewAspect);
        gl.uniform2f(u.cursor, brush.x, brush.y);
        gl.uniform2f(u.stroke, brush.dx, brush.dy);
        gl.uniform1f(u.pressure, brush.pressure);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        // One pixel per brush caches the color and direction for the final pass.
        gl.bindFramebuffer(gl.FRAMEBUFFER, brushTable.framebuffer);
        gl.viewport(0, 0, gridWidth, gridHeight);
        gl.useProgram(brushes.program);
        gl.uniform1i(brushes.uniforms.warpedFrame, 3);
        gl.uniform2f(brushes.uniforms.viewport, width, height);
        gl.uniform2f(brushes.uniforms.brushGrid, gridWidth, gridHeight);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.useProgram(paint.program);
        gl.uniform1i(paint.uniforms.warpedFrame, 3);
        gl.uniform1i(paint.uniforms.brushTable, 4);
        gl.uniform1i(paint.uniforms.brushAtlas, 5);
        gl.uniform1i(paint.uniforms.hasBrushAtlas, hasBrushAtlas ? 1 : 0);
        gl.uniform2f(paint.uniforms.viewport, width, height);
        gl.uniform2f(paint.uniforms.brushGrid, gridWidth, gridHeight);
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
