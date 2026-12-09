// Thin integration layer: the painting engine lives in https://github.com/arieldaniely/impasto-gl
// Upgrade the algorithm there; this page only supplies the media and the terrain map.
(() => {
  const canvas = document.getElementById('hero-painting');
  const video = document.getElementById('hero-video');
  const playback = document.getElementById('painting-playback');
  if (!canvas || !video || !playback) return;

  const illustration = canvas.parentElement;
  const hero = illustration.parentElement;
  const pauseLabel = playback.querySelector('[data-pause-label]');
  const playLabel = playback.querySelector('[data-play-label]');

  function makeTerrainMap() {
    const map = document.createElement('canvas');
    map.width = 512;
    map.height = 288;
    const ctx = map.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, map.width, map.height);
    ctx.filter = 'blur(5px)';
    const region = (color, points) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      points.forEach(([x, y], i) => (i ? ctx.lineTo(x * map.width, y * map.height) : ctx.moveTo(x * map.width, y * map.height)));
      ctx.closePath();
      ctx.fill();
    };
    region('#00f', [[-.1,.54],[.11,.47],[.30,.43],[.46,.45],[.64,.49],[.77,.43],[.89,.41],[1.1,.34],[1.1,1.1],[-.1,1.1]]);
    region('#f00', [[-.1,.66],[.10,.69],[.27,.70],[.44,.75],[.65,.77],[.83,.75],[1.1,.68],[1.1,1.1],[-.1,1.1]]);
    region('#0f0', [[-.04,.32],[.04,.30],[.10,.36],[.11,.40],[.16,.40],[.20,.43],[.18,.49],[.13,.53],[.09,.53],[.04,.49],[-.04,.47]]);
    region('#0f0', [[.18,.51],[.21,.47],[.27,.47],[.31,.49],[.31,.54],[.28,.57],[.25,.59],[.20,.57]]);
    region('#0b0', [[.328,.61],[.34,.56],[.35,.575],[.365,.55],[.38,.57],[.39,.54],[.41,.57],[.42,.64],[.36,.65]]);
    ctx.filter = 'blur(2px)';
    region('#fff', [[.101,.482],[.119,.487],[.107,.550],[.108,.581],[.099,.617],[.071,.609],[.081,.578],[.090,.529]]);
    region('#fff', [[.239,.538],[.254,.542],[.243,.585],[.252,.621],[.238,.646],[.213,.639],[.223,.600],[.227,.564]]);
    return map;
  }

  const script = document.createElement('script');
  script.src = 'https://arieldaniely.github.io/impasto-gl/dist/impasto-gl.umd.js';
  script.onload = start;
  script.onerror = () => { playback.hidden = true; };
  document.head.appendChild(script);

  function start() {
    let wantsPlayback = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const label = () => {
      pauseLabel.hidden = !wantsPlayback;
      playLabel.hidden = wantsPlayback;
    };
    const painter = window.ImpastoGL.create({
      canvas,
      source: video,
      poster: video.poster,
      container: illustration,
      interactionTarget: hero,
      terrainMap: makeTerrainMap(),
      preset: 'impasto',
      autoPlay: wantsPlayback,
      onReady: () => {
        illustration.classList.add('has-painter');
        playback.hidden = false;
      },
      onFallback: () => {
        illustration.classList.remove('has-painter');
        playback.hidden = true;
      },
      onPlaybackChange: (playing) => { wantsPlayback = playing; label(); },
    });
    if (!painter) { playback.hidden = true; return; }
    playback.addEventListener('click', () => (wantsPlayback ? painter.pause() : painter.play()));
    label();
  }
})();
