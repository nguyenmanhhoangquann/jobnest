import axiosClient from './axiosClient.js';
import companyApi from './companyApi.js';
import { mockJobs } from '../mock/jobs.js';
import { mockCompanies } from '../mock/companies.js';

const USE_MOCK = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_USE_MOCK) !== 'false';

// Tự động tích hợp toàn bộ việc làm thật của từng công ty vào hệ sinh thái Jobs
const companyJobsPool = [];
mockCompanies.forEach((comp) => {
  if (comp.jobs && Array.isArray(comp.jobs)) {
    comp.jobs.forEach((cj) => {
      companyJobsPool.push({
        id: cj.id,
        title: cj.title,
        salaryText: cj.salaryText || 'Thỏa thuận',
        salaryMin: cj.salaryMin || 0,
        salaryMax: cj.salaryMax || 0,
        location: cj.location || comp.location || 'Hà Nội',
        area: 'ha-noi',
        region: 'Miền Bắc',
        jobType: cj.jobType || 'FULL_TIME',
        experience: cj.experience || '1-2',
        position: 'staff',
        department: cj.department || 'Kỹ thuật & Phát triển phần mềm',
        category: {
          id: 1,
          slug: 'cntt',
          name: 'Công nghệ thông tin',
        },
        company: {
          id: comp.id,
          name: comp.name,
          shortName: comp.shortName || comp.name,
          logoUrl: comp.logo,
          size: comp.size,
          verified: comp.verified || true,
          website: comp.website,
        },
        skills: comp.skills || ['Chuyên môn', 'Làm việc nhóm'],
        isHot: true,
        isUrgent: false,
        isTop: true,
        saved: false,
        timeAgo: '1 ngày trước',
        description: `Vị trí tuyển dụng ${cj.title} tại ${comp.name}. Tham gia vào các dự án trọng điểm, phát triển giải pháp và sản phẩm công nghệ theo chuẩn quốc tế.`,
        requirements: `Có kinh nghiệm thực tế về chuyên môn vị trí ${cj.title}. Khả năng làm việc độc lập và phối hợp nhóm tốt.`,
        benefits: `Mức thu nhập hấp dẫn: ${cj.salaryText || 'Thỏa thuận'}, thưởng tháng lương 13, BHXH và bảo hiểm sức khỏe đầy đủ.`,
        deadline: cj.deadline || '2026-12-31',
      });
    });
  }
});

// Kết hợp mockJobs và companyJobsPool, đảm bảo không trùng ID
const uniqueJobMap = new Map();
[...companyJobsPool, ...mockJobs].forEach((j) => {
  uniqueJobMap.set(String(j.id), j);
});

