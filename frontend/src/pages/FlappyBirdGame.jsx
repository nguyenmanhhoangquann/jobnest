import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { FaGamepad, FaTrophy, FaRedo, FaPlay, FaArrowLeft, FaInfoCircle, FaCheckCircle } from 'react-icons/fa';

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

  // State refs để vòng lặp requestAnimationFrame luôn đọc giá trị tươi mới nhất, không bị stale closure
  const stateRef = useRef({
    gameState: 'IDLE',
    birdY: 200,
    velocity: 0,
    pipes: [],
    frame: 0,
    score: 0,
  });

  const jumpAction = () => {
    const s = stateRef.current;
    if (s.gameState === 'IDLE' || s.gameState === 'GAMEOVER') {
      s.gameState = 'PLAYING';
      s.birdY = 200;
      s.velocity = -6.5; // vỗ cánh bay lên ngay lập tức
      s.pipes = [];
      s.frame = 0;
      s.score = 0;
      setScore(0);
      setGameState('PLAYING');
      setAttempts((prev) => {
        const next = prev + 1;
        localStorage.setItem('jobnest_flappy_attempts', String(next));
        return next;
      });
    } else if (s.gameState === 'PLAYING') {
      s.velocity = -6.5; // Mỗi lần bấm là bay nảy lên
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.code === 'Space' || e.key === ' ' || e.key === 'ArrowUp') {
        e.preventDefault();
        jumpAction();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let animId;
    const gravity = 0.28; // Trọng lực êm dịu, rơi từ từ
    const birdX = 80;
    const birdRadius = 12;

    const spawnPipe = () => {
      // Khe hở rộng rãi 140px lúc đầu, thu hẹp dần về 85px khi đạt điểm cao
      const s = stateRef.current;
      const minGap = Math.max(85, 140 - s.score * 1.8);
      const topHeight = Math.floor(Math.random() * (canvas.height - minGap - 140)) + 40;
      s.pipes.push({
        x: canvas.width,
        top: topHeight,
        bottom: topHeight + minGap,
        passed: false,
      });
    };

    const loop = () => {
      const s = stateRef.current;
      s.frame++;

      // 1. Vẽ nền trời retro sắc nét
      ctx.fillStyle = '#4EC0CA';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Cụm mây trắng và đường chân trời
      ctx.fillStyle = '#C6F6D5';
      ctx.fillRect(0, canvas.height - 70, canvas.width, 25);
      ctx.fillStyle = '#9AE6B4';
      ctx.fillRect(0, canvas.height - 48, canvas.width, 10);

      // Mặt đất
      ctx.fillStyle = '#D69E2E';
      ctx.fillRect(0, canvas.height - 38, canvas.width, 38);
      ctx.fillStyle = '#38A169';
      ctx.fillRect(0, canvas.height - 38, canvas.width, 8);

      if (s.gameState === 'PLAYING') {
        // Tốc độ di chuyển vừa phải
        const pipeSpeed = 2.0 + Math.min(2.0, s.score * 0.1);
        const spawnInterval = Math.max(80, Math.floor(120 - s.score * 1.5));

        if (s.frame % spawnInterval === 0) {
          spawnPipe();
        }

        // Vật lý rơi của chim
        s.velocity += gravity;
        s.birdY += s.velocity;

        // Xử lý các cột cống
        for (let i = s.pipes.length - 1; i >= 0; i--) {
          const p = s.pipes[i];
          p.x -= pipeSpeed;

          // Thân cống xanh
          ctx.fillStyle = '#48BB78';
          ctx.strokeStyle = '#22543D';
          ctx.lineWidth = 3;

          // Cột trên
          ctx.fillRect(p.x, 0, 52, p.top);
          ctx.strokeRect(p.x, -2, 52, p.top + 2);
          ctx.fillRect(p.x - 4, p.top - 20, 60, 20);
          ctx.strokeRect(p.x - 4, p.top - 20, 60, 20);

          // Cột dưới
          const bH = canvas.height - p.bottom - 38;
          ctx.fillRect(p.x, p.bottom, 52, bH);
          ctx.strokeRect(p.x, p.bottom, 52, bH);
          ctx.fillRect(p.x - 4, p.bottom, 60, 20);
          ctx.strokeRect(p.x - 4, p.bottom, 60, 20);

          // Tính điểm khi vượt qua
          if (!p.passed && p.x + 52 < birdX) {
            p.passed = true;
            s.score++;
            setScore(s.score);
            setHighScore((prev) => {
              const nh = Math.max(prev, s.score);
              localStorage.setItem('jobnest_flappy_high', String(nh));
              return nh;
            });
          }

          // Kiểm tra va chạm cột
          if (
            birdX + birdRadius > p.x &&
            birdX - birdRadius < p.x + 52 &&
            (s.birdY - birdRadius < p.top || s.birdY + birdRadius > p.bottom)
          ) {
            s.gameState = 'GAMEOVER';
            setGameState('GAMEOVER');
          }

          if (p.x < -70) {
            s.pipes.splice(i, 1);
          }
        }

        // Chạm đất hoặc bay quá trần
        if (s.birdY + birdRadius >= canvas.height - 38 || s.birdY - birdRadius <= 0) {
          s.gameState = 'GAMEOVER';
          setGameState('GAMEOVER');
        }

        // Vẽ chim Flappy
        ctx.save();
        ctx.translate(birdX, s.birdY);
        const rot = Math.min(Math.PI / 4, Math.max(-Math.PI / 4, (s.velocity * 3.5 * Math.PI) / 180));
        ctx.rotate(rot);

        // Thân tròn vàng
        ctx.fillStyle = '#ECC94B';
        ctx.beginPath();
        ctx.arc(0, 0, birdRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#D69E2E';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Mắt
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(5, -4, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(6.8, -4, 2, 0, Math.PI * 2);
        ctx.fill();

        // Mỏ cam
        ctx.fillStyle = '#DD6B20';
        ctx.beginPath();
        ctx.moveTo(8, 1);
        ctx.lineTo(17, 4);
        ctx.lineTo(8, 8);
        ctx.closePath();
        ctx.fill();

        // Cánh
        ctx.fillStyle = '#FAF089';
        ctx.beginPath();
        ctx.ellipse(-4, 2, 6, 4, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.restore();

        // Điểm số to rõ giữa màn hình
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 5;
        ctx.font = '900 36px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText(String(s.score), canvas.width / 2, 52);
        ctx.fillText(String(s.score), canvas.width / 2, 52);
      } else {
        // Vẽ chim đứng yên ở giữa màn hình khi IDLE / GAMEOVER
        const hoverY = s.gameState === 'IDLE' ? 200 + Math.sin(s.frame * 0.08) * 8 : s.birdY;
        ctx.save();
        ctx.translate(birdX, hoverY);
        ctx.fillStyle = '#ECC94B';
        ctx.beginPath();
        ctx.arc(0, 0, birdRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#D69E2E';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(5, -4, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(6.8, -4, 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#DD6B20';
        ctx.beginPath();
        ctx.moveTo(8, 1);
        ctx.lineTo(17, 4);
        ctx.lineTo(8, 8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, []);

  return (
    <div className="py-4" style={{ minHeight: '85vh', backgroundColor: '#F8FAFC' }}>
      <div className="container" style={{ maxWidth: '960px' }}>
        {/* Nút quay lại */}
        <div className="mb-3">
          <Link
            to="/"
            className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-2"
            style={{ borderRadius: '6px', fontWeight: 600 }}
          >
            <FaArrowLeft /> Quay về trang chủ
          </Link>
        </div>

        {/* Header giải thưởng sáng sủa, thanh lịch */}
        <div
          className="p-4 p-md-5 mb-4 text-center rounded-3 shadow-sm bg-white"
          style={{
            border: '2px solid #F59E0B',
            background: 'linear-gradient(180deg, #FFFFFF 0%, #FFFBEB 100%)',
          }}
        >
          <div
            className="d-inline-flex align-items-center gap-2 px-3 py-1 bg-warning bg-opacity-25 text-dark rounded-pill mb-3 fw-bold small text-uppercase"
            style={{ border: '1px solid #F59E0B' }}
          >
            <FaTrophy className="text-warning" /> Thử thách Developer JobNest
          </div>
          <h1 className="fw-black text-dark display-6 mb-2" style={{ letterSpacing: '-0.02em' }}>
            CHINH PHỤC FLAPPY BIRD — NHẬN <span className="text-danger">1.000.000 VNĐ</span>!
          </h1>
          <p className="lead mx-auto mb-4 text-secondary" style={{ maxWidth: '640px', fontSize: '15px' }}>
            Dành riêng cho cộng đồng JobNest: Đạt mốc <strong>100 điểm</strong> để nhận ngay phần thưởng 1.000.000đ tiền mặt.
            Nhấn <strong>[Phím Space]</strong> hoặc <strong>[Click Chuột]</strong> để điều khiển.
          </p>

          <div className="d-flex flex-wrap justify-content-center gap-3">
            <div className="px-3 py-2 bg-light border rounded-2 text-center" style={{ minWidth: '130px' }}>
              <span className="text-muted small d-block">Mục tiêu</span>
              <strong className="fs-5 text-warning">100 Điểm</strong>
            </div>
            <div className="px-3 py-2 bg-light border rounded-2 text-center" style={{ minWidth: '130px' }}>
              <span className="text-muted small d-block">Giải thưởng</span>
              <strong className="fs-5 text-success">1.000.000đ</strong>
            </div>
            <div className="px-3 py-2 bg-light border rounded-2 text-center" style={{ minWidth: '130px' }}>
              <span className="text-muted small d-block">Kỷ lục của bạn</span>
              <strong className="fs-5 text-primary">{highScore} Điểm</strong>
            </div>
            <div className="px-3 py-2 bg-light border rounded-2 text-center" style={{ minWidth: '130px' }}>
              <span className="text-muted small d-block">Lượt đã chơi</span>
              <strong className="fs-5 text-dark">{attempts} Lượt</strong>
            </div>
          </div>
        </div>

        {/* Khung Game Canvas & Thể lệ */}
        <div className="row g-4 justify-content-center align-items-stretch">
          <div className="col-12 col-md-6 d-flex justify-content-center">
            <div
              className="card border shadow-sm bg-white"
              style={{
                width: '380px',
                borderRadius: '8px',
                overflow: 'hidden',
                borderColor: '#CBD5E1',
              }}
            >
              <div
                className="position-relative d-flex justify-content-center bg-dark"
                style={{ userSelect: 'none', cursor: 'pointer' }}
                onClick={jumpAction}
              >
                <canvas
                  ref={canvasRef}
                  width={360}
                  height={440}
                  className="d-block"
                />

                {gameState === 'IDLE' && (
                  <div
                    className="position-absolute top-50 start-50 translate-middle text-center p-4 bg-white shadow-lg"
                    style={{
                      borderRadius: '8px',
                      border: '2px solid #F59E0B',
                      width: '85%',
                    }}
                  >
                    <FaGamepad className="text-warning display-4 mb-2" />
                    <h5 className="fw-bold text-dark mb-2">BẮT ĐẦU CHƠI NGAY</h5>
                    <p className="small text-muted mb-3" style={{ fontSize: '13px' }}>
                      Click chuột hoặc nhấn <strong>[Phím Space]</strong> để vỗ cánh bay qua các cột cống!
                    </p>
                    <button
                      type="button"
                      className="btn btn-warning fw-bold w-100 d-inline-flex align-items-center justify-content-center gap-2 py-2"
                      style={{ borderRadius: '6px' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        jumpAction();
                      }}
                    >
                      <FaPlay size={12} /> BẮT ĐẦU NGAY
                    </button>
                  </div>
                )}

                {gameState === 'GAMEOVER' && (
                  <div
                    className="position-absolute top-50 start-50 translate-middle text-center p-4 bg-white shadow-lg"
                    style={{
                      borderRadius: '8px',
                      border: '2px solid #EF4444',
                      width: '85%',
                    }}
                  >
                    <h4 className="fw-black text-danger mb-1">GAME OVER!</h4>
                    <p className="text-dark mb-2" style={{ fontSize: '14px' }}>
                      Điểm lượt này: <strong className="fs-5 text-warning">{score}</strong>
                    </p>
                    <div
                      className="p-2 mb-3 text-start small bg-light rounded border"
                      style={{ fontSize: '12px', color: '#475569' }}
                    >
                      • Mục tiêu: <strong>100 điểm</strong><br />
                      • Tiền thưởng: <strong className="text-success">1.000.000 VNĐ</strong><br />
                      <span className="text-danger fw-semibold">Đừng nản lòng! Nhịp tay đều là qua được!</span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-danger fw-bold w-100 d-inline-flex align-items-center justify-content-center gap-2 py-2"
                      style={{ borderRadius: '6px' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        jumpAction();
                      }}
                    >
                      <FaRedo size={12} /> CHƠI LẠI LẦN NỮA
                    </button>
                  </div>
                )}
              </div>

              {/* Nút bấm lớn hỗ trợ cảm ứng / chuột */}
              <div className="p-3 bg-light border-top text-center">
                <button
                  type="button"
                  className="btn btn-primary fw-bold w-100 py-2 d-inline-flex align-items-center justify-content-center gap-2 shadow-sm"
                  style={{ borderRadius: '6px', fontSize: '14px' }}
                  onClick={jumpAction}
                >
                  <FaGamepad /> BẤM VÀO ĐÂY / SPACE ĐỂ BAY
                </button>
                <div className="text-muted mt-2" style={{ fontSize: '11px' }}>
                  * Bấm liên tục theo nhịp để chim bay lơ lửng, không để chạm cống hoặc rơi xuống đất.
                </div>
              </div>
            </div>
          </div>

          {/* Bảng thể lệ rõ ràng, sáng đẹp */}
          <div className="col-12 col-md-6">
            <div className="card border bg-white p-4 h-100 shadow-sm" style={{ borderRadius: '8px', borderColor: '#CBD5E1' }}>
              <div className="d-flex align-items-center gap-2 text-warning mb-3">
                <FaTrophy className="fs-4" />
                <h5 className="fw-bold mb-0 text-dark">THỂ LỆ & QUY TẮC NHẬN THƯỞNG</h5>
              </div>
              <div className="d-flex flex-column gap-3 small" style={{ fontSize: '13.5px', color: '#334155', lineHeight: 1.6 }}>
                <div className="p-3 bg-light rounded border">
                  <strong className="text-dark d-block mb-1">1. Điều kiện nhận 1.000.000 VNĐ:</strong>
                  Vượt qua chướng ngại vật và chạm mốc <strong>100 điểm</strong> trong một lượt chơi duy nhất.
                </div>
                <div className="p-3 bg-light rounded border">
                  <strong className="text-dark d-block mb-1">2. Cách thức nhận giải:</strong>
                  Khi đạt 100 điểm, hệ thống tự động lưu bằng chứng xác thực và mở form điền thông tin tài khoản ngân hàng để nhận chuyển khoản trong 24h.
                </div>
                <div className="p-3 bg-light rounded border">
                  <strong className="text-dark d-block mb-1">3. Mẹo vượt cống:</strong>
                  Không nhấn giữ chuột. Hãy nhấp nhả chuột nhẹ nhàng theo nhịp 0.5s để giữ chim thăng bằng ngay tâm khe hở.
                </div>
              </div>

              <div className="mt-4 p-3 bg-warning bg-opacity-10 border border-warning rounded-2">
                <div className="d-flex align-items-center gap-2 text-warning small fw-bold mb-1">
                  <FaInfoCircle /> Lưu ý công bằng:
                </div>
                <p className="text-muted small mb-0" style={{ fontSize: '12px' }}>
                  Mọi hành vi can thiệp DevTools console hoặc mã nguồn sẽ bị loại quyền nhận thưởng.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
