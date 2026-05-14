const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

// Character sprite loading
const charSpriteImg = new Image();
charSpriteImg.src = "assets/images/ChatGPT Image 14 May 2026 13_22_07-2-2.png";
let charSpritesReady = false;
const charSprites = { front: null, back: null, left: null, right: null };

charSpriteImg.onload = function() {
  // Sprite sheet layout (from the image):
  // Large front view: top-left area ~(0, 0) to ~(530, 1024)
  // Top-right front: ~(530, 0) to ~(770, 520)
  // Top-right back: ~(770, 0) to ~(1024, 520)
  // Bottom-right left-side: ~(530, 520) to ~(770, 1024)
  // Bottom-right right-side: ~(770, 520) to ~(1024, 1024)
  
  const sw = charSpriteImg.naturalWidth;
  const sh = charSpriteImg.naturalHeight;
  
  // Create individual canvases for each direction
  // Front view (use top-right front, smaller version for consistency)
  charSprites.front = cropSprite(charSpriteImg, sw * 0.515, sh * 0.02, sw * 0.24, sh * 0.48);
  // Back view
  charSprites.back = cropSprite(charSpriteImg, sw * 0.76, sh * 0.02, sw * 0.23, sh * 0.48);
  // Left side view
  charSprites.left = cropSprite(charSpriteImg, sw * 0.515, sh * 0.52, sw * 0.24, sh * 0.46);
  // Right side view  
  charSprites.right = cropSprite(charSpriteImg, sw * 0.76, sh * 0.52, sw * 0.24, sh * 0.46);
  
  charSpritesReady = true;
};

function cropSprite(img, sx, sy, sw, sh) {
  const c = document.createElement("canvas");
  c.width = sw;
  c.height = sh;
  const cx = c.getContext("2d");
  cx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  return c;
}

const timerText = document.getElementById("timerText");
const statusText = document.getElementById("statusText");
const roomSubtitle = document.getElementById("roomSubtitle");
const messageText = document.getElementById("messageText");
const modal = document.getElementById("modal");
const modalTitle = document.getElementById("modalTitle");
const modalBody = document.getElementById("modalBody");
const modalActions = document.getElementById("modalActions");
const startScreen = document.getElementById("startScreen");
const startBtn = document.getElementById("startBtn");
const touchButtons = document.querySelectorAll(".touch-btn");

const W = canvas.width;
const H = canvas.height;
const ROOM_TIME = 60;

const keys = new Set();
let lastFrame = 0;
let audioCtx = null;
let musicGain = null;
let droneOsc = null;
let pulseOsc = null;
let roomOsc = null;
let droneFilter = null;
let roomFilter = null;
let pulseGain = null;

const rooms = [
  {
    title: "Uyanış Hücresi",
    subtitle: "Kilitli hasta yatağı, kırık panel, metal koku.",
    objectLabel: "Kırık panel",
    object: { x: 440, y: 215, w: 86, h: 60 },
    obstacles: [
      { x: 150, y: 110, w: 210, h: 28 },
      { x: 150, y: 390, w: 210, h: 28 },
      { x: 610, y: 120, w: 55, h: 260 }
    ]
  },
  {
    title: "Servis Koridoru B-7",
    subtitle: "Kapı devresi açıkta. Yanlış kablo alarmı büyütür.",
    objectLabel: "Kablo kutusu",
    object: { x: 455, y: 90, w: 92, h: 66 },
    obstacles: [
      { x: 260, y: 250, w: 330, h: 34 },
      { x: 680, y: 90, w: 44, h: 310 },
      { x: 130, y: 420, w: 320, h: 34 }
    ]
  },
  {
    title: "Basınç Odası",
    subtitle: "Gaz vanaları sırayla açılmalı. Oda giderek ağırlaşıyor.",
    objectLabel: "Vana paneli",
    object: { x: 430, y: 265, w: 110, h: 72 },
    gas: true,
    openDoor: true,
    obstacles: [
      { x: 210, y: 135, w: 64, h: 335 },
      { x: 665, y: 135, w: 64, h: 335 },
      { x: 370, y: 82, w: 210, h: 34 },
      { x: 370, y: 482, w: 210, h: 34 }
    ]
  },
  {
    title: "Arşiv Odası",
    subtitle: "Eski kayıtlar bombanın nerede olduğunu söylüyor.",
    objectLabel: "Arşiv dolabı",
    object: { x: 430, y: 105, w: 110, h: 80 },
    obstacles: [
      { x: 190, y: 110, w: 80, h: 340 },
      { x: 340, y: 235, w: 95, h: 210 },
      { x: 560, y: 235, w: 95, h: 210 },
      { x: 720, y: 110, w: 80, h: 340 }
    ]
  },
  {
    title: "Patlayıcı Kontrol Odası",
    subtitle: "Bomba aktif. İlk bölmelerde öğrendiğin 4 haneli kodu gir.",
    objectLabel: "Bomba konsolu",
    object: { x: 415, y: 225, w: 140, h: 110 },
    bomb: true,
    obstacles: [
      { x: 175, y: 120, w: 120, h: 100 },
      { x: 175, y: 380, w: 120, h: 100 },
      { x: 670, y: 120, w: 120, h: 100 },
      { x: 670, y: 380, w: 120, h: 100 }
    ]
  },
  {
    title: "Soğutma Tüneli",
    subtitle: "Buhar kaçakları kısa yolu tehlikeli hale getiriyor.",
    objectLabel: "Soğutma vanası",
    object: { x: 475, y: 445, w: 95, h: 70 },
    steam: true,
    obstacles: [
      { x: 130, y: 115, w: 650, h: 34 },
      { x: 130, y: 250, w: 520, h: 34 },
      { x: 260, y: 385, w: 650, h: 34 },
      { x: 130, y: 115, w: 34, h: 170 },
      { x: 780, y: 250, w: 34, h: 170 }
    ],
    hazards: [
      { x: 350, y: 160, w: 70, h: 80, phase: 0 },
      { x: 600, y: 295, w: 70, h: 80, phase: 1.4 },
      { x: 200, y: 430, w: 70, h: 80, phase: 2.2 }
    ]
  },
  {
    title: "Karanlık Laboratuvar",
    subtitle: "Enerji sadece tek hatta yetiyor: ışık mı, kapı mı?",
    objectLabel: "Enerji paneli",
    object: { x: 450, y: 260, w: 100, h: 78 },
    dark: true,
    obstacles: [
      { x: 150, y: 100, w: 120, h: 120 },
      { x: 345, y: 85, w: 100, h: 250 },
      { x: 550, y: 265, w: 100, h: 250 },
      { x: 725, y: 380, w: 110, h: 120 }
    ]
  },
  {
    title: "Güç Merkezi",
    subtitle: "Jeneratör güvenli, şifre paneli hızlı ama riskli.",
    objectLabel: "Jeneratör",
    object: { x: 430, y: 210, w: 125, h: 115 },
    obstacles: [
      { x: 210, y: 105, w: 70, h: 390 },
      { x: 695, y: 105, w: 70, h: 390 },
      { x: 350, y: 405, w: 275, h: 45 }
    ]
  },
  {
    title: "Ana Kilit Odası",
    subtitle: "Son geçiş: kapıyı zorla ya da havalandırmadan sürün.",
    objectLabel: "Kilit ve havalandırma",
    object: { x: 420, y: 95, w: 140, h: 80 },
    obstacles: [
      { x: 130, y: 245, w: 660, h: 45 },
      { x: 130, y: 390, w: 660, h: 45 },
      { x: 320, y: 95, w: 45, h: 150 },
      { x: 610, y: 435, w: 45, h: 95 }
    ]
  },
  {
    title: "Çıkış Kapısı",
    subtitle: "Son panel. Yanlış sıra kalan zamanı yer.",
    objectLabel: "Final paneli",
    object: { x: 420, y: 235, w: 140, h: 100 },
    final: true,
    obstacles: [
      { x: 140, y: 120, w: 260, h: 40 },
      { x: 560, y: 120, w: 260, h: 40 },
      { x: 140, y: 430, w: 260, h: 40 },
      { x: 560, y: 430, w: 260, h: 40 },
      { x: 455, y: 60, w: 55, h: 120 },
      { x: 455, y: 420, w: 55, h: 120 }
    ]
  }
];

const audioProfiles = [
  { drone: 38, pulse: 82, room: 116, volume: 0.04, filter: 360, beat: 0.95, beatFreq: 170, beatVol: 0.022, noise: 0, noiseFreq: 620, noiseVol: 0 },
  { drone: 52, pulse: 112, room: 240, volume: 0.046, filter: 520, beat: 0.72, beatFreq: 420, beatVol: 0.024, noise: 2.4, noiseFreq: 1600, noiseVol: 0.018 },
  { drone: 34, pulse: 72, room: 96, volume: 0.055, filter: 300, beat: 1.35, beatFreq: 230, beatVol: 0.018, noise: 0.78, noiseFreq: 560, noiseVol: 0.048 },
  { drone: 45, pulse: 94, room: 148, volume: 0.035, filter: 430, beat: 1.8, beatFreq: 310, beatVol: 0.015, noise: 3.1, noiseFreq: 1150, noiseVol: 0.016 },
  { drone: 63, pulse: 138, room: 410, volume: 0.092, filter: 760, beat: 0.58, beatFreq: 790, beatVol: 0.064, noise: 1.6, noiseFreq: 900, noiseVol: 0.028 },
  { drone: 41, pulse: 88, room: 122, volume: 0.052, filter: 390, beat: 1.05, beatFreq: 260, beatVol: 0.018, noise: 0.62, noiseFreq: 760, noiseVol: 0.052 },
  { drone: 29, pulse: 68, room: 174, volume: 0.062, filter: 280, beat: 1.25, beatFreq: 95, beatVol: 0.026, noise: 2.2, noiseFreq: 1300, noiseVol: 0.02 },
  { drone: 56, pulse: 118, room: 70, volume: 0.06, filter: 500, beat: 0.82, beatFreq: 150, beatVol: 0.032, noise: 1.7, noiseFreq: 420, noiseVol: 0.024 },
  { drone: 48, pulse: 126, room: 205, volume: 0.058, filter: 610, beat: 0.7, beatFreq: 360, beatVol: 0.03, noise: 2.5, noiseFreq: 980, noiseVol: 0.018 },
  { drone: 67, pulse: 150, room: 520, volume: 0.078, filter: 820, beat: 0.46, beatFreq: 620, beatVol: 0.044, noise: 1.25, noiseFreq: 1500, noiseVol: 0.022 }
];

const game = {
  running: false,
  over: false,
  win: false,
  ending: false,
  endingTimer: 0,
  endingModalShown: false,
  roomIndex: 0,
  timer: 60,
  nextMod: 0,
  player: { x: 70, y: 300, w: 30, h: 34, speed: 205, facing: 0 },
  codeDigits: [1, 2, 3, 4],
  collected: [null, null, null, null],
  roomStates: [],
  messageTimer: 0,
  hasMap: false,
  dimLights: false,
  electricFault: false,
  finalHint: false,
  stableBomb: false,
  hazardCooldown: 0,
  blackoutTimer: 0,
  blackoutCooldown: 0,
  screenShake: 0,
  audioBeat: 0,
  audioGas: 0,
  audioGeiger: 0,
  audioStep: 0,
  audioRoom: -1,
  finalSeq: [],
  valveSeq: [],
  generatorSeq: []
};

function randDigit() {
  return Math.floor(Math.random() * 9) + 1;
}

function initAudio() {
  if (audioCtx) {
    audioCtx.resume();
    return;
  }

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;

  audioCtx = new AudioContextClass();
  musicGain = audioCtx.createGain();
  musicGain.gain.value = 0.045;
  musicGain.connect(audioCtx.destination);

  droneOsc = audioCtx.createOscillator();
  droneOsc.type = "sawtooth";
  droneOsc.frequency.value = 47;
  droneFilter = audioCtx.createBiquadFilter();
  droneFilter.type = "lowpass";
  droneFilter.frequency.value = 420;
  droneOsc.connect(droneFilter);
  droneFilter.connect(musicGain);
  droneOsc.start();

  pulseOsc = audioCtx.createOscillator();
  pulseOsc.type = "triangle";
  pulseOsc.frequency.value = 92;
  pulseGain = audioCtx.createGain();
  pulseGain.gain.value = 0.018;
  pulseOsc.connect(pulseGain);
  pulseGain.connect(musicGain);
  pulseOsc.start();

  roomOsc = audioCtx.createOscillator();
  roomOsc.type = "sine";
  roomOsc.frequency.value = 116;
  roomFilter = audioCtx.createBiquadFilter();
  roomFilter.type = "bandpass";
  roomFilter.frequency.value = 260;
  const roomGain = audioCtx.createGain();
  roomGain.gain.value = 0.018;
  roomOsc.connect(roomFilter);
  roomFilter.connect(roomGain);
  roomGain.connect(musicGain);
  roomOsc.start();
}

