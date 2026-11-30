import * as THREE from 'three';
import { RetroComputerScene } from './computer.js';
import { DigitalBattlefield } from './battlefield.js';
import { PlayerCharacter, BossEntity, ProjectileSystem, ParticleSystem } from './entities.js';
import { GameHUD } from './hud.js';

const HOME_URL = '/';
const canvas = document.getElementById('scene-canvas');
const hud = new GameHUD();

// Configure Home links & requested path label
document.querySelectorAll('a[href="/"]').forEach((a) => {
  a.setAttribute('href', HOME_URL);
});
const requestedPathLabel = document.getElementById('requested-path-label');
if (requestedPathLabel) {
  requestedPathLabel.textContent = window.location.pathname || '/unknown';
}

const introSplash = document.getElementById('intro-404-splash');
let splashTimer = null;
function showIntroSplash() {
  if (!introSplash) return;
  introSplash.classList.remove('intro-404-splash--hidden');
  if (splashTimer) window.clearTimeout(splashTimer);
  splashTimer = window.setTimeout(() => {
    introSplash.classList.add('intro-404-splash--hidden');
  }, 3000);
}
function hideIntroSplash() {
  if (splashTimer) window.clearTimeout(splashTimer);
  introSplash?.classList.add('intro-404-splash--hidden');
}
showIntroSplash();

// Safe Back button (handles fresh tab / missing browser history)
function goBackSafely() {
  if (window.history.length > 1 && document.referrer) {
    window.history.back();
  } else {
    window.location.assign(HOME_URL);
  }
}
document.getElementById('back-btn')?.addEventListener('click', goBackSafely);
document.getElementById('fallback-back-btn')?.addEventListener('click', goBackSafely);

// WebAudio synthesizer — attempts immediate unlock on load; falls back to first gesture if browser suspends
let audioEnabled = true;
let audioCtx = null;

function ensureAudio() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!audioCtx) audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

ensureAudio();
window.addEventListener('pointerdown', ensureAudio, { once: true });
window.addEventListener('keydown', ensureAudio, { once: true });

function playSfx(freq, durationMs, type = 'square', gainVal = 0.028, endFreq = null) {
  if (!audioEnabled) return;
  const ctx = ensureAudio();
  if (!ctx || ctx.state !== 'running') return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + durationMs / 1000);
  }
  gain.gain.setValueAtTime(gainVal, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationMs / 1000);
}

function playNoiseBurst(durationMs, gainVal = 0.04, filterFreq = null, filterType = 'lowpass', delaySec = 0) {
  if (!audioEnabled) return;
  const ctx = ensureAudio();
  if (!ctx || ctx.state !== 'running') return;

  const sampleCount = Math.floor(ctx.sampleRate * (durationMs / 1000));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.35));
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const gain = ctx.createGain();
  const startAt = ctx.currentTime + delaySec;
  gain.gain.setValueAtTime(gainVal, startAt);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationMs / 1000);

  if (filterFreq) {
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, startAt);
    src.connect(filter);
    filter.connect(gain);
  } else {
    src.connect(gain);
  }
  gain.connect(ctx.destination);
  src.start(startAt);
}

