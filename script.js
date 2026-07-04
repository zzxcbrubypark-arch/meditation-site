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
  morning: {
    title: '아침 각성 명상',
    duration: 600,
    pattern: [
      { phase: '들이쉬기', secs: 4 },
      { phase: '멈추기', secs: 2 },
      { phase: '내쉬기', secs: 6 },
    ],
  },
  breath: {
    title: '호흡 리셋',
    duration: 900,
    pattern: [
      { phase: '들이쉬기', secs: 4 },
      { phase: '멈추기', secs: 4 },
      { phase: '내쉬기', secs: 4 },
      { phase: '멈추기', secs: 4 },
    ],
  },
  sleep: {
    title: '숙면 명상',
    duration: 1200,
    pattern: [
      { phase: '들이쉬기', secs: 4 },
      { phase: '멈추기', secs: 7 },
      { phase: '내쉬기', secs: 8 },
    ],
  },
  workshop: {
    title: '마음챙김 워크숍 맛보기',
    duration: 300,
    pattern: [
      { phase: '들이쉬기', secs: 4 },
      { phase: '내쉬기', secs: 4 },
    ],
  },
};

const overlay = document.getElementById('meditateOverlay');
const titleEl = document.getElementById('meditateTitle');
const circleEl = document.getElementById('breathCircle');
const phaseEl = document.getElementById('breathPhase');
const timeEl = document.getElementById('meditateTime');
const progressBarEl = document.getElementById('meditateProgressBar');
const hintEl = document.getElementById('meditateHint');
const playPauseBtn = document.getElementById('meditatePlayPause');
const restartBtn = document.getElementById('meditateRestart');
const soundBtn = document.getElementById('meditateSound');
const closeBtn = document.getElementById('meditateClose');

let currentProgram = null;
let totalSeconds = 0;
let remainingSeconds = 0;
let phaseIndex = 0;
let running = false;
let phaseTimeoutId = null;
let tickIntervalId = null;
let soundOn = false;
let audioCtx = null;
let masterGain = null;
let oscillators = [];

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

function runPhase(index) {
  const pattern = currentProgram.pattern;
  const step = pattern[index % pattern.length];
  phaseEl.textContent = step.phase;
  circleEl.style.transition = `transform ${step.secs}s ease-in-out, box-shadow ${step.secs}s ease-in-out`;
  if (step.phase === '들이쉬기') {
    circleEl.style.transform = 'scale(1.35)';
    circleEl.style.boxShadow = '0 0 0 22px rgba(219, 228, 214, 0.35)';
  } else if (step.phase === '내쉬기') {
    circleEl.style.transform = 'scale(0.85)';
    circleEl.style.boxShadow = '0 0 0 6px rgba(219, 228, 214, 0.5)';
  }
  phaseIndex = index;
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
  hintEl.textContent = '화면 속 원의 움직임에 맞춰 천천히 호흡해보세요.';
  runPhase(phaseIndex);
  tickIntervalId = setInterval(tick, 1000);
}

function pauseSession() {
  running = false;
  playPauseBtn.textContent = '계속하기';
  hintEl.textContent = '일시정지했어요. 준비가 되면 이어서 진행하세요.';
  stopTimers();
  const computed = getComputedStyle(circleEl).transform;
  circleEl.style.transition = 'none';
  circleEl.style.transform = computed;
}

function finishSession() {
  running = false;
  stopTimers();
  remainingSeconds = 0;
  timeEl.textContent = '00:00';
  progressBarEl.style.width = '100%';
  phaseEl.textContent = '수고하셨습니다 🌿';
  circleEl.style.transition = 'transform 1.5s ease-in-out';
  circleEl.style.transform = 'scale(1)';
  hintEl.textContent = '이번 세션을 마쳤습니다. 잠시 여운을 느껴보세요.';
  playPauseBtn.textContent = '다시 시작';
  stopAmbient();
}

function resetVisuals() {
  phaseIndex = 0;
  remainingSeconds = totalSeconds;
  timeEl.textContent = formatTime(totalSeconds);
  progressBarEl.style.width = '0%';
  phaseEl.textContent = '시작하기';
  circleEl.style.transition = 'none';
  circleEl.style.transform = 'scale(1)';
  circleEl.style.boxShadow = '0 0 0 12px rgba(219, 228, 214, 0.5)';
  hintEl.textContent = '준비가 되면 시작 버튼을 눌러주세요. 화면 속 원의 움직임에 맞춰 천천히 호흡해보세요.';
  playPauseBtn.textContent = '시작';
}

function openPlayer(key) {
  currentProgram = PROGRAMS[key];
  totalSeconds = currentProgram.duration;
  titleEl.textContent = currentProgram.title;
  running = false;
  stopTimers();
  resetVisuals();
  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden', 'false');
}

function closePlayer() {
  running = false;
  stopTimers();
  stopAmbient();
  overlay.classList.remove('open');
  overlay.setAttribute('aria-hidden', 'true');
}

function startAmbient() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  masterGain = audioCtx.createGain();
  masterGain.gain.value = 0;
  masterGain.connect(audioCtx.destination);
  const freqs = [110, 164.81, 220];
  oscillators = freqs.map((f) => {
    const osc = audioCtx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = f;
    const gain = audioCtx.createGain();
    gain.gain.value = 0.2;
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start();
    return osc;
  });
  masterGain.gain.linearRampToValueAtTime(0.12, audioCtx.currentTime + 2);
}

function stopAmbient() {
  if (!masterGain || !audioCtx) return;
  const oscsToStop = oscillators;
  masterGain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 1);
  setTimeout(() => oscsToStop.forEach((o) => o.stop()), 1100);
  oscillators = [];
  masterGain = null;
}

document.querySelectorAll('.btn-meditate').forEach((btn) => {
  btn.addEventListener('click', () => openPlayer(btn.dataset.program));
});

playPauseBtn.addEventListener('click', () => {
  if (remainingSeconds <= 0) {
    resetVisuals();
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

soundBtn.addEventListener('click', () => {
  soundOn = !soundOn;
  if (soundOn) {
    startAmbient();
    soundBtn.textContent = '🔊 소리 끄기';
  } else {
    stopAmbient();
    soundBtn.textContent = '🔈 소리 켜기';
  }
});

closeBtn.addEventListener('click', closePlayer);

overlay.addEventListener('click', (e) => {
  if (e.target === overlay) closePlayer();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && overlay.classList.contains('open')) closePlayer();
});
