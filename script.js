const navToggle = document.getElementById('navToggle');
const navLinks = document.getElementById('navLinks');

navToggle.addEventListener('click', () => {
  navLinks.classList.toggle('open');
});

navLinks.querySelectorAll('a').forEach(link => {
  link.addEventListener('click', () => navLinks.classList.remove('open'));
});

/* ============ 라이브 명상 플레이어 ============ */

const PROGRAMS = {
  now: {
    title: '지금 명상',
    duration: 200,
    image: 'https://placehold.co/480x320/dbe4d6/45543d?text=+',
    imageAlt: '조용히 눈을 감고 명상하는 순간 사진 자리',
    pattern: [
      { phase: '들이쉬기', secs: 4 },
      { phase: '멈추기', secs: 7 },
      { phase: '내쉬기', secs: 8 },
    ],
  },
  morning: {
    title: '아침 각성 명상',
    duration: 600,
    image: 'https://placehold.co/480x320/e9f0c9/5b6b2f?text=+',
    imageAlt: '아침 햇살이 비치는 창가 사진 자리',
    pattern: [
      { phase: '들이쉬기', secs: 4 },
      { phase: '멈추기', secs: 7 },
      { phase: '내쉬기', secs: 8 },
    ],
  },
  breath: {
    title: '호흡 리셋',
    duration: 900,
    image: 'https://placehold.co/480x320/dbe4d6/45543d?text=+',
    imageAlt: '초록빛 나뭇잎 사이로 스며드는 빛 사진 자리',
    pattern: [
      { phase: '들이쉬기', secs: 4 },
      { phase: '멈추기', secs: 7 },
      { phase: '내쉬기', secs: 8 },
    ],
  },
  sleep: {
    title: '숙면 명상',
    duration: 1200,
    image: 'https://placehold.co/480x320/d6dcef/33395e?text=+',
    imageAlt: '고요한 밤하늘과 별 사진 자리',
    pattern: [
      { phase: '들이쉬기', secs: 4 },
      { phase: '멈추기', secs: 7 },
      { phase: '내쉬기', secs: 8 },
    ],
  },
  workshop: {
    title: '마음챙김 워크숍 맛보기',
    duration: 300,
    image: 'https://placehold.co/480x320/f3e3c9/7a5a2e?text=+',
    imageAlt: '따뜻한 조명의 명상 공간 사진 자리',
    pattern: [
      { phase: '들이쉬기', secs: 4 },
      { phase: '멈추기', secs: 7 },
      { phase: '내쉬기', secs: 8 },
    ],
  },
};

// 삼각형의 세 꼭짓점: 0=시작(왼쪽 아래) -> 1=위(들이쉬기) -> 2=오른쪽 아래(멈추기) -> 0(내쉬기)
const TRIANGLE_POINTS = [
  { x: 20, y: 165 },
  { x: 100, y: 10 },
  { x: 180, y: 165 },
];

const THEME_CLASSES = Object.keys(PROGRAMS).map((key) => `theme-${key}`);

const overlay = document.getElementById('meditateOverlay');
const panelEl = document.getElementById('meditatePanel');
const bannerEl = document.getElementById('meditateBanner');
const titleEl = document.getElementById('meditateTitle');
const dotEl = document.getElementById('triangleDot');
const phaseEl = document.getElementById('breathPhase');
const timeEl = document.getElementById('meditateTime');
const progressBarEl = document.getElementById('meditateProgressBar');
const hintEl = document.getElementById('meditateHint');
const durationSelect = document.getElementById('meditateDuration');
const paceInhaleEl = document.getElementById('paceInhale');
const paceHoldEl = document.getElementById('paceHold');
const paceExhaleEl = document.getElementById('paceExhale');
const playPauseBtn = document.getElementById('meditatePlayPause');
const restartBtn = document.getElementById('meditateRestart');
const closeBtn = document.getElementById('meditateClose');
const musicButtons = document.querySelectorAll('.music-btn');

let currentProgram = null;
let totalSeconds = 0;
let remainingSeconds = 0;
let phaseIndex = 0;
let running = false;
let sessionStarted = false;
let phaseTimeoutId = null;
let tickIntervalId = null;
let phaseStartTime = null;
let animationFrameId = null;
let currentMusic = 'off';
let classicalTimeoutId = null;
let audioCtx = null;
let musicGain = null;
let musicNodes = [];

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function setSettingsDisabled(disabled) {
  durationSelect.disabled = disabled;
  paceInhaleEl.disabled = disabled;
  paceHoldEl.disabled = disabled;
  paceExhaleEl.disabled = disabled;
}