function playTone(freq, duration = 0.08, type = "sine", volume = 0.08) {
  if (!audioCtx || audioCtx.state === "suspended") return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(volume, audioCtx.currentTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration + 0.02);
}

function playNoise(duration = 0.18, volume = 0.08, filterFreq = 820) {
  if (!audioCtx || audioCtx.state === "suspended") return;
  const samples = Math.max(1, Math.floor(audioCtx.sampleRate * duration));
  const buffer = audioCtx.createBuffer(1, samples, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < samples; i += 1) data[i] = Math.random() * 2 - 1;

  const source = audioCtx.createBufferSource();
  const filter = audioCtx.createBiquadFilter();
  const gain = audioCtx.createGain();
  filter.type = "bandpass";
  filter.frequency.value = filterFreq;
  gain.gain.setValueAtTime(volume, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
  source.buffer = buffer;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);
  source.start();
}

function playGeigerClick() {
  if (!audioCtx || audioCtx.state === "suspended") return;
  const duration = 0.008 + Math.random() * 0.012;
  const freq = 3200 + Math.random() * 2800;
  const vol = 0.02 + Math.random() * 0.035;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "square";
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration + 0.005);
}

// Geiger counter MP3 audio
const geigerAudio = new Audio("assets/audio/Geiger Counter Sound.mp3");
geigerAudio.loop = true;
geigerAudio.volume = 0.25;
let geigerPlaying = false;

// Door transition audio
const doorAudio = new Audio("assets/audio/Bu kapı beni korkutuyor.mp3");
doorAudio.volume = 0.5;

// Error / Negative interaction audio
const errorAudio = new Audio("assets/audio/freesound_community-negative-101682.mp3");
errorAudio.volume = 0.45;

// Ambient background horror audio
const ambientAudio = new Audio("assets/audio/alesiadavina-horror-sound-lurking-horror-monster-189948.mp3");
ambientAudio.loop = true;
ambientAudio.volume = 0.4;
let ambientPlaying = false;

function updateGeigerAudio() {
  if (game.running && !game.over && !game.win && !isModalOpen()) {
    if (!geigerPlaying) {
      geigerAudio.play().catch(() => {});
      geigerPlaying = true;
    }
    // Increase volume as danger rises
    const danger = Math.max(0, 1 - game.timer / 60);
    const room = rooms[game.roomIndex];
    geigerAudio.volume = room.bomb ? 0.4 + danger * 0.3 : 0.15 + danger * 0.2;
    // Ambient audio
    if (!ambientPlaying) {
      ambientAudio.play().catch(() => {});
      ambientPlaying = true;
    }
  } else {
    if (geigerPlaying) {
      geigerAudio.pause();
      geigerPlaying = false;
    }
    // Only pause ambient if game is completely over/won, keep it playing during modals for atmosphere
    if (!game.running || game.over || game.win) {
      if (ambientPlaying) {
        ambientAudio.pause();
        ambientPlaying = false;
      }
    }
  }
}

function updateAudio(dt) {
  if (!audioCtx || !musicGain) return;
  const room = rooms[game.roomIndex];
  const profile = audioProfiles[game.roomIndex] || audioProfiles[0];
  const danger = Math.max(0, 1 - game.timer / 60);
  const targetVolume = game.running
    ? profile.volume + danger * 0.045 + (room.bomb ? 0.038 : 0)
    : game.ending
    ? 0.065
    : 0.012;
  musicGain.gain.setTargetAtTime(targetVolume, audioCtx.currentTime, 0.12);
  if (droneOsc) droneOsc.frequency.setTargetAtTime(profile.drone + danger * 8, audioCtx.currentTime, 0.16);
  if (pulseOsc) pulseOsc.frequency.setTargetAtTime(profile.pulse + danger * 42 + (game.ending ? 70 : 0), audioCtx.currentTime, 0.16);
  if (roomOsc) roomOsc.frequency.setTargetAtTime(profile.room + danger * 22, audioCtx.currentTime, 0.18);
  if (droneFilter) droneFilter.frequency.setTargetAtTime(profile.filter + danger * 180, audioCtx.currentTime, 0.18);
  if (roomFilter) roomFilter.frequency.setTargetAtTime(profile.filter * 1.45, audioCtx.currentTime, 0.24);
  if (pulseGain) pulseGain.gain.setTargetAtTime(0.012 + danger * 0.02 + (room.bomb ? 0.018 : 0), audioCtx.currentTime, 0.12);

  game.audioBeat -= dt;
  game.audioGas -= dt;
  if (game.audioRoom !== game.roomIndex) {
    game.audioRoom = game.roomIndex;
    game.audioBeat = 0.08;
    game.audioGas = Math.min(profile.noise || 4, 0.45);
    playRoomEntrySound(game.roomIndex);
  }

  if (game.audioBeat <= 0 && !isModalOpen()) {
    const beatGap = Math.max(0.16, game.ending ? 0.38 : profile.beat - danger * 0.32);
    game.audioBeat = beatGap;
    const pitch = profile.beatFreq + danger * (room.bomb ? 360 : 90);
    playTone(pitch, room.bomb ? 0.052 : 0.07, room.bomb ? "square" : "triangle", profile.beatVol + danger * 0.02);
  }

  if (profile.noise > 0 && game.audioGas <= 0 && !isModalOpen()) {
    game.audioGas = Math.max(0.38, profile.noise - danger * 0.28);
    playNoise(room.gas || room.steam ? 0.22 : 0.12, profile.noiseVol + danger * 0.018, profile.noiseFreq);
  }

  if (game.timer < 12 && !room.bomb && game.audioBeat > 0.28 && !isModalOpen()) {
    game.audioBeat = 0.28;
  }

  // Geiger counter clicks (synthesized layer)
  game.audioGeiger -= dt;
  if (game.audioGeiger <= 0 && game.running && !isModalOpen()) {
    const danger = Math.max(0, 1 - game.timer / 60);
    const baseInterval = room.bomb ? 0.08 : 0.18;
    const urgency = danger * 0.12;
    game.audioGeiger = baseInterval - urgency + Math.random() * (0.32 - danger * 0.18);
    playGeigerClick();
  }

  // Geiger counter MP3 layer
  updateGeigerAudio();
}

function playRoomEntrySound(index) {
  const entryPitches = [130, 260, 96, 180, 520, 140, 72, 110, 300, 430];
  const pitch = entryPitches[index] || 180;
  playTone(pitch, 0.1, index === 4 ? "square" : "triangle", index === 4 ? 0.075 : 0.045);
  if ([2, 5, 6].includes(index)) playNoise(0.16, 0.035, audioProfiles[index].noiseFreq);
}

function newGame() {
  initAudio();
  game.running = true;
  game.over = false;
  game.win = false;
  game.ending = false;
  game.endingTimer = 0;
  game.endingModalShown = false;
  game.roomIndex = 0;
  game.nextMod = 0;
  game.player.x = 70;
  game.player.y = 300;
  game.codeDigits = [randDigit(), randDigit(), randDigit(), randDigit()];
  game.collected = [null, null, null, null];
  game.roomStates = rooms.map(() => ({
    solved: false,
    visited: false,
    tries: 0,
    timeLeft: null,
    flags: {}
  }));
  game.hasMap = false;
  game.dimLights = false;
  game.electricFault = false;
  game.finalHint = false;
  game.stableBomb = false;
  game.hazardCooldown = 0;
  game.blackoutTimer = 0;
  game.blackoutCooldown = 0;
  game.screenShake = 0;
  game.audioBeat = 0;
  game.audioGas = 0;
  game.audioRoom = -1;
  game.finalSeq = [];
  game.valveSeq = [];
  game.generatorSeq = [];
  startScreen.classList.add("hidden");
  closeModal();
  enterRoom(0, "start");
}

function enterRoom(index, direction = "forward") {
  if (game.roomStates[game.roomIndex]) {
    game.roomStates[game.roomIndex].timeLeft = game.timer;
  }

  // Play door transition sound
  doorAudio.currentTime = 0;
  doorAudio.play().catch(() => {});

  game.roomIndex = index;
  const st = game.roomStates[index];
  if (!st.visited) {
    st.visited = true;
    st.timeLeft = ROOM_TIME;
    game.nextMod = 0;
  }
  game.timer = st.timeLeft;
  game.player.x = direction === "backward" ? W - 105 : 70;
  game.player.y = 300;

  // Bonus: +5 seconds when returning to room 0 from bomb room area
  if (index === 0 && direction === "backward" && game.roomStates[4] && game.roomStates[4].visited) {
    game.timer = Math.min(ROOM_TIME, game.timer + 5);
    st.timeLeft = game.timer;
    setMessage("İlk odaya geri döndün. +5 saniye eklendi.");
  }

  game.hazardCooldown = 0;
  game.screenShake = 0;
  game.blackoutTimer = st.flags.darkRoute ? 0.9 : 0;
  game.blackoutCooldown = rooms[index].dark || game.dimLights || game.electricFault ? 1.2 : 0;
  game.valveSeq = [];
  game.finalSeq = [];
  game.generatorSeq = [];
  const room = rooms[index];
  roomSubtitle.textContent = room.title + " — " + room.subtitle;
  setMessage(`${room.title}: ${room.subtitle}`);
  updateHud();
}

function updateHud() {
  timerText.textContent = Math.max(0, game.timer).toFixed(1);
  timerText.style.color = game.timer <= 10 ? "#f87171" : game.timer <= 25 ? "#fbbf24" : "#ecf3ff";
  const st = game.roomStates[game.roomIndex];
  statusText.textContent = game.ending ? "Kaçış" : st && st.solved ? "Stabil" : "Aktif";
  statusText.style.color = game.ending ? "#fbbf24" : st && st.solved ? "#34d399" : "#ecf3ff";
}

function setMessage(text) {
  messageText.textContent = text;
  game.messageTimer = 3.2;
}

function isModalOpen() {
  return !modal.classList.contains("hidden");
}

function showModal(title, bodyHTML, actions = []) {
  modalTitle.textContent = title;
  modalBody.innerHTML = bodyHTML;
  modalActions.innerHTML = "";
  for (let i = 0; i < actions.length; i++) {
    const action = actions[i];
    const btn = document.createElement("button");
    btn.textContent = `[${i + 1}] ` + action.text;
    btn.className = action.className || "";
    btn.dataset.shortcut = (i + 1).toString();
    btn.addEventListener("click", action.onClick);
    modalActions.appendChild(btn);
  }
  modal.classList.remove("hidden");
}

function closeModal() {
  modal.classList.add("hidden");
  modalTitle.textContent = "";
  modalBody.innerHTML = "";
  modalActions.innerHTML = "";
}

function showInputModal(title, bodyHTML, maxLength, onSubmit, inputType = "text") {
  showModal(title, bodyHTML, []);
  const input = document.createElement("input");
  input.className = "code-input";
  input.maxLength = maxLength;
  input.type = inputType;
  input.autocomplete = "off";
  input.inputMode = "numeric";
  input.placeholder = "_".repeat(maxLength);
  modalBody.appendChild(document.createElement("br"));
  modalBody.appendChild(input);

  const submit = document.createElement("button");
  submit.textContent = "Onayla";
  submit.className = "ok";
  submit.onclick = () => onSubmit(input.value.trim());
  modalActions.appendChild(submit);

  const cancel = document.createElement("button");
  cancel.textContent = "Geri";
  cancel.className = "ghost";
  cancel.onclick = closeModal;
  modalActions.appendChild(cancel);
  setTimeout(() => input.focus(), 30);
}

