import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  FaArrowLeft,
  FaTrophy,
  FaPlay,
  FaRedo,
  FaPause,
  FaVolumeUp,
  FaVolumeMute,
  FaMedal,
  FaCheckCircle,
} from 'react-icons/fa';
import { useAuth } from '../context/AuthContext.jsx';
import '../styles/flappy-arcade.css';

const LOGICAL_W = 420;
const LOGICAL_H = 520;
const GROUND_H = 54;
const PLAY_H = LOGICAL_H - GROUND_H;
const BIRD_X = 96;
const BIRD_R = 13;
const TARGET_SCORE = 100;

const RANK_TIERS = [
  { min: 10, label: 'Fresher', medal: 'Đồng' },
  { min: 25, label: 'Junior', medal: 'Bạc' },
  { min: 50, label: 'Senior', medal: 'Vàng' },
  { min: 75, label: 'Lead', medal: 'Bạch kim' },
  { min: 100, label: 'Huyền thoại', medal: '1.000.000đ' },
];

function getRankForScore(s) {
  let matched = null;
  for (const tier of RANK_TIERS) {
    if (s >= tier.min) matched = tier;
  }
  return matched;
}

function statsStorageKey(userId) {
  return userId ? `jn_flappy_stats_u_${userId}` : 'jn_flappy_stats_guest';
}

function loadStats(userId) {
  try {
    const key = statsStorageKey(userId);
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        highScore: Number(parsed.highScore || 0),
        attempts: Number(parsed.attempts || 0),
        totalScore: Number(parsed.totalScore || 0),
        recentRuns: Array.isArray(parsed.recentRuns) ? parsed.recentRuns.slice(0, 5) : [],
      };
    }
    // Migrate legacy stats once if available
    const legacyHigh = parseInt(localStorage.getItem('jobnest_flappy_high') || '0', 10);
    const legacyAttempts = parseInt(localStorage.getItem('jobnest_flappy_attempts') || '0', 10);
    if (legacyHigh > 0 || legacyAttempts > 0) {
      return { highScore: legacyHigh, attempts: legacyAttempts, totalScore: 0, recentRuns: [] };
    }
  } catch {}
  return { highScore: 0, attempts: 0, totalScore: 0, recentRuns: [] };
}

function saveStats(userId, stats) {
  try {
    localStorage.setItem(statsStorageKey(userId), JSON.stringify(stats));
  } catch {}
}