function applySettingsFromInputs() {
  const dur = parseInt(durationSelect.value, 10);
  totalSeconds = Number.isFinite(dur) && dur > 0 ? dur : currentProgram.duration;
  const inhale = clamp(parseInt(paceInhaleEl.value, 10) || 5, 2, 15);
  const hold = clamp(parseInt(paceHoldEl.value, 10) || 0, 0, 15);
  const exhale = clamp(parseInt(paceExhaleEl.value, 10) || 5, 2, 15);
  currentProgram.pattern = [
    { phase: '들이쉬기', secs: inhale },
    { phase: '멈추기', secs: hold },
    { phase: '내쉬기', secs: exhale },
  ];
}

function formatTime(secs) {
  const m = Math.floor(secs / 60).toString().padStart(2, '0');
  const s = Math.floor(secs % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function stopTimers() {
  clearTimeout(phaseTimeoutId);
  clearInterval(tickIntervalId);
  phaseTimeoutId = null;
  tickIntervalId = null;
}

function setDotPosition(point) {
  dotEl.setAttribute('cx', point.x);
  dotEl.setAttribute('cy', point.y);
}

function animateTriangle(now) {
  const pattern = currentProgram.pattern;
  const step = pattern[phaseIndex % pattern.length];
  const from = TRIANGLE_POINTS[phaseIndex % 3];
  const to = TRIANGLE_POINTS[(phaseIndex + 1) % 3];
  const progress = step.secs > 0 ? Math.min((now - phaseStartTime) / (step.secs * 1000), 1) : 1;
  setDotPosition({
    x: from.x + (to.x - from.x) * progress,
    y: from.y + (to.y - from.y) * progress,
  });
  animationFrameId = requestAnimationFrame(animateTriangle);
}

function runPhase(index) {
  const pattern = currentProgram.pattern;
  const step = pattern[index % pattern.length];
  phaseEl.textContent = step.phase;
  phaseIndex = index;
  phaseStartTime = performance.now();
  phaseTimeoutId = setTimeout(() => runPhase(index + 1), step.secs * 1000);
}

function tick() {
  remainingSeconds -= 1;
  timeEl.textContent = formatTime(Math.max(remainingSeconds, 0));
  progressBarEl.style.width = `${((totalSeconds - remainingSeconds) / totalSeconds) * 100}%`;
  if (remainingSeconds <= 0) {
    finishSession();
  }
}

function startSession() {
  running = true;
  playPauseBtn.textContent = '일시정지';
  hintEl.textContent = '삼각형을 따라 움직이는 달에 맞춰 천천히 호흡해보세요.';
  runPhase(phaseIndex);
  tickIntervalId = setInterval(tick, 1000);
  cancelAnimationFrame(animationFrameId);
  animationFrameId = requestAnimationFrame(animateTriangle);
}

function pauseSession() {
  running = false;
  playPauseBtn.textContent = '계속하기';
  hintEl.textContent = '일시정지했어요. 준비가 되면 이어서 진행하세요.';
  stopTimers();
  cancelAnimationFrame(animationFrameId);
}

function finishSession() {
  running = false;
  stopTimers();
  cancelAnimationFrame(animationFrameId);
  remainingSeconds = 0;
  timeEl.textContent = '00:00';
  progressBarEl.style.width = '100%';
  phaseEl.textContent = '수고하셨습니다 🌿';
  setDotPosition(TRIANGLE_POINTS[0]);
  hintEl.textContent = '이번 세션을 마쳤습니다. 잠시 여운을 느껴보세요.';
  playPauseBtn.textContent = '다시 시작';
  setSettingsDisabled(false);
}

function resetVisuals() {
  sessionStarted = false;
  setSettingsDisabled(false);
  cancelAnimationFrame(animationFrameId);
  phaseIndex = 0;
  remainingSeconds = totalSeconds;
  timeEl.textContent = formatTime(totalSeconds);
  progressBarEl.style.width = '0%';
  phaseEl.textContent = '시작하기';
  setDotPosition(TRIANGLE_POINTS[0]);
  hintEl.textContent = '준비가 되면 시작 버튼을 눌러주세요. 삼각형을 따라 움직이는 달에 맞춰 천천히 호흡해보세요.';
  playPauseBtn.textContent = '시작';
}

function openPlayer(key) {
  const base = PROGRAMS[key];
  currentProgram = { ...base, pattern: base.pattern.map((step) => ({ ...step })) };
  totalSeconds = currentProgram.duration;
  titleEl.textContent = currentProgram.title;
  panelEl.classList.remove(...THEME_CLASSES);
  panelEl.classList.add(`theme-${key}`);
  bannerEl.src = currentProgram.image;
  bannerEl.alt = currentProgram.imageAlt;
  durationSelect.value = String(totalSeconds);
  paceInhaleEl.value = currentProgram.pattern[0].secs;
  paceHoldEl.value = currentProgram.pattern[1].secs;
  paceExhaleEl.value = currentProgram.pattern[2].secs;
  running = false;
  stopTimers();
  resetVisuals();
  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden', 'false');
}

function closePlayer() {
  running = false;
  stopTimers();
  setMusic('off');
  overlay.classList.remove('open');
  overlay.setAttribute('aria-hidden', 'true');
}

function ensureAudioCtx() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function createNoiseBuffer(ctx, seconds) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function stopMusic() {
  clearTimeout(classicalTimeoutId);
  if (musicGain && audioCtx) {
    const gain = musicGain;
    const ctx = audioCtx;
    gain.gain.cancelScheduledValues(ctx.currentTime);
    gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.8);
  }
  const nodesToStop = musicNodes;
  setTimeout(() => {
    nodesToStop.forEach((node) => {
      try { node.stop(); } catch (err) { /* 이미 정지된 노드는 무시 */ }
    });
  }, 850);
  musicNodes = [];
  musicGain = null;
}

// 싱잉볼: 배음이 살짝 어긋난 사인파 여러 개 + 아주 느린 트레몰로
function playBowl() {
  const ctx = ensureAudioCtx();
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(ctx.destination);
  const fundamental = 196;
  const partials = [1, 2.01, 3.03, 4.2];
  const oscs = partials.map((mult, i) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = fundamental * mult;
    const partialGain = ctx.createGain();
    partialGain.gain.value = 0.5 / (i + 1);
    osc.connect(partialGain);
    partialGain.connect(gain);
    osc.start();
    return osc;
  });
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.15;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.07;
  lfo.connect(lfoGain);
  lfoGain.connect(gain.gain);
  lfo.start();
  gain.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 2);
  musicGain = gain;
  musicNodes = [...oscs, lfo];
}