// Khôi phục các job do Nhà tuyển dụng tự tạo từ localStorage khi F5
const loadCustomJobs = () => {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem('jn_custom_jobs');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

// In-memory mock jobs state for mutations (save/create)
let jobsState = [...loadCustomJobs(), ...Array.from(uniqueJobMap.values())];

const filterMockJobs = (params = {}) => {
  let filtered = [...jobsState];

  // Lọc từ khóa (keyword)
  if (params.keyword && params.keyword.trim()) {
    const kw = params.keyword.trim().toLowerCase();
    filtered = filtered.filter(
      (j) =>
        j.title?.toLowerCase().includes(kw) ||
        j.company?.name?.toLowerCase().includes(kw) ||
        (j.description && j.description.toLowerCase().includes(kw)) ||
        (j.requirements && j.requirements.toLowerCase().includes(kw)) ||
        (j.skills && j.skills.some((s) => s.toLowerCase().includes(kw)))
    );
  }

  // Lọc ngành nghề (category)
  if (params.category && params.category !== 'all' && params.category !== 'Tất cả') {
    const catQ = params.category.toLowerCase();
    filtered = filtered.filter(
      (j) =>
        j.category?.slug?.toLowerCase() === catQ ||
        (j.category?.name && j.category.name.toLowerCase().includes(catQ))
    );
  }

  // Lọc khu vực (area)
  if (params.area && params.area !== 'all' && params.area !== 'Tất cả') {
    const areaQ = params.area.toLowerCase().replace(/-/g, ' ').trim();
    const areaSlug = params.area.toLowerCase().trim();
    const normalize = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase();
    const normQ = normalize(areaQ);

    filtered = filtered.filter((j) => {
      const loc = (j.location || '').toLowerCase();
      const reg = (j.region || '').toLowerCase();
      const ar = (j.area || '').toLowerCase();
      return (
        ar === areaSlug ||
        ar.includes(areaSlug) ||
        loc.includes(areaQ) ||
        reg.includes(areaQ) ||
        normalize(loc).includes(normQ) ||
        normalize(reg).includes(normQ)
      );
    });
  }

  // Lọc kinh nghiệm (experience)
  if (params.experience && params.experience !== 'all') {
    filtered = filtered.filter((j) => j.experience === params.experience);
  }

  // Lọc loại hình (jobType - có thể là mảng cách nhau dấu phẩy)
  if (params.jobType && params.jobType !== 'all') {
    const types = String(params.jobType).split(',');
    filtered = filtered.filter((j) => types.includes(j.jobType));
  }

  // Lọc cấp bậc (position)
  if (params.position && params.position !== 'all') {
    filtered = filtered.filter((j) => j.position === params.position);
  }

  // Lọc mức lương (salary)
  if (params.salary && params.salary !== 'all') {
    if (params.salary === 'under10' || params.salary === 'under-10') {
      filtered = filtered.filter((j) => (j.salaryMax || 0) > 0 && (j.salaryMax || 0) <= 10);
    } else if (params.salary === '10-20') {
      filtered = filtered.filter((j) => (j.salaryMax || 0) >= 10 && (j.salaryMin || 0) <= 20);
    } else if (params.salary === '20-30') {
      filtered = filtered.filter((j) => (j.salaryMax || 0) >= 20 && (j.salaryMin || 0) <= 30);
    } else if (params.salary === 'over30' || params.salary === 'over-30') {
      filtered = filtered.filter((j) => (j.salaryMax || 0) >= 30);
    }
  }

  // Sắp xếp
  if (params.sort === 'salary_desc') {
    filtered.sort((a, b) => (b.salaryMax || 0) - (a.salaryMax || 0));
  } else if (params.sort === 'salary_asc') {
    filtered.sort((a, b) => (a.salaryMin || 0) - (b.salaryMin || 0));
  } else {
    filtered.sort((a, b) => {
      if (b.createdAt && a.createdAt) {
        return new Date(b.createdAt) - new Date(a.createdAt);
      }
      return (b.id || 0) - (a.id || 0);
    });
  }

  // Phân trang kiểu Spring Data
  const pageIndex = params.page ? Math.max(0, Number(params.page) - 1) : 0;
  const pageSize = Number(params.size) || 12;
  const totalElements = filtered.length;
  const totalPages = Math.ceil(totalElements / pageSize) || 1;
  const content = filtered.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize);

  return {
    content,
    number: pageIndex,
    size: pageSize,
    totalElements,
    totalPages,
  };
};

const getCurrentUserId = () => {
  try {
    if (typeof localStorage === 'undefined') return null;
    const token = localStorage.getItem('jn_token');
    if (!token) return null;
    const rawUser = localStorage.getItem('jn_user');
    if (!rawUser) return null;
    const parsed = JSON.parse(rawUser);
    return parsed?.id ? String(parsed.id) : null;
  } catch {
    return null;
  }
};

const savedFullKey = (uid) => `jn_saved_jobs_full_u_${uid}`;
const savedIdsKey = (uid) => `jn_local_saved_jobs_u_${uid}`;

let savedJobsMemCache = { uid: null, list: null, at: 0, inFlight: null };
const SAVED_JOBS_CACHE_TTL_MS = 30000;

const cleanupLegacySeed = () => {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem('jn_local_saved_jobs');
    localStorage.removeItem('jn_saved_jobs_full');
  } catch {}
};
cleanupLegacySeed();

const getSavedJobsList = () => {
  try {
    const uid = getCurrentUserId();
    if (!uid) return [];
    const raw = localStorage.getItem(savedFullKey(uid));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const seen = new Set();
        return parsed.filter((j) => {
          const sid = String(j?.id);
          if (!sid || seen.has(sid)) return false;
          seen.add(sid);
          return true;
        });
      }
    }
    return [];
  } catch {
    return [];
  }
};

const getLocalSavedIds = () => {
  return getSavedJobsList().map((j) => String(j.id));
};

