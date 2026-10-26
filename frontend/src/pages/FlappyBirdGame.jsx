import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { FaGamepad, FaTrophy, FaRedo, FaPlay, FaArrowLeft, FaInfoCircle, FaFire, FaCoins } from 'react-icons/fa';

export default function FlappyBirdGame() {
  const canvasRef = useRef(null);
  const [gameState, setGameState] = useState('IDLE'); // IDLE, PLAYING, GAMEOVER
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    return parseInt(localStorage.getItem('jobnest_flappy_high') || '0', 10);
  });
  const [attempts, setAttempts] = useState(() => {
    return parseInt(localStorage.getItem('jobnest_flappy_attempts') || '0', 10);
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let animId;
    let birdY = 220;
    let velocity = 0;
    const gravity = 0.35;
    const jump = -6.2;

    let pipes = [];
    let frame = 0;
    let currentScore = 0;
    let isRunning = gameState === 'PLAYING';

    const spawnPipe = () => {
      // Dễ chơi lúc đầu (khoảng trống rộng 135px, sau đó thu hẹp dần dần về 75px)
      const minGap = Math.max(75, 135 - currentScore * 2.2);
      const topHeight = Math.floor(Math.random() * (canvas.height - minGap - 120)) + 40;
      pipes.push({
        x: canvas.width,
        top: topHeight,
        bottom: topHeight + minGap,
        passed: false,
      });
    };

    const handleAction = () => {
      if (gameState === 'IDLE' || gameState === 'GAMEOVER') {
        birdY = 220;
        velocity = jump;
        pipes = [];
        frame = 0;
        currentScore = 0;
        setScore(0);
        setGameState('PLAYING');
        setAttempts((prev) => {
          const next = prev + 1;
          localStorage.setItem('jobnest_flappy_attempts', String(next));
          return next;
        });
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

      // 1. Retro Background Canvas
      ctx.fillStyle = '#4EC0CA';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Distant city silhouette
      ctx.fillStyle = '#A3E3E9';
      ctx.fillRect(0, canvas.height - 70, canvas.width, 30);

      // Ground (Floor)
      ctx.fillStyle = '#DDD894';
      ctx.fillRect(0, canvas.height - 40, canvas.width, 40);
      ctx.fillStyle = '#73BF2E';
      ctx.fillRect(0, canvas.height - 40, canvas.width, 8);

      if (isRunning) {
        // Tốc độ khởi điểm vừa phải 2.0 (tăng dần nhẹ nhàng theo điểm)
        const pipeSpeed = 2.0 + Math.min(2.5, currentScore * 0.15);
        const spawnInterval = Math.max(75, Math.floor(110 - currentScore * 1.5));

        if (frame % spawnInterval === 0) {
          spawnPipe();
        }

        // Bird Physics
        velocity += gravity;
        birdY += velocity;

        const birdX = 80;
        const birdRadius = 11; // Hitbox vừa vặn, không bị chạm oan

        // Pipe collision & render
        for (let i = pipes.length - 1; i >= 0; i--) {
          const p = pipes[i];
          p.x -= pipeSpeed;

          // Pipe body
          ctx.fillStyle = '#73BF2E';
          ctx.strokeStyle = '#558022';
          ctx.lineWidth = 3;

          // Top pipe
          ctx.fillRect(p.x, 0, 52, p.top);
          ctx.strokeRect(p.x, -2, 52, p.top + 2);
          ctx.fillRect(p.x - 4, p.top - 20, 60, 20);
          ctx.strokeRect(p.x - 4, p.top - 20, 60, 20);

          // Bottom pipe
          const bH = canvas.height - p.bottom - 40;
          ctx.fillRect(p.x, p.bottom, 52, bH);
          ctx.strokeRect(p.x, p.bottom, 52, bH);
          ctx.fillRect(p.x - 4, p.bottom, 60, 20);
          ctx.strokeRect(p.x - 4, p.bottom, 60, 20);

          // Score check
          if (!p.passed && p.x + 52 < birdX) {
            p.passed = true;
            currentScore++;
            setScore(currentScore);
            setHighScore((prev) => {
              const nh = Math.max(prev, currentScore);
              localStorage.setItem('jobnest_flappy_high', String(nh));
              return nh;
            });
          }

          // Hitbox collision
          if (
            birdX + birdRadius > p.x &&
            birdX - birdRadius < p.x + 52 &&
            (birdY - birdRadius < p.top || birdY + birdRadius > p.bottom)
          ) {
            setGameState('GAMEOVER');
            return;
          }

          if (p.x < -70) {
            pipes.splice(i, 1);
          }
        }

        // Floor / Ceiling
        if (birdY + birdRadius >= canvas.height - 40 || birdY - birdRadius <= 0) {
          setGameState('GAMEOVER');
          return;
        }

        // Draw Bird
        ctx.save();
        ctx.translate(birdX, birdY);
        const rot = Math.min(Math.PI / 4, Math.max(-Math.PI / 4, (velocity * 3.5 * Math.PI) / 180));
        ctx.rotate(rot);

        // Body
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(0, 0, birdRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Eye
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(6, -4, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(8, -4, 2.2, 0, Math.PI * 2);
        ctx.fill();

        // Beak
        ctx.fillStyle = '#EA580C';
        ctx.beginPath();
        ctx.moveTo(9, 1);
        ctx.lineTo(19, 5);
        ctx.lineTo(9, 9);
        ctx.closePath();
        ctx.fill();

        // Wing
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.ellipse(-5, 2, 7, 5, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.restore();

        // Score display
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 4;
        ctx.font = '900 32px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText(String(currentScore), canvas.width / 2, 50);
        ctx.fillText(String(currentScore), canvas.width / 2, 50);

        animId = requestAnimationFrame(loop);
      } else {
        animId = requestAnimationFrame(loop);
      }
    };

    animId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [gameState]);

  return (
    <div className="py-4" style={{ minHeight: '85vh', backgroundColor: '#0B0F19' }}>
      <div className="container" style={{ maxWidth: '980px' }}>
        {/* Navigation Back */}
        <div className="mb-3">
          <Link to="/" className="btn btn-outline-light btn-sm d-inline-flex align-items-center gap-2" style={{ borderRadius: '6px' }}>
            <FaArrowLeft /> Quay về trang chủ
          </Link>
        </div>

        {/* Hero Game Header */}
        <div
          className="p-4 p-md-5 mb-4 text-white text-center rounded-3 shadow-lg position-relative overflow-hidden"
          style={{
            background: 'linear-gradient(135deg, #1E1B4B 0%, #312E81 50%, #4338CA 100%)',
            border: '2px solid #F59E0B',
          }}
        >
          <div className="d-inline-flex align-items-center gap-2 px-3 py-1 bg-danger text-white rounded-pill mb-3 fw-bold small text-uppercase">
            <FaFire /> Thử thách công nghệ JobNest
          </div>
          <h1 className="fw-black display-5 mb-2" style={{ letterSpacing: '-0.02em' }}>
            PHÁ ĐẢO FLAPPY BIRD — NHẬN NGAY <span className="text-warning">1.000.000 VNĐ</span>!
          </h1>
          <p className="lead mx-auto mb-4 text-light" style={{ maxWidth: '680px', fontSize: '16px' }}>
            Cơ hội nhận 1.000.000đ tiền mặt chuyển khoản thẳng vào tài khoản ngân hàng của bạn nếu đạt mốc <strong>100 điểm</strong>! Nhấn Space hoặc Click chuột để vỗ cánh.
          </p>

          <div className="d-flex flex-wrap justify-content-center gap-3">
            <div className="px-3 py-2 bg-dark bg-opacity-50 border border-secondary rounded-2">
              <span className="text-muted small d-block">Mục tiêu phá đảo</span>
              <strong className="fs-5 text-warning">100 Điểm</strong>
            </div>
            <div className="px-3 py-2 bg-dark bg-opacity-50 border border-secondary rounded-2">
              <span className="text-muted small d-block">Giải thưởng tiền mặt</span>
              <strong className="fs-5 text-success">1.000.000 VNĐ</strong>
            </div>
            <div className="px-3 py-2 bg-dark bg-opacity-50 border border-secondary rounded-2">
              <span className="text-muted small d-block">Kỷ lục cá nhân</span>
              <strong className="fs-5 text-info">{highScore} Điểm</strong>
            </div>
            <div className="px-3 py-2 bg-dark bg-opacity-50 border border-secondary rounded-2">
              <span className="text-muted small d-block">Số lượt đã thử</span>
              <strong className="fs-5 text-light">{attempts} Lượt</strong>
            </div>
          </div>
        </div>

        {/* Game Arena Row */}
        <div className="row g-4 justify-content-center">
          <div className="col-12 col-md-7 d-flex justify-content-center">
            <div
              className="card border-0 shadow-lg text-white"
              style={{
                width: '400px',
                background: '#0F172A',
                borderRadius: '8px',
                overflow: 'hidden',
                border: '1px solid #334155',
              }}
            >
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
                  width={380}
                  height={460}
                  className="d-block"
                  style={{ cursor: 'pointer' }}
                />

                {gameState === 'IDLE' && (
                  <div
                    className="position-absolute top-50 start-50 translate-middle text-center p-4"
                    style={{
                      background: 'rgba(15, 23, 42, 0.90)',
                      borderRadius: '6px',
                      border: '1px solid #475569',
                      width: '85%',
                    }}
                  >
                    <FaGamepad className="text-warning display-4 mb-2" />
                    <h4 className="fw-bold text-white mb-2">SẴN SÀNG CHINH PHỤC?</h4>
                    <p className="small text-light mb-4">
                      Nhấn <strong>[Phím Space]</strong> hoặc <strong>[Click Chuột]</strong> để bay qua các cột cống. Đạt 100 điểm để nhận 1.000.000đ!
                    </p>
                    <button
                      type="button"
                      className="btn btn-warning btn-lg fw-bold w-100 d-inline-flex align-items-center justify-content-center gap-2"
                      style={{ borderRadius: '6px' }}
                      onClick={() => setGameState('PLAYING')}
                    >
                      <FaPlay size={14} /> BẮT ĐẦU CHƠI
                    </button>
                  </div>
                )}

                {gameState === 'GAMEOVER' && (
                  <div
                    className="position-absolute top-50 start-50 translate-middle text-center p-4"
                    style={{
                      background: 'rgba(15, 23, 42, 0.94)',
                      borderRadius: '6px',
                      border: '1px solid #EF4444',
                      width: '85%',
                    }}
                  >
                    <h3 className="fw-black text-danger mb-1">GAME OVER!</h3>
                    <p className="text-light mb-2">
                      Bạn đạt: <strong className="fs-5 text-warning">{score} điểm</strong>
                    </p>
                    <div
                      className="p-3 mb-3 text-start small"
                      style={{ background: '#1E293B', borderRadius: '4px', fontSize: '12px', color: '#CBD5E1' }}
                    >
                      • Mục tiêu: <strong>100 điểm</strong> (Còn {Math.max(0, 100 - score)} điểm)<br />
                      • Tiền thưởng: <strong className="text-success">1.000.000đ</strong><br />
                      <span className="text-warning mt-1 d-block">Ống cống càng lúc càng hẹp và nhanh! Thử lại ngay nào!</span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-danger btn-lg fw-bold w-100 d-inline-flex align-items-center justify-content-center gap-2"
                      style={{ borderRadius: '6px' }}
                      onClick={() => setGameState('PLAYING')}
                    >
                      <FaRedo size={14} /> CHƠI LẠI LẦN NỮA
                    </button>
                  </div>
                )}
              </div>

              <div className="p-3 text-center" style={{ background: '#090D16', fontSize: '12px', color: '#94A3B8' }}>
                * Mẹo: Nhấp nhả chuột đều tay để chim giữ thăng bằng qua khe hẹp.
              </div>
            </div>
          </div>

          {/* Quy định & Bảng thể lệ */}
          <div className="col-12 col-md-5">
            <div className="card border-0 bg-dark text-white p-4 h-100" style={{ border: '1px solid #1E293B', borderRadius: '8px' }}>
              <div className="d-flex align-items-center gap-2 text-warning mb-3">
                <FaTrophy className="fs-4" />
                <h5 className="fw-bold mb-0">THỂ LỆ CHƯƠNG TRÌNH</h5>
              </div>
              <ul className="text-secondary small d-flex flex-column gap-3 ps-3 mb-4" style={{ fontSize: '13px', lineHeight: 1.6 }}>
                <li>
                  <strong className="text-light">Đối tượng:</strong> Toàn bộ ứng viên, developer và người dùng truy cập nền tảng JobNest.
                </li>
                <li>
                  <strong className="text-light">Điều kiện nhận thưởng:</strong> Đạt chính xác hoặc vượt mốc <strong>100 điểm</strong> trong một lượt chơi duy nhất (Không hack, không can thiệp mã nguồn).
                </li>
                <li>
                  <strong className="text-light">Hình thức trao giải:</strong> Khi đạt 100 điểm, màn hình sẽ hiển thị mã xác nhận trúng thưởng độc quyền kèm form điền số tài khoản ngân hàng để nhận 1.000.000 VNĐ trong 24h.
                </li>
                <li>
                  <strong className="text-light">Độ khó hệ thống:</strong> Tốc độ và khoảng cách khe hẹp sẽ biến thiên theo cấp số nhân để thử thách phản xạ của các lập trình viên hàng đầu!
                </li>
              </ul>

              <div className="mt-auto p-3 bg-secondary bg-opacity-10 border border-secondary border-opacity-25 rounded-2">
                <div className="d-flex align-items-center gap-2 text-info small fw-bold mb-1">
                  <FaInfoCircle /> Lưu ý từ Ban Quản Trị:
                </div>
                <p className="text-muted small mb-0" style={{ fontSize: '11.5px' }}>
                  Trò chơi hoàn toàn miễn phí và không giới hạn số lượt tham gia. Hãy chia sẻ cho bạn bè cùng thử sức!
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
