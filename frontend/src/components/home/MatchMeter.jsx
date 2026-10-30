import React, { useState } from 'react';
import { useScrollProgress } from '../../hooks/useScrollProgress.js';

const pattern = ['o', 't', 't', 'o', 't', 'o'];
const companyStart = ['t', 'o', 'o', 't', 'o', 'o'];

export default function MatchMeter() {
  const [match, setMatch] = useState(22);
  const ref = useScrollProgress((progress) => {
    const eased = Math.min(1, Math.max(0, (progress - 0.12) / 0.7));
    setMatch(Math.round(22 + eased * 76));
  });
  const aligned = Math.floor(((match - 22) / 76) * pattern.length + 0.001);

  return (
    <section className="match" ref={ref} aria-labelledby="match-title">
      <div className="match-stage">
        <div className="spheres-curtains" aria-hidden="true" />
        <header className="section-head">
          <span className="section-index">02</span>
          <span className="section-stem" aria-hidden="true" />
          <h2 id="match-title">Tìm đúng chỗ đứng</h2>
          <p>
            JobNest phân tích cả kỹ năng chuyên môn lẫn tính cách của bạn, động lực, nhu cầu, cùng văn hóa và cách vận hành
            của doanh nghiệp.
          </p>
        </header>

        <div className="match-row">
          <div className="match-side">
            <div className="tri-disc" aria-hidden="true">
              {pattern.map((tone, index) => (
                <span key={index} className={`tri tri-${tone}`} />
              ))}
            </div>
            <span className="match-side-label">ỨNG VIÊN</span>
          </div>

          <div className="match-readout" aria-live="polite">
            <span>ĐỘ PHÙ HỢP</span>
            <strong>{match}%</strong>
            <i className="match-bar" aria-hidden="true">
              <b style={{ width: `${match}%` }} />
            </i>
          </div>

          <div className="match-side">
            <div className="tri-disc" aria-hidden="true">
              {companyStart.map((tone, index) => {
                const current = index < aligned ? pattern[index] : tone;
                return (
                  <span
                    key={index}
                    className={`tri tri-${current}${index < aligned ? ' tri-locked' : ''}`}
                  />
                );
              })}
            </div>
            <span className="match-side-label">DOANH NGHIỆP</span>
          </div>
        </div>

        <p className="match-foot">
          Sự kết hợp giữa dữ liệu định tính và định lượng giúp tạo nên những cuộc gặp gỡ đúng nghĩa giữa ứng viên giỏi và
          doanh nghiệp tốt, từ công nghệ, marketing đến kinh doanh.
        </p>
      </div>
    </section>
  );
}