function playerRect() {
  return { x: game.player.x, y: game.player.y, w: game.player.w, h: game.player.h };
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function collides(rect) {
  if (rect.x < 32 || rect.y < 56 || rect.x + rect.w > W - 32 || rect.y + rect.h > H - 32) return true;
  const room = rooms[game.roomIndex];
  return room.obstacles.some(o => rectsOverlap(rect, o));
}

function movePlayer(dt) {
  let dx = 0;
  let dy = 0;
  if (keys.has("arrowleft") || keys.has("a")) dx -= 1;
  if (keys.has("arrowright") || keys.has("d")) dx += 1;
  if (keys.has("arrowup") || keys.has("w")) dy -= 1;
  if (keys.has("arrowdown") || keys.has("s")) dy += 1;

  if (dx !== 0 || dy !== 0) {
    const len = Math.hypot(dx, dy);
    dx /= len;
    dy /= len;
    game.player.facing = Math.atan2(dy, dx);
  }

  let speed = game.player.speed;
  const room = rooms[game.roomIndex];
  if (room.gas) {
    speed *= game.timer < 24 ? 0.48 : 0.68;
  }
  if ((room.dark && !game.roomStates[game.roomIndex].flags.lightsOn) || game.dimLights) speed *= 0.82;
  if (game.blackoutTimer > 0.08) speed *= 0.25;

  const stepX = dx * speed * dt;
  const stepY = dy * speed * dt;

  const nextX = { ...playerRect(), x: game.player.x + stepX };
  if (!collides(nextX)) game.player.x += stepX;

  const nextY = { ...playerRect(), y: game.player.y + stepY };
  if (!collides(nextY)) game.player.y += stepY;
}

function getNextDoorRect() {
  return { x: W - 62, y: 248, w: 32, h: 104 };
}

function getBackDoorRect() {
  return { x: 30, y: 248, w: 32, h: 104 };
}

function nearRect(rect, pad = 28) {
  const p = playerRect();
  const expanded = { x: rect.x - pad, y: rect.y - pad, w: rect.w + pad * 2, h: rect.h + pad * 2 };
  return rectsOverlap(p, expanded);
}

function handleInteraction() {
  if (!game.running || game.over || game.win || game.ending || isModalOpen()) return;
  const room = rooms[game.roomIndex];
  const roomState = game.roomStates[game.roomIndex];

  if (nearRect(room.object, 34)) {
    triggerPuzzle(game.roomIndex);
    return;
  }

  if (nearRect(getNextDoorRect(), 18)) {
    if (game.roomIndex === rooms.length - 1) {
      setMessage("Önce final panelini çözmelisin.");
      return;
    }
    if (roomState.solved) {
      tryEnterRoom(game.roomIndex + 1, "forward");
    } else if (room.openDoor) {
      showOpenDoorWarning(game.roomIndex);
    } else {
      setMessage("Kapı kilitli. Odadaki bulmacayı çözmeden açılamaz.");
    }
    return;
  }

  if (game.roomIndex > 0 && nearRect(getBackDoorRect(), 18)) {
    tryEnterRoom(game.roomIndex - 1, "backward");
    return;
  }

  setMessage("Yakında etkileşime girecek bir şey yok.");
}

function showOpenDoorWarning(index) {
  if (index !== 2) {
    setMessage("Kapı açık, ama odadaki ana sistemi çözmeden geçmek riskli.");
    return;
  }

  showModal(
    "Kapı Açık",
    `<p>Basınç Odası'nın çıkış kapısı aralık. Geçebilirsin, ama vana panelindeki oda kodunu okumadan bomba şifren eksik kalır.</p>`,
    [
      { text: "Vana paneline dön", className: "ghost", onClick: closeModal },
      {
        text: "Yine de geç",
        className: "danger",
        onClick: () => {
          closeModal();
          tryEnterRoom(index + 1, "forward");
          setMessage("Gazlı odadan kodu almadan çıktın; bomba şifren eksik kalabilir.");
        }
      }
    ]
  );
}

function tryEnterRoom(targetIndex, direction = "forward") {
  if (direction === "backward") {
    enterRoom(targetIndex, direction);
    return;
  }

  const targetState = game.roomStates[targetIndex];
  const entryChoice = getEntryChoice(targetIndex);
  if (!targetState || targetState.visited || targetState.flags.entryChoiceDone || !entryChoice) {
    enterRoom(targetIndex, direction);
    return;
  }

  showModal(entryChoice.title, entryChoice.body, entryChoice.actions.map(action => ({
    text: action.text,
    className: action.className,
    onClick: () => {
      closeModal();
      targetState.flags.entryChoiceDone = true;
      action.apply(targetState.flags);
      enterRoom(targetIndex, direction);
      setMessage(action.message);
    }
  })));
}

function getEntryChoice(targetIndex) {
  const choices = {
    5: {
      title: "Soğutma Tüneli Girişi",
      body: `<p>Kapının yanında iki rota işaretli. Servis hattı daha sakin ama buhar hâlâ aktif. Kısa bakım tüneli hızlı görünür, fakat buhar sensörleri daha agresif çalışır.</p>`,
      actions: [
        {
          text: "Servis hattından gir",
          className: "ok",
          apply: flags => { flags.safeRoute = true; },
          message: "Servis hattını seçtin. Buhar aralıkları daha okunaklı."
        },
        {
          text: "Kısa bakım tüneline dal",
          className: "warn",
          apply: flags => { flags.shortRoute = true; },
          message: "Kısa tüneli seçtin. Buhar sensörleri daha hırçın çalışacak."
        }
      ]
    },
    6: {
      title: "Karanlık Laboratuvar Notu",
      body: `<p>Kapıya bantlanmış kağıtta şu yazıyor: <strong>“Işığı içeri vermeden girersen sadece kendini ve çok küçük bir alanı görebilirsin.”</strong></p><p>Işıklı giriş güvenli görüş sağlar. Karanlık girişte ekran neredeyse tamamen siyaha düşer ve yalnızca çevrendeki dar alan görünür.</p>`,
      actions: [
        {
          text: "Işıklı giriş seç",
          className: "ok",
          apply: flags => {
            flags.lightsOn = true;
            flags.darkRoute = false;
          },
          message: "Işıklı girişi seçtin. Laboratuvar görüşü açık olacak."
        },
        {
          text: "Karanlık giriş seç",
          className: "danger",
          apply: flags => {
            flags.lightsOn = false;
            flags.darkRoute = true;
          },
          message: "Karanlık girişi seçtin. Sadece kendini ve çok küçük bir alanı göreceksin."
        }
      ]
    },
    8: {
      title: "Ana Kilit Öncesi",
      body: `<p>Kapı eşiğinde iki geçiş yolu var. Kapı hattı kısa ama kıvılcım riski taşır. Havalandırma hattı daha güvenli ve final paneline dair çizik bir ipucu gösterir.</p>`,
      actions: [
        {
          text: "Kapı hattından gir",
          className: "warn",
          apply: flags => { flags.forceDoorRoute = true; },
          message: "Kapı hattını seçtin. Kilit motorları daha gergin çalışıyor."
        },
        {
          text: "Havalandırma hattından gir",
          className: "ok",
          apply: flags => {
            flags.ventRoute = true;
            game.finalHint = true;
          },
          message: "Havalandırmadan girdin. Final panelinin sırasına dair iz gördün."
        }
      ]
    }
  };
  return choices[targetIndex] || null;
}

function finishRoom(mod, msg) {
  const st = game.roomStates[game.roomIndex];
  const profile = audioProfiles[game.roomIndex] || audioProfiles[0];
  st.solved = true;
  st.timeLeft = game.timer;
  if (mod > 0) {
    playTone(profile.beatFreq + 180, 0.09, "triangle", 0.065);
  } else if (mod < 0) {
    errorAudio.currentTime = 0;
    errorAudio.play().catch(() => {});
    playTone(Math.max(75, profile.drone * 4), 0.14, "sawtooth", 0.07);
    game.screenShake = Math.max(game.screenShake, 0.35);
  }
  setMessage(msg);
  updateHud();
}

function applyPenalty(seconds, text) {
  const profile = audioProfiles[game.roomIndex] || audioProfiles[0];
  game.timer = Math.max(0, game.timer - seconds);
  game.screenShake = Math.max(game.screenShake, 0.35);
  
  // Play new negative MP3 error sound
  errorAudio.currentTime = 0;
  errorAudio.play().catch(() => {});
  
  // Keep the synthesized low rumble as a background layer
  playTone(Math.max(70, profile.drone * 3.2), 0.16, "sawtooth", 0.085);
  playNoise(0.08, 0.04, profile.noiseFreq || 820);
  setMessage(text);
  updateHud();
  if (game.timer <= 0) failGame("Süre cezası yüzünden oda kilitlendi.");
}

function triggerPuzzle(index) {
  const st = game.roomStates[index];
  if (st.solved) {
    return showSolvedClue(index);
  }

  switch (index) {
    case 0: return roomAwakening();
    case 1: return roomWires();
    case 2: return roomPressure();
    case 3: return roomArchive();
    case 4: return roomBomb();
    case 5: return roomCooling();
    case 6: return roomDarkLab();
    case 7: return roomPower();
    case 8: return roomMainLock();
    case 9: return roomFinal();
  }
}

function showSolvedClue(index) {
  const digitText = idx => game.codeDigits[idx];
  const clueBodies = [
    `<p>Kırık panelin arkasındaki soluk tesis kodu hâlâ görünüyor:</p><p><strong>HÜCRE-0${digitText(0)}</strong></p>`,
    `<p>Kablo kutusundaki mavi servis kanalı duvar koduna uzanıyor:</p><p><strong>SERVİS-B${digitText(1)}</strong></p>`,
    `<p>Basınç göstergesi dengede. Panel altındaki aşınmış oda kodu okunuyor:</p><p><strong>BASINÇ-0${digitText(2)}</strong></p>`,
    `<p>Arşiv çekmecesi açık kaldı. Dosya rafındaki kod etiketi:</p><p><strong>ARŞİV-K${digitText(3)}</strong></p>`,
    `<p>Bomba konsolu sessiz. Giriş kapısındaki alarm lambası artık sabit yanıyor.</p>`,
    `<p>Soğutma hattındaki buhar aralıkları görünür durumda. Geri dönüp rota kontrolü yapabilirsin.</p>`,
    `<p>Laboratuvar paneli seçtiğin enerji hattını koruyor. Geri kapı açık.</p>`,
    `<p>Güç merkezi çalışır durumda. Jeneratör uğultusu koridora yayılıyor.</p>`,
    `<p>Ana kilit sistemi çözülmüş. Final kapısına giden hat açık.</p>`,
    `<p>Final paneli açıldı.</p>`
  ];
  showModal(rooms[index].objectLabel, clueBodies[index], [
    { text: "Kapat", className: "ghost", onClick: closeModal }
  ]);
}

function roomAwakening() {
  const d = game.codeDigits[0];
  const st = game.roomStates[0];
  const keyLine = st.flags.keyFound ? "Sedye altındaki paslı anahtar cebinde." : "Sedye altında metal bir şey parlıyor.";
  const noteLine = st.flags.noteRead ? `Duvar notunu okudun: <strong>“Oda kodlarını sırayla takip et.”</strong>` : "Duvardaki not kirli ama okunabilir görünüyor.";
  showModal(
    "Uyanış Hücresi",
    `<p>${keyLine}</p>
     <p>${noteLine}</p>
     <p>Kırık kapı paneli gevşek; doğru araçla açılırsa sessizce devreye alınabilir.</p>`,
    [
      {
        text: st.flags.keyFound ? "Panel kapağını anahtarla aç (sessiz)" : "Sedye altını ara",
        className: "ok",
        onClick: () => {
          if (!st.flags.keyFound) {
            st.flags.keyFound = true;
            closeModal();
            setMessage("Paslı anahtar bulundu. Panel kapağı artık sessizce açılabilir.");
            return;
          }
          st.flags.panelOpen = true;
          closeModal();
          game.collected[0] = d;
          finishRoom(5, "Panel sessizce düzeldi. Kapı temiz açıldı; alarm hattı sakin kaldı.");
        }
      },
      {
        text: "Duvar notunu oku",
        className: "ghost",
        onClick: () => {
          st.flags.noteRead = true;
          closeModal();
          setMessage(`Notta oda kodlarının bomba şifresine ait olduğu yazıyor. Hücre kodu HÜCRE-0${d}.`);
        }
      },
      {
        text: "Kapıyı omuzla zorla (alarm)",
        className: "danger",
        onClick: () => {
          closeModal();
          game.collected[0] = d;
          finishRoom(-5, "Kapı açıldı ama metal çerçeve alarm hattını sıyırdı. Koridor alarmı yükseldi.");
        }
      }
    ]
  );
}

function roomWires() {
  const d = game.codeDigits[1];
  const st = game.roomStates[1];
  const testLine = st.flags.tested
    ? `Test cihazı kırmızı hattı ışık, sarı hattı alarm dönüşü olarak işaretledi. Soğuk renkli servis kanalı kapıya doğru devam ediyor. Kanalın sonunda soluk <strong>SERVİS-B${d}</strong> kodu var.`
    : "Kutu kapağında küçük bir test cihazı var. Kablolar kesilmeden önce hatların görevini okuyabilir.";
  showModal(
    "Kablo Kutusu",
    `<p>${testLine}</p>
     <p>Soluk bakım notu: <em>“Kapı devresi soğuk renkli servis kanalını takip eder. Alarm dönüşüne dokunma.”</em></p>`,
    [
      {
        text: "Test cihazını çalıştır",
        className: "ghost",
        onClick: () => {
          st.flags.tested = true;
          closeModal();
          setMessage("Test cihazı soğuk renkli servis kanalını öne çıkardı. Duvar kodu kanalın sonunda.");
        }
      },
      {
        text: "Kırmızı kabloyu kes",
        className: "danger",
        onClick: () => {
          closeModal();
          applyPenalty(6, "Kırmızı kablo alarmı tetikledi. 6 saniye kaybettin.");
        }
      },
      {
        text: "Mavi kabloyu kes",
        className: "ok",
        onClick: () => {
          closeModal();
          game.collected[1] = d;
          finishRoom(5, "Soğuk renkli hat kapı devresini besledi. Koridorun sonundaki kilit temiz açıldı.");
        }
      },
      {
        text: "Sarı kabloyu kes",
        className: "warn",
        onClick: () => {
          closeModal();
          applyPenalty(10, "Sarı kablo kapıyı kilitledi. Sistem tekrar açıldı ama 10 saniye kaybettin.");
        }
      }
    ]
  );
}

function roomPressure() {
  const seq = ["3", "1", "2"];
  const d = game.codeDigits[2];
  const st = game.roomStates[2];
  const current = game.valveSeq.map(valveLabel).join(" → ") || "henüz yok";
  const gaugeLine = st.flags.gaugeRead
    ? `Manometre açıldı. Kural net: <strong>basınç barlarını düşükten yükseğe sırala.</strong> Vana I iki bar, Vana II üç bar, Vana III bir bar gösteriyor. Panel altında aşınmış <strong>BASINÇ-0${d}</strong> kodu var.`
    : "Manometre camı buğulu. Barları görmeden vanaları kurcalamak riskli.";
  showModal(
    "Basınç Vanaları",
    `<p>${gaugeLine}</p>
     <p>Girdiğin sıra: <strong>${current}</strong></p>
     <p>Yanlış sıra basıncı artırır ve süre kaybettirir.</p>`,
    [
      {
        text: "Manometreyi sil",
        className: "ghost",
        onClick: () => {
          st.flags.gaugeRead = true;
          closeModal();
          setMessage(`Manometre açıldı. Bar kuralı: düşükten yükseğe. Panel altındaki oda kodu BASINÇ-0${d}.`);
        }
      },
      ...["1", "2", "3"].map(n => ({
      text: `${valveLabel(n)} ${n === "2" ? "çek" : "bas"}`,
      className: "ghost",
      onClick: () => {
        if (seq[game.valveSeq.length] === n) {
          game.valveSeq.push(n);
          if (game.valveSeq.length === seq.length) {
            closeModal();
            game.collected[2] = d;
            showModal(
              "Basınç Dengelendi",
              `<p>Basınç dengelenince panel altındaki oda kodu netleşti: <strong>BASINÇ-0${d}</strong></p><p>Gaz tahliyesini nasıl yöneteceksin?</p>`,
              [
                {
                  text: "Havalandırmayı tam aç (gaz temiz)",
                  className: "ok",
                  onClick: () => {
                    closeModal();
                    finishRoom(5, "Gaz tavandaki mazgaldan emildi. Odanın basıncı normale döndü.");
                  }
                },
                {
                  text: "Kapıyı direkt aç (sızıntı kalır)",
                  className: "danger",
                  onClick: () => {
                    closeModal();
                    finishRoom(-5, "Gazı tam boşaltmadan çıktın. Sızıntı koridora taşındı; görüş ağırlaştı.");
                  }
                }
              ]
            );
          } else {
            roomPressure();
          }
        } else {
          game.valveSeq = [];
          closeModal();
          applyPenalty(8, "Yanlış vana sırası. Basınç yükseldi ve 8 saniye kaybettin.");
        }
      }
    }))]
  );
}

function valveLabel(n) {
  return { "1": "Vana I", "2": "Vana II", "3": "Vana III" }[n] || `Vana ${n}`;
}

function roomArchive() {
  const d = game.codeDigits[3];
  const st = game.roomStates[3];
  const indexLine = st.flags.indexRead
    ? "Fihristte patlayıcı kontrol kaydı K-17 olarak işaretli. Aynı satırda “aktif kayıt numarası” bölümü var."
    : "Dolabın üstünde karışık bir fihrist duruyor. Dosyaları kör seçmek zaman kaybettirebilir.";
  showModal(
    "Arşiv Dolabı",
    `<p>${indexLine}</p>
     <p>Üç klasör açık: A-12, K-17, Z-04. Doğru kayıt bombanın nerede olduğunu söyler.</p>`,
    [
      {
        text: "Fihristi oku",
        className: "ghost",
        onClick: () => {
          st.flags.indexRead = true;
          closeModal();
          setMessage(`Fihrist K-17 dosyasını gösteriyor. Aktif kayıt numarası ${d} olarak çizilmiş.`);
        }
      },
      {
        text: "Dosya A-12",
        className: "ghost",
        onClick: () => {
          closeModal();
          applyPenalty(5, "A-12 boş bakım kaydı çıktı. 5 saniye kaybettin.");
        }
      },
      {
        text: "Dosya K-17",
        className: "ok",
        onClick: () => {
          closeModal();
          game.collected[3] = d;
          showModal(
            "Patlayıcı Kaydı Bulundu",
            `<p>Dosya etiketinde şu satır var: <strong>Kayıt ${d} aktif</strong></p>
             <p>Sonraki bölme patlayıcı kontrol odası. Yanına ne alacaksın?</p>`,
            [
              {
                text: "Eski haritayı al (ipucu)",
                className: "ok",
                onClick: () => {
                  closeModal();
                  game.hasMap = true;
                  finishRoom(0, "Eski harita alındı. Bazı panellerde ekstra ipucu görebilirsin.");
                }
              },
              {
                text: "Sigorta kutusunu besle (ışık azalır)",
                className: "warn",
                onClick: () => {
                  closeModal();
                  game.dimLights = true;
                  finishRoom(5, "Sigorta hattı kapıları hızlandırdı, fakat tavandaki lambalar daha zayıf yanmaya başladı.");
                }
              }
            ]
          );
        }
      },
      {
        text: "Dosya Z-04",
        className: "ghost",
        onClick: () => {
          closeModal();
          applyPenalty(5, "Z-04 eski personel listesi çıktı. 5 saniye kaybettin.");
        }
      }
    ]
  );
}

function roomBomb() {
  const code = game.codeDigits.join("");
  const st = game.roomStates[4];
  const hint = game.hasMap
    ? `<p><strong>Harita notu:</strong> Rakam işaretleri bulduğun oda sırasıyla girilmeli.</p>`
    : `<p>Rakam işaretlerini odalardan hatırla. Gerekirse geri dönüp panelleri tekrar okuyabilirsin.</p>`;
  showInputModal(
    "Bomba Konsolu",
    `<p>4 haneli kod gerekli. Yanlış deneme 10 saniye götürür. Üç yanlışta patlayıcı devreye girer.</p>${hint}<p>Yanlış deneme: <strong>${st.tries}/3</strong></p>`,
    4,
    value => {
      if (!/^\d{4}$/.test(value)) {
        setMessage("Kod 4 haneli olmalı.");
        return;
      }
      if (value === code) {
        closeModal();
        showModal(
          "Bomba Devre Dışı",
          `<p>Kod doğru. Patlayıcı sustu, ama sistemi nasıl kapatacağın önemli.</p>`,
          [
            {
              text: "Güvenli kapat (stabil)",
              className: "ok",
              onClick: () => {
                closeModal();
                game.stableBomb = true;
                finishRoom(0, "Bomba güvenli kapatıldı. Sistem stabil kaldı.");
              }
            },
            {
              text: "Hızlı kapat (elektrik arızası)",
              className: "warn",
              onClick: () => {
                closeModal();
                game.electricFault = true;
                finishRoom(5, "Bomba hızlı susturuldu. Elektrik panelleri kararsızlaştı.");
              }
            }
          ]
        );
      } else {
        st.tries += 1;
        closeModal();
        game.screenShake = 0.7;
        playNoise(0.2, 0.12);
        if (st.tries >= 3) {
          failGame("Üç yanlış kod. Patlayıcı devreye girdi.");
        } else {
          applyPenalty(10, `Yanlış kod. 10 saniye kaybettin. Kalan deneme: ${3 - st.tries}.`);
        }
      }
    }
  );
}

function roomCooling() {
  const st = game.roomStates[5];
  const routeText = st.flags.shortRoute
    ? "Kısa bakım tünelinden girdin. Buhar sensörleri hızlı aralıklarla patlıyor."
    : "Servis hattından girdin. Buhar aralıkları daha düzenli okunuyor.";
  showModal(
    "Soğutma Vanası",
    `<p>${routeText}</p><p>Vanayı kilitleyip tünelin basıncını sabitlemelisin.</p>`,
    [
      {
        text: "Vanayı sabitle",
        className: "ok",
        onClick: () => {
          closeModal();
          finishRoom(0, "Buhar güvenli tahliye edildi. Koridor basıncı normale döndü.");
        }
      }
    ]
  );
}

function roomDarkLab() {
  const st = game.roomStates[6];
  const modeText = st.flags.darkRoute
    ? "Karanlık giriş seçili. Görüş alanın çok dar; paneli yakından yoklaman gerekiyor."
    : "Işıklı giriş seçili. Laboratuvar görünür, ama panel hâlâ titrek enerjiyle çalışıyor.";
  showModal(
    "Enerji Paneli",
    `<p>${modeText}</p>
     <p>${game.electricFault ? "Elektrik arızası yüzünden panel titriyor." : "Panel stabil görünüyor."}</p>`,
    [
      {
        text: "Panel hattını kilitle",
        className: "ok",
        onClick: () => {
          closeModal();
          if (st.flags.darkRoute) {
            game.screenShake = 0.35;
            playNoise(0.18, 0.075);
          }
          finishRoom(0, st.flags.darkRoute ? "Panel karanlıkta kilitlendi. Kapı açıldı." : "Panel hattı kilitlendi. Kapı açıldı.");
        }
      }
    ]
  );
}

function roomPower() {
  const seq = ["yakıt", "bobin", "marş"];
  const current = game.generatorSeq.join(" → ") || "henüz yok";
  showModal(
    "Güç Merkezi",
    `<p>Jeneratör üç adımda kalkıyor: yakıt, bobin, marş. Yanlış sıra sistemi boğar.</p>
     <p>Girdiğin jeneratör sırası: <strong>${current}</strong></p>
     <p>Panel kenarında iki bakım ışığı yanıp sönüyor: <strong>1</strong> ve <strong>3</strong>.</p>`,
    [
      {
        text: "Yakıt vanasını aç",
        className: "ghost",
        onClick: () => {
          handleGeneratorStep("yakıt", seq);
        }
      },
      {
        text: "Bobini hizala",
        className: "ghost",
        onClick: () => handleGeneratorStep("bobin", seq)
      },
      {
        text: "Marşa bas",
        className: "ghost",
        onClick: () => handleGeneratorStep("marş", seq)
      },
      {
        text: "Şifre panelini dene (riskli)",
        className: "warn",
        onClick: () => {
          showInputModal(
            "Şifre Paneli",
            `<p>İki haneli bakım kodu gerekli. Yanlış kod 10 saniye götürür.</p>${game.hasMap ? "<p>Harita kenarında '13' işaretli.</p>" : ""}`,
            2,
            value => {
              if (value === "13") {
                closeModal();
                finishRoom(10, "Panel doğru açıldı. Ana kilit hattı beklenenden erken cevap verdi.");
              } else {
                closeModal();
                applyPenalty(10, "Yanlış bakım kodu. 10 saniye kaybettin.");
              }
            }
          );
        }
      }
    ]
  );
}

function handleGeneratorStep(step, seq) {
  if (seq[game.generatorSeq.length] === step) {
    game.generatorSeq.push(step);
    if (game.generatorSeq.length === seq.length) {
      closeModal();
      finishRoom(5, "Jeneratör düzenli çalıştı. Ana kilit hattı daha güçlü besleniyor.");
    } else {
      closeModal();
      setMessage(`${step} tamam. Jeneratör hâlâ ikinci adımı bekliyor.`);
    }
  } else {
    game.generatorSeq = [];
    closeModal();
    applyPenalty(7, "Jeneratör yanlış sırada boğuldu. Sistem sıfırlandı ve 7 saniye kaybettin.");
  }
}

function roomMainLock() {
  const st = game.roomStates[8];
  const routeText = st.flags.ventRoute
    ? "Havalandırma hattından girdin. Final panelinin çizik sırası aklında."
    : "Kapı hattından girdin. Kilit motorları kıvılcım çıkararak dönüyor.";
  showModal(
    "Ana Kilit",
    `<p>${routeText}</p>
     <p>${game.electricFault ? "Elektrik arızası varsa kapıyı zorlamak riskli." : "Kilit sistemi şimdilik stabil."}</p>`,
    [
      {
        text: "Ana kilidi çöz",
        className: "ok",
        onClick: () => {
          closeModal();
          if (st.flags.forceDoorRoute && game.electricFault) {
            applyPenalty(8, "Elektrik arızası kapıda kıvılcım çıkardı. 8 saniye kaybettin.");
            if (game.over) return;
          }
          finishRoom(0, st.flags.ventRoute ? "Ana kilit çözüldü. Final ipucu aktif." : "Ana kilit çözüldü. Final kapısı hazır.");
        }
      }
    ]
  );
}

function roomFinal() {
  const seq = ["SOL", "SAĞ", "ORTA"];
  const current = game.finalSeq.join(" → ") || "henüz yok";
  showModal(
    "Final Paneli",
    `<p>Son panel üç kilitten oluşuyor. Yanlış sıra 8 saniye götürür.</p>
     ${game.finalHint ? "<p><strong>Havalandırma notu:</strong> Sol → Sağ → Orta</p>" : "<p>Paneldeki çizikler sana bir yön sırası ima ediyor.</p>"}
     <p>Girdiğin sıra: <strong>${current}</strong></p>`,
    ["SOL", "ORTA", "SAĞ"].map(n => ({
      text: n,
      className: "ghost",
      onClick: () => {
        if (seq[game.finalSeq.length] === n) {
          game.finalSeq.push(n);
          if (game.finalSeq.length === seq.length) {
            closeModal();
            startEscapeSequence();
          } else {
            roomFinal();
          }
        } else {
          game.finalSeq = [];
          closeModal();
          applyPenalty(8, "Yanlış final sırası. Panel sıfırlandı ve 8 saniye kaybettin.");
        }
      }
    }))
  );
}

function startEscapeSequence() {
  game.running = false;
  game.ending = true;
  game.endingTimer = 0;
  game.endingModalShown = false;
  game.screenShake = 0.55;
  closeModal();
  setMessage("Final kilitleri açıldı. Kaçış sekansı başladı.");
  playTone(880, 0.12, "triangle", 0.075);
  playTone(1320, 0.16, "sine", 0.045);
}

function failGame(reason) {
  game.over = true;
  game.running = false;
  game.ending = false;
  closeModal();
  showModal(
    "Başarısız",
    `<p>${reason}</p><p>Tesis kilitlendi. Son şansını kaybettin.</p>`,
    [
      {
        text: "Yeniden Başla",
        className: "ok",
        onClick: newGame
      }
    ]
  );
  setMessage(reason);
}

function winGame() {
  game.win = true;
  game.running = false;
  game.ending = false;
  closeModal();
  showModal(
    "Kaçış Başarılı",
    `<p>Final sekansı tamamlandı. Çıkış kapısı mühürleri kırıldı ve tesis arkanda kapandı.</p>
     <p><strong>Son Şans kullanıldı.</strong></p>`,
    [
      {
        text: "Tekrar Oyna",
        className: "ok",
        onClick: newGame
      }
    ]
  );
  setMessage("Kaçış başarılı.");
}

function updateHazards(dt, now) {
  const room = rooms[game.roomIndex];
  if (game.roomStates[game.roomIndex].solved) return;
  game.hazardCooldown = Math.max(0, game.hazardCooldown - dt);
  if (!room.steam || !room.hazards) return;
  const shortRoute = game.roomStates[game.roomIndex].flags.shortRoute;

  for (const hz of room.hazards) {
    const active = Math.sin(now / (shortRoute ? 380 : 520) + hz.phase) > (shortRoute ? -0.05 : 0.15);
    if (active && game.hazardCooldown <= 0 && rectsOverlap(playerRect(), hz)) {
      game.hazardCooldown = shortRoute ? 0.85 : 1.1;
      game.timer = Math.max(0, game.timer - (shortRoute ? 5 : 3));
      game.screenShake = Math.max(game.screenShake, 0.25);
      playNoise(0.12, 0.06);
      setMessage(shortRoute ? "Kısa tünelde yoğun buhara girdin. 5 saniye kaybettin." : "Buhar sızıntısına girdin. 3 saniye kaybettin.");
      if (game.timer <= 0) failGame("Soğutma buharı yüzünden süren bitti.");
      break;
    }
  }
}

function updateTension(dt) {
  const room = rooms[game.roomIndex];
  const st = game.roomStates[game.roomIndex];
  game.screenShake = Math.max(0, game.screenShake - dt);
  game.blackoutTimer = Math.max(0, game.blackoutTimer - dt);
  game.blackoutCooldown = Math.max(0, game.blackoutCooldown - dt);

  const darkRisk = (room.dark && !st.flags.lightsOn) || game.dimLights || game.electricFault;
  if (game.running && darkRisk && !st.solved && !isModalOpen() && game.blackoutCooldown <= 0) {
    const urgent = game.timer < 20 ? 0.42 : 0.24;
    if (Math.random() < urgent * dt) {
      game.blackoutTimer = 0.32 + Math.random() * 0.48;
      game.blackoutCooldown = 2.1 + Math.random() * 2.2;
      game.screenShake = Math.max(game.screenShake, 0.18);
      playTone(74, 0.12, "sawtooth", 0.06);
    }
  }

  if (room.bomb && !st.solved) {
    game.screenShake = Math.max(game.screenShake, game.timer < 12 ? 0.2 : 0);
  }
}

function drawRoom(now) {
  const room = rooms[game.roomIndex];
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (game.screenShake > 0) {
    const power = rooms[game.roomIndex].bomb ? 6 : 4;
    ctx.translate((Math.random() - 0.5) * power, (Math.random() - 0.5) * power);
  }

  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, "#101827");
  grad.addColorStop(1, "#060914");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  drawFacilityBackdrop(room, now);
  drawGrid();
  drawRoomDressing(game.roomIndex, now);
  drawBounds();
  drawRoomName(room);

  if (room.gas) drawGas(now);
  if (room.bomb) drawBombPulse(now);

  for (const o of room.obstacles) drawObstacle(o);
  if (room.steam) drawSteam(room, now);

  drawRoomClues(game.roomIndex, now);
  drawObject(room.object, room.objectLabel, now);
  drawEntryNotice();
  drawDoors();
  drawPlayer(now);
  drawPrompts();

  if (room.dark || game.dimLights || game.electricFault) drawDarkness(now);
  drawThreatFrame(now);
  if (game.blackoutTimer > 0) drawBlackout(now);
  ctx.restore();
}

