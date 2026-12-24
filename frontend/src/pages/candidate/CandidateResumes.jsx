import React, { useState, useEffect } from 'react';
import {
  LuFileText,
  LuUpload,
  LuTrash2,
  LuStar,
  LuBriefcase,
  LuExternalLink,
} from 'react-icons/lu';
import { Link } from 'react-router-dom';
import userApi from '../../api/userApi.js';
import { showToast } from '../../components/common/ToastHost.jsx';
import { Spinner } from '../../components/common/Loading.jsx';
import { formatDateTimeVN } from '../../utils/textUtils.js';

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
    if (
      !window.confirm(
        `Chuyển CV "${name}" vào Thùng rác?\n• Nơi lưu: Tài khoản ứng viên → Thùng rác (lưu 30 ngày).\n• Không ảnh hưởng bản sao CV đã nộp trước đó và có thể khôi phục lại.`
      )
    ) {
      return;
    }
    try {
      await userApi.deleteResume(id);
      await loadResumes();
      showToast(
        'success',
        `Đã chuyển CV "${name}" vào Thùng rác cá nhân (lưu 30 ngày, có thể khôi phục).`,
        'Đã chuyển vào Thùng rác',
        6000,
        { label: 'Mở Thùng rác →', to: '/candidate/trash' }
      );
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể xóa CV lúc này.');
    }
  };

  const formatUpdatedDate = (dt) => formatDateTimeVN(dt, 'Hôm nay');

  return (
    <div>
      {/* 1. Indeed-style Page Head with Single Solid Orange CTA */}
      <div className="ind-page-head">
        <div>
          <h1 className="ind-page-title">Kho CV ứng tuyển (1-Click)</h1>
          <p className="ind-panel-sub">
            Lưu trữ trực tiếp trên máy chủ JobNest để đồng bộ trên mọi thiết bị và tự động điền khi ứng tuyển.
          </p>
        </div>

        <label
          className="ind-btn ind-btn-primary"
          style={{ cursor: uploading ? 'wait' : 'pointer', margin: 0 }}
        >
          {uploading ? <Spinner size="sm" /> : <LuUpload size={14} />}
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

      {/* 2. Flat Full-Bleed Table */}
      {loading ? (
        <div className="ind-empty-state">
          <Spinner size="md" />
          <p className="ind-empty-desc mt-3 mb-0">Đang đồng bộ kho CV từ máy chủ...</p>
        </div>
      ) : resumes.length === 0 ? (
        <div className="ind-empty-state">
          <LuFileText size={36} style={{ color: '#a8a29e' }} />
          <h3 className="ind-empty-title">Kho CV của bạn đang trống</h3>
          <p className="ind-empty-desc">
            Hãy tải lên bản CV PDF/DOCX đầu tiên (tối đa 5MB) để lưu đồng bộ trên tài khoản và nộp nhanh chỉ với 1 chạm.
          </p>
        </div>
      ) : (
        <div className="ind-fullbleed-table-wrap">
          <table className="ind-table">
            <thead>
              <tr>
                <th scope="col">Hồ sơ CV</th>
                <th scope="col">Tệp tin</th>
                <th scope="col">Cập nhật</th>
                <th scope="col">Trạng thái</th>
                <th scope="col" className="text-end">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {resumes.map((cv) => (
                <tr key={cv.id}>
                  <td>
                    <div className="d-flex align-items-center gap-2">
                      <LuFileText size={16} style={{ color: '#ea580c', flexShrink: 0 }} />
                      <span className="fw-bold text-dark">{cv.name}</span>
                    </div>
                  </td>
                  <td style={{ color: '#595959', fontSize: '13px' }}>
                    {cv.fileName} · {cv.size || 'PDF'}
                  </td>
                  <td style={{ color: '#595959', fontSize: '13px', whiteSpace: 'nowrap' }}>
                    {formatUpdatedDate(cv.updatedAt)}
                  </td>
                  <td>
                    {cv.isDefault ? (
                      <span className="ind-status-pill">
                        <span className="ind-dot is-green" />
                        <span>Mặc định 1-Click</span>
                      </span>
                    ) : (
                      <span style={{ color: '#767676', fontSize: '12.5px' }}>CV dự phòng</span>
                    )}
                  </td>
                  <td className="text-end">
                    <div className="d-inline-flex align-items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handlePreviewResume(cv)}
                        className="ind-btn ind-btn-outline ind-btn-sm"
                        title="Xem nội dung CV"
                      >
                        <span>Xem CV</span>
                        <LuExternalLink size={12} />
                      </button>
                      {!cv.isDefault && (
                        <button
                          type="button"
                          className="ind-btn ind-btn-outline ind-btn-sm"
                          onClick={() => handleSetDefault(cv.id)}
                        >
                          <LuStar size={12} />
                          <span>Đặt mặc định</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="ind-btn ind-btn-danger-outline ind-btn-sm"
                        onClick={() => handleDelete(cv.id, cv.name)}
                        title="Xóa CV này"
                      >
                        <LuTrash2 size={12} />
                        <span>Xóa</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Subtle footer helper link */}
      <div
        className="d-flex align-items-center justify-content-between flex-wrap gap-2 mt-4 pt-3"
        style={{ borderTop: '1px solid #efeeec' }}
      >
        <span style={{ fontSize: '12.5px', color: '#767676' }}>
          Khi ứng tuyển tại trang chi tiết việc làm, hệ thống tự động chọn CV mặc định trong kho hồ sơ của bạn.
        </span>
        <Link to="/jobs" className="ind-action-link">
          <LuBriefcase size={14} />
          <span>Khám phá việc làm ngay</span>
        </Link>
      </div>
    </div>
  );
}