function playDestructionSfx() {
  if (!audioEnabled) return;
  const ctx = ensureAudio();
  if (!ctx || ctx.state !== 'running') return;

  const now = ctx.currentTime;

  // Master compressor + soft-clip saturation for cinematic weight without harshness
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.setValueAtTime(-14, now);
  comp.knee.setValueAtTime(12, now);
  comp.ratio.setValueAtTime(8, now);
  comp.attack.setValueAtTime(0.003, now);
  comp.release.setValueAtTime(0.25, now);
  comp.connect(ctx.destination);

  const shaper = ctx.createWaveShaper();
  const curve = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const x = (i * 2) / 256 - 1;
    curve[i] = Math.tanh(x * 2.4);
  }
  shaper.curve = curve;
  shaper.connect(comp);

  // 1. Massive sub-bass impact drop (150Hz -> 24Hz)
  const subOsc = ctx.createOscillator();
  const subGain = ctx.createGain();
  subOsc.type = 'sine';
  subOsc.frequency.setValueAtTime(150, now);
  subOsc.frequency.exponentialRampToValueAtTime(24, now + 0.65);
  subGain.gain.setValueAtTime(0.75, now);
  subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
  subOsc.connect(subGain);
  subGain.connect(shaper);
  subOsc.start(now);
  subOsc.stop(now + 0.75);

  // 2. Resonant low-pass filter sweep explosion tail (3800Hz -> 120Hz)
  const boomLen = Math.floor(ctx.sampleRate * 0.85);
  const boomBuf = ctx.createBuffer(1, boomLen, ctx.sampleRate);
  const boomData = boomBuf.getChannelData(0);
  for (let i = 0; i < boomLen; i++) {
    boomData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (boomLen * 0.42));
  }
  const boomSrc = ctx.createBufferSource();
  boomSrc.buffer = boomBuf;

  const sweepFilter = ctx.createBiquadFilter();
  sweepFilter.type = 'lowpass';
  sweepFilter.Q.setValueAtTime(3.2, now);
  sweepFilter.frequency.setValueAtTime(3800, now);
  sweepFilter.frequency.exponentialRampToValueAtTime(120, now + 0.78);

  const boomGain = ctx.createGain();
  boomGain.gain.setValueAtTime(0.65, now);
  boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);

  boomSrc.connect(sweepFilter);
  sweepFilter.connect(boomGain);
  boomGain.connect(shaper);
  boomSrc.start(now);

  // 3. Electrical CRT arc discharge zap
  const arcOsc = ctx.createOscillator();
  const arcGain = ctx.createGain();
  arcOsc.type = 'sawtooth';
  arcOsc.frequency.setValueAtTime(720, now);
  arcOsc.frequency.exponentialRampToValueAtTime(90, now + 0.22);
  arcGain.gain.setValueAtTime(0.22, now);
  arcGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
  arcOsc.connect(arcGain);
  arcGain.connect(comp);
  arcOsc.start(now);
  arcOsc.stop(now + 0.25);

  // 4. Crisp high-pass glass shatter crackle
  playNoiseBurst(340, 0.22, 3400, 'highpass', 0.015);
  playNoiseBurst(260, 0.14, 1800, 'bandpass', 0.18);
}

function playCrackSfx(step = 1) {
  if (!audioEnabled) return;
  const ctx = ensureAudio();
  if (!ctx || ctx.state !== 'running') return;

  // Sharp glass/plastic stress-crack transient
  const baseFreq = 2100 + step * 350 + Math.random() * 400;
  playNoiseBurst(38 + step * 8, 0.16, baseFreq, 'bandpass', 0);
  playNoiseBurst(26, 0.12, baseFreq * 1.35, 'highpass', 0.035);
  playSfx(1600 + step * 280, 28, 'triangle', 0.055, 620);
}

function playAwakeningSfx() {
  if (!audioEnabled) return;
  const ctx = ensureAudio();
  if (!ctx || ctx.state !== 'running') return;

  // 1. Heavy mechanical power switch clack
  playNoiseBurst(45, 0.34, 1400, 'bandpass', 0);
  playSfx(160, 60, 'square', 0.22, 70);

  // 2. Warm 120Hz CRT transformer hum ramping up
  playSfx(120, 1450, 'sawtooth', 0.14, 124);

  // 3. Classic 5.25" floppy drive stepper seek buzzes
  [0.32, 0.56, 0.9].forEach((delaySec, idx) => {
    playNoiseBurst(75, 0.22, 480 + idx * 70, 'bandpass', delaySec);
    window.setTimeout(() => {
      playSfx(210 + idx * 18, 70, 'sawtooth', 0.15, 160);
    }, delaySec * 1000);
  });
}

