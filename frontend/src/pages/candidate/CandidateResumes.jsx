import React, { useState, useEffect } from 'react';
import { FaFilePdf, FaUpload, FaTrash, FaCheckCircle, FaStar, FaDownload, FaBriefcase } from 'react-icons/fa';
import { showToast } from '../../components/common/ToastHost.jsx';
import { Link } from 'react-router-dom';

export default function CandidateResumes() {
  const [resumes, setResumes] = useState([]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('jn_candidate_resumes') || '[]');
      if (saved.length === 0) {
        // Mock sẵn 2 bản CV mẫu chất lượng chuẩn
        const defaults = [
          {
            id: 'cv-1',
            name: 'CV Chuyên môn Fullstack Web (Tiếng Việt)',
            fileName: 'NguyenManhHoangQuan_Fullstack_Dev_VN.pdf',
            size: '1.2 MB',
            updatedAt: '24/10/2026',
            isDefault: true,
          },
          {
            id: 'cv-2',
            name: 'English Resume - Software Engineer (ATS Standard)',
            fileName: 'HoangQuan_Software_Engineer_ATS_EN.pdf',
            size: '850 KB',
            updatedAt: '20/10/2026',
            isDefault: false,
          },
        ];
        localStorage.setItem('jn_candidate_resumes', JSON.stringify(defaults));
        setResumes(defaults);
      } else {
        setResumes(saved);
      }
    } catch {
      setResumes([]);
    }
  }, []);

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.match(/\.(pdf|doc|docx)$/i)) {
      showToast('error', 'Chỉ chấp nhận tệp định dạng PDF hoặc DOC/DOCX.');
      return;
    }

    const objectUrl = URL.createObjectURL(file);

    const newCv = {
      id: `cv-${Date.now()}`,
      name: file.name.replace(/\.[^/.]+$/, ''),
      fileName: file.name,
      fileUrl: objectUrl,
      size: `${(file.size / 1024 / 1024).toFixed(1)} MB`,
      updatedAt: new Date().toLocaleDateString('vi-VN'),
      isDefault: resumes.length === 0,
    };

    const updated = [newCv, ...resumes];
    setResumes(updated);
    localStorage.setItem('jn_candidate_resumes', JSON.stringify(updated));
    showToast('success', `Đã tải lên CV "${file.name}" thành công vào kho hồ sơ.`);
  };

  const handleSetDefault = (id) => {
    const updated = resumes.map((cv) => ({
      ...cv,
      isDefault: cv.id === id,
    }));
    setResumes(updated);
    localStorage.setItem('jn_candidate_resumes', JSON.stringify(updated));
    showToast('success', 'Đã đặt làm CV mặc định khi nộp hồ sơ nhanh 1-Click.');
  };

  const handleDelete = (id, name) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa "${name}"?`)) return;
    const updated = resumes.filter((cv) => cv.id !== id);
    setResumes(updated);
    localStorage.setItem('jn_candidate_resumes', JSON.stringify(updated));
    showToast('success', 'Đã gỡ CV khỏi kho hồ sơ.');
  };

  return (
    <div className="container py-4" style={{ maxWidth: '960px' }}>
      <div className="d-flex align-items-center justify-content-between mb-4 flex-wrap gap-2">
        <div>
          <h4 className="fw-bold mb-1 d-flex align-items-center gap-2 text-dark">
            <FaFilePdf className="text-danger" /> Quản lý Kho CV Ứng Tuyển
          </h4>
          <p className="text-muted small mb-0">
            Lưu sẵn các bản CV chuyên ngành để ứng tuyển nhanh 1-Click tại tất cả tin tuyển dụng.
          </p>
        </div>
        <label
          className="btn btn-primary d-inline-flex align-items-center gap-2"
          style={{ borderRadius: '6px', cursor: 'pointer' }}
        >
          <FaUpload /> Tải lên CV mới
          <input
            type="file"
            accept=".pdf,.doc,.docx"
            hidden
            onChange={handleFileUpload}
          />
        </label>
      </div>

      <div className="row g-3">
        {resumes.map((cv) => (
          <div key={cv.id} className="col-12">
            <div
              className={`card border ${cv.isDefault ? 'border-primary' : 'border-light'} shadow-sm`}
              style={{ borderRadius: '8px' }}
            >
              <div className="card-body p-3 d-flex align-items-center justify-content-between flex-wrap gap-3">
                <div className="d-flex align-items-center gap-3">
                  <div
                    className="bg-light rounded p-3 d-flex align-items-center justify-content-center text-danger"
                    style={{ width: '56px', height: '56px' }}
                  >
                    <FaFilePdf size={28} />
                  </div>
                  <div>
                    <div className="d-flex align-items-center gap-2">
                      <strong className="text-dark fs-6">{cv.name}</strong>
                      {cv.isDefault && (
                        <span className="badge bg-primary-subtle text-primary border border-primary-subtle">
                          Mặc định 1-Click
                        </span>
                      )}
                    </div>
                    <div className="text-muted small mt-1">
                      📄 {cv.fileName} • {cv.size} • Cập nhật: {cv.updatedAt}
                    </div>
                  </div>
                </div>

                <div className="d-flex align-items-center gap-2">
                  <a
                    href={cv.fileUrl || '/files/cv_sample.pdf'}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                    style={{ borderRadius: '6px' }}
                    title="Xem nội dung CV"
                  >
                    <FaFilePdf size={11} /> Xem CV
                  </a>
                  {!cv.isDefault && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
                      style={{ borderRadius: '6px' }}
                      onClick={() => handleSetDefault(cv.id)}
                    >
                      <FaStar size={11} /> Đặt mặc định
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger"
                    style={{ borderRadius: '6px' }}
                    onClick={() => handleDelete(cv.id, cv.name)}
                    title="Xóa CV này"
                  >
                    <FaTrash size={12} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}

        {resumes.length === 0 && (
          <div className="col-12 text-center py-5 bg-white rounded border">
            <FaFilePdf size={48} className="text-muted mb-3 opacity-50" />
            <h6 className="fw-bold">Kho CV của bạn đang trống</h6>
            <p className="text-muted small">Hãy tải lên bản CV PDF đầu tiên để bắt đầu ứng tuyển công việc nhanh chóng.</p>
          </div>
        )}
      </div>

      <div className="mt-4 p-3 bg-light rounded d-flex align-items-center justify-content-between flex-wrap gap-2">
        <span className="small text-muted">
          💡 Mẹo: Khi ứng tuyển tại trang chi tiết việc làm, hệ thống sẽ tự động điền CV mặc định giúp bạn nộp hồ sơ chỉ trong 3 giây.
        </span>
        <Link to="/jobs" className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1" style={{ borderRadius: '6px' }}>
          <FaBriefcase size={12} /> Khám phá việc làm ngay
        </Link>
      </div>
    </div>
  );
}
