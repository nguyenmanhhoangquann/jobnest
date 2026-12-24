import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  LuTrash2,
  LuRotateCcw,
  LuSearch,
  LuHistory,
  LuTriangleAlert,
  LuClock,
} from 'react-icons/lu';
import trashApi from '../api/trashApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { showToast } from '../components/common/ToastHost.jsx';
import { Spinner } from '../components/common/Loading.jsx';
import { formatDateTimeVN } from '../utils/textUtils.js';

const TYPE_META = {
  JOB: { label: 'Tin tuyển dụng', dot: 'is-orange' },
  APPLICATION: { label: 'Hồ sơ ứng tuyển', dot: 'is-amber' },
  RESUME: { label: 'CV cá nhân', dot: 'is-green' },
  COMPANY: { label: 'Doanh nghiệp', dot: 'is-red' },
  USER: { label: 'Tài khoản', dot: 'is-gray' },
  REPORT: { label: 'Báo cáo vi phạm', dot: 'is-red' },
};

const ACTION_LABELS = {
  SOFT_DELETE: 'Chuyển vào thùng rác',
  RESTORE: 'Khôi phục',
  PERMANENT_DELETE: 'Xóa vĩnh viễn',
  AUTO_PURGE: 'Tự động dọn (30 ngày)',
  CANCEL_INTERVIEW: 'Hủy lịch phỏng vấn',
  DEACTIVATE_INTERVIEWER: 'Vô hiệu hóa Interviewer',
};