export const jobApi = {
  getLocalSavedIds,
  getSavedJobsList,

  // Lấy danh sách việc làm có lọc và phân trang (Mục 15.5)
  getJobs: async (params = {}) => {
    if (!USE_MOCK) {
      const res = await axiosClient.get('/jobs', { params });
      if (Array.isArray(res)) {
        return {
          content: res,
          totalElements: res.length,
          totalPages: 1,
          number: 0,
          size: res.length,
        };
      }
      if (res && Array.isArray(res.content)) {
        return res;
      }
      return { content: [], totalElements: 0, totalPages: 1, number: 0, size: Number(params.size) || 12 };
    }

    await new Promise((r) => setTimeout(r, 200));
    return filterMockJobs(params);
  },

  // Lấy việc làm ngẫu nhiên cho Trang chủ (Mục 7.8, 15.4)
  getRandomJobs: async (params = {}) => {
    if (USE_MOCK) {
      await new Promise((r) => setTimeout(r, 400));
      let filtered = [...jobsState];

      if (params.type && params.type !== 'ALL') {
        filtered = filtered.filter((j) => j.jobType === params.type);
      }

      if (params.area && params.area !== 'all' && params.area !== 'Tất cả') {
        const areaQ = params.area.toLowerCase().replace(/-/g, ' ').trim();
        const areaSlug = params.area.toLowerCase().trim();
        const normalize = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase();
        const normQ = normalize(areaQ);

        filtered = filtered.filter((j) => {
          const loc = (j.location || '').toLowerCase();
          const reg = (j.region || '').toLowerCase();
          const ar = (j.area || '').toLowerCase();
          return (
            ar === areaSlug ||
            ar.includes(areaSlug) ||
            loc.includes(areaQ) ||
            reg.includes(areaQ) ||
            normalize(loc).includes(normQ) ||
            normalize(reg).includes(normQ)
          );
        });
      }

      // Shuffle random
      filtered.sort(() => 0.5 - Math.random());
      const limit = Number(params.limit) || 9;
      return filtered.slice(0, limit);
    }

    return axiosClient.get('/jobs/random', { params });
  },

  // Tra cứu việc làm tức thì (chỉ dùng mock khi USE_MOCK=true)
  resolveJobImmediately: (id) => {
    if (!id || !USE_MOCK) return null;
    const sId = String(id).trim();
    const numId = Number(id);

    const custom = loadCustomJobs();
    let found = custom.find((j) => String(j.id) === sId);
    if (found) return found;

    found = uniqueJobMap.get(sId);
    if (found) return found;

    found = mockJobs.find((j) => String(j.id) === sId);
    if (found) return found;

    found = companyJobsPool.find((j) => String(j.id) === sId);
    if (found) return found;

    if (Number.isInteger(numId) && numId >= 1 && numId < mockJobs.length) {
      const seedJob = mockJobs[numId];
      if (seedJob) {
        return { ...seedJob, id: numId };
      }
    }

    return null;
  },

  // Chi tiết việc làm (Mục 10)
  getJobDetail: async (id) => {
    const sId = String(id).trim();
    const numId = Number(id);

    if (USE_MOCK) {
      await new Promise((r) => setTimeout(r, 120));
      const local = jobApi.resolveJobImmediately(sId);
      if (local) return local;
      const sample = jobsState[0] || mockJobs[0];
      return { ...sample, id: numId || id };
    }

    const res = await axiosClient.get(`/jobs/${id}`);
    if (res && (res.id || res.title)) return res;
    return null;
  },

  getSalaryStats: async () => {
    const res = await axiosClient.get('/jobs/salary-stats');
    return Array.isArray(res) ? res : [];
  },

  getJobById: async (id) => {
    return jobApi.getJobDetail(id);
  },

  // Đăng tin tuyển dụng (Tích hợp backend thực tế - không nuốt lỗi)
  createJob: async (data) => {
    const backendJob = await axiosClient.post('/jobs', data);
    companyApi.invalidateCache();
    jobsState.unshift(backendJob);
    try {
      const custom = loadCustomJobs();
      localStorage.setItem('jn_custom_jobs', JSON.stringify([backendJob, ...custom]));
    } catch {}
    return backendJob;
  },

  // Sửa tin tuyển dụng (Tích hợp backend thực tế - không nuốt lỗi)
  updateJob: async (id, data) => {
    const backendUpdated = await axiosClient.put(`/jobs/${id}`, data);
    companyApi.invalidateCache();
    jobsState = jobsState.map((j) => (String(j.id) === String(id) ? backendUpdated : j));
    try {
      const custom = loadCustomJobs().map((j) => (String(j.id) === String(id) ? backendUpdated : j));
      localStorage.setItem('jn_custom_jobs', JSON.stringify(custom));
    } catch {}
    return backendUpdated;
  },

  // Gỡ / Xóa tin tuyển dụng (Tích hợp backend thực tế - không nuốt lỗi)
  deleteJob: async (id) => {
    await axiosClient.delete(`/jobs/${id}`);
    companyApi.invalidateCache();
    jobsState = jobsState.filter((j) => String(j.id) !== String(id));
    try {
      const custom = loadCustomJobs().filter((j) => String(j.id) !== String(id));
      localStorage.setItem('jn_custom_jobs', JSON.stringify(custom));
    } catch {}
    return { success: true };
  },

  // Lưu tin tuyển dụng (gắn theo từng tài khoản đang đăng nhập)
  saveJob: async (jobId, jobData) => {
    const uid = getCurrentUserId();
    if (!uid) {
      return { success: false, requiresAuth: true };
    }
    const strId = String(jobId);
    const savedList = getSavedJobsList();
    if (!savedList.some((j) => String(j.id) === strId)) {
      const fullJob =
        jobData ||
        mockJobs.find((j) => String(j.id) === strId) ||
        jobsState.find((j) => String(j.id) === strId) || {
          id: jobId,
          title: `Việc làm #${jobId}`,
          company: { name: 'Doanh nghiệp uy tín' },
          salaryText: 'Thoả thuận',
          location: 'Toàn quốc',
        };
      const updatedList = [{ ...fullJob, saved: true }, ...savedList];
      localStorage.setItem(savedFullKey(uid), JSON.stringify(updatedList));
      localStorage.setItem(savedIdsKey(uid), JSON.stringify(updatedList.map((j) => String(j.id))));
      savedJobsMemCache = { uid, list: updatedList, at: 0, inFlight: null };
    }

    jobsState = jobsState.map((j) =>
      String(j.id) === strId ? { ...j, saved: true } : j
    );
    window.dispatchEvent(new CustomEvent('saved-jobs-updated', { detail: { id: strId, saved: true } }));

    if (!USE_MOCK) {
      try {
        await axiosClient.post(`/saved-jobs/${jobId}`);
      } catch {}
    }
    return { success: true };
  },

  // Bỏ lưu tin tuyển dụng (gắn theo từng tài khoản đang đăng nhập)
  unsaveJob: async (jobId) => {
    const uid = getCurrentUserId();
    if (!uid) {
      return { success: false, requiresAuth: true };
    }
    const strId = String(jobId);
    const savedList = getSavedJobsList();
    const updatedList = savedList.filter((j) => String(j.id) !== strId);
    localStorage.setItem(savedFullKey(uid), JSON.stringify(updatedList));
    localStorage.setItem(savedIdsKey(uid), JSON.stringify(updatedList.map((j) => String(j.id))));
    savedJobsMemCache = { uid, list: updatedList, at: 0, inFlight: null };

    jobsState = jobsState.map((j) =>
      String(j.id) === strId ? { ...j, saved: false } : j
    );
    window.dispatchEvent(new CustomEvent('saved-jobs-updated', { detail: { id: strId, saved: false } }));

    if (!USE_MOCK) {
      try {
        await axiosClient.delete(`/saved-jobs/${jobId}`);
      } catch {}
    }
    return { success: true };
  },

  // Danh sách việc làm đã lưu của ứng viên (in-flight dedup + 30s memory cache theo từng tài khoản)
  getSavedJobs: async (params = {}) => {
    const uid = getCurrentUserId();
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('jn_token') : null;
    if (!uid || !token) {
      savedJobsMemCache = { uid: null, list: null, at: 0, inFlight: null };
      return { content: [], totalElements: 0 };
    }
    if (savedJobsMemCache.uid !== uid) {
      savedJobsMemCache = { uid, list: null, at: 0, inFlight: null };
    }
    const { force, ...apiParams } = params || {};
    const hasCustomParams = Object.keys(apiParams).length > 0;
    if (!USE_MOCK) {
      if (
        !force &&
        !hasCustomParams &&
        Array.isArray(savedJobsMemCache.list) &&
        Date.now() - savedJobsMemCache.at < SAVED_JOBS_CACHE_TTL_MS
      ) {
        return { content: savedJobsMemCache.list, totalElements: savedJobsMemCache.list.length };
      }
      if (!force && !hasCustomParams && savedJobsMemCache.inFlight) {
        return savedJobsMemCache.inFlight;
      }
      const req = axiosClient
        .get('/saved-jobs', { params: { size: 100, ...apiParams } })
        .then((res) => {
          const list = Array.isArray(res) ? res : res?.content || [];
          try {
            localStorage.setItem(savedFullKey(uid), JSON.stringify(list));
            localStorage.setItem(savedIdsKey(uid), JSON.stringify(list.map((j) => String(j.id))));
          } catch {}
          if (!hasCustomParams) {
            savedJobsMemCache = { uid, list, at: Date.now(), inFlight: null };
          }
          return {
            content: list,
            totalElements: res?.totalElements ?? list.length,
          };
        })
        .catch(() => {
          const savedList = getSavedJobsList();
          return { content: savedList, totalElements: savedList.length };
        })
        .finally(() => {
          if (savedJobsMemCache.uid === uid) {
            savedJobsMemCache.inFlight = null;
          }
        });
      if (!hasCustomParams) {
        savedJobsMemCache.inFlight = req;
      }
      return req;
    }
    const savedList = getSavedJobsList();
    return {
      content: savedList,
      totalElements: savedList.length,
    };
  },

  // Tin tuyển dụng của chính NTD (Tích hợp backend thực tế — KHÔNG fallback 5 tin giả khi rỗng)
  getMyJobs: async () => {
    const res = await axiosClient.get('/jobs/mine');
    return Array.isArray(res) ? res : res?.content || [];
  },
};

export default jobApi;