// 자연의 소리: 저역 필터를 느리게 흔드는 노이즈로 바람 같은 질감
function playNature() {
  const ctx = ensureAudioCtx();
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(ctx.destination);
  const source = ctx.createBufferSource();
  source.buffer = createNoiseBuffer(ctx, 3);
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 700;
  filter.Q.value = 0.7;
  source.connect(filter);
  filter.connect(gain);
  source.start();
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.05;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 250;
  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);
  lfo.start();
  gain.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 2);
  musicGain = gain;
  musicNodes = [source, lfo];
}

// 비: 고역이 살아있는 정적인 노이즈로 빗소리 질감
function playRain() {
  const ctx = ensureAudioCtx();
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(ctx.destination);
  const source = ctx.createBufferSource();
  source.buffer = createNoiseBuffer(ctx, 3);
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 1200;
  filter.Q.value = 0.5;
  source.connect(filter);
  filter.connect(gain);
  source.start();
  gain.gain.linearRampToValueAtTime(0.1, ctx.currentTime + 2);
  musicGain = gain;
  musicNodes = [source];
}

// 클래식: 잔잔한 아르페지오를 계속 반복하는 단순 멜로디 루프
function playClassical() {
  const ctx = ensureAudioCtx();
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(ctx.destination);
  gain.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 1.5);
  musicGain = gain;
  musicNodes = [];
  const notes = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63];
  let noteIndex = 0;
  function playNote() {
    if (currentMusic !== 'classical') return;
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = notes[noteIndex % notes.length];
    const noteGain = audioCtx.createGain();
    noteGain.gain.value = 0;
    osc.connect(noteGain);
    noteGain.connect(gain);
    osc.start();
    noteGain.gain.linearRampToValueAtTime(0.5, t + 0.05);
    noteGain.gain.linearRampToValueAtTime(0, t + 1.6);
    osc.stop(t + 1.7);
    noteIndex += 1;
    classicalTimeoutId = setTimeout(playNote, 1400);
  }
  playNote();
}

function updateMusicButtons() {
  musicButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.music === currentMusic);
  });
}

function setMusic(type) {
  stopMusic();
  currentMusic = type;
  updateMusicButtons();
  if (type === 'bowl') playBowl();
  else if (type === 'nature') playNature();
  else if (type === 'rain') playRain();
  else if (type === 'classical') playClassical();
}

document.querySelectorAll('.btn-meditate').forEach((btn) => {
  btn.addEventListener('click', () => openPlayer(btn.dataset.program));
});

playPauseBtn.addEventListener('click', () => {
  if (remainingSeconds <= 0 || !sessionStarted) {
    applySettingsFromInputs();
    resetVisuals();
    setSettingsDisabled(true);
    sessionStarted = true;
    startSession();
    return;
  }
  if (running) {
    pauseSession();
  } else {
    startSession();
  }
});

restartBtn.addEventListener('click', () => {
  running = false;
  stopTimers();
  resetVisuals();
});

musicButtons.forEach((btn) => {
  btn.addEventListener('click', () => setMusic(btn.dataset.music));
});

closeBtn.addEventListener('click', closePlayer);

overlay.addEventListener('click', (e) => {
  if (e.target === overlay) closePlayer();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && overlay.classList.contains('open')) closePlayer();
});