function drawGrid() {
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.028)";
  ctx.lineWidth = 1;
  for (let x = 32; x < W - 32; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 56);
    ctx.lineTo(x, H - 32);
    ctx.stroke();
  }
  for (let y = 56; y < H - 32; y += 32) {
    ctx.beginPath();
    ctx.moveTo(32, y);
    ctx.lineTo(W - 32, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFacilityBackdrop(room, now) {
  ctx.save();
  const index = game.roomIndex;

  const floor = ctx.createLinearGradient(0, 56, 0, H - 32);
  floor.addColorStop(0, "#202938");
  floor.addColorStop(0.38, "#161d29");
  floor.addColorStop(0.72, "#111722");
  floor.addColorStop(1, "#080d15");
  ctx.fillStyle = floor;
  ctx.fillRect(32, 56, W - 64, H - 88);

  drawFloorPanels(index);
  drawWallDepth(index);
  drawCableTrays(index);
  drawFloorWear(index);
  drawRoomAtmosphere(room, index, now);

  ctx.fillStyle = "rgba(3,7,18,0.58)";
  ctx.fillRect(32, 56, W - 64, 34);
  ctx.fillRect(32, H - 66, W - 64, 34);
  ctx.fillStyle = "rgba(15,23,42,0.88)";
  ctx.fillRect(32, 90, W - 64, 12);
  ctx.fillRect(32, H - 78, W - 64, 12);

  drawPipe(72, 102, 270, 12, "#64748b");
  drawPipe(W - 354, H - 92, 250, 12, "#475569");
  drawVent(92, H - 128, 118, 46);
  drawVent(W - 224, 112, 118, 46);

  const lightPulse = room.bomb ? 0.15 + Math.abs(Math.sin(now / 150)) * 0.2 : 0.18;
  drawCeilingLight(340, 72, lightPulse);
  drawCeilingLight(610, 72, room.dark ? 0.06 : lightPulse);

  ctx.restore();
}

function drawFloorPanels(index) {
  ctx.save();
  for (let y = 64; y < H - 36; y += 64) {
    for (let x = 40; x < W - 40; x += 96) {
      const n = pseudoNoise(x * 0.07 + index * 3.1, y * 0.06 - index);
      const shade = 0.028 + n * 0.035;
      ctx.fillStyle = `rgba(226,232,240,${shade})`;
      ctx.fillRect(x, y, 94, 62);
      ctx.strokeStyle = `rgba(2,6,23,${0.24 + n * 0.12})`;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, 93, 61);

      if (n > 0.55) {
        ctx.fillStyle = "rgba(0,0,0,0.12)";
        ctx.fillRect(x + 14 + n * 18, y + 10, 2, 38);
      }
    }
  }
  ctx.restore();
}

function drawWallDepth(index) {
  ctx.save();
  const topWall = ctx.createLinearGradient(0, 54, 0, 118);
  topWall.addColorStop(0, "#0a0f18");
  topWall.addColorStop(0.45, "#263244");
  topWall.addColorStop(1, "rgba(15,23,42,0)");
  ctx.fillStyle = topWall;
  ctx.fillRect(30, 54, W - 60, 72);

  const bottomWall = ctx.createLinearGradient(0, H - 104, 0, H - 32);
  bottomWall.addColorStop(0, "rgba(15,23,42,0)");
  bottomWall.addColorStop(0.52, "#172033");
  bottomWall.addColorStop(1, "#05070b");
  ctx.fillStyle = bottomWall;
  ctx.fillRect(30, H - 104, W - 60, 72);

  ctx.strokeStyle = "rgba(203,213,225,0.12)";
  ctx.lineWidth = 2;
  for (let x = 72 + (index % 3) * 18; x < W - 70; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 58);
    ctx.lineTo(x - 12, 104);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 26, H - 76);
    ctx.lineTo(x + 40, H - 34);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCableTrays(index) {
  ctx.save();
  const y = index % 2 === 0 ? 116 : H - 118;
  ctx.fillStyle = "rgba(2,6,23,0.42)";
  roundRect(74, y, 350, 18, 5, true, false);
  ctx.strokeStyle = "rgba(148,163,184,0.16)";
  ctx.strokeRect(78, y + 4, 342, 10);
  const colors = ["rgba(239,68,68,0.52)", "rgba(59,130,246,0.52)", "rgba(245,158,11,0.48)"];
  colors.forEach((color, i) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(88, y + 6 + i * 4);
    ctx.bezierCurveTo(160, y - 6 + i * 8, 280, y + 24 - i * 5, 406, y + 7 + i * 3);
    ctx.stroke();
  });

  ctx.fillStyle = "rgba(15,23,42,0.55)";
  for (let x = 92; x < 410; x += 48) {
    ctx.fillRect(x, y - 3, 8, 24);
  }
  ctx.restore();
}

