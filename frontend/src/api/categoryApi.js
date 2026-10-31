import axiosClient from './axiosClient.js';
import { mockCategories } from '../mock/categories.js';

const USE_MOCK = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_USE_MOCK) !== 'false';

export const categoryApi = {
  getCategories: async ({ top } = {}) => {
    if (!USE_MOCK) {
      try {
        const res = await axiosClient.get('/categories', { params: { top } });
        if (Array.isArray(res) && res.length > 0) return res;
      } catch {}
    }
    if (top) {
      return mockCategories.slice(0, Number(top));
    }
    return mockCategories;
  },
};

export default categoryApi;