function playPortalTransitionSfx() {
  if (!audioEnabled) return;
  const ctx = ensureAudio();
  if (!ctx || ctx.state !== 'running') return;

  const now = ctx.currentTime;
  // Rising dimensional warp whoosh
  const len = Math.floor(ctx.sampleRate * 1.15);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const env = Math.sin((i / len) * Math.PI);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.setValueAtTime(2.6, now);
  filter.frequency.setValueAtTime(220, now);
  filter.frequency.exponentialRampToValueAtTime(1900, now + 1.05);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.24, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);

  // Sci-fi harmonic portal sweep
  playSfx(190, 950, 'sine', 0.14, 760);
  playSfx(285, 850, 'triangle', 0.08, 1140);
}

function playTypeClick() {
  if (!audioEnabled) return;
  playSfx(960 + Math.random() * 180, 26, 'square', 0.14);
  playNoiseBurst(18, 0.12);
}

const soundToggleBtn = document.getElementById('sound-toggle-btn');

function updateSoundBtn() {
  if (!soundToggleBtn) return;
  soundToggleBtn.textContent = audioEnabled ? '[ SOUND: ON ]' : '[ SOUND: OFF ]';
  soundToggleBtn.setAttribute('aria-pressed', String(audioEnabled));
}

function toggleAudio() {
  audioEnabled = !audioEnabled;
  updateSoundBtn();
  if (!audioEnabled) {
    stopBattleMusic();
  } else {
    ensureAudio();
    playSfx(520, 65, 'square', 0.08);
    if (typeof currentGameState === 'function') {
      const s = currentGameState();
      if (s === 'BATTLE') startBattleMusic();
      else if (s === 'VICTORY') startVictorySound();
      else if (s === 'GAMEOVER') startError404Sound();
    }
  }
}

soundToggleBtn?.addEventListener('click', toggleAudio);
updateSoundBtn();

// Procedural dark-synthwave boss battle sequencer (132 BPM) & end-screen ambiences
let musicTimer = null;
let musicStep = 0;
let currentGameState = null;

function stopBattleMusic() {
  if (musicTimer !== null) {
    window.clearInterval(musicTimer);
    musicTimer = null;
  }
}

function startVictorySound() {
  stopBattleMusic();
  if (!audioEnabled) return;

  // Bold, encouraging triumph fanfare on boss defeat (C4 -> E4 -> G4 -> C5)
  const fanfare = [
    { f: 261.63, delay: 0, dur: 220, g: 0.14 },
    { f: 329.63, delay: 130, dur: 220, g: 0.14 },
    { f: 392.0, delay: 260, dur: 240, g: 0.15 },
    { f: 523.25, delay: 400, dur: 650, g: 0.18 }
  ];
  fanfare.forEach((n) => {
    window.setTimeout(() => {
      playSfx(n.f, n.dur, 'triangle', n.g, n.f * 1.004);
      playSfx(n.f * 0.5, n.dur, 'sine', n.g * 0.8, n.f * 0.5);
    }, n.delay);
  });

  // Rich, louder emerald portal ambient chord loop
  const chordNotes = [261.63, 329.63, 392.0, 523.25, 659.25, 523.25, 392.0, 329.63];
  let step = 0;

  musicTimer = window.setInterval(() => {
    if (!audioEnabled || document.hidden) return;
    const ctx = ensureAudio();
    if (!ctx || ctx.state !== 'running') return;

    const note = chordNotes[step % chordNotes.length];
    playSfx(note, 460, 'triangle', 0.085, note * 1.005);
    if (step % 4 === 0) {
      playSfx(130.81, 820, 'sine', 0.11, 130.81);
      playSfx(196.0, 780, 'sine', 0.075, 196.0);
    }
    step++;
  }, 320);
}

