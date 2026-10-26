import React, { useState, useEffect, useRef } from 'react';
import { FaGamepad, FaTrophy, FaTimes, FaRedo, FaPlay } from 'react-icons/fa';

export default function FlappyBirdModal({ isOpen, onClose }) {
  const canvasRef = useRef(null);
  const [gameState, setGameState] = useState('IDLE'); // IDLE, PLAYING, GAMEOVER
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);

  // ponytail: canvas flappy bird loop with unbeatable difficulty curve
  useEffect(() => {
    if (!isOpen) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let animId;
    let birdY = 180;
    let velocity = 0;
    const gravity = 0.38;
    const jump = -6.8;

    let pipes = [];
    let frame = 0;
    let currentScore = 0;
    let isRunning = gameState === 'PLAYING';

    const spawnPipe = () => {
      // Unbeatable curve: gap narrows rapidly from 105 down to 52 px as score increases
      const minGap = Math.max(50, 105 - currentScore * 4);
      const topHeight = Math.floor(Math.random() * (canvas.height - minGap - 80)) + 30;
      pipes.push({
        x: canvas.width,
        top: topHeight,
        bottom: topHeight + minGap,
        passed: false,
      });
    };

    const handleAction = () => {
      if (gameState === 'IDLE' || gameState === 'GAMEOVER') {
        birdY = 180;
        velocity = jump;
        pipes = [];
        frame = 0;
        currentScore = 0;
        setScore(0);
        setGameState('PLAYING');
      } else if (gameState === 'PLAYING') {
        velocity = jump;
      }
    };

    const handleKeyDown = (e) => {
      if (e.code === 'Space' || e.key === ' ' || e.key === 'ArrowUp') {
        e.preventDefault();
        handleAction();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    const loop = () => {
      frame++;
      // 1. Clear background (retro arcade sky)
      ctx.fillStyle = '#70c5ce';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Distant clouds & skyline
      ctx.fillStyle = '#bbf2f6';
      ctx.fillRect(0, canvas.height - 50, canvas.width, 20);

      // Ground
      ctx.fillStyle = '#ded895';
      ctx.fillRect(0, canvas.height - 30, canvas.width, 30);
      ctx.fillStyle = '#73bf2e';
      ctx.fillRect(0, canvas.height - 30, canvas.width, 6);

      if (isRunning) {
        // Unbeatable speed scaling: speed accelerates from 2.6 to 6.5
        const pipeSpeed = 2.6 + Math.min(3.8, currentScore * 0.28);
        const spawnInterval = Math.max(65, Math.floor(100 - currentScore * 2.5));

        if (frame % spawnInterval === 0) {
          spawnPipe();
        }

        // Physics
        velocity += gravity;
        birdY += velocity;

        // Bird hitbox
        const birdX = 60;
        const birdRadius = 12;

        // Pipes update & draw
        for (let i = pipes.length - 1; i >= 0; i--) {
          const p = pipes[i];
          p.x -= pipeSpeed;

          // Top pipe (Retro Green)
          ctx.fillStyle = '#73bf2e';
          ctx.strokeStyle = '#558022';
          ctx.lineWidth = 3;

          ctx.fillRect(p.x, 0, 48, p.top);
          ctx.strokeRect(p.x, -2, 48, p.top + 2);
          // Top pipe cap
          ctx.fillRect(p.x - 3, p.top - 18, 54, 18);
          ctx.strokeRect(p.x - 3, p.top - 18, 54, 18);

          // Bottom pipe
          const bH = canvas.height - p.bottom - 30;
          ctx.fillRect(p.x, p.bottom, 48, bH);
          ctx.strokeRect(p.x, p.bottom, 48, bH);
          // Bottom pipe cap
          ctx.fillRect(p.x - 3, p.bottom, 54, 18);
          ctx.strokeRect(p.x - 3, p.bottom, 54, 18);

          // Score check
          if (!p.passed && p.x + 48 < birdX) {
            p.passed = true;
            currentScore++;
            setScore(currentScore);
            setHighScore((prev) => Math.max(prev, currentScore));
          }

          // Collision check (Pipes)
          if (
            birdX + birdRadius > p.x &&
            birdX - birdRadius < p.x + 48 &&
            (birdY - birdRadius < p.top || birdY + birdRadius > p.bottom)
          ) {
            setGameState('GAMEOVER');
            return;
          }

          // Remove off-screen pipes
          if (p.x < -60) {
            pipes.splice(i, 1);
          }
        }

        // Floor / Ceiling Collision
        if (birdY + birdRadius >= canvas.height - 30 || birdY - birdRadius <= 0) {
          setGameState('GAMEOVER');
          return;
        }

        // Draw Bird (Flappy Yellow with beak & eye)
        ctx.save();
        ctx.translate(birdX, birdY);
        const rot = Math.min(Math.PI / 4, Math.max(-Math.PI / 4, (velocity * 4 * Math.PI) / 180));
        ctx.rotate(rot);

        // Body
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(0, 0, birdRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Eye
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(5, -4, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(6.5, -4, 2, 0, Math.PI * 2);
        ctx.fill();

        // Beak
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.moveTo(8, 1);
        ctx.lineTo(16, 4);
        ctx.lineTo(8, 7);
        ctx.closePath();
        ctx.fill();

        // Wing
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.ellipse(-4, 2, 6, 4, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.restore();

        // Live Score on screen
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 4;
        ctx.font = '900 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText(String(currentScore), canvas.width / 2, 45);
        ctx.fillText(String(currentScore), canvas.width / 2, 45);

        animId = requestAnimationFrame(loop);
      } else {
        // Idle or GameOver overlay
        animId = requestAnimationFrame(loop);
      }
    };

    animId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, gameState]);

  if (!isOpen) return null;

  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
      style={{
        backgroundColor: 'rgba(15, 23, 42, 0.82)',
        backdropFilter: 'blur(5px)',
        zIndex: 99999,
      }}
      onClick={onClose}
    >
      <div
        className="card border-0 shadow-lg text-white"
        style={{
          width: '380px',
          background: '#0F172A',
          borderRadius: '8px',
          overflow: 'hidden',
          border: '1px solid #334155',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header với giải thưởng 1 TRIỆU ĐỒNG */}
        <div
          className="p-3 d-flex align-items-center justify-content-between"
          style={{
            background: 'linear-gradient(135deg, #DC2626 0%, #EA580C 100%)',
          }}
        >
          <div className="d-flex align-items-center gap-2">
            <FaTrophy className="text-warning fs-5" />
            <div>
              <div className="fw-black text-uppercase" style={{ fontSize: '13px', letterSpacing: '0.04em' }}>
                Thách Thức Phá Đảo Flappy Bird
              </div>
              <div className="fw-bold" style={{ fontSize: '11px', color: '#FEF08A' }}>
                Vượt mốc 100 điểm: Nhận ngay 1.000.000 VNĐ tiền mặt!
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm text-white p-0"
            onClick={onClose}
            aria-label="Đóng"
          >
            <FaTimes size={16} />
          </button>
        </div>

        {/* Canvas Screen */}
        <div
          className="position-relative d-flex justify-content-center bg-dark"
          style={{ userSelect: 'none' }}
          onClick={() => {
            if (gameState === 'IDLE' || gameState === 'GAMEOVER') {
              setGameState('PLAYING');
            }
          }}
        >
          <canvas
            ref={canvasRef}
            width={340}
            height={380}
            className="d-block"
            style={{ cursor: 'pointer' }}
          />

          {gameState === 'IDLE' && (
            <div
              className="position-absolute top-50 start-50 translate-middle text-center p-3"
              style={{
                background: 'rgba(15, 23, 42, 0.85)',
                borderRadius: '6px',
                border: '1px solid #475569',
                width: '85%',
              }}
            >
              <FaGamepad className="text-warning fs-1 mb-2" />
              <h5 className="fw-bold text-white mb-1">LUẬT CHƠI DỄ DÀNG</h5>
              <p className="small text-light mb-3" style={{ fontSize: '12px' }}>
                Nhấn <strong>[Phím Cách / Click Chuột]</strong> để bay qua các cột cống. Phá đảo 100 điểm để nhận thưởng!
              </p>
              <button
                type="button"
                className="btn btn-warning fw-bold w-100 d-inline-flex align-items-center justify-content-center gap-2"
                style={{ borderRadius: '4px' }}
                onClick={() => setGameState('PLAYING')}
              >
                <FaPlay size={12} /> BẮT ĐẦU CHƠI NGAY
              </button>
            </div>
          )}

          {gameState === 'GAMEOVER' && (
            <div
              className="position-absolute top-50 start-50 translate-middle text-center p-3"
              style={{
                background: 'rgba(15, 23, 42, 0.92)',
                borderRadius: '6px',
                border: '1px solid #EF4444',
                width: '85%',
              }}
            >
              <h4 className="fw-black text-danger mb-1">GAME OVER!</h4>
              <p className="text-light small mb-2">
                Bạn đạt <strong>{score} điểm</strong> (Kỷ lục: {highScore})
              </p>
              <div
                className="p-2 mb-3 text-start small"
                style={{ background: '#1E293B', borderRadius: '4px', fontSize: '11px', color: '#94A3B8' }}
              >
                • Mục tiêu phá đảo: <strong>100 điểm</strong><br />
                • Tiền thưởng: <strong>1.000.000đ</strong><br />
                <span className="text-warning">Chỉ một chút nữa thôi! Cố lên bạn ơi!</span>
              </div>
              <button
                type="button"
                className="btn btn-danger fw-bold w-100 d-inline-flex align-items-center justify-content-center gap-2"
                style={{ borderRadius: '4px' }}
                onClick={() => setGameState('PLAYING')}
              >
                <FaRedo size={12} /> THỬ LẠI LẦN NỮA
              </button>
            </div>
          )}
        </div>

        {/* Footer quy tắc */}
        <div className="p-2 px-3 text-center" style={{ background: '#090D16', fontSize: '11px', color: '#94A3B8' }}>
          * Nhấn Space hoặc Click màn hình để bay. Hệ số gia tốc tăng dần theo độ khó!
        </div>
      </div>
    </div>
  );
}