// Procedural Web Audio Synthesizer (zero external audio asset dependencies)
function createSoundEngine() {
  let ctx = null;
  const ensureCtx = () => {
    if (typeof window === 'undefined') return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  };

  const tone = (freqStart, freqEnd, duration, type = 'sine', gainVal = 0.08, delay = 0) => {
    try {
      const ac = ensureCtx();
      if (!ac) return;
      const now = ac.currentTime + delay;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {}
  };

  return {
    flap: () => tone(310, 540, 0.09, 'sine', 0.06),
    score: () => {
      tone(660, 660, 0.08, 'triangle', 0.07, 0);
      tone(990, 990, 0.13, 'triangle', 0.07, 0.065);
    },
    milestone: () => {
      tone(523.25, 523.25, 0.1, 'triangle', 0.08, 0);
      tone(659.25, 659.25, 0.1, 'triangle', 0.08, 0.07);
      tone(783.99, 783.99, 0.16, 'triangle', 0.09, 0.14);
    },
    hit: () => tone(170, 55, 0.2, 'sawtooth', 0.09),
  };
}

// Color interpolation helpers for Day -> Sunset -> Night transitions
function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpRgb(c1, c2, t) {
  const r = Math.round(lerp(c1[0], c2[0], t));
  const g = Math.round(lerp(c1[1], c2[1], t));
  const b = Math.round(lerp(c1[2], c2[2], t));
  return `rgb(${r}, ${g}, ${b})`;
}

const SKY_DAY_TOP = [56, 189, 248];
const SKY_DAY_BOT = [224, 242, 254];
const SKY_SUNSET_TOP = [234, 88, 12];
const SKY_SUNSET_BOT = [253, 224, 138];
const SKY_NIGHT_TOP = [15, 23, 42];
const SKY_NIGHT_BOT = [30, 58, 95];

const STARS = Array.from({ length: 28 }, (_, i) => ({
  x: ((i * 89 + 23) % (LOGICAL_W - 20)) + 10,
  y: ((i * 53 + 17) % (PLAY_H - 170)) + 18,
  r: (i % 3 === 0 ? 1.8 : 1.1),
  phase: i * 0.7,
}));

const CLOUDS = [
  { x: 55, y: 74, s: 1.0, spd: 0.22 },
  { x: 205, y: 112, s: 0.8, spd: 0.17 },
  { x: 345, y: 64, s: 1.15, spd: 0.25 },
];

const SKYLINE = [
  { w: 46, h: 112, windows: true },
  { w: 34, h: 78, windows: false },
  { w: 54, h: 142, windows: true },
  { w: 40, h: 95, windows: true },
  { w: 58, h: 126, windows: true },
  { w: 36, h: 86, windows: false },
  { w: 48, h: 132, windows: true },
  { w: 42, h: 102, windows: true },
];

export default function FlappyBirdGame() {
  const { user } = useAuth();
  const userId = user?.id;
  const canvasRef = useRef(null);
  const soundEngineRef = useRef(null);

  const [gameState, setGameState] = useState('IDLE'); // IDLE | PLAYING | PAUSED | GAMEOVER
  const [score, setScore] = useState(0);
  const [isNewBest, setIsNewBest] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const soundOnRef = useRef(true);
  soundOnRef.current = soundOn;

  const [stats, setStats] = useState(() => loadStats(userId));

  useEffect(() => {
    setStats(loadStats(userId));
  }, [userId]);

  const userIdRef = useRef(userId);
  userIdRef.current = userId;

  const sRef = useRef({
    gameState: 'IDLE',
    birdY: PLAY_H / 2 - 20,
    velocity: 0,
    pipes: [],
    particles: [],
    popups: [],
    spawnDist: 0,
    groundOffset: 0,
    skylineOffset: 0,
    cloudOffsets: CLOUDS.map((c) => c.x),
    score: 0,
    time: 0,
    shakeMs: 0,
    flashAlpha: 0,
    gameOverAt: 0,
    beatBestInRun: false,
    skyPhase: 0,
  });

  const getSound = useCallback(() => {
    if (!soundEngineRef.current) {
      soundEngineRef.current = createSoundEngine();
    }
    return soundEngineRef.current;
  }, []);

  const recordRunFinished = useCallback((finalScore) => {
    const uid = userIdRef.current;
    const rank = getRankForScore(finalScore);
    const nowLabel = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    setStats((prev) => {
      const nextHigh = Math.max(prev.highScore, finalScore);
      const next = {
        highScore: nextHigh,
        attempts: prev.attempts + 1,
        totalScore: prev.totalScore + finalScore,
        recentRuns: [
          {
            score: finalScore,
            rank: rank ? rank.label : 'Tập sự',
            time: nowLabel,
          },
          ...prev.recentRuns,
        ].slice(0, 5),
      };
      saveStats(uid, next);
      return next;
    });
  }, []);

  const emitParticles = (x, y, count, colors, speedScale = 1) => {
    const s = sRef.current;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.9 + Math.random() * 2.8) * speedScale;
      s.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 0.6,
        r: 2 + Math.random() * 2.5,
        life: 1,
        decay: 0.025 + Math.random() * 0.02,
        color: colors[i % colors.length],
      });
    }
  };

  const startOrJump = useCallback(() => {
    const s = sRef.current;
    const sound = getSound();

    if (s.gameState === 'IDLE') {
      s.gameState = 'PLAYING';
      s.birdY = PLAY_H / 2 - 20;
      s.velocity = -6.7;
      s.pipes = [];
      s.particles = [];
      s.popups = [];
      s.spawnDist = 175;
      s.score = 0;
      s.shakeMs = 0;
      s.flashAlpha = 0;
      s.beatBestInRun = false;
      setIsNewBest(false);
      setScore(0);
      setGameState('PLAYING');
      emitParticles(BIRD_X - 8, s.birdY + 4, 5, ['#ffffff', '#fed7aa'], 0.7);
      if (soundOnRef.current) sound.flap();
      return;
    }

    if (s.gameState === 'GAMEOVER') {
      // 450ms guard prevents accidental instant restart when tapping frantically at crash
      if (performance.now() - s.gameOverAt < 450) return;
      s.gameState = 'PLAYING';
      s.birdY = PLAY_H / 2 - 20;
      s.velocity = -6.7;
      s.pipes = [];
      s.particles = [];
      s.popups = [];
      s.spawnDist = 175;
      s.score = 0;
      s.shakeMs = 0;
      s.flashAlpha = 0;
      s.beatBestInRun = false;
      setIsNewBest(false);
      setScore(0);
      setGameState('PLAYING');
      emitParticles(BIRD_X - 8, s.birdY + 4, 5, ['#ffffff', '#fed7aa'], 0.7);
      if (soundOnRef.current) sound.flap();
      return;
    }

    if (s.gameState === 'PAUSED') {
      s.gameState = 'PLAYING';
      setGameState('PLAYING');
      return;
    }

    if (s.gameState === 'PLAYING') {
      s.velocity = -6.7;
      emitParticles(BIRD_X - 10, s.birdY + 4, 4, ['#ffffff', '#fef08a'], 0.65);
      if (soundOnRef.current) sound.flap();
    }
  }, [getSound]);

  const togglePause = useCallback(() => {
    const s = sRef.current;
    if (s.gameState === 'PLAYING') {
      s.gameState = 'PAUSED';
      setGameState('PAUSED');
    } else if (s.gameState === 'PAUSED') {
      s.gameState = 'PLAYING';
      setGameState('PLAYING');
    }
  }, []);

  const restartImmediately = useCallback(() => {
    sRef.current.gameOverAt = 0;
    sRef.current.gameState = 'IDLE';
    startOrJump();
  }, [startOrJump]);

  // Keyboard bindings (Space / Up / W = flap, P = pause, M = mute)
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space' || e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        startOrJump();
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        togglePause();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setSoundOn((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [startOrJump, togglePause]);

  // Main HiDPI + Delta-Time Game Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_W * dpr;
    canvas.height = LOGICAL_H * dpr;

    let animId = 0;
    let lastTs = performance.now();

    const triggerCrash = () => {
      const s = sRef.current;
      if (s.gameState === 'GAMEOVER') return;
      s.gameState = 'GAMEOVER';
      s.gameOverAt = performance.now();
      s.shakeMs = 200;
      s.flashAlpha = 0.65;
      emitParticles(BIRD_X, s.birdY, 16, ['#ea580c', '#facc15', '#ffffff', '#ef4444'], 1.4);
      if (soundOnRef.current) getSound().hit();
      setGameState('GAMEOVER');
      recordRunFinished(s.score);
    };

    const spawnPipe = (currentScore) => {
      const gap = Math.max(94, 146 - currentScore * 1.15);
      const minTop = 52;
      const maxTop = PLAY_H - gap - 56;
      const topH = Math.floor(minTop + Math.random() * Math.max(30, maxTop - minTop));
      sRef.current.pipes.push({
        x: LOGICAL_W + 12,
        w: 58,
        top: topH,
        bottom: topH + gap,
        passed: false,
      });
    };

    const drawRoundedRect = (x, y, w, h, r) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    };

    const drawBackground = (s) => {
      // Target sky phase: 0 (day <20), 1 (sunset 20..49), 2 (night 50+)
      const targetPhase = s.score >= 50 ? 2 : s.score >= 20 ? 1 : 0;
      s.skyPhase += (targetPhase - s.skyPhase) * 0.025;

      let topCol;
      let botCol;
      if (s.skyPhase <= 1) {
        topCol = lerpRgb(SKY_DAY_TOP, SKY_SUNSET_TOP, s.skyPhase);
        botCol = lerpRgb(SKY_DAY_BOT, SKY_SUNSET_BOT, s.skyPhase);
      } else {
        const t = s.skyPhase - 1;
        topCol = lerpRgb(SKY_SUNSET_TOP, SKY_NIGHT_TOP, t);
        botCol = lerpRgb(SKY_SUNSET_BOT, SKY_NIGHT_BOT, t);
      }

      const skyGrad = ctx.createLinearGradient(0, 0, 0, PLAY_H);
      skyGrad.addColorStop(0, topCol);
      skyGrad.addColorStop(1, botCol);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, LOGICAL_W, PLAY_H);

      // Sun / Moon glow
      const sunAlpha = Math.max(0, 1 - Math.max(0, s.skyPhase - 1) * 1.15);
      if (sunAlpha > 0.02) {
        const sunY = 78 + Math.min(1, s.skyPhase) * 140;
        const glow = ctx.createRadialGradient(326, sunY, 8, 326, sunY, 64);
        glow.addColorStop(0, `rgba(255, 247, 210, ${0.95 * sunAlpha})`);
        glow.addColorStop(0.35, `rgba(253, 224, 71, ${0.45 * sunAlpha})`);
        glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(326, sunY, 64, 0, Math.PI * 2);
        ctx.fill();
      }

      // Twinkling Stars at twilight/night
      const nightAlpha = Math.max(0, s.skyPhase - 1.1) / 0.9;
      if (nightAlpha > 0.02) {
        STARS.forEach((st) => {
          const twinkle = 0.45 + 0.55 * Math.sin(s.time * 0.06 + st.phase);
          ctx.fillStyle = `rgba(255, 255, 255, ${nightAlpha * twinkle})`;
          ctx.beginPath();
          ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Soft Parallax Clouds (fade at night)
      const cloudAlpha = Math.max(0.18, 0.88 - nightAlpha * 0.68);
      CLOUDS.forEach((c, idx) => {
        const cx = s.cloudOffsets[idx];
        ctx.fillStyle = `rgba(255, 255, 255, ${cloudAlpha})`;
        ctx.beginPath();
        ctx.arc(cx, c.y, 18 * c.s, 0, Math.PI * 2);
        ctx.arc(cx + 16 * c.s, c.y - 6 * c.s, 21 * c.s, 0, Math.PI * 2);
        ctx.arc(cx + 35 * c.s, c.y, 17 * c.s, 0, Math.PI * 2);
        ctx.fill();
      });

      // Medium Parallax Skyline
      const buildingFill =
        nightAlpha > 0.4
          ? 'rgba(15, 23, 42, 0.68)'
          : s.skyPhase > 0.5
          ? 'rgba(124, 45, 18, 0.22)'
          : 'rgba(14, 116, 144, 0.16)';

      let totalSkylineW = SKYLINE.reduce((sum, b) => sum + b.w + 6, 0);
      for (let repeat = 0; repeat < 2; repeat++) {
        let bx = -(s.skylineOffset % totalSkylineW) + repeat * totalSkylineW;
        for (let i = 0; i < SKYLINE.length; i++) {
          const b = SKYLINE[i];
          const by = PLAY_H - b.h;
          ctx.fillStyle = buildingFill;
          ctx.fillRect(bx, by, b.w, b.h);

          if (b.windows && nightAlpha > 0.2) {
            ctx.fillStyle = `rgba(253, 224, 71, ${nightAlpha * 0.65})`;
            for (let wy = by + 10; wy < PLAY_H - 18; wy += 16) {
              for (let wx = bx + 7; wx < bx + b.w - 10; wx += 11) {
                if ((wx + wy) % 3 !== 0) {
                  ctx.fillRect(wx, wy, 5, 8);
                }
              }
            }
          }
          bx += b.w + 6;
        }
      }
    };

    const drawPipe = (p) => {
      const pipeGrad = ctx.createLinearGradient(p.x, 0, p.x + p.w, 0);
      pipeGrad.addColorStop(0, '#166534');
      pipeGrad.addColorStop(0.25, '#22c55e');
      pipeGrad.addColorStop(0.42, '#86efac');
      pipeGrad.addColorStop(0.75, '#16a34a');
      pipeGrad.addColorStop(1, '#14532d');

      const capH = 22;
      const capPad = 5;
      const capW = p.w + capPad * 2;
      const capGrad = ctx.createLinearGradient(p.x - capPad, 0, p.x - capPad + capW, 0);
      capGrad.addColorStop(0, '#14532d');
      capGrad.addColorStop(0.24, '#4ade80');
      capGrad.addColorStop(0.4, '#bbf7d0');
      capGrad.addColorStop(0.78, '#16a34a');
      capGrad.addColorStop(1, '#052e16');

      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 2.2;

      // Top Pipe Shaft
      ctx.fillStyle = pipeGrad;
      ctx.fillRect(p.x, -2, p.w, p.top - capH + 4);
      ctx.strokeRect(p.x, -2, p.w, p.top - capH + 4);

      // Top Pipe Cap
      ctx.fillStyle = capGrad;
      drawRoundedRect(p.x - capPad, p.top - capH, capW, capH, 4);
      ctx.fill();
      ctx.stroke();

      // Bottom Pipe Shaft
      const botBodyY = p.bottom + capH - 2;
      const botBodyH = Math.max(0, PLAY_H - botBodyY + 2);
      ctx.fillStyle = pipeGrad;
      ctx.fillRect(p.x, botBodyY, p.w, botBodyH);
      ctx.strokeRect(p.x, botBodyY, p.w, botBodyH);

      // Bottom Pipe Cap
      ctx.fillStyle = capGrad;
      drawRoundedRect(p.x - capPad, p.bottom, capW, capH, 4);
      ctx.fill();
      ctx.stroke();
    };

    const drawGround = (s) => {
      // Top emerald grass strip
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(0, PLAY_H, LOGICAL_W, 14);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(0, PLAY_H, LOGICAL_W, 3);
      ctx.fillStyle = '#14532d';
      ctx.fillRect(0, PLAY_H + 13, LOGICAL_W, 2);

      // Diagonal chevron belt on grass
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, PLAY_H + 3, LOGICAL_W, 10);
      ctx.clip();
      ctx.fillStyle = '#4ade80';
      const step = 24;
      const offset = s.groundOffset % step;
      for (let gx = -step; gx < LOGICAL_W + step; gx += step) {
        ctx.beginPath();
        ctx.moveTo(gx - offset, PLAY_H + 13);
        ctx.lineTo(gx - offset + 10, PLAY_H + 3);
        ctx.lineTo(gx - offset + 18, PLAY_H + 3);
        ctx.lineTo(gx - offset + 8, PLAY_H + 13);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Earth base
      const dirtGrad = ctx.createLinearGradient(0, PLAY_H + 15, 0, LOGICAL_H);
      dirtGrad.addColorStop(0, '#e5c17d');
      dirtGrad.addColorStop(1, '#c69952');
      ctx.fillStyle = dirtGrad;
      ctx.fillRect(0, PLAY_H + 15, LOGICAL_W, LOGICAL_H - (PLAY_H + 15));
    };

    const drawBird = (s, y, rotation) => {
      ctx.save();
      ctx.translate(BIRD_X, y);
      ctx.rotate(rotation);

      // Spherical body gradient
      const bodyGrad = ctx.createRadialGradient(-4, -5, 2, 0, 0, BIRD_R + 2);
      bodyGrad.addColorStop(0, '#fef08a');
      bodyGrad.addColorStop(0.55, '#facc15');
      bodyGrad.addColorStop(1, '#d97706');

      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, BIRD_R + 1.5, BIRD_R, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Expressive white belly highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.beginPath();
      ctx.ellipse(1, 5, 8, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Eye
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(6, -4, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      if (s.gameState === 'GAMEOVER') {
        // X-eye on crash
        ctx.strokeStyle = '#1f2937';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(4.2, -5.8);
        ctx.lineTo(7.8, -2.2);
        ctx.moveTo(7.8, -5.8);
        ctx.lineTo(4.2, -2.2);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(7.5, -4, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(8.2, -4.8, 0.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Coral-orange beak
      ctx.fillStyle = '#ea580c';
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(20, 3);
      ctx.lineTo(9, 7.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Flapping wing
      const wingAngle =
        s.gameState === 'PLAYING'
          ? Math.sin(s.time * 0.36) * 0.55 - 0.15
          : s.gameState === 'IDLE'
          ? Math.sin(s.time * 0.18) * 0.35
          : 0.25;
      ctx.save();
      ctx.translate(-3, 2);
      ctx.rotate(wingAngle);
      ctx.fillStyle = '#fef9c3';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(-2, 1, 7.5, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    };

    const loop = (now) => {
      const dt = Math.min((now - lastTs) / 16.6667, 2.2);
      lastTs = now;

      const s = sRef.current;
      s.time += dt;

      if (s.shakeMs > 0) {
        s.shakeMs = Math.max(0, s.shakeMs - dt * 16.6667);
      }
      if (s.flashAlpha > 0) {
        s.flashAlpha = Math.max(0, s.flashAlpha - 0.05 * dt);
      }

      // Physics & Spawning while PLAYING
      if (s.gameState === 'PLAYING') {
        const pipeSpeed = 2.35 + Math.min(2.1, s.score * 0.04);
        const spacing = Math.max(198, 250 - s.score * 0.55);

        s.groundOffset += pipeSpeed * dt;
        s.skylineOffset += pipeSpeed * 0.28 * dt;
        for (let i = 0; i < CLOUDS.length; i++) {
          s.cloudOffsets[i] -= CLOUDS[i].spd * dt;
          if (s.cloudOffsets[i] < -60) s.cloudOffsets[i] = LOGICAL_W + 45;
        }

        s.spawnDist += pipeSpeed * dt;
        if (s.spawnDist >= spacing) {
          s.spawnDist = 0;
          spawnPipe(s.score);
        }

        s.velocity = Math.min(10.5, s.velocity + 0.31 * dt);
        s.birdY += s.velocity * dt;

        for (let i = s.pipes.length - 1; i >= 0; i--) {
          const p = s.pipes[i];
          p.x -= pipeSpeed * dt;

          // Score check
          if (!p.passed && p.x + p.w * 0.5 < BIRD_X) {
            p.passed = true;
            s.score += 1;
            setScore(s.score);

            const currentBest = loadStats(userIdRef.current).highScore;
            if (!s.beatBestInRun && currentBest > 0 && s.score > currentBest) {
              s.beatBestInRun = true;
              setIsNewBest(true);
              emitParticles(BIRD_X, s.birdY - 12, 14, ['#facc15', '#ea580c', '#22c55e', '#38bdf8'], 1.3);
            }

            s.popups.push({
              x: BIRD_X + 14,
              y: s.birdY - 18,
              text: s.score === TARGET_SCORE ? '100!' : '+1',
              life: 1,
            });
            emitParticles(BIRD_X + 10, s.birdY, 7, ['#facc15', '#fde047', '#ffffff'], 0.85);

            if (soundOnRef.current) {
              if (s.score % 10 === 0) getSound().milestone();
              else getSound().score();
            }
          }

          // Forgiving circular-vs-AABB pipe collision (2px grace padding)
          const hitX = BIRD_X + BIRD_R - 2 > p.x && BIRD_X - BIRD_R + 2 < p.x + p.w;
          const hitY = s.birdY - BIRD_R + 2 < p.top || s.birdY + BIRD_R - 2 > p.bottom;
          if (hitX && hitY) {
            triggerCrash();
          }

          if (p.x + p.w < -20) {
            s.pipes.splice(i, 1);
          }
        }

        if (s.birdY + BIRD_R >= PLAY_H) {
          s.birdY = PLAY_H - BIRD_R;
          triggerCrash();
        } else if (s.birdY - BIRD_R <= 0) {
          s.birdY = BIRD_R;
          s.velocity = 0.8;
        }
      } else if (s.gameState === 'IDLE') {
        s.groundOffset += 1.2 * dt;
        s.skylineOffset += 0.35 * dt;
        for (let i = 0; i < CLOUDS.length; i++) {
          s.cloudOffsets[i] -= CLOUDS[i].spd * dt;
          if (s.cloudOffsets[i] < -60) s.cloudOffsets[i] = LOGICAL_W + 45;
        }
      }

      // Update Particles & Floating Score Popups
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 0.08 * dt;
        pt.life -= pt.decay * dt;
        if (pt.life <= 0) s.particles.splice(i, 1);
      }

      for (let i = s.popups.length - 1; i >= 0; i--) {
        const pp = s.popups[i];
        pp.y -= 0.9 * dt;
        pp.life -= 0.025 * dt;
        if (pp.life <= 0) s.popups.splice(i, 1);
      }

      // Render Frame at native DPR
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (s.shakeMs > 0) {
        const mag = (s.shakeMs / 200) * 5;
        ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
      }

      drawBackground(s);
      for (let i = 0; i < s.pipes.length; i++) {
        drawPipe(s.pipes[i]);
      }
      drawGround(s);

      // Draw particles
      for (let i = 0; i < s.particles.length; i++) {
        const pt = s.particles[i];
        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Draw Bird
      const displayY =
        s.gameState === 'IDLE' ? PLAY_H / 2 - 20 + Math.sin(s.time * 0.09) * 7 : s.birdY;
      const rot =
        s.gameState === 'IDLE'
          ? Math.sin(s.time * 0.09) * 0.08
          : Math.min(Math.PI / 2.6, Math.max(-0.48, s.velocity * 0.075));
      drawBird(s, displayY, rot);

      // Draw Popups
      for (let i = 0; i < s.popups.length; i++) {
        const pp = s.popups[i];
        ctx.globalAlpha = Math.max(0, pp.life);
        ctx.font = '800 18px Inter, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.lineWidth = 3;
        ctx.strokeText(pp.text, pp.x, pp.y);
        ctx.fillStyle = '#fde047';
        ctx.fillText(pp.text, pp.x, pp.y);
      }
      ctx.globalAlpha = 1;

      // Live HUD Score Pill during active flight
      if (s.gameState === 'PLAYING' || s.gameState === 'PAUSED') {
        ctx.font = '900 36px Inter, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.lineWidth = 5;
        ctx.strokeText(String(s.score), LOGICAL_W / 2, 54);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(String(s.score), LOGICAL_W / 2, 54);
      }

      // Impact Flash
      if (s.flashAlpha > 0.01) {
        ctx.fillStyle = `rgba(255, 255, 255, ${s.flashAlpha})`;
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      }

      ctx.restore();

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [getSound, recordRunFinished]);

  const displayedBest = Math.max(stats.highScore, score);
  const progressPct = Math.min(100, Math.round((displayedBest / TARGET_SCORE) * 100));
  const avgScore = stats.attempts > 0 ? Math.round((stats.totalScore / stats.attempts) * 10) / 10 : 0;
  const currentRunRank = getRankForScore(score);
  const remainingToPrize = Math.max(0, TARGET_SCORE - score);

  return (
    <div className="jn-arcade-page">
      <div className="jn-arcade-container">
        {/* Clean Top Header Bar */}
        <header className="jn-arcade-topbar">
          <div className="jn-arcade-topbar-left">
            <Link to="/" className="jn-arcade-back">
              <FaArrowLeft size={12} />
              <span>Trang chủ</span>
            </Link>
            <div className="jn-arcade-title-wrap">
              <h1 className="jn-arcade-title">JobNest Sky Challenge</h1>
              <span className="jn-arcade-prize-pill">
                <FaTrophy size={12} />
                <span>Mốc 100 điểm · 1.000.000đ</span>
              </span>
            </div>
          </div>

          <div className="jn-arcade-controls-top">
            <button
              type="button"
              className="jn-arcade-tool-btn"
              onClick={togglePause}
              disabled={gameState !== 'PLAYING' && gameState !== 'PAUSED'}
              title="Tạm dừng / Tiếp tục (Phím P)"
            >
              {gameState === 'PAUSED' ? <FaPlay size={11} /> : <FaPause size={11} />}
              <span>{gameState === 'PAUSED' ? 'Tiếp tục' : 'Tạm dừng'}</span>
            </button>
            <button
              type="button"
              className="jn-arcade-tool-btn"
              onClick={() => setSoundOn((prev) => !prev)}
              title="Bật / Tắt âm thanh (Phím M)"
            >
              {soundOn ? <FaVolumeUp size={13} /> : <FaVolumeMute size={13} className="text-muted" />}
              <span>{soundOn ? 'Âm thanh' : 'Đã tắt tiếng'}</span>
            </button>
          </div>
        </header>

        {/* Main Studio Grid: Stage (Left) + Telemetry & Rules (Right) */}
        <div className="jn-arcade-grid">
          {/* Left: Game Stage Card */}
          <div className="jn-arcade-stage-card">
            <div className="jn-arcade-viewport" onPointerDown={startOrJump}>
              <canvas ref={canvasRef} className="jn-arcade-canvas" />

              {gameState === 'IDLE' && (
                <div className="jn-arcade-overlay" onPointerDown={(e) => e.stopPropagation()}>
                  <div className="jn-arcade-overlay-card">
                    <div className="jn-arcade-badge-kicker">
                      <FaTrophy size={11} /> Thử thách JobNest
                    </div>
                    <h2 className="jn-arcade-overlay-title">Sẵn sàng cất cánh?</h2>
                    <p className="jn-arcade-overlay-desc">
                      Giữ nhịp tay ổn định để vượt qua <strong>100 cột</strong> và mở khóa giải thưởng tiền mặt.
                    </p>
                    <button type="button" className="jn-arcade-btn-primary" onClick={startOrJump}>
                      <FaPlay size={12} />
                      <span>Bắt đầu chơi</span>
                    </button>
                  </div>
                </div>
              )}

              {gameState === 'PAUSED' && (
                <div className="jn-arcade-overlay" onPointerDown={(e) => e.stopPropagation()}>
                  <div className="jn-arcade-overlay-card">
                    <div className="jn-arcade-badge-kicker">Đang tạm dừng</div>
                    <h2 className="jn-arcade-overlay-title">Nghỉ tay một chút</h2>
                    <p className="jn-arcade-overlay-desc">
                      Điểm hiện tại của bạn: <strong>{score}</strong> điểm.
                    </p>
                    <div className="d-flex flex-column gap-2">
                      <button type="button" className="jn-arcade-btn-primary" onClick={togglePause}>
                        <FaPlay size={12} />
                        <span>Tiếp tục bay</span>
                      </button>
                      <button type="button" className="jn-arcade-btn-outline" onClick={restartImmediately}>
                        <FaRedo size={12} />
                        <span>Chơi lại từ đầu</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {gameState === 'GAMEOVER' && (
                <div className="jn-arcade-overlay" onPointerDown={(e) => e.stopPropagation()}>
                  <div className="jn-arcade-overlay-card">
                    {score >= TARGET_SCORE ? (
                      <>
                        <div className="jn-arcade-badge-kicker" style={{ background: '#dcfce7', color: '#15803d', borderColor: '#bbf7d0' }}>
                          <FaCheckCircle size={11} /> Hoàn thành thử thách!
                        </div>
                        <h2 className="jn-arcade-overlay-title">Chúc mừng đạt {score} điểm!</h2>
                      </>
                    ) : (
                      <>
                        <h2 className="jn-arcade-overlay-title">Kết thúc lượt chơi</h2>
                        <p className="jn-arcade-overlay-desc mb-2">
                          {currentRunRank
                            ? `Danh hiệu lượt này: ${currentRunRank.medal} (${currentRunRank.label})`
                            : `Còn thiếu ${remainingToPrize} điểm nữa để chạm mốc thưởng.`}
                        </p>
                      </>
                    )}

                    {isNewBest && score > 0 && (
                      <div className="jn-arcade-new-best">Kỷ lục cá nhân mới!</div>
                    )}

                    <div className="jn-arcade-scorecard">
                      <div className="jn-arcade-scorecard-cell">
                        <span>Điểm lượt này</span>
                        <strong style={{ color: '#ea580c' }}>{score}</strong>
                      </div>
                      <div className="jn-arcade-scorecard-cell">
                        <span>Kỷ lục cá nhân</span>
                        <strong>{stats.highScore}</strong>
                      </div>
                    </div>

                    {score >= TARGET_SCORE && (
                      <div className="jn-arcade-claim-box">
                        Mã xác nhận lượt chơi: <strong className="font-monospace">JN-100-{score}</strong>. Chụp màn hình và gửi qua trang Hỗ trợ để đối soát nhận thưởng.
                      </div>
                    )}

                    <button type="button" className="jn-arcade-btn-primary" onClick={restartImmediately}>
                      <FaRedo size={12} />
                      <span>Chơi lại ngay</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="jn-arcade-stage-bar">
              <div className="jn-arcade-keycap-group">
                <span className="jn-arcade-kbd">Space</span>
                <span className="jn-arcade-kbd">↑</span>
                <span>hoặc Chạm màn hình để bay</span>
              </div>
              <div className="jn-arcade-keycap-group">
                <span className="jn-arcade-kbd">P</span>
                <span>Tạm dừng</span>
                <span className="jn-arcade-kbd">M</span>
                <span>Âm thanh</span>
              </div>
            </div>
          </div>

          {/* Right: Telemetry, Ranks & Rules Panel */}
          <aside className="jn-arcade-panel">
            <div className="jn-arcade-section">
              <div className="jn-arcade-sec-head">
                <h2 className="jn-arcade-sec-title">Tiến độ chạm mốc 100 điểm</h2>
                <span className="small fw-bold" style={{ color: '#c2410c' }}>
                  {displayedBest} / {TARGET_SCORE} ({progressPct}%)
                </span>
              </div>
              <div className="jn-arcade-progress-track">
                <div className="jn-arcade-progress-fill" style={{ width: `${progressPct}%` }} />
              </div>

              <div className="jn-arcade-metrics">
                <div>
                  <div className="jn-arcade-metric-label">Kỷ lục tốt nhất</div>
                  <div className="jn-arcade-metric-val" style={{ color: '#ea580c' }}>
                    {stats.highScore}
                  </div>
                  <div className="jn-arcade-metric-sub">
                    {getRankForScore(stats.highScore)?.label || 'Chưa xếp hạng'}
                  </div>
                </div>
                <div>
                  <div className="jn-arcade-metric-label">Tổng lượt chơi</div>
                  <div className="jn-arcade-metric-val">{stats.attempts}</div>
                  <div className="jn-arcade-metric-sub">
                    {user?.username ? `Tài khoản ${user.username}` : 'Chế độ khách'}
                  </div>
                </div>
                <div>
                  <div className="jn-arcade-metric-label">Điểm trung bình</div>
                  <div className="jn-arcade-metric-val">{avgScore}</div>
                  <div className="jn-arcade-metric-sub">Mỗi lượt bay</div>
                </div>
              </div>
            </div>

            <div className="jn-arcade-section">
              <div className="jn-arcade-sec-head">
                <h2 className="jn-arcade-sec-title">Cấp bậc &amp; Huy hiệu</h2>
                <span className="small text-muted">
                  <FaMedal className="me-1 text-warning" /> 5 mốc thử thách
                </span>
              </div>
              <div className="jn-arcade-ranks">
                {RANK_TIERS.map((tier) => {
                  const unlocked = stats.highScore >= tier.min;
                  return (
                    <div
                      key={tier.min}
                      className={`jn-arcade-rank-pill ${unlocked ? 'is-unlocked' : ''}`}
                      title={`Đạt ${tier.min} điểm: ${tier.medal}`}
                    >
                      <span className="jn-arcade-rank-score">{tier.min}</span>
                      <span className="jn-arcade-rank-name">{tier.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {stats.recentRuns.length > 0 && (
              <div className="jn-arcade-section">
                <div className="jn-arcade-sec-head">
                  <h2 className="jn-arcade-sec-title">Lượt chơi gần nhất</h2>
                  <span className="small text-muted">Top 5 mới nhất</span>
                </div>
                <div className="jn-arcade-run-list">
                  {stats.recentRuns.map((run, idx) => (
                    <div key={idx} className="jn-arcade-run-row">
                      <span>
                        <strong>{run.score} điểm</strong>
                        <span className="text-muted ms-2">· {run.rank}</span>
                      </span>
                      <span className="text-muted">{run.time}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="jn-arcade-section">
              <div className="jn-arcade-sec-head">
                <h2 className="jn-arcade-sec-title">Thể lệ &amp; Mẹo đạt điểm cao</h2>
              </div>
              <ul className="jn-arcade-rules">
                <li>
                  <strong>Điều kiện nhận giải:</strong> Vượt qua mốc <strong>100 điểm</strong> trong một lượt bay hợp lệ để mở khóa mã xác nhận thưởng 1.000.000 VNĐ.
                </li>
                <li>
                  <strong>Chuyển cảnh tự động:</strong> Bầu trời chuyển dần sang Hoàng hôn ở mốc <strong>20 điểm</strong> và Ban đêm rực sáng ở mốc <strong>50 điểm</strong>.
                </li>
                <li>
                  <strong>Kỹ thuật giữ nhịp:</strong> Nhấp nhả nhẹ theo nhịp 0.45s ở nửa dưới khe hở thay vì giữ phím để kiểm soát độ rơi tốt nhất.
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