function startError404Sound() {
  stopBattleMusic();
  if (!audioEnabled) return;
  let step = 0;

  // Initial audible 404 power-down drop
  playSfx(340, 520, 'sawtooth', 0.16, 85);

  musicTimer = window.setInterval(() => {
    if (!audioEnabled || document.hidden) return;
    const ctx = ensureAudio();
    if (!ctx || ctx.state !== 'running') return;

    // Audible eerie crimson mid-bass drone pulse
    const now = ctx.currentTime;
    const dOsc = ctx.createOscillator();
    const dFilter = ctx.createBiquadFilter();
    const dGain = ctx.createGain();
    dOsc.type = 'sawtooth';
    dOsc.frequency.setValueAtTime(step % 2 === 0 ? 110 : 103.83, now);
    dFilter.type = 'lowpass';
    dFilter.frequency.setValueAtTime(520, now);
    dGain.gain.setValueAtTime(0.14, now);
    dGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    dOsc.connect(dFilter);
    dFilter.connect(dGain);
    dGain.connect(ctx.destination);
    dOsc.start(now);
    dOsc.stop(now + 0.68);

    // Clear two-tone 404 warning radar ping every 2nd beat
    if (step % 2 === 0) {
      playSfx(587.33, 140, 'triangle', 0.09, 440);
      window.setTimeout(() => {
        playSfx(440, 180, 'triangle', 0.075, 392);
      }, 140);
    }
    step++;
  }, 700);
}

function startBattleMusic() {
  stopBattleMusic();
  if (!audioEnabled) return;
  // Audible octave-up synthwave bassline (E2, G2, A2, B2)
  const bassNotes = [82.41, 82.41, 98.0, 82.41, 110.0, 110.0, 123.47, 98.0];
  const arpNotes = [164.81, 196.0, 246.94, 329.63, 293.66, 246.94, 196.0, 220.0];

  musicTimer = window.setInterval(() => {
    if (!audioEnabled || document.hidden) return;
    const ctx = ensureAudio();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const step = musicStep % 16;

    // 1. Punchy kick on beats 0, 4, 8, 12
    if (step % 4 === 0) {
      const kOsc = ctx.createOscillator();
      const kGain = ctx.createGain();
      kOsc.type = 'sine';
      kOsc.frequency.setValueAtTime(135, now);
      kOsc.frequency.exponentialRampToValueAtTime(45, now + 0.12);
      kGain.gain.setValueAtTime(0.26, now);
      kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      kOsc.connect(kGain);
      kGain.connect(ctx.destination);
      kOsc.start(now);
      kOsc.stop(now + 0.14);
    }

    // 2. Crisp off-beat hi-hat tick
    if (step % 4 === 2) {
      playNoiseBurst(26, 0.06, 6500, 'highpass', 0);
    }

    // 3. Driving filtered sawtooth bassline (8th notes)
    if (step % 2 === 0) {
      const bassFreq = bassNotes[Math.floor(step / 2) % bassNotes.length];
      const bOsc = ctx.createOscillator();
      const bFilter = ctx.createBiquadFilter();
      const bGain = ctx.createGain();
      bOsc.type = 'sawtooth';
      bOsc.frequency.setValueAtTime(bassFreq, now);
      bFilter.type = 'lowpass';
      bFilter.frequency.setValueAtTime(680, now);
      bFilter.frequency.exponentialRampToValueAtTime(220, now + 0.16);
      bGain.gain.setValueAtTime(0.15, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      bOsc.connect(bFilter);
      bFilter.connect(bGain);
      bGain.connect(ctx.destination);
      bOsc.start(now);
      bOsc.stop(now + 0.18);
    }

    // 4. Energetic tension arp
    const arpFreq = arpNotes[step % arpNotes.length];
    const aOsc = ctx.createOscillator();
    const aGain = ctx.createGain();
    aOsc.type = 'triangle';
    aOsc.frequency.setValueAtTime(arpFreq, now);
    aGain.gain.setValueAtTime(0.065, now);
    aGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.095);
    aOsc.connect(aGain);
    aGain.connect(ctx.destination);
    aOsc.start(now);
    aOsc.stop(now + 0.1);

    musicStep++;
  }, 114);
}

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let isMobile = window.matchMedia('(max-width: 768px)').matches;
const isLowPower = isMobile || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);

function hasWebGL() {
  try {
    const test = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (test.getContext('webgl2') || test.getContext('webgl')));
  } catch {
    return false;
  }
}

if (!hasWebGL() || reducedMotion) {
  hud.showFallback(
    reducedMotion
      ? `Safe mode active (reduced motion enabled). "${window.location.pathname}" could not be found.`
      : `3D WebGL unavailable. "${window.location.pathname}" could not be found.`
  );
} else {
  startExperience();
}

