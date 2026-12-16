import React, { useState, useEffect } from 'react';
import { FaFilePdf, FaUpload, FaTrash, FaStar, FaBriefcase } from 'react-icons/fa';
import { Link } from 'react-router-dom';
import userApi from '../../api/userApi.js';
import { showToast } from '../../components/common/ToastHost.jsx';
import { Spinner } from '../../components/common/Loading.jsx';

export default function CandidateResumes() {
  const [resumes, setResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const loadResumes = async () => {
    setLoading(true);
    try {
      const list = await userApi.getResumes();
      setResumes(list);
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể tải danh sách CV từ máy chủ.');
      setResumes([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadResumes();
  }, []);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.name.match(/\.(pdf|doc|docx)$/i)) {
      showToast('error', 'Chỉ chấp nhận tệp định dạng PDF hoặc DOC/DOCX.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showToast('error', 'File CV không được vượt quá 5MB.');
      return;
    }

    setUploading(true);
    try {
      const created = await userApi.uploadResume(file);
      setResumes((prev) => [created, ...prev]);
      showToast('success', `Đã lưu CV "${file.name}" lên máy chủ thành công!`);
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Không thể tải lên file CV.';
      showToast('error', msg);
    } finally {
      setUploading(false);
    }
  };

  const handlePreviewResume = async (cv) => {
    try {
      const blob = await userApi.fetchResumeBlob(cv.fileUrl);
      const blobUrl = URL.createObjectURL(blob);
      window.open(blobUrl, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    } catch (err) {
      showToast('error', err?.message || 'Không thể mở tệp CV này.');
    }
  };

  const handleSetDefault = async (id) => {
    try {
      await userApi.setDefaultResume(id);
      setResumes((prev) =>
        prev.map((cv) => ({
          ...cv,
          isDefault: cv.id === id,
        }))
      );
      showToast('success', 'Đã đặt làm CV mặc định khi ứng tuyển 1-Click.');
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể cập nhật CV mặc định.');
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa "${name}" khỏi hệ thống?`)) return;
    try {
      await userApi.deleteResume(id);
      await loadResumes();
      showToast('success', 'Đã gỡ CV khỏi kho hồ sơ.');
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể xóa CV lúc này.');
    }
  };

  const formatUpdatedDate = (dt) => {
    if (!dt) return 'Hôm nay';
    const d = new Date(dt);
    return Number.isNaN(d.getTime()) ? String(dt) : d.toLocaleDateString('vi-VN');
  };

  return (
    <div className="container py-4" style={{ maxWidth: '960px' }}>
      <div className="d-flex align-items-center justify-content-between mb-4 flex-wrap gap-2">
        <div>
          <h4 className="fw-bold mb-1 d-flex align-items-center gap-2 text-dark">
            <FaFilePdf className="text-danger" /> Quản lý Kho CV Ứng Tuyển
          </h4>
          <p className="text-muted small mb-0">
            Lưu trữ trực tiếp trên máy chủ JobNest để đồng bộ trên mọi thiết bị và ứng tuyển nhanh 1-Click.
          </p>
        </div>
        <label
          className="btn text-white d-inline-flex align-items-center gap-2 fw-semibold"
          style={{ borderRadius: '8px', cursor: uploading ? 'wait' : 'pointer', background: '#ea580c', borderColor: '#ea580c' }}
        >
          {uploading ? <Spinner size="sm" /> : <FaUpload />}
          <span>{uploading ? 'Đang tải lên...' : 'Tải lên CV mới'}</span>
          <input
            type="file"
            accept=".pdf,.doc,.docx"
            hidden
            disabled={uploading}
            onChange={handleFileUpload}
          />
        </label>
      </div>

      {loading ? (
        <div className="text-center py-5 bg-white rounded border">
          <Spinner size="md" />
          <p className="text-muted small mt-2 mb-0">Đang đồng bộ kho CV từ máy chủ...</p>
        </div>
      ) : (
        <div className="row g-3">
          {resumes.map((cv) => (
            <div key={cv.id} className="col-12">
              <div
                className={`card border ${cv.isDefault ? 'border-warning' : 'border-light'} shadow-sm`}
                style={{ borderRadius: '10px' }}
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
                      <div className="d-flex align-items-center gap-2 flex-wrap">
                        <strong className="text-dark fs-6">{cv.name}</strong>
                        {cv.isDefault && (
                          <span className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle">
                            Mặc định 1-Click
                          </span>
                        )}
                      </div>
                      <div className="text-muted small mt-1">
                        {cv.fileName} • {cv.size || 'PDF'} • Cập nhật: {formatUpdatedDate(cv.updatedAt)}
                      </div>
                    </div>
                  </div>

                  <div className="d-flex align-items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handlePreviewResume(cv)}
                      className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                      style={{ borderRadius: '6px' }}
                      title="Xem nội dung CV"
                    >
                      <FaFilePdf size={11} /> Xem CV
                    </button>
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
              <p className="text-muted small mb-0">
                Hãy tải lên bản CV PDF/DOCX đầu tiên để lưu đồng bộ trên tài khoản và nộp nhanh chỉ với 1 chạm.
              </p>
            </div>
          )}
        </div>
      )}

      <div className="mt-4 p-3 bg-light rounded d-flex align-items-center justify-content-between flex-wrap gap-2">
        <span className="small text-muted">
          Khi ứng tuyển tại trang chi tiết việc làm, hệ thống sẽ tự động lấy CV mặc định từ kho hồ sơ của bạn.
        </span>
        <Link to="/jobs" className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1" style={{ borderRadius: '6px' }}>
          <FaBriefcase size={12} /> Khám phá việc làm ngay
        </Link>
      </div>
    </div>
  );
}
