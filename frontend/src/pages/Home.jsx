import React from 'react';
import HeroCinema from '../components/home/HeroCinema.jsx';
import DualSpheres from '../components/home/DualSpheres.jsx';
import MatchMeter from '../components/home/MatchMeter.jsx';
import PartnerOrbit from '../components/home/PartnerOrbit.jsx';
import JobMatchFinder from '../components/home/JobMatchFinder.jsx';
import '../styles/cinema.css';

export default function Home() {
  return (
    <div className="jobnest-page">
      <HeroCinema />
      <DualSpheres />
      <MatchMeter />
      <PartnerOrbit />

      <section className="finder-section" id="job-finder" aria-labelledby="finder-title">
        <header className="section-head">
          <span className="section-index">04</span>
          <span className="section-stem" aria-hidden="true" />
          <h2 id="finder-title">Hỗ trợ tìm việc</h2>
          <p>
            Chọn lĩnh vực, kinh nghiệm, địa điểm và kiểu làm việc. JobNest gợi ý ngay những cơ hội hợp với bạn, không cần CV.
          </p>
        </header>
        <JobMatchFinder />
      </section>
    </div>
  );
}