function drawFloorWear(index) {
  ctx.save();
  for (let i = 0; i < 28; i += 1) {
    const x = 56 + ((i * 137 + index * 71) % 850);
    const y = 92 + ((i * 83 + index * 113) % 438);
    const n = pseudoNoise(i * 1.7, index * 2.3);
    ctx.fillStyle = `rgba(0,0,0,${0.05 + n * 0.08})`;
    roundRect(x, y, 22 + n * 42, 5 + n * 16, 8, true, false);
  }

  for (let i = 0; i < 10; i += 1) {
    const x = 74 + ((i * 211 + index * 49) % 760);
    const y = 112 + ((i * 127 + index * 63) % 380);
    ctx.strokeStyle = "rgba(226,232,240,0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 32, y + 8);
    ctx.lineTo(x + 48, y + 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRoomAtmosphere(room, index, now) {
  ctx.save();
  const palettes = [
    "rgba(148,163,184,0.08)",
    "rgba(59,130,246,0.07)",
    "rgba(74,222,128,0.07)",
    "rgba(251,191,36,0.055)",
    "rgba(248,113,113,0.1)",
    "rgba(226,232,240,0.075)",
    "rgba(96,165,250,0.045)",
    "rgba(52,211,153,0.06)",
    "rgba(251,191,36,0.06)",
    "rgba(52,211,153,0.08)"
  ];
  const glow = ctx.createRadialGradient(W * 0.5, H * 0.46, 70, W * 0.5, H * 0.46, 520);
  glow.addColorStop(0, palettes[index] || "rgba(148,163,184,0.06)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(32, 56, W - 64, H - 88);

  if (room.bomb || room.dark || game.electricFault) {
    ctx.fillStyle = `rgba(0,0,0,${room.bomb ? 0.14 : 0.2})`;
    ctx.fillRect(32, 56, W - 64, H - 88);
  }

  const sweep = Math.sin(now / 1600 + index) * 0.5 + 0.5;
  const grd = ctx.createLinearGradient(0, 120 + sweep * 120, W, 380 - sweep * 90);
  grd.addColorStop(0, "rgba(255,255,255,0)");
  grd.addColorStop(0.5, "rgba(191,219,254,0.035)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grd;
  ctx.fillRect(32, 56, W - 64, H - 88);
  ctx.restore();
}

function pseudoNoise(a, b) {
  const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function drawRoomDressing(index, now) {
  ctx.save();
  switch (index) {
    case 0:
      drawBed(154, 160);
      drawWallMonitor(610, 138, "HÜCRE");
      drawCrates(675, 390, 3);
      break;
    case 1:
      drawCableRack(160, 126, now);
      drawBlueServiceTrace();
      drawPipe(420, 182, 220, 10, "#b91c1c");
      drawPipe(420, 202, 220, 10, "#2563eb");
      drawPipe(420, 222, 220, 10, "#ca8a04");
      drawWallMonitor(690, 412, "B-7");
      break;
    case 2:
      drawTank(122, 142, "#14532d");
      drawTank(762, 142, "#166534");
      drawPressureNeedle(482, 220, now);
      drawPipe(290, 472, 380, 14, "#64748b");
      break;
    case 3:
      drawArchiveShelves();
      drawDesk(440, 440);
      break;
    case 4:
      drawBombConsole(now);
      drawWarningStripes(338, 168, 290, 28);
      drawWallMonitor(690, 88, "KONTROL");
      break;
    case 5:
      drawDuctPath(now);
      drawVent(370, 180, 150, 54);
      drawVent(592, 326, 150, 54);
      break;
    case 6:
      drawLabBench(120, 120);
      drawLabBench(690, 364);
      drawSpecimenTubes(430, 128, now);
      break;
    case 7:
      drawGenerator(now);
      drawPipe(312, 344, 360, 16, "#475569");
      drawWallMonitor(116, 420, "GÜÇ");
      // Faint "13" hint scratched on the wall
      ctx.save();
      ctx.font = "900 42px Arial";
      ctx.fillStyle = "rgba(148,163,184,0.07)";
      ctx.translate(620, 480);
      ctx.rotate(-0.12);
      ctx.fillText("13", 0, 0);
      ctx.strokeStyle = "rgba(203,213,225,0.05)";
      ctx.lineWidth = 1;
      ctx.strokeText("13", 0, 0);
      ctx.restore();
      break;
    case 8:
      drawLockMechanism(now);
      drawVent(692, 112, 126, 48);
      drawWarningStripes(156, 316, 640, 22);
      break;
    case 9:
      drawExitGate(now);
      drawWarningStripes(340, 420, 280, 26);
      break;
  }
  ctx.restore();
}

function drawBounds() {
  ctx.save();
  ctx.strokeStyle = "rgba(148, 163, 184, 0.32)";
  ctx.lineWidth = 3;
  ctx.strokeRect(30, 54, W - 60, H - 84);
  ctx.restore();
}

function drawRoomName(room) {
  ctx.save();
  ctx.font = "700 22px Arial";
  ctx.fillStyle = "rgba(236, 243, 255, 0.92)";
  ctx.fillText(room.title, 48, 36);
  ctx.font = "14px Arial";
  ctx.fillStyle = "rgba(159, 176, 202, 0.9)";
  ctx.fillText(room.subtitle, 250, 36);
  ctx.restore();
}

function drawObstacle(o) {
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.26)";
  roundRect(o.x + 7, o.y + 9, o.w, o.h, 10, true, false);
  const grd = ctx.createLinearGradient(o.x, o.y, o.x, o.y + o.h);
  grd.addColorStop(0, "#263244");
  grd.addColorStop(1, "#111827");
  ctx.fillStyle = grd;
  ctx.strokeStyle = "rgba(203,213,225,0.18)";
  ctx.lineWidth = 2;
  roundRect(o.x, o.y, o.w, o.h, 10, true, true);
  ctx.fillStyle = "rgba(255,255,255,0.045)";
  ctx.fillRect(o.x + 8, o.y + 8, Math.max(0, o.w - 16), 3);
  ctx.restore();
}

function drawPipe(x, y, w, h, color) {
  ctx.save();
  ctx.fillStyle = color;
  roundRect(x, y, w, h, h / 2, true, false);
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.fillRect(x + 8, y + 2, Math.max(0, w - 16), 2);
  ctx.strokeStyle = "rgba(15,23,42,0.65)";
  ctx.lineWidth = 3;
  for (let px = x + 42; px < x + w; px += 72) {
    ctx.beginPath();
    ctx.moveTo(px, y - 3);
    ctx.lineTo(px, y + h + 3);
    ctx.stroke();
  }
  ctx.restore();
}

function drawVent(x, y, w, h) {
  ctx.save();
  ctx.fillStyle = "#0f172a";
  ctx.strokeStyle = "rgba(148,163,184,0.38)";
  ctx.lineWidth = 2;
  roundRect(x, y, w, h, 6, true, true);
  ctx.strokeStyle = "rgba(226,232,240,0.32)";
  for (let i = 12; i < w - 8; i += 16) {
    ctx.beginPath();
    ctx.moveTo(x + i, y + 8);
    ctx.lineTo(x + i - 10, y + h - 8);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCeilingLight(x, y, alpha) {
  ctx.save();
  ctx.fillStyle = "rgba(226,232,240,0.12)";
  roundRect(x - 54, y - 8, 108, 16, 8, true, false);
  const glow = ctx.createRadialGradient(x, y + 14, 5, x, y + 14, 132);
  glow.addColorStop(0, `rgba(191,219,254,${alpha})`);
  glow.addColorStop(1, "rgba(191,219,254,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x - 140, y, 280, 150);
  ctx.restore();
}

function drawWallMonitor(x, y, label) {
  ctx.save();
  ctx.fillStyle = "#020617";
  ctx.strokeStyle = "rgba(96,165,250,0.42)";
  ctx.lineWidth = 2;
  roundRect(x, y, 120, 62, 6, true, true);
  ctx.fillStyle = "rgba(96,165,250,0.16)";
  ctx.fillRect(x + 10, y + 10, 100, 24);
  ctx.font = "800 13px Arial";
  ctx.fillStyle = "#bfdbfe";
  ctx.textAlign = "center";
  ctx.fillText(label, x + 60, y + 48);
  ctx.restore();
}

function drawBed(x, y) {
  ctx.save();
  ctx.fillStyle = "#334155";
  ctx.strokeStyle = "rgba(226,232,240,0.22)";
  ctx.lineWidth = 2;
  roundRect(x, y, 178, 72, 8, true, true);
  ctx.fillStyle = "#64748b";
  roundRect(x + 16, y + 10, 54, 52, 6, true, false);
  ctx.fillStyle = "#111827";
  ctx.fillRect(x + 84, y + 12, 76, 48);
  ctx.restore();
}

function drawCrates(x, y, count) {
  ctx.save();
  for (let i = 0; i < count; i += 1) {
    const ox = x + i * 42;
    ctx.fillStyle = "#3f3426";
    ctx.strokeStyle = "rgba(251,191,36,0.2)";
    roundRect(ox, y + (i % 2) * 16, 38, 34, 5, true, true);
    ctx.strokeStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.moveTo(ox + 8, y + 8 + (i % 2) * 16);
    ctx.lineTo(ox + 30, y + 28 + (i % 2) * 16);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCableRack(x, y, now) {
  ctx.save();
  ctx.fillStyle = "#111827";
  ctx.strokeStyle = "rgba(148,163,184,0.28)";
  roundRect(x, y, 160, 92, 8, true, true);
  const colors = ["#ef4444", "#3b82f6", "#f59e0b"];
  colors.forEach((color, i) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x + 16, y + 24 + i * 22);
    ctx.bezierCurveTo(x + 62, y + 4 + i * 28, x + 92, y + 76 - i * 10, x + 142, y + 22 + i * 22);
    ctx.stroke();
  });
  ctx.fillStyle = Math.sin(now / 180) > 0 ? "#fbbf24" : "rgba(251,191,36,0.25)";
  ctx.beginPath();
  ctx.arc(x + 136, y + 46, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBlueServiceTrace() {
  ctx.save();
  ctx.strokeStyle = "rgba(59,130,246,0.34)";
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(305, 180);
  ctx.lineTo(505, 180);
  ctx.lineTo(505, 124);
  ctx.lineTo(705, 124);
  ctx.stroke();
  ctx.strokeStyle = "rgba(191,219,254,0.42)";
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 12]);
  ctx.beginPath();
  ctx.moveTo(312, 180);
  ctx.lineTo(500, 180);
  ctx.lineTo(500, 124);
  ctx.lineTo(698, 124);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawTank(x, y, color) {
  ctx.save();
  const grd = ctx.createLinearGradient(x, y, x + 74, y);
  grd.addColorStop(0, "#0f172a");
  grd.addColorStop(0.5, color);
  grd.addColorStop(1, "#0f172a");
  ctx.fillStyle = grd;
  ctx.strokeStyle = "rgba(187,247,208,0.28)";
  ctx.lineWidth = 2;
  roundRect(x, y, 74, 220, 24, true, true);
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(x + 18, y + 18, 9, 180);
  ctx.restore();
}

function drawPressureNeedle(x, y, now) {
  ctx.save();
  ctx.fillStyle = "#0f172a";
  ctx.strokeStyle = "rgba(226,232,240,0.35)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "#f87171";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(-0.8 + Math.sin(now / 420) * 0.15) * 36, y + Math.sin(-0.8) * 36);
  ctx.stroke();
  ctx.restore();
}

function drawArchiveShelves() {
  ctx.save();
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      const x = 302 + col * 72;
      const y = 94 + row * 50;
      ctx.fillStyle = row === 1 && col === 2 ? "#92400e" : "#334155";
      ctx.strokeStyle = "rgba(226,232,240,0.14)";
      roundRect(x, y, 54, 36, 4, true, true);
      ctx.fillStyle = "rgba(251,191,36,0.35)";
      ctx.fillRect(x + 8, y + 9, 30, 4);
    }
  }
  ctx.restore();
}

function drawDesk(x, y) {
  ctx.save();
  ctx.fillStyle = "#1f2937";
  ctx.strokeStyle = "rgba(226,232,240,0.18)";
  roundRect(x, y, 144, 48, 6, true, true);
  ctx.fillStyle = "#d6d3d1";
  ctx.fillRect(x + 18, y + 12, 46, 24);
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(x + 82, y + 10, 36, 28);
  ctx.restore();
}

function drawBombConsole(now) {
  ctx.save();
  const pulse = Math.abs(Math.sin(now / 130));
  ctx.fillStyle = "#1f2937";
  ctx.strokeStyle = `rgba(248,113,113,${0.35 + pulse * 0.55})`;
  ctx.lineWidth = 4;
  roundRect(404, 186, 170, 180, 12, true, true);
  ctx.fillStyle = pulse > 0.58 ? "#ef4444" : "#7f1d1d";
  ctx.beginPath();
  ctx.arc(489, 236, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#020617";
  roundRect(434, 294, 110, 40, 6, true, false);
  ctx.fillStyle = "#fca5a5";
  ctx.font = "900 14px Arial";
  ctx.textAlign = "center";
  ctx.fillText("00:" + String(Math.max(0, Math.floor(game.timer))).padStart(2, "0"), 489, 319);
  ctx.restore();
}

function drawWarningStripes(x, y, w, h) {
  ctx.save();
  ctx.fillStyle = "#111827";
  ctx.fillRect(x, y, w, h);
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (let i = -h; i < w; i += 28) {
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.moveTo(x + i, y + h);
    ctx.lineTo(x + i + 14, y + h);
    ctx.lineTo(x + i + h + 14, y);
    ctx.lineTo(x + i + h, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawDuctPath(now) {
  ctx.save();
  ctx.strokeStyle = "rgba(226,232,240,0.22)";
  ctx.lineWidth = 34;
  ctx.beginPath();
  ctx.moveTo(120, 180);
  ctx.lineTo(405, 180);
  ctx.lineTo(405, 352);
  ctx.lineTo(820, 352);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 2;
  for (let x = 148 + ((now / 40) % 24); x < 800; x += 38) {
    ctx.beginPath();
    ctx.moveTo(x, 166);
    ctx.lineTo(x - 24, 194);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLabBench(x, y) {
  ctx.save();
  ctx.fillStyle = "#172033";
  ctx.strokeStyle = "rgba(96,165,250,0.24)";
  roundRect(x, y, 158, 72, 6, true, true);
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(x + 12, y + 12, 54, 46);
  ctx.fillStyle = "#38bdf8";
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.arc(x + 108, y + 36, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSpecimenTubes(x, y, now) {
  ctx.save();
  for (let i = 0; i < 4; i += 1) {
    ctx.fillStyle = "rgba(14,165,233,0.18)";
    ctx.strokeStyle = "rgba(125,211,252,0.5)";
    roundRect(x + i * 34, y, 18, 86, 9, true, true);
    ctx.fillStyle = `rgba(45,212,191,${0.28 + Math.sin(now / 320 + i) * 0.08})`;
    roundRect(x + 3 + i * 34, y + 28, 12, 52, 6, true, false);
  }
  ctx.restore();
}

function drawGenerator(now) {
  ctx.save();
  ctx.fillStyle = "#1f2937";
  ctx.strokeStyle = "rgba(52,211,153,0.35)";
  ctx.lineWidth = 3;
  roundRect(392, 150, 190, 160, 12, true, true);
  ctx.strokeStyle = "#34d399";
  ctx.lineWidth = 5;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.arc(438 + i * 34, 220, 18 + Math.sin(now / 240 + i) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "#020617";
  ctx.fillRect(420, 274, 132, 18);
  ctx.restore();
}

function drawLockMechanism(now) {
  ctx.save();
  ctx.strokeStyle = "rgba(251,191,36,0.42)";
  ctx.lineWidth = 8;
  for (let i = 0; i < 3; i += 1) {
    const x = 392 + i * 82;
    ctx.beginPath();
    ctx.arc(x, 172, 32, now / 900 + i, Math.PI * 1.7 + now / 900 + i);
    ctx.stroke();
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(x, 172, 12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawExitGate(now) {
  ctx.save();
  const glow = Math.abs(Math.sin(now / 420));
  ctx.fillStyle = "#0f172a";
  ctx.strokeStyle = `rgba(52,211,153,${0.3 + glow * 0.35})`;
  ctx.lineWidth = 5;
  roundRect(332, 112, 300, 230, 10, true, true);
  ctx.fillStyle = "#111827";
  ctx.fillRect(470, 128, 24, 198);
  ctx.fillStyle = `rgba(52,211,153,${0.12 + glow * 0.16})`;
  ctx.fillRect(352, 132, 260, 190);
  ctx.font = "900 24px Arial";
  ctx.fillStyle = "#bbf7d0";
  ctx.textAlign = "center";
  ctx.fillText("ANA ÇIKIŞ", 482, 232);
  ctx.restore();
}

function drawRoomClues(index, now) {
  ctx.save();
  if (index === 0) {
    drawEmbeddedRoomCode(116, 150, `HÜCRE-0${game.codeDigits[0]}`, "#fca5a5", -0.04);
  } else if (index === 1) {
    drawWallSign(112, 78, 190, 48, "B-7 SERVİS KANALI");
    drawEmbeddedRoomCode(590, 154, `SERVİS-B${game.codeDigits[1]}`, "#93c5fd", 0.02);
  } else if (index === 2) {
    drawPressureBars(378, 128);
    drawEmbeddedRoomCode(674, 206, `BASINÇ-0${game.codeDigits[2]}`, "#bbf7d0", -0.03);
  } else if (index === 3) {
    drawEmbeddedRoomCode(570, 176, `ARŞİV-K${game.codeDigits[3]}`, "#fde68a", 0.035);
  } else if (index === 4) {
    drawWallSign(392, 360, 190, 46, "KODU ODALARDA ARA");
  } else if (index === 9 && game.finalHint) {
    drawWallSign(365, 182, 230, 46, "SOL  SAG  ORTA");
  }
  ctx.restore();
}

function drawWallSign(x, y, w, h, text) {
  ctx.save();
  ctx.fillStyle = "rgba(15,23,42,0.92)";
  ctx.strokeStyle = "rgba(251,191,36,0.72)";
  ctx.lineWidth = 2;
  roundRect(x, y, w, h, 6, true, true);
  ctx.font = "700 13px Arial";
  ctx.fillStyle = "#fef3c7";
  ctx.textAlign = "center";
  const lines = String(text).split("\n");
  lines.forEach((line, i) => ctx.fillText(line, x + w / 2, y + 21 + i * 17));
  ctx.restore();
}

function drawEmbeddedRoomCode(x, y, text, color, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.font = "900 34px Arial";
  ctx.textAlign = "left";
  ctx.globalAlpha = 0.58;
  ctx.fillStyle = "rgba(2,6,23,0.65)";
  ctx.fillText(text, 3, 3);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.38;
  ctx.strokeText(text, 0, 0);
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = color;
  ctx.fillText(text, 0, 0);
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = "rgba(226,232,240,0.45)";
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.lineTo(ctx.measureText(text).width, 10);
  ctx.stroke();
  ctx.restore();
}

function drawPressureBars(x, y) {
  ctx.save();
  drawWallSign(x, y, 250, 54, "BARLARI DÜŞÜKTEN YÜKSEĞE OKU");
  const data = [
    { label: "I", bars: 2, x: x + 38 },
    { label: "II", bars: 3, x: x + 112 },
    { label: "III", bars: 1, x: x + 194 }
  ];
  for (const item of data) {
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "800 13px Arial";
    ctx.textAlign = "center";
    ctx.fillText(item.label, item.x, y + 84);
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < item.bars ? "rgba(74,222,128,0.72)" : "rgba(74,222,128,0.12)";
      ctx.fillRect(item.x - 18 + i * 13, y + 96, 9, 26);
    }
  }
  ctx.restore();
}

function drawPulseDots(x, y, count, now) {
  ctx.save();
  for (let i = 0; i < count; i += 1) {
    const active = Math.sin(now / 220 - i * 0.55) > -0.25;
    ctx.fillStyle = active ? "#fbbf24" : "rgba(251,191,36,0.22)";
    ctx.beginPath();
    ctx.arc(x + i * 18, y, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawObject(o, label, now) {
  const near = nearRect(o, 34);
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  roundRect(o.x + 7, o.y + 9, o.w, o.h, 12, true, false);
  const pulse = 0.5 + Math.sin(now / 240) * 0.12;
  ctx.fillStyle = near ? "#fbbf24" : `rgba(96, 165, 250, ${pulse})`;
  ctx.strokeStyle = near ? "rgba(251,191,36,0.95)" : "rgba(147,197,253,0.65)";
  ctx.lineWidth = 3;
  roundRect(o.x, o.y, o.w, o.h, 12, true, true);
  ctx.font = "700 13px Arial";
  ctx.fillStyle = "#ecf3ff";
  ctx.textAlign = "center";
  ctx.fillText(label, o.x + o.w / 2, o.y + o.h + 20);
  ctx.restore();
}

function drawEntryNotice() {
  const targetIndex = game.roomIndex + 1;
  if (targetIndex >= rooms.length) return;
  const currentState = game.roomStates[game.roomIndex];
  const targetState = game.roomStates[targetIndex];
  if (!currentState || !targetState || !currentState.solved || targetState.visited || !getEntryChoice(targetIndex)) return;

  const door = getNextDoorRect();
  ctx.save();
  ctx.translate(door.x - 86, door.y - 34);
  ctx.rotate(-0.08);
  ctx.fillStyle = "#d6d3d1";
  ctx.strokeStyle = "rgba(0,0,0,0.38)";
  ctx.lineWidth = 2;
  roundRect(0, 0, 70, 46, 4, true, true);
  ctx.fillStyle = "#7f1d1d";
  ctx.fillRect(8, 7, 54, 7);
  ctx.fillStyle = "#1f2937";
  ctx.font = "900 10px Arial";
  ctx.textAlign = "center";
  ctx.fillText(targetIndex === 6 ? "UYARI" : "KAPI NOTU", 35, 27);
  ctx.fillStyle = "rgba(31,41,55,0.45)";
  ctx.fillRect(14, 33, 42, 3);
  ctx.restore();
}

function drawDoors() {
  drawNextDoor();
  if (game.roomIndex > 0) drawBackDoor();
}

function drawNextDoor() {
  const door = getNextDoorRect();
  const st = game.roomStates[game.roomIndex];
  const room = rooms[game.roomIndex];
  const unlocked = game.roomIndex < rooms.length - 1 && (room.openDoor || (st && st.solved));
  ctx.save();
  ctx.fillStyle = unlocked ? "#14532d" : "#5c1f1f";
  ctx.strokeStyle = unlocked ? "#34d399" : "#f87171";
  ctx.lineWidth = 3;
  roundRect(door.x, door.y, door.w, door.h, 8, true, true);
  ctx.translate(door.x + door.w / 2, door.y + door.h / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.font = "700 13px Arial";
  ctx.fillStyle = "#ecf3ff";
  ctx.textAlign = "center";
  ctx.fillText(unlocked ? "AÇIK" : "KİLİTLİ", 0, 4);
  ctx.restore();
}

function drawBackDoor() {
  const door = getBackDoorRect();
  ctx.save();
  ctx.fillStyle = "#1e3a5f";
  ctx.strokeStyle = "#60a5fa";
  ctx.lineWidth = 3;
  roundRect(door.x, door.y, door.w, door.h, 8, true, true);
  ctx.translate(door.x + door.w / 2, door.y + door.h / 2);
  ctx.rotate(Math.PI / 2);
  ctx.font = "700 13px Arial";
  ctx.fillStyle = "#ecf3ff";
  ctx.textAlign = "center";
  ctx.fillText("GERİ", 0, 4);
  ctx.restore();
}

function drawPlayer(now) {
  const p = game.player;
  const pcx = p.x + p.w / 2;
  const pcy = p.y + p.h / 2;
  const moving = keys.has("arrowleft") || keys.has("a") || keys.has("arrowright") || keys.has("d") || keys.has("arrowup") || keys.has("w") || keys.has("arrowdown") || keys.has("s");
  const stride = moving ? Math.sin(now / 105) : 0;
  const bob = moving ? Math.abs(stride) * 1.8 : 0;
  const facing = p.facing || 0;

  ctx.save();

  if (charSpritesReady) {
    // Determine which sprite to use based on facing direction
    const angle = facing;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    
    let sprite;
    let isHorizontal = false;
    // Determine direction: right, left, down (front), up (back)
    if (Math.abs(cos) > Math.abs(sin)) {
      // Horizontal movement dominant
      sprite = cos > 0 ? charSprites.right : charSprites.left;
      isHorizontal = true;
    } else {
      // Vertical movement dominant
      sprite = sin > 0 ? charSprites.front : charSprites.back;
    }
    
    if (sprite) {
      // Draw sprite scaled to player size
      const spriteH = 62; // Target height for the character
      const spriteW = spriteH * (sprite.width / sprite.height);
      const drawX = pcx - spriteW / 2;
      const drawY = pcy - spriteH / 2 - 6 - bob + (isHorizontal ? 7 : 0);
      
      // Shadow always at the player's feet (fixed position relative to hitbox)
      const shadowY = pcy + 22;
      const shadowW = isHorizontal ? 14 : 20;
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.beginPath();
      ctx.ellipse(pcx, shadowY, shadowW, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.drawImage(sprite, drawX, drawY, spriteW, spriteH);
    }
  } else {
    // Fallback: simple colored rectangle if sprite not loaded yet
    ctx.fillStyle = "#183354";
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 2;
    roundRect(pcx - 15, pcy - 20 - bob, 30, 44, 8, true, true);
    ctx.fillStyle = "#b98561";
    ctx.beginPath();
    ctx.arc(pcx, pcy - 26 - bob, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#22d3ee";
    ctx.font = "700 6px Arial";
    ctx.textAlign = "center";
    ctx.fillText("H-09", pcx, pcy - 4 - bob);
  }

  ctx.restore();
}

function drawPrompts() {
  const room = rooms[game.roomIndex];
  ctx.save();
  ctx.font = "900 22px Arial";
  ctx.textAlign = "center";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(0,0,0,0.7)";
  ctx.lineJoin = "round";

  if (nearRect(room.object, 34)) {
    ctx.strokeText("E ile etkileşim", room.object.x + room.object.w / 2, room.object.y - 14);
    ctx.fillStyle = "rgba(251,191,36,0.95)";
    ctx.fillText("E ile etkileşim", room.object.x + room.object.w / 2, room.object.y - 14);
  }

  if (nearRect(getNextDoorRect(), 18)) {
    ctx.strokeText("E ile ileri kapı", W - 88, 238);
    ctx.fillStyle = "rgba(52,211,153,0.95)";
    ctx.fillText("E ile ileri kapı", W - 88, 238);
  }

  if (game.roomIndex > 0 && nearRect(getBackDoorRect(), 18)) {
    ctx.strokeText("E ile geri kapı", 86, 238);
    ctx.fillStyle = "rgba(96,165,250,0.95)";
    ctx.fillText("E ile geri kapı", 86, 238);
  }
  ctx.restore();
}

function drawGas(now) {
  const density = Math.min(0.5, 0.14 + Math.max(0, (42 - game.timer) / 60));
  const swirl = Math.sin(now / 450) * 18;
  ctx.save();
  ctx.fillStyle = `rgba(134, 239, 172, ${density})`;
  ctx.fillRect(32, 56, W - 64, H - 88);
  ctx.fillStyle = "rgba(187, 247, 208, 0.12)";
  for (let i = 0; i < 7; i += 1) {
    const x = 70 + i * 135 + Math.sin(now / 700 + i) * 24;
    const y = 95 + ((now / 22 + i * 73) % 430);
    roundRect(x + swirl, y, 118, 22, 11, true, false);
  }
  ctx.font = "700 14px Arial";
  ctx.fillStyle = "rgba(236, 253, 245, 0.85)";
  ctx.fillText(game.timer < 24 ? "Gaz yoğunlaştı: hareket çok yavaşladı" : "Gaz maskeyi bastırıyor: hareket yavaş", 48, 76);
  ctx.restore();
}

function drawBombPulse(now) {
  const danger = Math.max(0, 1 - game.timer / 60);
  const flash = Math.abs(Math.sin(now / (150 - danger * 80)));
  const alpha = 0.18 + flash * (0.28 + danger * 0.2);
  ctx.save();
  ctx.fillStyle = `rgba(248, 113, 113, ${alpha})`;
  ctx.fillRect(32, 56, W - 64, H - 88);
  ctx.strokeStyle = `rgba(248, 113, 113, ${0.55 + flash * 0.4})`;
  ctx.lineWidth = 7 + flash * 8;
  ctx.strokeRect(34, 58, W - 68, H - 92);
  ctx.font = "900 16px Arial";
  ctx.fillStyle = flash > 0.75 ? "#fecaca" : "rgba(254,202,202,0.65)";
  ctx.fillText("BOMBA AKTIF", 48, 78);
  ctx.restore();
}

function drawSteam(room, now) {
  const shortRoute = game.roomStates[game.roomIndex].flags.shortRoute;
  ctx.save();
  for (const hz of room.hazards) {
    const active = Math.sin(now / (shortRoute ? 380 : 520) + hz.phase) > (shortRoute ? -0.05 : 0.15);
    ctx.fillStyle = active ? `rgba(226,232,240,${shortRoute ? 0.5 : 0.38})` : "rgba(226,232,240,0.08)";
    ctx.strokeStyle = active ? `rgba(226,232,240,${shortRoute ? 0.72 : 0.55})` : "rgba(226,232,240,0.12)";
    roundRect(hz.x, hz.y, hz.w, hz.h, 16, true, true);
  }
  ctx.restore();
}

function drawDarkness(now) {
  const room = rooms[game.roomIndex];
  const st = game.roomStates[game.roomIndex];
  let alpha = 0.36;
  if (room.dark && !st.flags.lightsOn) alpha = st.flags.darkRoute ? 0.94 : 0.7;
  if (game.dimLights) alpha = Math.max(alpha, 0.5);
  if (game.electricFault) alpha += Math.sin(now / 90) > 0.72 ? 0.18 : 0;
  const px = game.player.x + game.player.w / 2;
  const py = game.player.y + game.player.h / 2;
  ctx.save();
  const inner = st.flags.darkRoute ? 22 : 50;
  const outer = st.flags.darkRoute ? 92 : 230;
  const grd = ctx.createRadialGradient(px, py, inner, px, py, outer);
  grd.addColorStop(0, "rgba(0,0,0,0)");
  if (st.flags.darkRoute) {
    grd.addColorStop(0.42, "rgba(0,0,0,0.38)");
    grd.addColorStop(1, "rgba(0,0,0,0.96)");
  } else {
    grd.addColorStop(1, `rgba(0,0,0,${Math.min(alpha, 0.82)})`);
  }
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, W, H);
  if (st.flags.darkRoute) {
    ctx.strokeStyle = "rgba(96,165,250,0.2)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, outer * 0.58, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawThreatFrame(now) {
  const room = rooms[game.roomIndex];
  const danger = Math.max(0, 1 - game.timer / 60);
  const isThreat = room.bomb || room.gas || game.dimLights || game.electricFault || game.blackoutTimer > 0;
  if (!isThreat) return;

  ctx.save();
  const pulse = 0.25 + Math.abs(Math.sin(now / 180)) * 0.35;
  ctx.strokeStyle = room.bomb ? `rgba(248,113,113,${pulse + danger * 0.25})` : `rgba(251,191,36,${pulse})`;
  ctx.lineWidth = room.bomb ? 8 : 5;
  ctx.strokeRect(38, 62, W - 76, H - 100);
  ctx.fillStyle = `rgba(0,0,0,${0.15 + danger * 0.18})`;
  ctx.fillRect(32, 56, W - 64, 28);
  ctx.fillRect(32, H - 60, W - 64, 28);
  ctx.restore();
}

function drawBlackout(now) {
  ctx.save();
  const blink = Math.sin(now / 50) > 0 ? 0.94 : 0.82;
  ctx.fillStyle = `rgba(0,0,0,${blink})`;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(248,113,113,0.55)";
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 66, W - 84, H - 112);
  ctx.font = "900 18px Arial";
  ctx.fillStyle = "rgba(248,113,113,0.85)";
  ctx.textAlign = "center";
  ctx.fillText("ELEKTRIK KESILDI", W / 2, H / 2);
  ctx.restore();
}

function drawEscapeScene(now) {
  const t = Math.min(1, game.endingTimer / 6.2);
  ctx.clearRect(0, 0, W, H);
  ctx.save();

  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#020617");
  sky.addColorStop(0.55, "#0f172a");
  sky.addColorStop(1, "#111827");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  const gateOpen = Math.min(1, Math.max(0, (t - 0.12) / 0.48));
  const light = ctx.createRadialGradient(W / 2, H * 0.44, 20, W / 2, H * 0.44, 470);
  light.addColorStop(0, `rgba(187,247,208,${0.18 + gateOpen * 0.52})`);
  light.addColorStop(0.34, `rgba(96,165,250,${0.08 + gateOpen * 0.18})`);
  light.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "#0a0f18";
  ctx.fillRect(0, 390, W, 210);
  ctx.strokeStyle = "rgba(148,163,184,0.16)";
  for (let i = 0; i < 12; i += 1) {
    const y = 410 + i * 18 + t * 80;
    ctx.beginPath();
    ctx.moveTo(120 - i * 22, y);
    ctx.lineTo(W - 120 + i * 22, y);
    ctx.stroke();
  }

  const leftDoor = 298 - gateOpen * 190;
  const rightDoor = 482 + gateOpen * 190;
  ctx.fillStyle = "#111827";
  ctx.strokeStyle = "rgba(203,213,225,0.26)";
  ctx.lineWidth = 4;
  roundRect(leftDoor, 118, 180, 300, 10, true, true);
  roundRect(rightDoor, 118, 180, 300, 10, true, true);
  drawWarningStripes(leftDoor + 22, 384, 136, 18);
  drawWarningStripes(rightDoor + 22, 384, 136, 18);

  const playerX = 480;
  const playerY = 455 - t * 145;
  ctx.fillStyle = `rgba(0,0,0,${0.32 - t * 0.16})`;
  ctx.beginPath();
  ctx.ellipse(playerX, playerY + 25, 34 - t * 12, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#bfdbfe";
  ctx.beginPath();
  ctx.arc(playerX, playerY, 15 - t * 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1d4ed8";
  ctx.fillRect(playerX - 8 + Math.sin(now / 120) * 3, playerY + 12, 16, 26);

  const flash = Math.max(0, (t - 0.72) / 0.28);
  ctx.fillStyle = `rgba(236,253,245,${flash * 0.82})`;
  ctx.fillRect(0, 0, W, H);

  ctx.font = "900 32px Arial";
  ctx.textAlign = "center";
  ctx.fillStyle = `rgba(236,253,245,${Math.min(1, t * 1.6)})`;
  ctx.fillText(t < 0.76 ? "KAÇIŞ SEKANSI" : "SON ŞANS KULLANILDI", W / 2, 78);
  ctx.font = "700 15px Arial";
  ctx.fillStyle = `rgba(187,247,208,${Math.min(1, t * 1.8)})`;
  ctx.fillText(t < 0.76 ? "Final kilitleri açılıyor..." : "Tesis arkanda mühürleniyor.", W / 2, 104);

  ctx.restore();
}

function roundRect(x, y, w, h, r, fill, stroke) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}

function tick(now) {
  if (!lastFrame) lastFrame = now;
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;

  if (game.ending) {
    game.endingTimer += dt;
    game.messageTimer = Math.max(0, game.messageTimer - dt);
    updateAudio(dt);
    updateHud();
    drawEscapeScene(now);
    if (game.endingTimer >= 6.4 && !game.endingModalShown) {
      game.endingModalShown = true;
      winGame();
    }
    requestAnimationFrame(tick);
    return;
  }

  if (game.running && !game.over && !game.win) {
    const currentState = game.roomStates[game.roomIndex];
    if (!currentState.solved && !isModalOpen()) {
      game.timer -= dt;
      currentState.timeLeft = game.timer;
    }
    game.messageTimer = Math.max(0, game.messageTimer - dt);
    if (!isModalOpen()) {
      movePlayer(dt);
      updateHazards(dt, now);
    }
    updateTension(dt);
    updateAudio(dt);
    if (!currentState.solved && game.timer <= 0) {
      failGame("Süren bitti. Oda otomatik kilitlendi.");
    }
    updateHud();
  } else {
    updateAudio(dt);
  }

  if (game.running || game.over || game.win) drawRoom(now);
  requestAnimationFrame(tick);
}

window.addEventListener("keydown", e => {
  const key = e.key.toLowerCase();
  keys.add(key);
  
  if (isModalOpen()) {
    // Only handle number shortcuts if we are not typing in an input field
    if (document.activeElement.tagName !== "INPUT" && ["1", "2", "3", "4", "5"].includes(key)) {
      const btn = modalActions.querySelector(`button[data-shortcut="${key}"]`);
      if (btn) btn.click();
    }
  } else {
    if (["arrowleft", "arrowright", "arrowup", "arrowdown", " "].includes(key)) e.preventDefault();
    if (key === "e") handleInteraction();
  }
});

window.addEventListener("keyup", e => {
  keys.delete(e.key.toLowerCase());
});

for (const btn of touchButtons) {
  const key = btn.dataset.key;
  const action = btn.dataset.action;

  btn.addEventListener("pointerdown", e => {
    e.preventDefault();
    btn.setPointerCapture(e.pointerId);
    btn.classList.add("active");
    if (key) keys.add(key);
    if (action === "interact") handleInteraction();
  });

  const releaseTouch = e => {
    e.preventDefault();
    btn.classList.remove("active");
    if (key) keys.delete(key);
  };

  btn.addEventListener("pointerup", releaseTouch);
  btn.addEventListener("pointercancel", releaseTouch);
  btn.addEventListener("pointerleave", releaseTouch);
}

startBtn.addEventListener("click", newGame);
requestAnimationFrame(tick);