export default function TrashPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const isEmployer = user?.role === 'EMPLOYER';

  const [viewTab, setViewTab] = useState('TRASH'); // TRASH | AUDIT
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [keyword, setKeyword] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({});
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);

  const [selectedKeys, setSelectedKeys] = useState([]);
  const [confirmModal, setConfirmModal] = useState({
    show: false,
    mode: 'SINGLE', // SINGLE | BULK
    item: null,
    reason: '',
    submitting: false,
  });

  const itemKey = (it) => `${it.type}:${it.id}`;

  const fetchTrash = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (typeFilter && typeFilter !== 'ALL') params.type = typeFilter;
      if (keyword.trim()) params.keyword = keyword.trim();
      if (fromDate) params.fromDate = fromDate;
      if (toDate) params.toDate = toDate;
      const res = await trashApi.listTrash(params);
      setItems(res?.items || []);
      setCounts(res?.counts || {});
      setSelectedKeys([]);
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể tải dữ liệu thùng rác.');
    } finally {
      setLoading(false);
    }
  }, [typeFilter, keyword, fromDate, toDate]);

  const fetchAuditLogs = useCallback(async () => {
    if (!isAdmin && !isEmployer) return;
    setAuditLoading(true);
    try {
      const list = await trashApi.getAuditLogs();
      setAuditLogs(Array.isArray(list) ? list : []);
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể tải nhật ký kiểm toán.');
    } finally {
      setAuditLoading(false);
    }
  }, [isAdmin, isEmployer]);

  useEffect(() => {
    if (viewTab === 'TRASH') {
      fetchTrash();
    } else {
      fetchAuditLogs();
    }
  }, [viewTab, fetchTrash, fetchAuditLogs]);

  const availableTypeTabs = useMemo(() => {
    const tabs = [{ key: 'ALL', label: 'Tất cả', count: counts.ALL ?? 0 }];
    if (isAdmin) {
      tabs.push({ key: 'JOB', label: 'Tin tuyển dụng', count: counts.JOB ?? 0 });
      tabs.push({ key: 'COMPANY', label: 'Doanh nghiệp', count: counts.COMPANY ?? 0 });
      tabs.push({ key: 'USER', label: 'Tài khoản', count: counts.USER ?? 0 });
      tabs.push({ key: 'REPORT', label: 'Báo cáo', count: counts.REPORT ?? 0 });
    } else if (isEmployer) {
      tabs.push({ key: 'JOB', label: 'Tin tuyển dụng', count: counts.JOB ?? 0 });
      tabs.push({ key: 'APPLICATION', label: 'Hồ sơ ứng tuyển', count: counts.APPLICATION ?? 0 });
    } else {
      tabs.push({ key: 'RESUME', label: 'CV cá nhân', count: counts.RESUME ?? 0 });
      tabs.push({ key: 'APPLICATION', label: 'Đơn đã rút', count: counts.APPLICATION ?? 0 });
    }
    return tabs;
  }, [isAdmin, isEmployer, counts]);

  const toggleSelect = (it) => {
    const k = itemKey(it);
    setSelectedKeys((prev) => (prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]));
  };

  const toggleSelectAll = () => {
    if (selectedKeys.length === items.length) {
      setSelectedKeys([]);
    } else {
      setSelectedKeys(items.map(itemKey));
    }
  };

  const handleRestore = async (it) => {
    if (!window.confirm(`Khôi phục "${it.title}" về danh sách hoạt động?`)) return;
    try {
      const res = await trashApi.restoreItem(it.type, it.id);
      if ((res?.warnings || []).length > 0) {
        showToast('info', res.message);
      } else {
        showToast('success', res?.message || 'Khôi phục thành công!');
      }
      fetchTrash();
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể khôi phục mục này.');
    }
  };

  const handleConfirmPermanentDelete = async (e) => {
    e.preventDefault();
    setConfirmModal((m) => ({ ...m, submitting: true }));
    try {
      if (confirmModal.mode === 'SINGLE' && confirmModal.item) {
        const res = await trashApi.permanentDelete(
          confirmModal.item.type,
          confirmModal.item.id,
          confirmModal.reason.trim()
        );
        showToast('success', res?.message || 'Đã xóa vĩnh viễn dữ liệu!');
      } else {
        const payloadItems = selectedKeys.map((k) => {
          const [type, idStr] = k.split(':');
          return { type, id: Number(idStr) };
        });
        const res = await trashApi.bulkPermanentDelete(payloadItems, confirmModal.reason.trim());
        showToast(res?.blockedCount > 0 ? 'info' : 'success', res?.message || 'Đã xử lý xóa hàng loạt.');
      }
      setConfirmModal({ show: false, mode: 'SINGLE', item: null, reason: '', submitting: false });
      fetchTrash();
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể xóa vĩnh viễn (có thể còn dữ liệu kiểm toán liên kết).');
      setConfirmModal((m) => ({ ...m, submitting: false }));
    }
  };

  return (
    <div className="trash-page">
      {/* 1. Clean Indeed-style Page Head */}
      <div className="ind-page-head">
        <div>
          <h1 className="ind-page-title">Thùng rác &amp; quản lý xóa dữ liệu</h1>
          <div className="small text-muted mt-1">
            Dữ liệu đã xóa được lưu giữ an toàn <strong>30 ngày</strong> trước khi tự động dọn (bỏ qua mục còn gắn lịch sử phỏng vấn / kiểm toán).
          </div>
        </div>
        <div className="d-flex align-items-center gap-2">
          {(isAdmin || isEmployer) && (
            <button
              type="button"
              className={`ind-btn ${viewTab === 'AUDIT' ? 'ind-btn-dark' : 'ind-btn-outline'}`}
              onClick={() => setViewTab(viewTab === 'AUDIT' ? 'TRASH' : 'AUDIT')}
            >
              <LuHistory size={14} />
              <span>{viewTab === 'AUDIT' ? 'Quay lại Thùng rác' : 'Nhật ký kiểm toán'}</span>
            </button>
          )}
          {viewTab === 'TRASH' && selectedKeys.length > 0 && (
            <button
              type="button"
              className="ind-btn ind-btn-primary"
              style={{ background: '#b91c1c', borderColor: '#b91c1c' }}
              onClick={() =>
                setConfirmModal({
                  show: true,
                  mode: 'BULK',
                  item: null,
                  reason: '',
                  submitting: false,
                })
              }
            >
              <LuTrash2 size={14} />
              <span>Xóa vĩnh viễn ({selectedKeys.length})</span>
            </button>
          )}
        </div>
      </div>

      {viewTab === 'TRASH' ? (
        <>
          {/* 2. Underline Type Tabs with Inline Counts */}
          <div className="ind-status-tabs">
            {availableTypeTabs.map((tab, idx) => (
              <React.Fragment key={tab.key}>
                {idx === 1 && <span className="ind-status-sep" aria-hidden="true" />}
                <button
                  type="button"
                  className={`ind-status-tab ${typeFilter === tab.key ? 'active' : ''}`}
                  onClick={() => setTypeFilter(tab.key)}
                >
                  <span>{tab.label}</span>
                  <span>· {tab.count}</span>
                </button>
              </React.Fragment>
            ))}
          </div>

          {/* 3. Filter Pill Bar */}
          <div className="ind-filter-bar">
            <div className="ind-filter-group">
              <div className="ind-search-pill" style={{ minWidth: 260 }}>
                <LuSearch size={14} className="text-muted flex-shrink-0" />
                <input
                  type="text"
                  placeholder="Tìm theo tên, người xóa, lý do..."
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                />
              </div>
              <input
                type="date"
                className="ind-pill-select"
                style={{ paddingRight: 10 }}
                title="Xóa từ ngày"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
              />
              <input
                type="date"
                className="ind-pill-select"
                style={{ paddingRight: 10 }}
                title="Xóa đến ngày"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
              />
              {(keyword || fromDate || toDate || typeFilter !== 'ALL') && (
                <button
                  type="button"
                  className="ind-action-link"
                  style={{ fontSize: 13 }}
                  onClick={() => {
                    setKeyword('');
                    setFromDate('');
                    setToDate('');
                    setTypeFilter('ALL');
                  }}
                >
                  Xóa lọc
                </button>
              )}
            </div>
            <span className="small text-muted">
              Hiển thị <strong className="text-dark">{items.length}</strong> mục trong thùng rác
            </span>
          </div>

          {/* 4. Hairline Table */}
          {loading ? (
            <div className="ind-empty-state">
              <Spinner size="lg" className="mb-3" />
              <p className="ind-empty-desc mb-0">Đang tải thùng rác...</p>
            </div>
          ) : items.length === 0 ? (
            <div className="ind-empty-state">
              <LuTrash2 size={38} className="text-muted opacity-50 mb-2" />
              <div className="ind-empty-title">Thùng rác đang trống</div>
              <p className="ind-empty-desc">
                Các dữ liệu bị xóa mềm (tin tuyển dụng, hồ sơ, CV...) sẽ xuất hiện tại đây và có thể khôi phục trong 30 ngày.
              </p>
            </div>
          ) : (
            <div className="ind-fullbleed-table-wrap">
              <table className="ind-table">
                <thead>
                  <tr>
                    <th style={{ width: 38 }}>
                      <input
                        type="checkbox"
                        className="form-check-input m-0"
                        checked={items.length > 0 && selectedKeys.length === items.length}
                        onChange={toggleSelectAll}
                      />
                    </th>
                    <th>Đối tượng &amp; Tên</th>
                    <th>Loại</th>
                    <th>Người xóa / Thời điểm</th>
                    <th>Lý do</th>
                    <th>Tự động dọn</th>
                    <th className="text-end">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it) => {
                    const meta = TYPE_META[it.type] || { label: it.type, dot: 'is-gray' };
                    const checked = selectedKeys.includes(itemKey(it));
                    return (
                      <tr key={itemKey(it)}>
                        <td>
                          <input
                            type="checkbox"
                            className="form-check-input m-0"
                            checked={checked}
                            onChange={() => toggleSelect(it)}
                          />
                        </td>
                        <td>
                          <div className="fw-semibold text-dark">{it.title}</div>
                          {it.subtitle && (
                            <div className="small text-muted">
                              #{it.id} · {it.subtitle}
                            </div>
                          )}
                        </td>
                        <td className="text-nowrap">
                          <span className="ind-status-pill">
                            <span className={`ind-dot ${meta.dot}`} />
                            <span>{meta.label}</span>
                          </span>
                        </td>
                        <td className="small text-nowrap">
                          <div className="fw-medium text-dark">{it.deletedByName}</div>
                          <div className="text-muted">{formatDateTimeVN(it.deletedAt)}</div>
                        </td>
                        <td className="small text-muted" style={{ maxWidth: 200 }}>
                          {it.deletedReason || '—'}
                        </td>
                        <td className="small text-nowrap">
                          <span className="d-inline-flex align-items-center gap-1 text-muted">
                            <LuClock size={12} />
                            Còn <strong className="text-dark">{it.daysUntilPurge}</strong> ngày
                          </span>
                        </td>
                        <td className="text-end text-nowrap">
                          <div className="d-inline-flex gap-1">
                            <button
                              type="button"
                              className="ind-btn ind-btn-outline"
                              style={{ height: 32, padding: '0 10px', fontSize: 12.5, color: '#15803d', borderColor: '#bbf7d0' }}
                              onClick={() => handleRestore(it)}
                            >
                              <LuRotateCcw size={13} /> Khôi phục
                            </button>
                            <button
                              type="button"
                              className="ind-btn ind-btn-outline text-danger"
                              style={{ height: 32, padding: '0 10px', fontSize: 12.5 }}
                              onClick={() =>
                                setConfirmModal({
                                  show: true,
                                  mode: 'SINGLE',
                                  item: it,
                                  reason: '',
                                  submitting: false,
                                })
                              }
                            >
                              <LuTrash2 size={13} /> Xóa vĩnh viễn
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        /* AUDIT LOG VIEW */
        <div className="ind-fullbleed-table-wrap">
          {auditLoading ? (
            <div className="ind-empty-state">
              <Spinner size="lg" className="mb-3" />
              <p className="ind-empty-desc mb-0">Đang tải nhật ký kiểm toán...</p>
            </div>
          ) : auditLogs.length === 0 ? (
            <div className="ind-empty-state">
              <LuHistory size={38} className="text-muted opacity-50 mb-2" />
              <div className="ind-empty-title">Chưa có nhật ký thao tác xóa / khôi phục</div>
              <p className="ind-empty-desc">
                Mọi thao tác xóa mềm, khôi phục và xóa vĩnh viễn đều được ghi lại không thể chỉnh sửa tại đây.
              </p>
            </div>
          ) : (
            <table className="ind-table">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Hành động</th>
                  <th>Đối tượng</th>
                  <th>Người thực hiện</th>
                  <th>Lý do / Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="small text-muted text-nowrap">{formatDateTimeVN(log.createdAt)}</td>
                    <td className="small fw-semibold text-dark text-nowrap">
                      {ACTION_LABELS[log.action] || log.action}
                    </td>
                    <td className="small">
                      <span className="fw-semibold">{log.entityType} #{log.entityId}</span>
                      {log.entityTitle && <div className="text-muted">{log.entityTitle}</div>}
                    </td>
                    <td className="small">
                      <div className="fw-medium">{log.actorName}</div>
                      <div className="text-muted" style={{ fontSize: 11.5 }}>{log.actorRole}</div>
                    </td>
                    <td className="small text-muted">
                      {log.reason && <div className="text-dark">Lý do: {log.reason}</div>}
                      {log.details && <div>{log.details}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* MODAL XÁC NHẬN XÓA VĨNH VIỄN */}
      {confirmModal.show && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ background: 'rgba(15, 23, 42, 0.55)' }}
          onClick={() => !confirmModal.submitting && setConfirmModal({ ...confirmModal, show: false })}
        >
          <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content border-0 shadow" style={{ borderRadius: 10 }}>
              <div className="modal-header border-bottom py-3">
                <h5 className="modal-title fw-bold mb-0 d-flex align-items-center gap-2 text-danger" style={{ fontSize: 16 }}>
                  <LuTriangleAlert size={18} />
                  Xác nhận xóa vĩnh viễn
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => !confirmModal.submitting && setConfirmModal({ ...confirmModal, show: false })}
                />
              </div>
              <form onSubmit={handleConfirmPermanentDelete}>
                <div className="modal-body small">
                  {confirmModal.mode === 'SINGLE' && confirmModal.item ? (
                    <p className="mb-3">
                      Bạn chắc chắn muốn xóa vĩnh viễn{' '}
                      <strong>{TYPE_META[confirmModal.item.type]?.label || confirmModal.item.type}</strong>:{' '}
                      <strong>"{confirmModal.item.title}"</strong>? Hành động này{' '}
                      <strong className="text-danger">không thể hoàn tác</strong>.
                    </p>
                  ) : (
                    <p className="mb-3">
                      Bạn chắc chắn muốn xóa vĩnh viễn <strong>{selectedKeys.length}</strong> mục đã chọn?
                      Hệ thống sẽ tự động chặn các mục đang còn lịch sử phỏng vấn / đánh giá cần bảo toàn kiểm toán.
                    </p>
                  )}
                  <label className="form-label fw-semibold mb-1">Lý do xóa vĩnh viễn (ghi vào Audit Log)</label>
                  <textarea
                    className="form-control form-control-sm"
                    rows={2}
                    placeholder="VD: Dữ liệu trùng lặp, hết thời hạn lưu trữ..."
                    value={confirmModal.reason}
                    onChange={(e) => setConfirmModal({ ...confirmModal, reason: e.target.value })}
                  />
                </div>
                <div className="modal-footer border-top py-2">
                  <button
                    type="button"
                    className="ind-btn ind-btn-outline"
                    onClick={() => setConfirmModal({ ...confirmModal, show: false })}
                    disabled={confirmModal.submitting}
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="ind-btn ind-btn-primary"
                    style={{ background: '#b91c1c', borderColor: '#b91c1c' }}
                    disabled={confirmModal.submitting}
                  >
                    {confirmModal.submitting ? 'Đang xóa...' : 'Xác nhận xóa vĩnh viễn'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
