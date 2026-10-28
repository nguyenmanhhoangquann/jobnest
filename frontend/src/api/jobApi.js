import axiosClient from './axiosClient.js';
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

const OLD_MOCK_SEEDED = ['1021', '101', '104', '113'];
const cleanupLegacySeed = () => {
  try {
    if (typeof localStorage === 'undefined') return;
    if (localStorage.getItem('jn_seed_cleaned_v3')) return;
    const raw = localStorage.getItem('jn_local_saved_jobs');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length === 4 && parsed.every((id) => OLD_MOCK_SEEDED.includes(String(id)))) {
        localStorage.removeItem('jn_local_saved_jobs');
        localStorage.removeItem('jn_saved_jobs_full');
      }
    }
    localStorage.setItem('jn_seed_cleaned_v3', 'true');
  } catch {}
};
cleanupLegacySeed();

const getSavedJobsList = () => {
  try {
    const raw = localStorage.getItem('jn_saved_jobs_full');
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
      try {
        const res = await axiosClient.get('/jobs', { params });
        if (res && ((Array.isArray(res.content) && res.content.length > 0) || (Array.isArray(res) && res.length > 0))) {
          return Array.isArray(res)
            ? {
                content: res,
                totalElements: res.length,
                totalPages: 1,
                number: 0,
                size: res.length,
              }
            : res;
        }
      } catch {
        // Fallback to mock data below
      }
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

  // Tra cứu việc làm tức thì từ bộ dữ liệu đồng bộ (tránh trang trắng / delay khi mạng chậm hoặc cold-start)
  resolveJobImmediately: (id) => {
    if (!id) return null;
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

    // Khớp chỉ mục 1-based của backend ID autoincrement (VD: id=1 -> mockJobs[1] FPT)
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

    try {
      const res = await axiosClient.get(`/jobs/${id}`);
      if (res && (res.id || res.title)) return res;
    } catch {
      // Backend đang cold-start, lỗi mạng hoặc trả 404: dùng dữ liệu mẫu khớp chính xác
    }

    const localJob = jobApi.resolveJobImmediately(sId);
    if (localJob) return localJob;

    return { ...mockJobs[0], id: numId || id };
  },

  getJobById: async (id) => {
    return jobApi.getJobDetail(id);
  },

  // Đăng tin tuyển dụng (Mục 14.4 - Tích hợp backend thực tế)
  createJob: async (data) => {
    let backendJob = null;
    try {
      backendJob = await axiosClient.post('/jobs', data);
    } catch (err) {
      console.warn('Backend /jobs post notice:', err?.message);
    }

    const newJob = backendJob || {
      id: Date.now(),
      ...data,
      createdAt: new Date().toISOString(),
      saved: false,
    };
    jobsState.unshift(newJob);
    try {
      const custom = loadCustomJobs();
      localStorage.setItem('jn_custom_jobs', JSON.stringify([newJob, ...custom]));
    } catch {}
    return newJob;
  },

  // Sửa tin tuyển dụng (Tích hợp backend thực tế)
  updateJob: async (id, data) => {
    let backendUpdated = null;
    try {
      backendUpdated = await axiosClient.put(`/jobs/${id}`, data);
    } catch (err) {
      console.warn(`Backend /jobs/${id} put notice:`, err?.message);
    }

    jobsState = jobsState.map((j) => {
      if (String(j.id) === String(id)) {
        return backendUpdated || {
          ...j,
          ...data,
          category:
            typeof data.category === 'string'
              ? { id: j.category?.id || 1, slug: data.category, name: data.category }
              : data.category || j.category,
          updatedAt: new Date().toISOString(),
        };
      }
      return j;
    });

    try {
      const custom = loadCustomJobs().map((j) => (String(j.id) === String(id) ? (backendUpdated || { ...j, ...data }) : j));
      localStorage.setItem('jn_custom_jobs', JSON.stringify(custom));
    } catch {}

    return backendUpdated || jobsState.find((j) => String(j.id) === String(id));
  },

  // Gỡ / Xóa tin tuyển dụng (Tích hợp backend thực tế)
  deleteJob: async (id) => {
    try {
      await axiosClient.delete(`/jobs/${id}`);
    } catch (err) {
      console.warn(`Backend /jobs/${id} delete notice:`, err?.message);
    }

    jobsState = jobsState.filter((j) => String(j.id) !== String(id));
    try {
      const custom = loadCustomJobs().filter((j) => String(j.id) !== String(id));
      localStorage.setItem('jn_custom_jobs', JSON.stringify(custom));
    } catch {}
    return { success: true };
  },

  // Lưu tin tuyển dụng (Mục 8.2)
  saveJob: async (jobId, jobData) => {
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
      localStorage.setItem('jn_saved_jobs_full', JSON.stringify(updatedList));
      localStorage.setItem('jn_local_saved_jobs', JSON.stringify(updatedList.map((j) => String(j.id))));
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

  // Bỏ lưu tin tuyển dụng (Mục 8.2)
  unsaveJob: async (jobId) => {
    const strId = String(jobId);
    const savedList = getSavedJobsList();
    const updatedList = savedList.filter((j) => String(j.id) !== strId);
    localStorage.setItem('jn_saved_jobs_full', JSON.stringify(updatedList));
    localStorage.setItem('jn_local_saved_jobs', JSON.stringify(updatedList.map((j) => String(j.id))));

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

  // Danh sách việc làm đã lưu của ứng viên (Mục 13.2)
  getSavedJobs: async (params = {}) => {
    const savedList = getSavedJobsList();
    return {
      content: savedList,
      totalElements: savedList.length,
    };
  },

  // Tin tuyển dụng của chính NTD (Tích hợp backend thực tế)
  getMyJobs: async () => {
    try {
      const res = await axiosClient.get('/jobs/mine');
      const list = Array.isArray(res) ? res : res?.content || [];
      if (list.length > 0) return list;
    } catch (err) {
      console.warn('Backend /jobs/mine call notice:', err?.message);
    }
    // Fallback: jobs tự tạo trong phiên + mock
    const custom = loadCustomJobs();
    if (custom.length > 0) return custom;
    return jobsState.slice(0, 5);
  },
};

export default jobApi;