function startExperience() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isLowPower, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isLowPower ? 1.25 : 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = !isLowPower;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x060706);
  scene.fog = new THREE.FogExp2(0x060706, 0.042);

  const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0.75, 6.8);

  let intro = new RetroComputerScene(scene, camera, {
    isLowPower,
    onTypeChar: playTypeClick,
    onCrack: playCrackSfx
  });
  const battlefield = new DigitalBattlefield(scene, { isLowPower });
  const particles = new ParticleSystem(scene);
  const player = new PlayerCharacter(scene);
  const boss = new BossEntity(scene, particles);
  const projectiles = new ProjectileSystem(scene, particles);

  let state = 'INTRO'; // INTRO | BATTLE | PAUSED | VICTORY | GAMEOVER
  currentGameState = () => state;
  let totalElapsed = 0;
  let cameraShake = 0;
  let victoryPullback = 0;

  const keys = new Set();
  let pointerNdc = { x: 0, y: 0 };
  const raycaster = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const aimPoint = new THREE.Vector3(0, 0, -4);
  const damageFlashEl = document.getElementById('damage-flash');

  // Crisp ground aim reticle for desktop
  const reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.36, 24),
    new THREE.MeshBasicMaterial({ color: 0x5cff7a, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
  );
  reticle.rotation.x = -Math.PI / 2;
  reticle.position.y = 0.04;
  reticle.visible = false;
  scene.add(reticle);

  function triggerDamageFlash() {
    cameraShake = 0.2;
    playSfx(160, 160, 'sawtooth', 0.11, 55);
    if (!damageFlashEl) return;
    damageFlashEl.classList.add('damage-flash--active');
    window.setTimeout(() => {
      damageFlashEl.classList.remove('damage-flash--active');
    }, 180);
  }

  function enterBattle() {
    hideIntroSplash();
    state = 'BATTLE';
    intro.dispose();
    scene.background.setHex(0x0b171c);
    scene.fog.color.setHex(0x0b171c);
    scene.fog.density = 0.014;
    battlefield.show();
    battlefield.setVictoryMode(false);
    battlefield.setGameOverMode(false);
    player.reset();
    player.show();
    boss.reset();
    boss.show();
    projectiles.clear();
    particles.clear();
    hud.showBattleUI();
    hud.updateHealth(player.hp, boss.hp);
    document.getElementById('reboot-inline-btn').hidden = true;
    document.getElementById('retry-inline-btn').hidden = true;
    document.getElementById('attack-prompt')?.classList.remove('attack-prompt--hidden');
    startBattleMusic();
  }

  function restartBattle() {
    scene.background.setHex(0x0b171c);
    scene.fog.color.setHex(0x0b171c);
    battlefield.setVictoryMode(false);
    battlefield.setGameOverMode(false);
    player.reset();
    player.show();
    boss.reset();
    boss.show();
    projectiles.clear();
    particles.clear();
    victoryPullback = 0;
    state = 'BATTLE';
    hud.showBattleUI();
    hud.updateHealth(player.hp, boss.hp);
    document.getElementById('reboot-inline-btn').hidden = true;
    document.getElementById('retry-inline-btn').hidden = true;
    startBattleMusic();
  }

  function rebootSystem() {
    stopBattleMusic();
    scene.remove(intro.root);
    intro = new RetroComputerScene(scene, camera, {
      isLowPower,
      onTypeChar: playTypeClick,
      onCrack: playCrackSfx
    });
    scene.background.setHex(0x060706);
    scene.fog.color.setHex(0x060706);
    scene.fog.density = 0.042;
    battlefield.setVictoryMode(false);
    battlefield.setGameOverMode(false);
    battlefield.hide();
    player.hide();
    boss.hide();
    projectiles.clear();
    particles.clear();
    victoryPullback = 0;
    state = 'INTRO';
    lastIntroCaption = '';
    hud.showIntroUI();
    showIntroSplash();
    document.getElementById('reboot-inline-btn').hidden = true;
    document.getElementById('retry-inline-btn').hidden = true;
  }

  function firePlayerPulse() {
    if (state !== 'BATTLE' || player.attackCooldown > 0) return;
    player.attackCooldown = 0.22;
    player.triggerAttackFeedback();
    playSfx(680, 75, 'triangle', 0.095, 290);
    document.getElementById('attack-prompt')?.classList.add('attack-prompt--hidden');

    const origin = player.group.position.clone().setY(1.05);
    // Smart aim-assist: snap toward NULL.exe when aiming near it or on effortless clicks
    const distAimToBoss = Math.hypot(aimPoint.x - boss.group.position.x, aimPoint.z - boss.group.position.z);
    const targetPoint = distAimToBoss < 5.0 ? boss.group.position : aimPoint;
    const dir = new THREE.Vector3().subVectors(targetPoint, origin);
    dir.y = 0;
    if (dir.lengthSq() < 0.01) {
      dir.subVectors(boss.group.position, origin);
      dir.y = 0;
    }
    dir.normalize();
    particles.spawn(origin.clone().addScaledVector(dir, 0.5), 0x5cff7a, 6, 3.2);
    projectiles.spawn(origin, dir, 17.5, true);
  }

  function triggerPlayerDodge() {
    if (state !== 'BATTLE') return;
    const move = getMoveVector();
    if (player.triggerDodge(move)) {
      playSfx(340, 110, 'sine', 0.085, 720);
      particles.spawn(player.group.position.clone().setY(0.5), 0x5cff7a, 8, 3);
    }
  }

  function getMoveVector() {
    const v = new THREE.Vector3(hud.joyVec.x, 0, hud.joyVec.y);
    if (keys.has('w') || keys.has('arrowup')) v.z -= 1;
    if (keys.has('s') || keys.has('arrowdown')) v.z += 1;
    if (keys.has('a') || keys.has('arrowleft')) v.x -= 1;
    if (keys.has('d') || keys.has('arrowright')) v.x += 1;
    return v;
  }

  // Controls
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    keys.add(k);

    if (k === 'escape') {
      if (state === 'BATTLE') {
        state = 'PAUSED';
        stopBattleMusic();
        hud.setPaused(true);
      } else if (state === 'PAUSED') {
        state = 'BATTLE';
        startBattleMusic();
        hud.setPaused(false);
      }
      return;
    }

    if (k === 'm') {
      e.preventDefault();
      toggleAudio();
      return;
    }

    if (k === ' ' && state === 'BATTLE') {
      e.preventDefault();
      firePlayerPulse();
    } else if (k === 'shift' && state === 'BATTLE') {
      triggerPlayerDodge();
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.key.toLowerCase());
  });

  window.addEventListener('pointermove', (e) => {
    pointerNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointerNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
  });

  function revealSecretDisk() {
    if (!battlefield.triggerSecretDiscovery()) return;
    particles.spawn(battlefield.secretDisk.position, 0xffcf7b, 28, 6.0);
    playSfx(880, 140, 'sine', 0.035);
    const toast = document.getElementById('secret-toast');
    if (toast) {
      toast.hidden = false;
      window.setTimeout(() => {
        toast.hidden = true;
      }, 6500);
    }
  }

  canvas.addEventListener('pointerdown', () => {
    if (state === 'VICTORY' && battlefield.portalGroup?.visible) {
      raycaster.setFromCamera(pointerNdc, camera);
      if (raycaster.intersectObject(battlefield.portalGroup, true).length > 0) {
        window.location.assign(HOME_URL);
        return;
      }
    }
    if (state === 'GAMEOVER' && battlefield.gameOverGroup?.visible) {
      raycaster.setFromCamera(pointerNdc, camera);
      if (raycaster.intersectObject(battlefield.gameOverGroup, true).length > 0) {
        restartBattle();
        return;
      }
    }
    if (state === 'BATTLE' && !isMobile) {
      // Check if player clicked directly on the hidden golden floppy disk
      if (!battlefield.secretFound && battlefield.secretDisk?.visible) {
        raycaster.setFromCamera(pointerNdc, camera);
        if (raycaster.intersectObject(battlefield.secretDisk, true).length > 0) {
          revealSecretDisk();
          return;
        }
      }
      firePlayerPulse();
    }
  });

  hud.skipBtn?.addEventListener('click', enterBattle);
  hud.skipGameBtn?.addEventListener('click', () => {
    state = 'GAMEOVER';
    startError404Sound();
    reticle.visible = false;
    boss.hide();
    projectiles.clear();
    battlefield.setGameOverMode(true);
    scene.background.setHex(0x210608);
    scene.fog.color.setHex(0x210608);
    hud.battleHud.hidden = true;
    if (hud.skipGameBtn) hud.skipGameBtn.hidden = true;
    document.getElementById('retry-inline-btn').hidden = false;
  });
  document.getElementById('resume-btn')?.addEventListener('click', () => {
    state = 'BATTLE';
    startBattleMusic();
    hud.setPaused(false);
  });
  document.getElementById('retry-btn')?.addEventListener('click', restartBattle);
  document.getElementById('retry-inline-btn')?.addEventListener('click', restartBattle);
  document.getElementById('reboot-btn')?.addEventListener('click', rebootSystem);
  document.getElementById('reboot-inline-btn')?.addEventListener('click', rebootSystem);
  hud.touchAttack?.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    firePlayerPulse();
  });
  hud.touchDodge?.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    triggerPlayerDodge();
  });

  window.addEventListener('resize', () => {
    isMobile = window.matchMedia('(max-width: 768px)').matches;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Main Animation Loop (suspends when tab is hidden)
  let lastTime = performance.now();
  let rafId = null;
  let lastIntroCaption = '';

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    } else if (rafId === null) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(animate);
    }
  });

  function animate(now) {
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (state === 'PAUSED') {
      return;
    }

    totalElapsed += dt;

    if (state === 'INTRO') {
      const res = intro.update(dt, pointerNdc.x, pointerNdc.y);
      hud.setIntroCaption(res.caption);
      if (res.caption !== lastIntroCaption) {
        lastIntroCaption = res.caption;
        if (res.caption.includes('AWAKENING')) {
          playAwakeningSfx();
        } else if (res.caption.includes('BOOTING')) {
          playSfx(260, 220, 'triangle', 0.15, 760);
        } else if (res.caption.includes('MALFUNCTION')) {
          playSfx(180, 320, 'sawtooth', 0.16, 95);
        } else if (res.caption.includes('BREACH')) {
          playDestructionSfx();
        } else if (res.caption.includes('ENTERING')) {
          playPortalTransitionSfx();
        }
      }
      if (res.phase === 'DONE') {
        enterBattle();
      }
    } else if (state === 'BATTLE') {
      // Update mouse aim on ground plane
      if (!isMobile) {
        raycaster.setFromCamera(pointerNdc, camera);
        raycaster.ray.intersectPlane(groundPlane, aimPoint);
        reticle.visible = true;
        reticle.position.set(aimPoint.x, 0.04, aimPoint.z);
        reticle.rotation.z = totalElapsed * 1.5;
      } else {
        aimPoint.copy(boss.group.position);
        reticle.visible = false;
      }

      const moveVec = getMoveVector();
      player.update(dt, totalElapsed, moveVec, aimPoint);

      // Proximity check for hidden golden floppy disk
      if (!battlefield.secretFound && battlefield.secretDisk?.visible) {
        const sd = battlefield.secretDisk.position;
        if (Math.hypot(player.group.position.x - sd.x, player.group.position.z - sd.z) < 1.8) {
          revealSecretDisk();
        }
      }
      boss.update(
        dt,
        totalElapsed,
        player,
        (origin, dir, speed) => {
          projectiles.spawn(origin, dir, speed, false);
        },
        triggerDamageFlash
      );

      projectiles.update(
        dt,
        player,
        boss,
        () => {
          cameraShake = 0.09;
          playSfx(440, 90, 'square', 0.09, 180);
        },
        triggerDamageFlash
      );

      particles.update(dt);
      battlefield.update(dt, totalElapsed);
      hud.updateHealth(player.hp, boss.hp);

      // Cinematic low-angle follow camera with cursor parallax
      const targetCamX = player.group.position.x * 0.38 + pointerNdc.x * 0.7;
      const targetCamY = isMobile ? 7.2 : 5.2;
      const targetCamZ = player.group.position.z * 0.38 + (isMobile ? 11.2 : 9.0);
      camera.position.x += (targetCamX - camera.position.x) * 0.08;
      camera.position.y += (targetCamY - camera.position.y) * 0.08;
      camera.position.z += (targetCamZ - camera.position.z) * 0.08;

      if (cameraShake > 0) {
        cameraShake = Math.max(0, cameraShake - dt * 0.6);
        camera.position.x += (Math.random() - 0.5) * cameraShake;
        camera.position.y += (Math.random() - 0.5) * cameraShake;
      }

      camera.lookAt(player.group.position.x * 0.25, 1.45, boss.group.position.z * 0.35);

      if (boss.hp <= 0) {
        state = 'VICTORY';
        startVictorySound();
        reticle.visible = false;
        battlefield.setVictoryMode(true);
        projectiles.clear();
        scene.background.setHex(0x091f16);
        scene.fog.color.setHex(0x091f16);
        hud.battleHud.hidden = true;
        if (hud.skipGameBtn) hud.skipGameBtn.hidden = true;
        document.getElementById('reboot-inline-btn').hidden = false;
        playSfx(523, 180, 'sine', 0.032, 784);
        window.setTimeout(() => playSfx(784, 240, 'sine', 0.028, 1046), 120);
      } else if (player.hp <= 0) {
        state = 'GAMEOVER';
        startError404Sound();
        reticle.visible = false;
        boss.hide();
        projectiles.clear();
        battlefield.setGameOverMode(true);
        scene.background.setHex(0x210608);
        scene.fog.color.setHex(0x210608);
        hud.battleHud.hidden = true;
        if (hud.skipGameBtn) hud.skipGameBtn.hidden = true;
        document.getElementById('retry-inline-btn').hidden = false;
        playSfx(180, 240, 'sawtooth', 0.035);
      }
    } else if (state === 'VICTORY') {
      // Let the player walk straight into the glowing emerald portal to return home
      const moveVec = getMoveVector();
      player.update(dt, totalElapsed, moveVec, battlefield.portalGroup.position);
      const distPortal = Math.hypot(
        player.group.position.x - battlefield.portalGroup.position.x,
        player.group.position.z - battlefield.portalGroup.position.z
      );
      if (distPortal < 2.1) {
        window.location.assign(HOME_URL);
        return;
      }

      // Dramatic over-the-shoulder framing looking into the glowing emerald portal
      const targetCamX = player.group.position.x * 0.45 + pointerNdc.x * 0.5;
      const targetCamZ = player.group.position.z + (isMobile ? 7.2 : 5.2);
      camera.position.x += (targetCamX - camera.position.x) * 0.06;
      camera.position.y += ((isMobile ? 3.4 : 2.85) - camera.position.y) * 0.06;
      camera.position.z += (targetCamZ - camera.position.z) * 0.06;
      camera.lookAt(0, 2.7, -6.5);

      particles.update(dt);
      battlefield.update(dt, totalElapsed);
    } else if (state === 'GAMEOVER') {
      const targetCamX = player.group.position.x * 0.45 + pointerNdc.x * 0.5;
      const targetCamZ = player.group.position.z + (isMobile ? 7.2 : 5.2);
      camera.position.x += (targetCamX - camera.position.x) * 0.06;
      camera.position.y += ((isMobile ? 3.4 : 2.85) - camera.position.y) * 0.06;
      camera.position.z += (targetCamZ - camera.position.z) * 0.06;
      camera.lookAt(0, 2.7, -6.5);
      particles.update(dt);
      battlefield.update(dt, totalElapsed);
    }

    renderer.render(scene, camera);
  }

  hud.showIntroUI();
  requestAnimationFrame(animate);
}

