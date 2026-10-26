import React, { useState, useMemo, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  FaSearch,
  FaBuilding,
  FaMapMarkerAlt,
  FaBriefcase,
  FaCheckCircle,
  FaUsers,
  FaGlobe,
  FaArrowLeft,
  FaCalendarAlt,
  FaMoneyBillWave,
  FaArrowRight,
  FaShareAlt,
  FaBookmark,
  FaRegBookmark,
  FaHeartbeat,
  FaGraduationCap,
  FaUmbrellaBeach,
  FaLightbulb,
  FaHandshake,
  FaAward,
  FaFire,
  FaBolt,
  FaUserFriends,
  FaCheck,
  FaChevronRight,
  FaTimes,
  FaChevronDown,
  FaChevronUp,
  FaNewspaper,
  FaQuestionCircle,
  FaHandsHelping,
  FaPlay,
  FaImage,
  FaChevronLeft,
} from 'react-icons/fa';
import mockCompanies from '../mock/companies.js';
import { mockBlogs } from '../mock/blogs.js';
import companyApi from '../api/companyApi.js';
import JobCard from '../components/job/JobCard.jsx';
import { showToast } from '../components/common/ToastHost.jsx';
import Pagination from '../components/common/Pagination.jsx';

const COMPANY_EXTRAS_MAP = {
  toshiba: {
    tagline: 'Tiên phong phát triển hệ thống phần mềm nhúng và giải pháp công nghệ cao chuẩn Nhật Bản.',
    founded: 2007,
    offices: 'Keangnam Hanoi Landmark Tower',
    officesCount: '2+',
    activeUsers: '10M+',
    funding: '100% Vốn Tập đoàn Toshiba (Nhật Bản)',
    ownership: 'Doanh nghiệp FDI',
    hq: 'Nam Từ Liêm, Hà Nội',
    size: '500 - 1.000 nhân sự',
    industry: 'IT - Phần mềm / Hệ thống nhúng',
    website: 'https://toshiba.com.vn',
  },
  viettel: {
    tagline: 'Tập đoàn công nghệ - viễn thông lớn nhất Việt Nam, hoạt động đa quốc gia trên 11 thị trường.',
    founded: 1989,
    offices: 'Hoạt động tại 11 Quốc gia',
    officesCount: '11+',
    activeUsers: '80M+',
    funding: 'Tập đoàn Quốc gia',
    ownership: 'Viễn thông & Công nghệ',
    hq: 'Cầu Giấy, Hà Nội',
    size: '50.000+ nhân sự',
    industry: 'Viễn thông / Công nghệ cao',
    website: 'https://viettel.com.vn',
  },
  fpt: {
    tagline: 'Tiên phong chuyển đổi số và kiến tạo tương lai bền vững cùng công nghệ AI.',
    founded: 1988,
    offices: '30+ Văn phòng toàn cầu',
    officesCount: '30+',
    activeUsers: '50M+',
    funding: 'Niêm yết HOSE (FPT)',
    ownership: 'Tập đoàn Công nghệ',
    hq: 'Cầu Giấy, Hà Nội',
    size: '10.000+ nhân sự',
    industry: 'IT - Phần mềm / Viễn thông',
    website: 'https://fpt.com.vn',
  },
  mb: {
    tagline: 'Ngân hàng số thông minh với hệ sinh thái tài chính toàn diện phục vụ hàng triệu khách hàng.',
    founded: 1994,
    offices: '300+ Chi nhánh toàn quốc',
    officesCount: '300+',
    activeUsers: '28M+',
    funding: 'Niêm yết HOSE (MBB)',
    ownership: 'Ngân hàng Thương mại',
    hq: 'Ba Đình, Hà Nội',
    size: '15.000+ nhân sự',
    industry: 'Ngân hàng / Tài chính',
    website: 'https://mbbank.com.vn',
  },
  'quân đội': {
    tagline: 'Ngân hàng số thông minh với hệ sinh thái tài chính toàn diện phục vụ hàng triệu khách hàng.',
    founded: 1994,
    offices: '300+ Chi nhánh toàn quốc',
    officesCount: '300+',
    activeUsers: '28M+',
    funding: 'Niêm yết HOSE (MBB)',
    ownership: 'Ngân hàng Thương mại',
    hq: 'Ba Đình, Hà Nội',
    size: '15.000+ nhân sự',
    industry: 'Ngân hàng / Tài chính',
    website: 'https://mbbank.com.vn',
  },
  vinamilk: {
    tagline: 'Thương hiệu sữa quốc gia với chuỗi cung ứng bền vững chuẩn quốc tế và cam kết Net Zero.',
    founded: 1976,
    offices: '15 Trang trại & 13 Nhà máy',
    officesCount: '28+',
    activeUsers: '45M+',
    funding: 'Niêm yết HOSE (VNM)',
    ownership: 'Tập đoàn Tiêu dùng',
    hq: 'Quận 7, TP.HCM',
    size: '10.000+ nhân sự',
    industry: 'Hàng tiêu dùng nhanh (FMCG)',
    website: 'https://vinamilk.com.vn',
  },
  misa: {
    tagline: 'Nền tảng phần mềm SaaS và giải pháp quản trị doanh nghiệp phục vụ hơn 350.000 tổ chức.',
    founded: 1994,
    offices: '5 Văn phòng vùng',
    officesCount: '5+',
    activeUsers: '2.5M+',
    funding: 'Cổ phần Công nghệ',
    ownership: 'Doanh nghiệp SaaS',
    hq: 'Cầu Giấy, Hà Nội',
    size: '3.000+ nhân sự',
    industry: 'Phần mềm quản trị doanh nghiệp',
    website: 'https://misa.vn',
  },
  vinhomes: {
    tagline: 'Nhà phát triển đại đô thị thông minh và hệ sinh thái bất động sản đẳng cấp quốc tế.',
    founded: 1993,
    offices: 'Đại đô thị toàn quốc',
    officesCount: '20+',
    activeUsers: '8M+',
    funding: 'Niêm yết HOSE (VHM)',
    ownership: 'Bất động sản Đô thị',
    hq: 'Gia Lâm, Hà Nội',
    size: '20.000+ nhân sự',
    industry: 'Bất động sản / Phát triển đô thị',
    website: 'https://vinhomes.vn',
  },
  'hòa phát': {
    tagline: 'Tập đoàn sản xuất công nghiệp và chế tạo thép hàng đầu Đông Nam Á.',
    founded: 1992,
    offices: 'Hệ thống khu liên hợp toàn quốc',
    officesCount: '15+',
    activeUsers: '10M+',
    funding: 'Niêm yết HOSE (HPG)',
    ownership: 'Tập đoàn Công nghiệp',
    hq: 'Hai Bà Trưng, Hà Nội',
    size: '30.000+ nhân sự',
    industry: 'Công nghiệp nặng / Sản xuất',
    website: 'https://hoaphat.com.vn',
  },
  vib: {
    tagline: 'Dẫn đầu xu hướng ngân hàng bán lẻ và công nghệ thẻ số hóa phong cách sống.',
    founded: 1996,
    offices: '170+ Chi nhánh toàn quốc',
    officesCount: '170+',
    activeUsers: '5M+',
    funding: 'Niêm yết HOSE (VIB)',
    ownership: 'Ngân hàng Thương mại',
    hq: 'Hoàn Kiếm, Hà Nội',
    size: '10.000+ nhân sự',
    industry: 'Tài chính - Ngân hàng',
    website: 'https://vib.com.vn',
  },
  ssi: {
    tagline: 'Định chế tài chính và công ty chứng khoán hàng đầu Việt Nam, quản lý tài sản chuyên nghiệp.',
    founded: 1999,
    offices: 'Chi nhánh Hà Nội & TP.HCM',
    officesCount: '10+',
    activeUsers: '1.5M+',
    funding: 'Niêm yết HOSE (SSI)',
    ownership: 'Chứng khoán & Quỹ',
    hq: 'Quận 1, TP.HCM',
    size: '2.000+ nhân sự',
    industry: 'Chứng khoán & Quản lý quỹ',
    website: 'https://ssi.com.vn',
  },
  concentrix: {
    tagline: 'Dẫn đầu trải nghiệm khách hàng (CX) toàn cầu với giải pháp công nghệ đa kênh tiên tiến.',
    founded: 1973,
    offices: '275+ Trung tâm toàn cầu',
    officesCount: '275+',
    activeUsers: '100M+',
    funding: 'Niêm yết NASDAQ (CNXC)',
    ownership: 'Tập đoàn Đa quốc gia',
    hq: 'Quận 12, TP.HCM',
    size: '5.000+ nhân sự',
    industry: 'Dịch vụ BPO / Trải nghiệm khách hàng',
    website: 'https://concentrix.com',
  },
  'k&m': {
    tagline: 'Đầu tư đa ngành, phân phối thiết bị cơ điện và chuỗi cung ứng thương mại hiện đại.',
    founded: 2012,
    offices: '3 Trụ sở miền',
    officesCount: '3+',
    activeUsers: '1.2M+',
    funding: 'Tư nhân Đầu tư',
    ownership: 'Thương mại Cơ điện',
    hq: 'Cầu Giấy, Hà Nội',
    size: '500 - 1.000 nhân sự',
    industry: 'Thương mại & Đầu tư đa ngành',
    website: 'https://kmholdings.vn',
  },
  'a.i': {
    tagline: 'Đơn vị tiên phong nghiên cứu và phát triển các giải pháp trí tuệ nhân tạo và chuyển đổi số doanh nghiệp.',
    founded: 2020,
    offices: 'Hà Nội & TP.HCM',
    officesCount: '2+',
    activeUsers: '500K+',
    funding: 'Cổ phần Công nghệ',
    ownership: 'Công nghệ AI',
    hq: 'Cầu Giấy, Hà Nội',
    size: '200 - 500 nhân sự',
    industry: 'IT - Phần mềm / Trí tuệ nhân tạo',
    website: 'https://aisoft.com.vn',
  },
  sunhouse: {
    tagline: 'Tập đoàn gia dụng hàng đầu Việt Nam sở hữu chuỗi nhà máy hiện đại quy mô hàng đầu khu vực.',
    founded: 2000,
    offices: 'Chi nhánh toàn quốc',
    officesCount: '10+',
    activeUsers: '20M+',
    funding: 'Tập đoàn Gia dụng',
    ownership: 'Tập đoàn Sản xuất',
    hq: 'Hà Nội & TP.HCM',
    size: '5.000+ nhân sự',
    industry: 'Gia dụng & Sản xuất',
    website: 'https://sunhouse.com.vn',
  },
  novaland: {
    tagline: 'Tập đoàn đầu tư và phát triển bất động sản uy tín tại Việt Nam.',
    founded: 1992,
    offices: 'TP.HCM & Toàn quốc',
    officesCount: '15+',
    activeUsers: '5M+',
    funding: 'Niêm yết HOSE (NVL)',
    ownership: 'Bất động sản',
    hq: 'Quận 1, TP.HCM',
    size: '2.000+ nhân sự',
    industry: 'Bất động sản',
    website: 'https://novaland.com.vn',
  },
  msb: {
    tagline: 'Ngân hàng TMCP Hàng Hải Việt Nam - Tiên phong số hóa tài chính toàn diện.',
    founded: 1991,
    offices: '260+ Chi nhánh toàn quốc',
    officesCount: '260+',
    activeUsers: '6M+',
    funding: 'Niêm yết HOSE (MSB)',
    ownership: 'Ngân hàng Thương mại',
    hq: 'Đống Đa, Hà Nội',
    size: '7.000+ nhân sự',
    industry: 'Ngân hàng / Tài chính',
    website: 'https://msb.com.vn',
  },
};

const getCompanyExtras = (company) => {
  if (!company) return {};
  const name = (company.name || '').toLowerCase();
  for (const [key, val] of Object.entries(COMPANY_EXTRAS_MAP)) {
    if (name.includes(key)) return val;
  }
  return {
    tagline: company.description || `${company.shortName || company.name} kiến tạo môi trường làm việc chuyên nghiệp, nuôi dưỡng nhân tài và phát triển bền vững.`,
    founded: 2015,
    offices: 'Chi nhánh toàn quốc',
    officesCount: '2+',
    activeUsers: '100K+',
    funding: 'Doanh nghiệp Hàng đầu',
    ownership: 'Doanh nghiệp Cổ phần',
    hq: company.location || 'Hà Nội',
    size: company.size || '500 - 1.000 nhân sự',
    industry: company.industry || 'Đa ngành',
    website: company.website || 'https://jobnest.vn',
  };
};

const DEFAULT_PERKS = [
  {
    icon: <FaHeartbeat size={20} className="text-danger" />,
    title: 'Sức khỏe & Bảo hiểm toàn diện',
    desc: 'Gói bảo hiểm sức khỏe cao cấp cho nhân viên và người thân, khám sức khỏe định kỳ hàng năm tại các bệnh viện quốc tế hàng đầu.',
  },
  {
    icon: <FaMoneyBillWave size={20} className="text-warning" />,
    title: 'Tài chính, Thưởng & ESOP',
    desc: 'Lương tháng 13, thưởng hiệu quả kinh doanh không giới hạn, xét tăng lương định kỳ 2 lần/năm cùng chính sách cổ phiếu thưởng ESOP.',
  },
  {
    icon: <FaUmbrellaBeach size={20} className="text-info" />,
    title: 'Thời gian & Cân bằng sống',
    desc: '15 - 20 ngày phép năm có lương, chế độ làm việc linh hoạt Hybrid / Remote kết hợp ngày nghỉ dịp sinh nhật và các kỳ nghỉ lễ dài.',
  },
  {
    icon: <FaGraduationCap size={20} className="text-primary" />,
    title: 'Đào tạo & Phát triển chuyên môn',
    desc: 'Tài trợ 100% chi phí thi chứng chỉ quốc tế (AWS, PMP, CFA...), khóa huấn luyện kỹ năng lãnh đạo và lộ trình thăng tiến rõ ràng.',
  },
  {
    icon: <FaBuilding size={20} className="text-success" />,
    title: 'Môi trường làm việc chuẩn quốc tế',
    desc: 'Văn phòng hiện đại, Pantry miễn phí đồ uống & đồ ăn nhẹ cả ngày, khu vực thư giãn giải trí và phòng tập thể thao tiện nghi.',
  },
  {
    icon: <FaAward size={20} className="text-warning" />,
    title: 'Vinh danh & Phúc lợi gia đình',
    desc: 'Chương trình khen thưởng cá nhân & tập thể xuất sắc hàng quý, Company Trip du lịch hàng năm và quà tặng ý nghĩa vào các dịp lễ tết.',
  },
];

const DEFAULT_VALUES = [
  {
    icon: <FaLightbulb size={22} className="text-warning" />,
    title: 'Đổi mới & Tiên phong (Innovation First)',
    desc: 'Không ngừng thử nghiệm công nghệ mới, khuyến khích sáng kiến đột phá và cải tiến liên tục để tạo ra giá trị khác biệt cho cộng đồng.',
  },
  {
    icon: <FaHandshake size={22} className="text-primary" />,
    title: 'Tôn trọng & Hòa nhập (Diversity & Inclusion)',
    desc: 'Xây dựng môi trường bình đẳng, tôn trọng sự đa dạng cá nhân, luôn lắng nghe và trao quyền để mỗi cá nhân phát huy tối đa tiềm năng.',
  },
  {
    icon: <FaCheckCircle size={22} className="text-success" />,
    title: 'Chính trực & Cam kết (Integrity & Excellence)',
    desc: 'Lấy sự trung thực và minh bạch làm kim chỉ nam, kiên định thực hiện cam kết với khách hàng, đối tác và đồng nghiệp.',
  },
  {
    icon: <FaUsers size={22} className="text-info" />,
    title: 'Đồng hành & Gắn kết (One Team Mindset)',
    desc: 'Cùng chung mục tiêu phụng sự xã hội, sẵn sàng sẻ chia kiến thức và tương trợ lẫn nhau để cùng tiến xa hơn.',
  },
];

const SEARCH_HINTS = ['Toshiba', 'FPT', 'Viettel', 'MB Bank', 'Vinamilk', 'MISA', 'Hà Nội', 'TP.HCM'];

const getCompanySkills = (comp) => {
  if (comp.skills && Array.isArray(comp.skills) && comp.skills.length > 0) {
    return comp.skills;
  }
  const name = (comp.name || comp.shortName || '').toLowerCase();
  if (name.includes('toshiba')) return ['C++', 'QA QC', 'Java', 'C#', 'C language', 'Embedded'];
  if (name.includes('fpt')) return ['Java', 'Spring Boot', 'ReactJS', 'AWS', 'TypeScript', 'NodeJS'];
  if (name.includes('viettel')) return ['5G / IoT', 'Embedded', 'Java', 'Linux', 'Security', 'Cloud'];
  if (name.includes('misa')) return ['NodeJS', 'ReactJS', 'SQL Server', 'C# .NET', 'Product', 'CRM'];
  if (name.includes('mb') || name.includes('quân đội')) return ['Tài chính DN', 'Ngân hàng số', 'SME', 'B2B', 'Fintech'];
  if (name.includes('vinamilk')) return ['FMCG', 'Quản lý bán hàng', 'Chuỗi cung ứng', 'Marketing', 'ERP'];
  if (name.includes('vib')) return ['Tài chính', 'Thẻ tín dụng', 'Bán lẻ', 'CSKH', 'Đàm phán'];
  if (name.includes('ssi')) return ['Chứng khoán', 'Quản lý tài sản', 'Phân tích tài chính', 'Fintech', 'Đầu tư'];
  if (name.includes('vinhomes')) return ['Bất động sản', 'Kinh doanh', 'Phân phối DA', 'Tư vấn KH', 'B2C'];
  if (name.includes('hòa phát')) return ['Cơ điện', 'Quản lý thiết bị', 'Bảo trì', 'Sản xuất thép', 'Công nghiệp'];
  if (name.includes('concentrix')) return ['Customer Support', 'Tiếng Anh', 'BPO', 'Tư vấn KH', 'Call Center'];
  if (name.includes('k&m')) return ['B2B Sales', 'Cơ điện', 'Thương mại', 'Quản lý DA', 'Chuỗi cung ứng'];
  return ['Chuyên môn cao', 'Môi trường tốt', 'Đãi ngộ cao'];
};

const getCompanyLocation = (comp) => {
  const loc = comp.location || 'Hà Nội';
  const l = loc.toLowerCase();
  if (l.includes('hà nội') && (l.includes('tp.hcm') || l.includes('hồ chí minh'))) {
    return 'Hà Nội - TP.HCM';
  }
  if (l.includes('hà nội') || l.includes('ha noi')) {
    return 'Hà Nội';
  }
  if (l.includes('hồ chí minh') || l.includes('tp.hcm') || l.includes('ho chi minh')) {
    return 'TP. Hồ Chí Minh';
  }
  if (l.includes('đà nẵng') || l.includes('da nang')) {
    return 'Đà Nẵng';
  }
  return loc.split(',')[0].trim();
};

const matchLocation = (compLocation, filterLocation) => {
  if (!filterLocation || filterLocation === 'all') return true;
  const c = (compLocation || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const f = filterLocation.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  if (f.includes('ha noi') || f === 'hn') {
    return c.includes('ha noi') || c.includes('hn');
  }
  if (f.includes('ho chi minh') || f.includes('hcm') || f.includes('sai gon')) {
    return c.includes('ho chi minh') || c.includes('hcm') || c.includes('sai gon') || c.includes('tp.hcm');
  }
  if (f.includes('da nang') || f === 'dn') {
    return c.includes('da nang');
  }
  return c.includes(f);
};

const matchIndustry = (compIndustry, categoryId) => {
  if (!categoryId || categoryId === 'ALL') return true;
  const ind = (compIndustry || '').toLowerCase();
  switch (categoryId) {
    case 'IT - Phần mềm':
      return ind.includes('it') || ind.includes('phần mềm') || ind.includes('công nghệ') || ind.includes('viễn thông');
    case 'Kinh doanh':
      return ind.includes('kinh doanh') || ind.includes('bán hàng') || ind.includes('thương mại') || ind.includes('fmcg') || ind.includes('tiêu dùng');
    case 'Ngân hàng':
      return ind.includes('ngân hàng') || ind.includes('tài chính') || ind.includes('chứng khoán');
    case 'Sản xuất':
      return ind.includes('sản xuất') || ind.includes('công nghiệp') || ind.includes('chế tạo') || ind.includes('cơ điện') || ind.includes('gia dụng');
    case 'Dịch vụ Khách hàng':
      return ind.includes('dịch vụ') || ind.includes('bpo') || ind.includes('cskh') || ind.includes('khách hàng');
    case 'Bất động sản':
      return ind.includes('bất động sản') || ind.includes('đô thị') || ind.includes('địa ốc');
    default:
      return ind.includes(categoryId.toLowerCase());
  }
};

const matchSize = (compSize, filterSize) => {
  if (!filterSize || filterSize === 'all') return true;
  const s = (compSize || '').toLowerCase();
  
  if (filterSize === '1-50') {
    return s.includes('10 - 50') || s.includes('1 - 50') || s.includes('dưới 50') || s.includes('10-50');
  }
  if (filterSize === '50-200') {
    return s.includes('50 - 200') || s.includes('50-200') || s.includes('100 - 200');
  }
  if (filterSize === '200-500') {
    return s.includes('200 - 500') || s.includes('200-500') || s.includes('300 - 500');
  }
  if (filterSize === '500-1000') {
    return (s.includes('500 - 1.000') || s.includes('500 - 1000') || s.includes('500-1000')) && !s.includes('1.000+');
  }
  if (filterSize === '1000-5000') {
    return s.includes('1.000 - 5.000') || s.includes('1000 - 5000') || s.includes('2.000') || s.includes('3.000') || s.includes('5.000');
  }
  if (filterSize === '10000+' || filterSize === '1000+') {
    return (
      s.includes('10.000+') ||
      s.includes('10000+') ||
      s.includes('15.000') ||
      s.includes('20.000') ||
      s.includes('30.000') ||
      s.includes('50.000') ||
      s.includes('1.000+')
    );
  }
  return true;
};

const matchOfficeType = (comp, filterOffice) => {
  if (!filterOffice || filterOffice === 'all') return true;
  const text = `${comp.location || ''} ${comp.description || ''}`.toLowerCase();
  if (filterOffice === 'remote') return text.includes('remote') || text.includes('từ xa');
  if (filterOffice === 'hybrid') return text.includes('linh hoạt') || text.includes('hybrid') || text.includes('toàn quốc');
  if (filterOffice === 'onsite') return !text.includes('remote');
  return true;
};

const resolveCompanyLogo = (comp) => {
  const name = (comp?.name || comp?.shortName || '').toLowerCase();
  const url = comp?.logo || comp?.logoUrl || '';

  if (name.includes('toshiba')) return '/images/companies/toshiba.png';
  if (name.includes('fpt')) return '/images/companies/fpt.png';
  if (name.includes('mb') || name.includes('quân đội')) return '/images/companies/mb-bank.png';
  if (name.includes('vinamilk')) return '/images/companies/vinamilk.png';
  if (name.includes('viettel')) return '/images/companies/viettel.svg';
  if (name.includes('vib')) return '/images/companies/vib.svg';
  if (name.includes('misa')) return '/images/companies/misa.svg';
  if (name.includes('vinhomes') || name.includes('vingroup')) return '/images/companies/vinhomes.svg';
  if (name.includes('hòa phát') || name.includes('hoa phat')) return '/images/companies/hoa-phat.svg';
  if (name.includes('ssi')) return '/images/companies/ssi.svg';

  // Trả về đúng logo của từng công ty trong dữ liệu, tuyệt đối không fallback bừa về FPT
  return url || '';
};

const getJobSkills = (job, industry) => {
  if (job.skills && job.skills.length > 0) return job.skills;
  const t = (job.title || '').toLowerCase();
  if (t.includes('java')) return ['Java', 'Spring Boot', 'Cloud Microservices'];
  if (t.includes('frontend') || t.includes('react')) return ['ReactJS', 'Next.js', 'TypeScript'];
  if (t.includes('devops') || t.includes('cloud') || t.includes('platform')) return ['AWS', 'Kubernetes', 'Docker'];
  if (t.includes('ai') || t.includes('data')) return ['Python', 'Machine Learning', 'Data Science'];
  if (t.includes('banker') || t.includes('khách hàng')) return ['Tài chính DN', 'B2B', 'SME'];
  if (t.includes('security') || t.includes('bảo mật')) return ['An toàn thông tin', 'SOC', 'Network'];
  if (t.includes('teller') || t.includes('giao dịch')) return ['Giao dịch số', 'CSKH', 'Nghiệp vụ'];
  if (t.includes('kinh doanh') || t.includes('sales')) return ['B2B Sales', 'Đàm phán', 'CRM'];
  if (t.includes('marketing')) return ['Digital Marketing', 'SEO / Ads', 'Content'];
  if (t.includes('thiết kế') || t.includes('designer')) return ['Figma', 'UI/UX', 'Product Design'];
  return [industry || 'Chuyên môn', 'Chế độ tốt'];
};

export const COMPANY_TECH_STACK = [
  // 1. ENGINEERING (CÔNG NGHỆ & KỸ THUẬT PHẦN MỀM)
  { name: 'Java', category: 'LANGUAGES', pillar: 'ENGINEERING', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/java/java-original.svg' },
  { name: 'C#', category: 'LANGUAGES', pillar: 'ENGINEERING', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/csharp/csharp-original.svg' },
  { name: 'Python', category: 'LANGUAGES', pillar: 'ENGINEERING', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/python/python-original.svg' },
  { name: 'JavaScript', category: 'LANGUAGES', pillar: 'ENGINEERING', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/javascript/javascript-original.svg' },
  { name: 'TypeScript', category: 'LANGUAGES', pillar: 'ENGINEERING', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/typescript/typescript-original.svg' },
  { name: 'SQL', category: 'LANGUAGES', pillar: 'ENGINEERING', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/mysql/mysql-original.svg' },
  { name: 'React', category: 'LIBRARIES', pillar: 'ENGINEERING', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/react/react-original.svg' },
  { name: 'Spring Boot', category: 'FRAMEWORKS', pillar: 'ENGINEERING', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/spring/spring-original.svg' },
  { name: 'jQuery', category: 'LIBRARIES', pillar: 'ENGINEERING', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/jquery/jquery-original.svg' },
  { name: 'Bootstrap', category: 'FRAMEWORKS', pillar: 'ENGINEERING', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/bootstrap/bootstrap-original.svg' },
  { name: 'Docker', category: 'DEVOPS', pillar: 'ENGINEERING', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/docker/docker-original.svg' },
  { name: 'Kubernetes', category: 'DEVOPS', pillar: 'ENGINEERING', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/kubernetes/kubernetes-plain.svg' },
  { name: 'Microsoft Azure', category: 'SERVICES', pillar: 'ENGINEERING', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/azure/azure-original.svg' },
  { name: 'AWS Cloud', category: 'SERVICES', pillar: 'ENGINEERING', logo: 'https://cdn.jsdelivr.net/npm/simple-icons@v11/icons/amazonaws.svg' },
  { name: 'MySQL', category: 'DATABASES', pillar: 'ENGINEERING', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/mysql/mysql-original.svg' },
  { name: 'PostgreSQL', category: 'DATABASES', pillar: 'ENGINEERING', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/postgresql/postgresql-original.svg' },
  { name: 'Redis', category: 'DATABASES', pillar: 'ENGINEERING', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/redis/redis-original.svg' },
  { name: 'Apache Spark', category: 'FRAMEWORKS', pillar: 'ENGINEERING', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/apache/apache-original.svg' },
  { name: 'Apache Hadoop', category: 'FRAMEWORKS', pillar: 'ENGINEERING', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/hadoop/hadoop-original.svg' },
  { name: 'Git & GitHub', category: 'VERSION CONTROL', pillar: 'ENGINEERING', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/git/git-original.svg' },

  // 2. PRODUCT (SẢN PHẨM & THIẾT KẾ)
  { name: 'Figma', category: 'DESIGN', pillar: 'PRODUCT', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/figma/figma-original.svg' },
  { name: 'Jira Software', category: 'PROJECT MANAGEMENT', pillar: 'PRODUCT', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/jira/jira-original.svg' },
  { name: 'Confluence', category: 'DOCUMENTATION', pillar: 'PRODUCT', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/confluence/confluence-original.svg' },
  { name: 'Trello', category: 'PROJECT MANAGEMENT', pillar: 'PRODUCT', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/trello/trello-plain.svg' },
  { name: 'Miro Board', category: 'COLLABORATION', pillar: 'PRODUCT', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/canva/canva-original.svg' },
  { name: 'Google Analytics', category: 'ANALYTICS', pillar: 'PRODUCT', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/google/google-original.svg' },

  // 3. SALES & MARKETING (KINH DOANH & TRUYỀN THÔNG)
  { name: 'Salesforce', category: 'CRM', pillar: 'MARKETING', logo: 'https://cdn.jsdelivr.net/npm/simple-icons@v11/icons/salesforce.svg' },
  { name: 'HubSpot', category: 'CRM & MARKETING', pillar: 'MARKETING', logo: 'https://cdn.jsdelivr.net/npm/simple-icons@v11/icons/hubspot.svg' },
  { name: 'Slack', category: 'COLLABORATION', pillar: 'MARKETING', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/slack/slack-original.svg' },
  { name: 'Microsoft Teams', category: 'COLLABORATION', pillar: 'MARKETING', logo: 'https://cdn.jsdelivr.net/npm/simple-icons@v11/icons/microsoftteams.svg' },
  { name: 'WordPress', category: 'CMS', pillar: 'MARKETING', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/wordpress/wordpress-plain.svg' },
  { name: 'Mailchimp', category: 'MARKETING AUTOMATION', pillar: 'MARKETING', logo: 'https://cdn.jsdelivr.net/npm/simple-icons@v11/icons/mailchimp.svg' },
];

export const getCompanyBranding = (comp) => {
  const name = (comp?.shortName || comp?.name || '').toLowerCase();

  if (name.includes('fpt')) {
    return {
      customHex: '#EA580C',
      bgImage: "url('/images/bg-brand-orange.jpg')",
      pageBgGradient: 'linear-gradient(180deg, rgba(255, 247, 237, 0.45) 0%, rgba(255, 255, 255, 0.8) 320px, #FFFFFF 680px)',
      heroGradient: 'linear-gradient(135deg, #C2410C 0%, #EA580C 50%, #FB923C 100%)',
      coverPhoto: '/images/companies/covers/fpt-cover.jpg',
      badgeBorder: '#FED7AA',
      accentColor: '#EA580C',
    };
  }

  if (name.includes('mb') || name.includes('quân đội')) {
    return {
      customHex: '#0033A0',
      bgImage: "url('/images/bg-brand-blue.jpg')",
      pageBgGradient: 'linear-gradient(180deg, rgba(240, 249, 255, 0.45) 0%, rgba(255, 255, 255, 0.8) 320px, #FFFFFF 680px)',
      heroGradient: 'linear-gradient(135deg, #001F5C 0%, #0033A0 60%, #00A3E0 100%)',
      coverPhoto: '/images/companies/covers/mb-cover.jpg',
      badgeBorder: '#00A3E0',
      accentColor: '#0033A0',
    };
  }

  if (name.includes('viettel')) {
    return {
      customHex: '#EE0033',
      bgImage: "url('/images/bg-brand-red.jpg')",
      pageBgGradient: 'linear-gradient(180deg, rgba(254, 242, 242, 0.45) 0%, rgba(255, 255, 255, 0.8) 320px, #FFFFFF 680px)',
      heroGradient: 'linear-gradient(135deg, #7A0014 0%, #EE0033 60%, #FF3366 100%)',
      coverPhoto: '/images/companies/covers/viettel-cover.jpg',
      badgeBorder: '#FFFFFF',
      accentColor: '#EE0033',
    };
  }

  if (name.includes('vinamilk')) {
    return {
      customHex: '#003882',
      bgImage: "url('/images/bg-brand-blue.jpg')",
      pageBgGradient: 'linear-gradient(180deg, rgba(240, 249, 255, 0.45) 0%, rgba(255, 255, 255, 0.8) 320px, #FFFFFF 680px)',
      heroGradient: 'linear-gradient(135deg, #001E4D 0%, #003882 60%, #005BBB 100%)',
      coverPhoto: '/images/companies/covers/vinamilk-cover.jpg',
      badgeBorder: '#FFFFFF',
      accentColor: '#003882',
    };
  }

  if (name.includes('toshiba')) {
    return {
      customHex: '#D71920',
      bgImage: "url('/images/bg-brand-red.jpg')",
      pageBgGradient: 'linear-gradient(180deg, rgba(254, 242, 242, 0.45) 0%, rgba(255, 255, 255, 0.8) 320px, #FFFFFF 680px)',
      heroGradient: 'linear-gradient(135deg, #8B0000 0%, #D71920 60%, #FF4D4D 100%)',
      coverPhoto: '/images/companies/covers/toshiba-cover.jpg',
      badgeBorder: '#FFFFFF',
      accentColor: '#D71920',
    };
  }

  if (name.includes('misa')) {
    return {
      customHex: '#0052CC',
      bgImage: "url('/images/bg-brand-blue.jpg')",
      pageBgGradient: 'linear-gradient(180deg, rgba(240, 249, 255, 0.45) 0%, rgba(255, 255, 255, 0.8) 320px, #FFFFFF 680px)',
      heroGradient: 'linear-gradient(135deg, #003366 0%, #0052CC 60%, #00C853 100%)',
      coverPhoto: '/images/companies/covers/misa-cover.jpg',
      badgeBorder: '#00C853',
      accentColor: '#0052CC',
    };
  }

  if (name.includes('vib')) {
    return {
      customHex: '#004A99',
      bgImage: "url('/images/bg-brand-blue.jpg')",
      pageBgGradient: 'linear-gradient(180deg, rgba(240, 249, 255, 0.45) 0%, rgba(255, 255, 255, 0.8) 320px, #FFFFFF 680px)',
      heroGradient: 'linear-gradient(135deg, #002B66 0%, #004A99 60%, #FF6600 100%)',
      coverPhoto: '/images/companies/covers/vib-cover.jpg',
      badgeBorder: '#FF6600',
      accentColor: '#004A99',
    };
  }

  if (name.includes('vinhomes') || name.includes('vingroup')) {
    return {
      customHex: '#0A2540',
      bgImage: "url('/images/bg-brand-blue.jpg')",
      pageBgGradient: 'linear-gradient(180deg, rgba(240, 249, 255, 0.45) 0%, rgba(255, 255, 255, 0.8) 320px, #FFFFFF 680px)',
      heroGradient: 'linear-gradient(135deg, #0A2540 0%, #1E3A8A 60%, #F59E0B 100%)',
      coverPhoto: '/images/companies/covers/vinhomes-cover.jpg',
      badgeBorder: '#F59E0B',
      accentColor: '#1E3A8A',
    };
  }

  if (name.includes('hòa phát') || name.includes('hoa phat')) {
    return {
      customHex: '#004B87',
      bgImage: "url('/images/bg-brand-blue.jpg')",
      pageBgGradient: 'linear-gradient(180deg, rgba(240, 249, 255, 0.45) 0%, rgba(255, 255, 255, 0.8) 320px, #FFFFFF 680px)',
      heroGradient: 'linear-gradient(135deg, #002B52 0%, #004B87 60%, #0284C7 100%)',
      coverPhoto: '/images/companies/covers/hoaphat-cover.jpg',
      badgeBorder: '#0284C7',
      accentColor: '#004B87',
    };
  }

  if (name.includes('ssi')) {
    return {
      customHex: '#C8102E',
      bgImage: "url('/images/bg-brand-red.jpg')",
      pageBgGradient: 'linear-gradient(180deg, rgba(254, 242, 242, 0.45) 0%, rgba(255, 255, 255, 0.8) 320px, #FFFFFF 680px)',
      heroGradient: 'linear-gradient(135deg, #7A0014 0%, #C8102E 60%, #EAB308 100%)',
      coverPhoto: '/images/companies/covers/ssi-cover.jpg',
      badgeBorder: '#EAB308',
      accentColor: '#C8102E',
    };
  }

  if (name.includes('sunhouse') || name.includes('shopee') || name.includes('sapo') || name.includes('h2t')) {
    return {
      customHex: '#EA580C',
      bgImage: "url('/images/bg-brand-orange.jpg')",
      pageBgGradient: 'linear-gradient(180deg, rgba(255, 247, 237, 0.45) 0%, rgba(255, 255, 255, 0.8) 320px, #FFFFFF 680px)',
      heroGradient: 'linear-gradient(135deg, #C2410C 0%, #EA580C 50%, #FB923C 100%)',
      coverPhoto: comp?.cover || '/images/companies/photos/fpt-1.jpg',
      badgeBorder: '#FED7AA',
      accentColor: '#EA580C',
    };
  }

  return {
    customHex: '#1d365f',
    bgImage: "url('/images/bg-brand-blue.jpg')",
    pageBgGradient: 'linear-gradient(180deg, rgba(240, 249, 255, 0.45) 0%, rgba(255, 255, 255, 0.8) 320px, #FFFFFF 680px)',
    heroGradient: 'linear-gradient(135deg, #0A43A6 0%, #0056B3 60%, #1A73E8 100%)',
    coverPhoto: comp?.cover || '/images/companies/photos/fpt-1.jpg',
    badgeBorder: '#FFD100',
    accentColor: '#0056B3',
  };
};

export default function Companies() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedCompanyId = searchParams.get('id');

  const [companiesList, setCompaniesList] = useState(mockCompanies);

  useEffect(() => {
    async function fetchDynamicCompanies() {
      const dynamicList = await companyApi.getCompanies();
      if (dynamicList && dynamicList.length > 0) {
        setCompaniesList(dynamicList);
      }
    }
    fetchDynamicCompanies();
    const handleUpdate = () => fetchDynamicCompanies();
    window.addEventListener('company-profile-updated', handleUpdate);
    return () => window.removeEventListener('company-profile-updated', handleUpdate);
  }, []);
  const [showAllFilters, setShowAllFilters] = useState(false);
  const [companyTab, setCompanyTab] = useState('overview');
  const [selectedDept, setSelectedDept] = useState(null);
  const [techPillar, setTechPillar] = useState('ENGINEERING');
  const [isInlineVideoPlaying, setIsInlineVideoPlaying] = useState(false);
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [isGalleryModalOpen, setIsGalleryModalOpen] = useState(false);
  const [galleryPhotoIndex, setGalleryPhotoIndex] = useState(0);
  const [isOfficeModalOpen, setIsOfficeModalOpen] = useState(false);

  const selectedCompany = useMemo(() => {
    if (!selectedCompanyId) return null;
    const found =
      companiesList.find((c) => String(c.id) === String(selectedCompanyId)) ||
      mockCompanies.find((c) => String(c.id) === String(selectedCompanyId));
    if (!found) return null;

    const mockSource = mockCompanies.find((c) => String(c.id) === String(selectedCompanyId));
    const finalJobs = found.jobs && found.jobs.length > 0
      ? found.jobs
      : (mockSource?.jobs || []);

    return {
      ...mockSource,
      ...found,
      jobs: finalJobs,
    };
  }, [companiesList, selectedCompanyId]);

  const filteredTechStack = useMemo(() => {
    // 1. Nếu NTD đã cấu hình techStack (kể cả cấu hình rỗng: techStack === '')
    if (selectedCompany && selectedCompany.techStack !== undefined) {
      const customStackStr = (selectedCompany.techStack || '').trim();
      if (!customStackStr) {
        // NTD đã hủy/xóa hết -> không hiển thị công nghệ nào
        return [];
      }
      const selectedNames = customStackStr
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);

      const matchedFromCatalog = COMPANY_TECH_STACK.filter(
        (t) =>
          selectedNames.some(
            (n) =>
              n === t.name.toLowerCase() ||
              t.name.toLowerCase().includes(n) ||
              n.includes(t.name.toLowerCase())
          ) && t.pillar === techPillar
      );

      if (techPillar === 'ENGINEERING') {
        const extraNames = customStackStr
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .filter(
            (name) =>
              !COMPANY_TECH_STACK.some(
                (cat) => cat.name.toLowerCase() === name.toLowerCase()
              )
          );

        const extraTechs = extraNames.map((name) => ({
          name,
          category: 'KỸ NĂNG & CHUYÊN MÔN',
          pillar: 'ENGINEERING',
          logo: `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=0033A0&color=fff&size=64&bold=true`,
        }));

        return [...matchedFromCatalog, ...extraTechs];
      }

      return matchedFromCatalog;
    }

    // 2. Nếu công ty có mảng skills ban đầu
    const rawSkills = selectedCompany?.skills || [];
    const skillsList = Array.isArray(rawSkills)
      ? rawSkills
      : String(rawSkills).split(',').map((s) => s.trim()).filter(Boolean);

    if (skillsList.length > 0) {
      const selectedNames = skillsList.map((s) => s.toLowerCase());
      const matched = COMPANY_TECH_STACK.filter(
        (t) =>
          selectedNames.some(
            (n) =>
              n === t.name.toLowerCase() ||
              t.name.toLowerCase().includes(n) ||
              n.includes(t.name.toLowerCase())
          ) && t.pillar === techPillar
      );

      if (techPillar === 'ENGINEERING') {
        const extra = skillsList
          .filter(
            (name) =>
              !COMPANY_TECH_STACK.some(
                (cat) => cat.name.toLowerCase() === name.toLowerCase()
              )
          )
          .map((name) => ({
            name,
            category: 'KỸ NĂNG & CHUYÊN MÔN',
            pillar: 'ENGINEERING',
            logo: `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=0033A0&color=fff&size=64&bold=true`,
          }));
        const combined = [...matched, ...extra];
        if (combined.length > 0) return combined;
      } else if (matched.length > 0) {
        return matched;
      }
    }

    // 3. Fallback mặc định cho các công ty chưa từng cấu hình
    return COMPANY_TECH_STACK.filter((t) => t.pillar === techPillar);
  }, [techPillar, selectedCompany]);

  const handleScrollToSection = (tabKey, elementId) => {
    setCompanyTab(tabKey);
    const el = document.getElementById(elementId);
    if (el) {
      const yOffset = -130;
      const y = el.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
  };

  // Đọc filters trực tiếp từ URL query params
  const filters = useMemo(() => {
    return {
      keyword: searchParams.get('keyword') || '',
      location: searchParams.get('location') || 'all',
      officeType: searchParams.get('office') || 'all',
      industry: searchParams.get('industry') || 'ALL',
      size: searchParams.get('size') || 'all',
      page: parseInt(searchParams.get('page') || '1', 10),
    };
  }, [searchParams]);

  const [searchInput, setSearchInput] = useState(filters.keyword);
  useEffect(() => {
    setSearchInput(filters.keyword);
  }, [filters.keyword]);

  useEffect(() => {
    setIsInlineVideoPlaying(false);
  }, [selectedCompanyId]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    updateFilters({ keyword: searchInput, page: 1 });
  };

  // Cập nhật URL khi thay đổi bất kỳ bộ lọc nào
  const updateFilters = (newFilters) => {
    const next = { ...filters, ...newFilters };
    const params = new URLSearchParams();
    if (selectedCompanyId) params.set('id', selectedCompanyId);
    if (next.keyword && next.keyword.trim()) params.set('keyword', next.keyword.trim());
    if (next.location && next.location !== 'all') params.set('location', next.location);
    if (next.officeType && next.officeType !== 'all') params.set('office', next.officeType);
    if (next.industry && next.industry !== 'ALL') params.set('industry', next.industry);
    if (next.size && next.size !== 'all') params.set('size', next.size);
    if (next.page && next.page > 1) params.set('page', String(next.page));
    setSearchParams(params);
  };

  const handleResetFilters = () => {
    const params = new URLSearchParams();
    if (selectedCompanyId) params.set('id', selectedCompanyId);
    setSearchParams(params);
    setShowAllFilters(false);
  };

  // Định vị GPS thực tế qua Browser Geolocation API
  const handleGpsDetect = () => {
    if (filters.location !== 'all') {
      updateFilters({ location: 'all', page: 1 });
      showToast('info', 'Đã đặt lại khu vực về toàn quốc.');
      return;
    }
    if (!navigator.geolocation) {
      showToast('warning', 'Trình duyệt không hỗ trợ định vị GPS.');
      return;
    }
    showToast('info', 'Đang định vị vị trí hiện tại của bạn...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude } = pos.coords;
        let detected = 'Hà Nội';
        if (latitude < 13) {
          detected = 'Hồ Chí Minh';
        } else if (latitude < 18) {
          detected = 'Đà Nẵng';
        }
        updateFilters({ location: detected, page: 1 });
        showToast('success', `Đã định vị thành công khu vực: ${detected}!`);
      },
      () => {
        updateFilters({ location: 'Hà Nội', page: 1 });
        showToast('info', 'Không lấy được tọa độ GPS, mặc định chọn Hà Nội.');
      },
      { timeout: 8000 }
    );
  };

  const [followedIds, setFollowedIds] = useState(() => companyApi.getFollowedIds());
  const [isFollowed, setIsFollowed] = useState(() => {
    if (!selectedCompanyId) return false;
    return companyApi.isFollowed(selectedCompanyId);
  });

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && showAllFilters) {
        setShowAllFilters(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    if (showAllFilters) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [showAllFilters]);

  const activeChips = useMemo(() => {
    const list = [];
    if (filters.keyword && filters.keyword.trim()) {
      list.push({
        key: 'keyword',
        label: `"${filters.keyword.trim()}"`,
        clearVal: () => updateFilters({ keyword: '', page: 1 }),
      });
    }
    if (filters.location && filters.location !== 'all') {
      list.push({
        key: 'location',
        label: filters.location,
        clearVal: () => updateFilters({ location: 'all', page: 1 }),
      });
    }
    if (filters.officeType && filters.officeType !== 'all') {
      const map = { onsite: 'Tại văn phòng', hybrid: 'Hybrid', remote: 'Làm việc từ xa' };
      list.push({
        key: 'officeType',
        label: map[filters.officeType] || filters.officeType,
        clearVal: () => updateFilters({ officeType: 'all', page: 1 }),
      });
    }
    if (filters.industry && filters.industry !== 'ALL') {
      list.push({
        key: 'industry',
        label: filters.industry,
        clearVal: () => updateFilters({ industry: 'ALL', page: 1 }),
      });
    }
    if (filters.size && filters.size !== 'all') {
      const map = {
        '1-50': '1 - 50 nhân sự',
        '50-200': '50 - 200 nhân sự',
        '200-500': '200 - 500 nhân sự',
        '500-1000': '500 - 1.000 nhân sự',
        '1000-5000': '1.000 - 5.000 nhân sự',
        '10000+': '10.000+ nhân sự',
        '1000+': '10.000+ nhân sự'
      };
      list.push({
        key: 'size',
        label: map[filters.size] || filters.size,
        clearVal: () => updateFilters({ size: 'all', page: 1 }),
      });
    }
    return list;
  }, [filters]);

  useEffect(() => {
    const handleUpdate = () => {
      setFollowedIds(companyApi.getFollowedIds());
      if (selectedCompanyId) {
        setIsFollowed(companyApi.isFollowed(selectedCompanyId));
      }
    };
    window.addEventListener('followed-companies-updated', handleUpdate);
    return () => window.removeEventListener('followed-companies-updated', handleUpdate);
  }, [selectedCompanyId]);

  useEffect(() => {
    if (!selectedCompanyId) return;
    try {
      const saved = JSON.parse(localStorage.getItem('jn_followed_companies') || '[]');
      setIsFollowed(saved.includes(Number(selectedCompanyId)));
    } catch {
      setIsFollowed(false);
    }
  }, [selectedCompanyId]);

  const filteredCompanies = useMemo(() => {
    return companiesList.filter((c) => {
      if (!matchIndustry(c.industry, filters.industry)) {
        return false;
      }
      if (!matchLocation(c.location, filters.location)) {
        return false;
      }
      if (!matchOfficeType(c, filters.officeType)) {
        return false;
      }
      if (!matchSize(c.size, filters.size)) {
        return false;
      }
      if (filters.keyword.trim()) {
        const kw = filters.keyword.toLowerCase().trim();
        const skills = getCompanySkills(c).map((s) => s.toLowerCase());
        const jobs = (c.jobs || []).map((j) => (j.title || '').toLowerCase());
        return (
          c.name?.toLowerCase().includes(kw) ||
          c.shortName?.toLowerCase().includes(kw) ||
          c.industry?.toLowerCase().includes(kw) ||
          c.location?.toLowerCase().includes(kw) ||
          skills.some((s) => s.includes(kw)) ||
          jobs.some((j) => j.includes(kw))
        );
      }
      return true;
    });
  }, [companiesList, filters]);

  const totalElements = filteredCompanies.length;
  const PAGE_SIZE = 12;
  const totalPages = Math.ceil(totalElements / PAGE_SIZE) || 1;

  const paginatedCompanies = useMemo(() => {
    const start = (filters.page - 1) * PAGE_SIZE;
    return filteredCompanies.slice(start, start + PAGE_SIZE);
  }, [filteredCompanies, filters.page, PAGE_SIZE]);

  const handlePageChange = (newPage) => {
    updateFilters({ page: newPage });
    const el = document.getElementById('companies-list-section');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    showToast('success', 'Đã sao chép liên kết công ty vào bộ nhớ tạm!');
  };

  const handleToggleFollow = () => {
    if (!selectedCompany) return;
    const compId = Number(selectedCompany.id);
    const nextState = companyApi.toggleFollow(compId);
    setIsFollowed(nextState);
    setFollowedIds(companyApi.getFollowedIds());
    if (nextState) {
      showToast('success', `Đã quan tâm và theo dõi tin tuyển dụng của ${selectedCompany.name}!`);
      window.dispatchEvent(new CustomEvent('open-saved-jobs', { detail: { tab: 'companies' } }));
    } else {
      showToast('info', `Đã hủy theo dõi ${selectedCompany.name}.`);
    }
  };

  const handleToggleFollowCard = (compId, compName) => {
    const nextState = companyApi.toggleFollow(compId);
    setFollowedIds(companyApi.getFollowedIds());
    if (nextState) {
      showToast('success', `Đã quan tâm và theo dõi ${compName}!`);
      window.dispatchEvent(new CustomEvent('open-saved-jobs', { detail: { tab: 'companies' } }));
    } else {
      showToast('info', `Đã bỏ quan tâm ${compName}.`);
    }
  };

  // NẾU ĐANG CHỌN 1 CÔNG TY -> XEM CHI TIẾT CÔNG TY THEO THIẾT KẾ BUILT IN (DỮ LIỆU THẬT & 100% TIẾNG VIỆT)
  if (selectedCompany) {
    const extras = getCompanyExtras(selectedCompany);
    const jobsList = selectedCompany.jobs || [];
    const companyWebsite = extras.website || selectedCompany.website;

    // Màu sắc nhận diện và hình nền phù hợp từng công ty (100% Brand-Aligned)
    const companyTheme = getCompanyBranding(selectedCompany);
    const compNameLower = (selectedCompany.name || '').toLowerCase();
    const isViettel = compNameLower.includes('viettel');
    const isMb = compNameLower.includes('mb') || compNameLower.includes('quân đội');
    const isVinamilk = compNameLower.includes('vinamilk');
    const isToshiba = compNameLower.includes('toshiba');
    const isFpt = compNameLower.includes('fpt');

    // Video YouTube & Bộ 3 ảnh thực tế 100% chuẩn xác của từng doanh nghiệp
    let companyVideo = null;
    let galleryPhotos = [];

    if (isFpt) {
      companyVideo = {
        youtubeUrl: 'https://www.youtube.com/embed/YsWfS73uAqQ',
        thumb: '/images/companies/photos/fpt-logo-banner.jpg',
        title: 'FPT Software - Hành trình vươn tầm thế giới',
      };
      galleryPhotos = [
        {
          url: '/images/companies/photos/fpt-logo-banner.jpg',
          title: 'Tòa nhà FPT Tower - Trụ sở chính Tập đoàn FPT tại Cầu Giấy, Hà Nội',
          desc: 'Tổ hợp công nghệ hiện đại với biểu tượng chữ FPT ba màu nổi bật bên đài phun nước',
          category: 'Trụ sở chính',
        },
        {
          url: '/images/companies/photos/fpt-tower-real.jpg',
          title: 'Kiến trúc tháp cong biểu tượng FPT Tower (Phạm Văn Bạch)',
          desc: 'Tòa tháp đôi 21 tầng quy mô hơn 9.000 kỹ sư phần mềm công nghệ cao',
          category: 'Campus Hà Nội',
        },
        {
          url: '/images/companies/photos/fpt-2.jpg',
          title: 'Khuôn viên công nghệ & Quảng trường FPT Tower',
          desc: 'Không gian mở kết hợp cảnh quan xanh và trung tâm dữ liệu hiện đại',
          category: 'Quảng trường FPT',
        },
      ];
    } else if (isMb) {
      companyVideo = {
        youtubeUrl: 'https://www.youtube.com/embed/2mhVF6_HN4A',
        thumb: '/images/companies/photos/mb-1.jpg',
        title: 'MB Bank - Đổi mới sáng tạo & Chuyển đổi số',
      };
      galleryPhotos = [
        {
          url: '/images/companies/photos/mb-1.jpg',
          title: 'Tòa nhà MB Grand Tower - 63 Lê Văn Lương, Cầu Giấy, Hà Nội',
          desc: 'Tòa tháp tài chính hiện đại 25 tầng trung tâm điều hành ngân hàng số',
          category: 'Hội sở chính',
        },
        {
          url: '/images/companies/photos/mb-2.jpg',
          title: 'Sảnh trung tâm & Khu làm việc số MB Grand Tower',
          desc: 'Thiết kế chuẩn Nhật Bản hiện đại, tiện nghi và sang trọng',
          category: 'Sảnh điều hành',
        },
        {
          url: '/images/companies/photos/mb-3.jpg',
          title: 'Tòa nhà MB Sunny Tower - 259 Trần Hưng Đạo, Quận 1, TP.HCM',
          desc: 'Tòa nhà tài chính Hạng B cao cấp trung tâm TP.HCM',
          category: 'Chi nhánh TP.HCM',
        },
      ];
    } else if (isViettel) {
      companyVideo = {
        youtubeUrl: 'https://www.youtube.com/embed/Y-8FK3PHeu0',
        thumb: '/images/companies/photos/viettel-1.jpg',
        title: 'Viettel - Hệ sinh thái công nghệ & Hạ tầng số',
      };
      galleryPhotos = [
        {
          url: '/images/companies/photos/viettel-1.jpg',
          title: 'Tòa nhà Viettel Building - Lô D26 Khu đô thị mới Cầu Giấy, Hà Nội',
          desc: 'Trụ sở chính thiết kế hình oval độc đáo đạt chuẩn công trình xanh quốc tế',
          category: 'Trụ sở chính',
        },
        {
          url: '/images/companies/photos/viettel-2.jpg',
          title: 'Không gian làm việc mở & Trung tâm công nghệ Viettel',
          desc: 'Môi trường làm việc sáng tạo, kết nối không giới hạn',
          category: 'Không gian làm việc',
        },
        {
          url: '/images/companies/photos/viettel-3.jpg',
          title: 'Khu vực sảnh đón tiếp & Trưng bày giải pháp số Viettel',
          desc: 'Không gian hiện đại thể hiện vị thế tập đoàn công nghệ hàng đầu',
          category: 'Sảnh trung tâm',
        },
      ];
    } else if (isVinamilk) {
      companyVideo = {
        youtubeUrl: 'https://www.youtube.com/embed/HOIaluVN3lA',
        thumb: '/images/companies/photos/vinamilk-1.jpg',
        title: 'Vinamilk - Trình làng thế giới mới & Môi trường làm việc',
      };
      galleryPhotos = [
        {
          url: '/images/companies/photos/vinamilk-1.jpg',
          title: 'Tòa nhà Vinamilk Tower - 10 Tân Trào, Tân Phú, Quận 7, TP.HCM',
          desc: 'Trụ sở chính hiện đại biểu tượng cho sự phát triển vững mạnh của Vinamilk',
          category: 'Trụ sở chính',
        },
        {
          url: '/images/companies/photos/vinamilk-2.jpg',
          title: 'Sảnh lễ tân & Khu vực điều hành Vinamilk Tower',
          desc: 'Không gian sang trọng, đón tiếp đối tác và cổ đông quốc tế',
          category: 'Sảnh điều hành',
        },
        {
          url: '/images/companies/photos/vinamilk-3.jpg',
          title: 'Không gian văn phòng làm việc cao cấp Phú Mỹ Hưng',
          desc: 'Môi trường làm việc mở, chuẩn mực hàng đầu Việt Nam',
          category: 'Văn phòng làm việc',
        },
      ];
    } else if (isToshiba) {
      companyVideo = null;
      galleryPhotos = [
        {
          url: '/images/companies/photos/toshiba-cover.jpg',
          title: 'Đội ngũ kỹ sư phần mềm Toshiba Software Development Vietnam',
          desc: 'Môi trường làm việc chuẩn Nhật Bản, năng động, chuyên nghiệp và đổi mới sáng tạo',
          category: 'Đội ngũ TSDV',
        },
        {
          url: '/images/companies/photos/toshiba-banner.jpg',
          title: 'Không gian hội thảo chiến lược & Nghiên cứu công nghệ cao',
          desc: 'Cơ sở hạ tầng hiện đại phục vụ các dự án phát triển hệ thống nhúng toàn cầu',
          category: 'Phòng hội thảo',
        },
        {
          url: '/images/companies/photos/toshiba-1.jpg',
          title: 'Keangnam Hanoi Landmark 72 - Trụ sở chính TSDV',
          desc: 'Tòa nhà cao bậc nhất Việt Nam, nơi đặt trung tâm R&D phần mềm của Toshiba',
          category: 'Trụ sở chính HQ',
        },
      ];
    } else if (compNameLower.includes('misa')) {
      companyVideo = null;
      galleryPhotos = [
        {
          url: '/images/companies/photos/misa-1.jpg',
          title: 'Tòa nhà văn phòng MISA - Trụ sở làm việc công nghệ cao',
          desc: 'Không gian làm việc năng động của hàng ngàn kỹ sư phần mềm SaaS',
          category: 'Trụ sở MISA',
        },
        {
          url: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80',
          title: 'Không gian sáng tạo & Co-working MISA',
          desc: 'Môi trường mở chuẩn mực cho các đội ngũ phát triển sản phẩm',
          category: 'Văn phòng mở',
        },
        {
          url: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=80',
          title: 'Khu vực tiện ích & Tái tạo năng lượng nhân sự MISA',
          desc: 'Văn hóa doanh nghiệp cởi mở, khuyến khích sáng tạo không giới hạn',
          category: 'Tiện ích',
        },
      ];
    } else if (compNameLower.includes('vib')) {
      companyVideo = null;
      galleryPhotos = [
        {
          url: '/images/companies/photos/vib-1.jpg',
          title: 'Tòa nhà Sailing Tower - Trung tâm điều hành VIB',
          desc: 'Cao ốc văn phòng hạng B+ biểu tượng cánh buồm tại Quận 1, TP.HCM',
          category: 'Trụ sở VIB',
        },
        {
          url: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80',
          title: 'Không gian ngân hàng số & Digital Banking Hub',
          desc: 'Môi trường làm việc trẻ trung, tiên phong dịch vụ số hóa',
          category: 'Digital Hub',
        },
        {
          url: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=80',
          title: 'Khu vực làm việc chuyên viên tài chính VIB',
          desc: 'Cơ sở hạ tầng đồng bộ đạt chuẩn quốc tế',
          category: 'Không gian làm việc',
        },
      ];
    } else if (compNameLower.includes('vinhomes') || compNameLower.includes('vingroup')) {
      companyVideo = null;
      galleryPhotos = [
        {
          url: '/images/companies/covers/vinhomes-cover.jpg',
          title: 'Tòa nhà Symphony - Trụ sở chính Vinhomes Riverside, Long Biên, Hà Nội',
          desc: 'Trụ sở điều hành đẳng cấp quốc tế của tập đoàn bất động sản số 1 Việt Nam',
          category: 'Trụ sở chính',
        },
        {
          url: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80',
          title: 'Tòa Landmark 81 - Biểu tượng phát triển Vinhomes Central Park',
          desc: 'Trung tâm tài chính, thương mại và văn phòng biểu tượng tại TP. Hồ Chí Minh',
          category: 'Biểu tượng Landmark',
        },
      ];
    } else if (compNameLower.includes('hòa phát') || compNameLower.includes('hoa phat')) {
      companyVideo = null;
      galleryPhotos = [
        {
          url: '/images/companies/covers/hoaphat-cover.jpg',
          title: 'Tòa nhà Hòa Phát - 66 Nguyễn Du, Hai Bà Trưng, Hà Nội',
          desc: 'Trụ sở chính tập đoàn công nghiệp sản xuất thép hàng đầu Đông Nam Á',
          category: 'Trụ sở chính HQ',
        },
        {
          url: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=1200&q=80',
          title: 'Khu liên hợp gang thép Hòa Phát Dung Quất',
          desc: 'Tổ hợp công nghiệp quy mô hiện đại tầm cỡ khu vực',
          category: 'Khu liên hợp Dung Quất',
        },
      ];
    } else if (compNameLower.includes('ssi')) {
      companyVideo = null;
      galleryPhotos = [
        {
          url: '/images/companies/covers/ssi-cover.jpg',
          title: 'Tòa nhà SSI - 72 Nguyễn Huệ, Bến Nghé, Quận 1, TP. Hồ Chí Minh',
          desc: 'Trụ sở chính định chế tài chính & chứng khoán hàng đầu Việt Nam',
          category: 'Trụ sở chính HQ',
        },
        {
          url: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80',
          title: 'Chi nhánh SSI Hà Nội - 1C Ngô Quyền, Hoàn Kiếm, Hà Nội',
          desc: 'Trung tâm giao dịch chứng khoán và quản lý tài sản tại thủ đô',
          category: 'Chi nhánh Hà Nội',
        },
      ];
    } else if (compNameLower.includes('novaland')) {
      companyVideo = null;
      galleryPhotos = [
        {
          url: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80',
          title: 'Novaland Gallery - 65 Nguyễn Du, Bến Nghé, Quận 1, TP.HCM',
          desc: 'Trung tâm triển lãm dự án và điều hành trọng điểm của Novaland Group',
          category: 'Trụ sở Novaland',
        },
      ];
    } else {
      // Các công ty khác: Tự động gán bộ sưu tập 3 ảnh văn phòng tương ứng ngành nghề & ảnh bìa công ty
      companyVideo = null;
      const cCover = companyTheme.coverPhoto || selectedCompany.cover || '/images/companies/covers/mb-cover.jpg';
      galleryPhotos = [
        {
          url: cCover,
          title: `Trụ sở làm việc chính tại ${selectedCompany.shortName || selectedCompany.name}`,
          desc: `Cơ sở vật chất hiện đại, đáp ứng tiêu chuẩn làm việc chuyên nghiệp của ${selectedCompany.shortName || selectedCompany.name}`,
          category: 'Trụ sở chính',
        },
        {
          url: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80',
          title: 'Không gian làm việc & Phòng họp trao đổi chuyên môn',
          desc: 'Thiết kế mở, tối ưu hóa sự phối hợp giữa các đội ngũ dự án',
          category: 'Văn phòng mở',
        },
        {
          url: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=80',
          title: 'Khu vực kết nối & Tiện ích nội bộ doanh nghiệp',
          desc: 'Môi trường làm việc năng động, gắn kết nhân sự và khuyến khích đổi mới sáng tạo',
          category: 'Văn hóa & Tiện ích',
        },
      ];
    }

    // Ảnh bìa banner toàn cảnh thực tế (Panoramic Corporate Cover)
    const companyCoverImage = companyTheme.coverPhoto || (
      isFpt
        ? '/images/companies/covers/fpt-cover.jpg'
        : isMb
        ? '/images/companies/covers/mb-cover.jpg'
        : isViettel
        ? '/images/companies/covers/viettel-cover.jpg'
        : isVinamilk
        ? '/images/companies/covers/vinamilk-cover.jpg'
        : isToshiba
        ? '/images/companies/covers/toshiba-cover.jpg'
        : selectedCompany.coverImage ||
          selectedCompany.cover ||
          'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80'
    );

    // Danh sách ngành nghề thực tế
    const industryTags = [
      selectedCompany.industry || 'IT - Phần mềm',
      extras.ownership || 'Tập đoàn Công nghệ',
      selectedCompany.size || '10.000+ nhân sự',
      'Doanh nghiệp đã xác thực',
    ];

    // Danh sách phòng ban tuyển dụng tính toán trực tiếp từ jobsList thực tế 100%
    const deptCounts = {};
    jobsList.forEach((j) => {
      const dName = j.department || (
        (j.title || '').toLowerCase().includes('qa') || (j.title || '').toLowerCase().includes('test')
          ? 'Kiểm thử & Đảm bảo chất lượng'
          : (j.title || '').toLowerCase().includes('brse') || (j.title || '').toLowerCase().includes('quản lý')
          ? 'Quản lý dự án & Cầu nối'
          : 'Kỹ thuật & Phát triển phần mềm'
      );
      j.department = dName;
      deptCounts[dName] = (deptCounts[dName] || 0) + 1;
    });
    const departmentsList = Object.entries(deptCounts).map(([name, count]) => ({
      name,
      count,
    }));

    // Lọc danh sách việc làm hiển thị theo phòng ban đang chọn
    const displayedJobs = selectedDept
      ? jobsList.filter((j) => (j.department || 'Kỹ thuật & Phát triển phần mềm') === selectedDept.name)
      : jobsList;

    // Danh sách cơ sở văn phòng thực tế thích ứng chuẩn từng công ty
    const officeSites = isMb
      ? [
          {
            id: 1,
            title: 'Tòa nhà MB Grand Tower (Trụ sở chính HQ)',
            tag: 'Trụ sở chính HQ',
            address: 'Số 63 Lê Văn Lương, P. Trung Hòa, Q. Cầu Giấy, Hà Nội',
            image: '/images/companies/photos/mb-1.jpg',
            meta: 'Tòa tháp biểu tượng 25 tầng nổi, 4 tầng hầm • 45.000m² sàn • 2.500 CBNV',
            features: 'Trung tâm dữ liệu Tier 3+, Digital Banking Innovation Lab, Canteen & Lounge hạng sang',
          },
          {
            id: 2,
            title: 'Tòa nhà MB Sunny Tower (Chi nhánh Miền Nam)',
            tag: 'Chi nhánh Miền Nam',
            address: 'Số 259 Trần Hưng Đạo, P. Cô Giang, Quận 1, TP. Hồ Chí Minh',
            image: '/images/companies/photos/mb-3.jpg',
            meta: 'Cao ốc tài chính hạng A 22 tầng • Trung tâm kinh doanh trọng điểm phía Nam',
            features: 'Phòng giao dịch khách hàng VIP (MB Private), Không gian làm việc Agile hiện đại',
          },
        ]
      : isToshiba
      ? [
          {
            id: 1,
            title: 'Keangnam Hanoi Landmark Tower (Trụ sở TSDV)',
            tag: 'Trụ sở chính HQ',
            address: 'Tầng 16, Tòa nhà Keangnam Landmark 72, Đường Phạm Hùng, Q. Nam Từ Liêm, Hà Nội',
            image: '/images/companies/photos/toshiba-1.jpg',
            meta: 'Tổ hợp công nghệ phần mềm nhúng chuẩn Nhật Bản • 1.000 kỹ sư công nghệ',
            features: 'Phòng Lab kiểm thử phần cứng nhúng, IoT Automotive Lab, Không gian đào tạo tiếng Nhật',
          },
        ]
      : isViettel
      ? [
          {
            id: 1,
            title: 'Tòa nhà Trụ sở Tập đoàn Viettel (Cầu Giấy, Hà Nội)',
            tag: 'Trụ sở chính HQ',
            address: 'Lô D26, Khu đô thị mới Cầu Giấy, P. Yên Hòa, Q. Cầu Giấy, Hà Nội',
            image: '/images/companies/photos/viettel-1.jpg',
            meta: 'Tòa tháp biểu tượng hình Oval đạt chuẩn xanh quốc tế • 3.500 chuyên gia',
            features: 'Trung tâm điều hành mạng lưới toàn cầu (NOC), Viện nghiên cứu công nghệ cao Viettel High Tech',
          },
          {
            id: 2,
            title: 'Tòa nhà Viettel Complex (Quận 10, TP.HCM)',
            tag: 'Chi nhánh Miền Nam',
            address: 'Số 285 Cách Mạng Tháng 8, Phường 12, Quận 10, TP. Hồ Chí Minh',
            image: '/images/companies/photos/viettel-2.jpg',
            meta: 'Tổ hợp cao ốc văn phòng hạng A 28 tầng • Trụ sở Viettel TP.HCM',
            features: 'Trung tâm dữ liệu Cloud IDC Tier 3, Trung tâm trải nghiệm công nghệ 5G và IoT',
          },
        ]
      : isVinamilk
      ? [
          {
            id: 1,
            title: 'Tòa nhà Vinamilk Tower (Trụ sở chính)',
            tag: 'Trụ sở chính HQ',
            address: 'Số 10 Tân Trào, P. Tân Phú, Quận 7, TP. Hồ Chí Minh',
            image: '/images/companies/photos/vinamilk-1.jpg',
            meta: 'Tòa tháp sinh thái hiện đại tại khu đô thị Phú Mỹ Hưng • 1.500 nhân sự',
            features: 'Hệ thống tự động hóa tòa nhà BMS, Căn tin dinh dưỡng chuẩn quốc tế, Khu vực nghiên cứu sản phẩm R&D',
          },
          {
            id: 2,
            title: 'Chi nhánh Hà Nội (Tòa nhà Charmvit Tower)',
            tag: 'Văn phòng Hà Nội',
            address: 'Số 117 Trần Duy Hưng, P. Trung Hòa, Q. Cầu Giấy, Hà Nội',
            image: '/images/companies/photos/vinamilk-2.jpg',
            meta: 'Văn phòng điều hành kinh doanh và phân phối toàn khu vực miền Bắc',
            features: 'Trung tâm quản lý chuỗi cung ứng SAP ERP, Phòng họp hội thảo trực tuyến đa điểm',
          },
        ]
      : isFpt
      ? [
          {
            id: 1,
            title: 'Trụ sở chính: Tòa nhà FPT Tower, Cầu Giấy, Hà Nội',
            tag: 'Trụ sở chính HQ',
            address: 'Số 10 Phạm Văn Bạch, P. Dịch Vọng Hậu, Q. Cầu Giấy, Hà Nội',
            image: '/images/companies/photos/fpt-logo-banner.jpg',
            meta: 'Tổ hợp văn phòng 22 tầng • 100.000m² sàn • 9.000 CBNV',
            features: 'Viện nghiên cứu AI, Trung tâm An ninh mạng (SOC), Canteen 5 sao sức chứa 2.000 người',
          },
          {
            id: 2,
            title: 'Cơ sở phía Nam: F-Town Campus, Khu công nghệ cao TP.HCM',
            tag: 'Campus phía Nam',
            address: 'Đường D1, Khu Công Nghệ Cao, TP. Thủ Đức, TP. Hồ Chí Minh',
            image: '/images/companies/photos/fpt-2.jpg',
            meta: 'Tổ hợp Campus 3 phân khu chuẩn LEED Silver • 10.000 kỹ sư',
            features: 'Phòng Lab IoT, Không gian làm việc xanh ngoài trời, Sân bóng đá & Gym thể thao',
          },
          {
            id: 3,
            title: 'Cơ sở miền Trung: FPT Complex, Khu đô thị FPT City, Đà Nẵng',
            tag: 'Campus miền Trung',
            address: 'Đường Nam Kỳ Khởi Nghĩa, P. Hòa Hải, Q. Ngũ Hành Sơn, Đà Nẵng',
            image: '/images/companies/photos/fpt-3.jpg',
            meta: 'Công trình kiến trúc xanh thông minh hình trống đồng • 10.000 nhân sự',
            features: 'Tự cấp 30% năng lượng mặt trời, Bể bơi vô cực, Công viên cây xanh nội khu',
          },
        ]
      : compNameLower.includes('misa')
      ? [
          {
            id: 1,
            title: 'Tòa nhà MISA - Tầng 9, Technosoft Building',
            tag: 'Trụ sở MISA HQ',
            address: 'Ngõ 19 Duy Tân, P. Dịch Vọng Hậu, Q. Cầu Giấy, Hà Nội',
            image: '/images/companies/photos/misa-1.jpg',
            meta: 'Tòa nhà công nghệ phần mềm SaaS hàng đầu Việt Nam',
            features: 'Trung tâm phát triển giải pháp kế toán số & ERP, Không gian mở năng động',
          },
        ]
      : compNameLower.includes('vib')
      ? [
          {
            id: 1,
            title: 'Tòa nhà Sailing Tower (Trụ sở chính VIB)',
            tag: 'Trụ sở chính HQ',
            address: 'Số 111A Pasteur, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
            image: '/images/companies/photos/vib-1.jpg',
            meta: 'Cao ốc tài chính cao cấp trung tâm tài chính Quận 1',
            features: 'Trung tâm điều hành ngân hàng số MyVIB, Không gian làm việc Agile',
          },
        ]
      : compNameLower.includes('vinhomes') || compNameLower.includes('vingroup')
      ? [
          {
            id: 1,
            title: 'Tòa nhà Symphony (Trụ sở chính Vinhomes)',
            tag: 'Trụ sở chính HQ',
            address: 'Đường Chu Huy Mân, KĐT Sinh thái Vinhomes Riverside, P. Phúc Đồng, Q. Long Biên, Hà Nội',
            image: '/images/companies/covers/vinhomes-cover.jpg',
            meta: 'Trụ sở điều hành bất động sản cao cấp hàng đầu Việt Nam',
            features: 'Khuôn viên sinh thái xanh, trung tâm điều hành Smart City',
          },
        ]
      : compNameLower.includes('hòa phát') || compNameLower.includes('hoa phat')
      ? [
          {
            id: 1,
            title: 'Tòa nhà Hòa Phát (Trụ sở Tập đoàn)',
            tag: 'Trụ sở chính HQ',
            address: 'Số 66 Nguyễn Du, Phường Nguyễn Du, Quận Hai Bà Trưng, Hà Nội',
            image: '/images/companies/covers/hoaphat-cover.jpg',
            meta: 'Tòa nhà văn phòng tập đoàn công nghiệp số 1 Việt Nam',
            features: 'Hội sở điều hành chuỗi cung ứng công nghiệp và xuất khẩu quốc tế',
          },
        ]
      : compNameLower.includes('ssi')
      ? [
          {
            id: 1,
            title: 'Tòa nhà SSI (Trụ sở chính)',
            tag: 'Trụ sở chính HQ',
            address: 'Số 72 Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
            image: '/images/companies/covers/ssi-cover.jpg',
            meta: 'Tòa nhà tài chính chứng khoán tại phố đi bộ Nguyễn Huệ',
            features: 'Sàn giao dịch chứng khoán số hóa, phòng tư vấn tài chính khách hàng VIP',
          },
          {
            id: 2,
            title: 'Chi nhánh SSI Hà Nội',
            tag: 'Chi nhánh Hà Nội',
            address: 'Số 1C Ngô Quyền, Phường Lý Thái Tổ, Quận Hoàn Kiếm, Hà Nội',
            image: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80',
            meta: 'Trung tâm giao dịch tài chính thủ đô',
            features: 'Đội ngũ chuyên viên phân tích thị trường vĩ mô và môi giới chuyên sâu',
          },
        ]
      : compNameLower.includes('novaland')
      ? [
          {
            id: 1,
            title: 'Novaland Gallery (Trụ sở điều hành)',
            tag: 'Trụ sở Novaland',
            address: 'Số 65 Nguyễn Du, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
            image: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80',
            meta: 'Trung tâm triển lãm dự án bất động sản và điều hành Novaland Group',
            features: 'Không gian trải nghiệm dự án đa phương tiện, sảnh đón tiếp sang trọng',
          },
        ]
      : compNameLower.includes('sunhouse')
      ? [
          {
            id: 1,
            title: 'Tòa nhà Sunhouse Group (Trụ sở chính)',
            tag: 'Trụ sở chính HQ',
            address: 'Tầng 12, Tòa nhà Richy Tower, Số 35 Mạc Thái Tổ, P. Yên Hòa, Q. Cầu Giấy, Hà Nội',
            image: '/images/companies/covers/hoaphat-cover.jpg',
            meta: 'Hội sở điều hành tập đoàn gia dụng nhà bếp quốc gia',
            features: 'Phòng R&D công nghệ gia dụng thông minh, showroom sản phẩm thế hệ mới',
          },
        ]
      : compNameLower.includes('bcons')
      ? [
          {
            id: 1,
            title: 'Tòa nhà Bcons Tower I (Hội sở chính)',
            tag: 'Trụ sở Bcons',
            address: 'Số 176/1 - 176/3 Nguyễn Văn Thương, Phường 25, Quận Bình Thạnh, TP. Hồ Chí Minh',
            image: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80',
            meta: 'Tòa tháp văn phòng điều hành tập đoàn đầu tư xây dựng Bcons',
            features: 'Trung tâm quản lý dự án nhà ở vừa túi tiền, phòng thiết kế kiến trúc chuẩn xanh',
          },
        ]
      : compNameLower.includes('esuhai')
      ? [
          {
            id: 1,
            title: 'Tòa nhà Esuhai Group',
            tag: 'Trụ sở chính',
            address: 'Số 40/12 - 40/14 Ấp Bắc, Phường 13, Quận Tân Bình, TP. Hồ Chí Minh',
            image: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80',
            meta: 'Trung tâm đào tạo tiếng Nhật và phát triển nguồn nhân lực chất lượng cao',
            features: 'Hệ thống lớp học chuẩn văn hóa Nhật Bản Kaizen, phòng phỏng vấn trực tuyến Tokyo',
          },
        ]
      : compNameLower.includes('concentrix')
      ? [
          {
            id: 1,
            title: 'Concentrix Services Vietnam (Công viên phần mềm Quang Trung)',
            tag: 'Văn phòng chính',
            address: 'Tòa nhà QTSC 9, Công viên phần mềm Quang Trung, P. Tân Chánh Hiệp, Quận 12, TP. Hồ Chí Minh',
            image: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80',
            meta: 'Tập đoàn đa quốc gia giải pháp trải nghiệm khách hàng (CX) công nghệ cao',
            features: 'Không gian làm việc toàn cầu 24/7, phòng giải trí & khu vực nghỉ ngơi hiện đại',
          },
        ]
      : compNameLower.includes('crossing')
      ? [
          {
            id: 1,
            title: 'Văn phòng Du lịch Crossing Việt Nam',
            tag: 'Trụ sở điều hành',
            address: 'Tòa nhà Machinco, Số 10 Trần Phú, P. Mộ Lao, Q. Hà Đông, Hà Nội',
            image: companyCoverImage,
            meta: 'Trung tâm điều hành tour du lịch lữ hành quốc tế Inbound & Outbound',
            features: 'Không gian làm việc linh hoạt, đội ngũ tư vấn lữ hành chuyên nghiệp',
          },
        ]
      : [
          // Cơ sở cho công ty hiện tại (chuẩn theo thông tin & địa điểm của chính công ty đó)
          {
            id: 1,
            title: `Trụ sở văn phòng: ${selectedCompany.name}`,
            tag: 'Trụ sở làm việc',
            address: selectedCompany.location
              ? `${selectedCompany.location}, Việt Nam`
              : 'Hà Nội & TP. Hồ Chí Minh, Việt Nam',
            image: companyCoverImage,
            meta: `Quy mô: ${selectedCompany.size || 'Toàn quốc'} • Doanh nghiệp xác thực`,
            features: `Không gian làm việc mở, cơ sở hạ tầng công nghệ và môi trường chuẩn chuyên nghiệp của ${selectedCompany.shortName || selectedCompany.name}`,
          },
          {
            id: 2,
            title: `Trung tâm vận hành & Phòng hội thảo nghiệp vụ`,
            tag: 'Không gian mở',
            address: selectedCompany.location
              ? `${selectedCompany.location}, Việt Nam`
              : 'Trung tâm kinh doanh, Việt Nam',
            image: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80',
            meta: 'Môi trường làm việc linh hoạt, phòng họp hội nghị đa năng',
            features: 'Trang thiết bị hiện đại kết nối trực tuyến, tối ưu hóa phối hợp liên phòng ban',
          },
        ];

    return (
      <div
        className="mccain-page-root"
        style={{
          '--custom-hex': companyTheme.customHex,
          '--background-texture': companyTheme.bgImage || "url('/images/background-texture.svg')",
          background: companyTheme.bgImage
            ? `${companyTheme.pageBgGradient}, ${companyTheme.bgImage} top center / cover no-repeat fixed`
            : undefined,
        }}
      >
        <div className="container" style={{ maxWidth: '1280px' }}>
          {/* Breadcrumb Navigation chuẩn Built In (Companies > Company Name > Overview) */}
          <div className="builtin-breadcrumb-bar mb-3">
            <div className="builtin-breadcrumb-inner">
              <nav aria-label="breadcrumb" className="d-flex align-items-center gap-2 flex-wrap">
                <button
                  type="button"
                  className="builtin-breadcrumb-link"
                  onClick={() => setSearchParams({})}
                  title="Quay lại danh sách công ty"
                >
                  Công ty
                </button>
                <FaChevronRight size={10} className="builtin-breadcrumb-sep" />
                <button
                  type="button"
                  className="builtin-breadcrumb-link"
                  onClick={() => {
                    handleScrollToSection('overview', 'company-overview-section');
                  }}
                  title={selectedCompany.name}
                >
                  {selectedCompany.shortName || selectedCompany.name}
                </button>
                <FaChevronRight size={10} className="builtin-breadcrumb-sep" />
                <span className="builtin-breadcrumb-active">
                  {companyTab === 'jobs'
                    ? 'Việc làm'
                    : companyTab === 'offices'
                    ? 'Cơ sở & Văn phòng'
                    : companyTab === 'tech'
                    ? 'Công nghệ sử dụng'
                    : 'Tổng quan'}
                </span>
              </nav>

              <button
                type="button"
                className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1.5 py-1 px-3 rounded-pill bg-white"
                onClick={handleShare}
                title="Chia sẻ liên kết công ty"
              >
                <FaShareAlt size={11} />
                <span style={{ fontSize: '12px' }}>Chia sẻ</span>
              </button>
            </div>
          </div>

          <div className="row g-4">
            {/* CỘT TRÁI (~28%): Sticky Sidebar McCain Foods */}
            <div className="col-12 col-lg-4 col-xl-3">
              <div className="mccain-sidebar-sticky">
                {/* Thẻ 1: Logo, Tên công ty, Nút Lưu & Danh sách thông số nhanh */}
                <div className="mccain-sidebar-card">
                  <div className="mccain-sidebar-logo-wrap">
                    <div className="mccain-sidebar-logo-box">
                      {resolveCompanyLogo(selectedCompany) ? (
                        <img
                          src={resolveCompanyLogo(selectedCompany)}
                          alt={selectedCompany.name}
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                            if (e.currentTarget.nextElementSibling) {
                              e.currentTarget.nextElementSibling.style.display = 'flex';
                            }
                          }}
                        />
                      ) : null}
                      <div
                        className={`fw-bold text-dark ${!resolveCompanyLogo(selectedCompany) ? 'd-flex' : 'd-none'} align-items-center justify-content-center w-100 h-100 fs-3`}
                        style={{ background: '#F8FAFC', borderRadius: '6px' }}
                      >
                        {(selectedCompany.shortName || selectedCompany.name).charAt(0).toUpperCase()}
                      </div>
                    </div>
                  </div>

                  <h1 className="mccain-sidebar-title">
                    {selectedCompany.name}
                  </h1>

                  <button
                    type="button"
                    className={`mccain-sidebar-save-btn ${isFollowed ? 'mccain-sidebar-save-btn--active' : ''}`}
                    onClick={handleToggleFollow}
                  >
                    <span>{isFollowed ? '♥' : '♡'}</span>
                    <span>{isFollowed ? 'ĐÃ THEO DÕI' : 'THEO DÕI CÔNG TY'}</span>
                  </button>

                  <div className="mccain-metadata-list">
                    <div className="mccain-metadata-item">
                      <span className="mccain-meta-icon--hq">HQ</span>
                      <div className="mccain-meta-text">
                        <span className="mccain-meta-label">Trụ sở chính:</span>
                        <span className="mccain-meta-val">{extras.hq || selectedCompany.location}</span>
                      </div>
                    </div>

                    <div className="mccain-metadata-item">
                      <span className="mccain-meta-icon"><FaBuilding /></span>
                      <div className="mccain-meta-text">
                        <span className="mccain-meta-label">Tổng số văn phòng:</span>
                        <span className="mccain-meta-val">{extras.officesCount || '30+'} cơ sở</span>
                      </div>
                    </div>

                    <div className="mccain-metadata-item">
                      <span className="mccain-meta-icon"><FaUsers /></span>
                      <div className="mccain-meta-text">
                        <span className="mccain-meta-label">Quy mô nhân sự:</span>
                        <span className="mccain-meta-val">{companyTheme.size || selectedCompany.size || extras.size || '10.000+ nhân sự'}</span>
                      </div>
                    </div>

                    <div className="mccain-metadata-item">
                      <span className="mccain-meta-icon"><FaCalendarAlt /></span>
                      <div className="mccain-meta-text">
                        <span className="mccain-meta-label">Năm thành lập:</span>
                        <span className="mccain-meta-val">{extras.founded || '1988'}</span>
                      </div>
                    </div>

                    {companyWebsite && (
                      <div className="mccain-metadata-item">
                        <span className="mccain-meta-icon"><FaGlobe /></span>
                        <div className="mccain-meta-text">
                          <span className="mccain-meta-label">Trang web:</span>
                          <a
                            href={companyWebsite}
                            target="_blank"
                            rel="noreferrer"
                            className="mccain-meta-link"
                          >
                            <span>{companyWebsite.replace('https://', '').replace(/\/$/, '')}</span>
                            <span style={{ fontSize: '11px' }}>↗</span>
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Thẻ 2: Vị trí đang mở tuyển dụng (Tích hợp lọc trực tiếp) */}
                <div className="mccain-sidebar-card">
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <h3 className="mccain-hiring-title m-0">Vị trí đang tuyển dụng</h3>
                    {selectedDept && (
                      <button
                        type="button"
                        className="btn btn-link text-primary p-0 text-decoration-none small"
                        style={{ fontSize: '12px' }}
                        onClick={() => setSelectedDept(null)}
                      >
                        ✕ Bỏ lọc
                      </button>
                    )}
                  </div>
                  <div className="d-flex flex-column">
                    {departmentsList.map((dept, dIdx) => {
                      const isActive = selectedDept?.name === dept.name;
                      return (
                        <button
                          key={dIdx}
                          type="button"
                          className={`mccain-dept-item ${isActive ? 'mccain-dept-item--active' : ''}`}
                          onClick={() => {
                            setSelectedDept(isActive ? null : dept);
                            handleScrollToSection('jobs', 'company-jobs-section');
                          }}
                        >
                          <span>{dept.name}</span>
                          <span className="mccain-dept-num">
                            <span>{dept.count}</span>
                            <span style={{ fontSize: '11px', color: '#9CA3AF' }}>›</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* CỘT PHẢI (~72%): Khối nội dung chính */}
            <div className="col-12 col-lg-8 col-xl-9">
              {/* 1. Thẻ Cover Banner ảnh thực tế toàn cảnh của doanh nghiệp */}
              <div className="mccain-hero-banner-card" id="company-overview-section">
                <div className="mccain-hero-banner-visual mccain-hero-banner-visual--cover">
                  <img
                    src={companyCoverImage}
                    alt={`${selectedCompany.name} cover`}
                    className="mccain-banner-cover-photo"
                  />
                </div>

                {/* Thanh Sub-Nav gắn liền dưới mép banner */}
                <div className="mccain-subnav-bar">
                  <button
                    type="button"
                    className={`mccain-subnav-tab ${companyTab === 'overview' ? 'mccain-subnav-tab--active' : ''}`}
                    onClick={() => handleScrollToSection('overview', 'company-overview-section')}
                  >
                    Tổng quan
                  </button>
                  <button
                    type="button"
                    className={`mccain-subnav-tab ${companyTab === 'jobs' ? 'mccain-subnav-tab--active' : ''}`}
                    onClick={() => handleScrollToSection('jobs', 'company-jobs-section')}
                  >
                    Việc làm ({displayedJobs.length})
                  </button>
                  <button
                    type="button"
                    className={`mccain-subnav-tab ${companyTab === 'offices' ? 'mccain-subnav-tab--active' : ''}`}
                    onClick={() => handleScrollToSection('offices', 'company-offices-section')}
                  >
                    Cơ sở &amp; Hybrid
                  </button>
                  <button
                    type="button"
                    className={`mccain-subnav-tab ${companyTab === 'tech' ? 'mccain-subnav-tab--active' : ''}`}
                    onClick={() => handleScrollToSection('tech', 'company-tech-section')}
                  >
                    Công nghệ sử dụng
                  </button>
                </div>

                {/* Phần thân dưới banner: Dải tag, Tiêu đề sứ mệnh & Giới thiệu */}
                <div className="mccain-banner-body">
                  <div className="mccain-industry-pills">
                    {industryTags.map((tag, tIdx) => (
                      <span key={tIdx} className="mccain-industry-pill">
                        {tag}
                      </span>
                    ))}
                  </div>

                  <h2 className="mccain-main-headline">
                    "{extras.tagline || `Tại ${selectedCompany.name}, chúng tôi hiểu rõ tầm quan trọng của công nghệ và sự đổi mới trong đời sống xã hội.`}"
                  </h2>

                  <p className="mccain-main-lead">
                    {selectedCompany.description ||
                      `${selectedCompany.name} luôn tin tưởng rằng sự kết nối và đồng hành cùng các đội ngũ, đối tác và cộng đồng sẽ tạo ra bước phát triển bền vững và thay đổi tích cực cho hôm nay và các thế hệ mai sau. Với năng lực công nghệ và đội ngũ nhân sự tận tâm, chúng tôi kiến tạo các giải pháp hàng đầu vươn tầm thế giới.`}
                  </p>
                </div>
              </div>

              {/* 2. Khối Media & Văn hóa: Video văn hóa (nếu có) + Thẻ thương hiệu + Bộ sưu tập ảnh chuẩn */}
              {companyVideo ? (
                <div className="mccain-media-row" id="company-media-section">
                  {/* Bên trái: Video văn hóa doanh nghiệp phát TRỰC TIẾP TẠI ĐÂY */}
                  <div
                    className="mccain-video-box"
                    style={{
                      position: 'relative',
                      background: '#0F172A',
                      overflow: 'hidden',
                    }}
                  >
                    {isInlineVideoPlaying ? (
                      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
                        <iframe
                          title={companyVideo.title}
                          src={`${companyVideo.youtubeUrl}?autoplay=1&rel=0`}
                          style={{
                            width: '100%',
                            height: '100%',
                            border: 0,
                            display: 'block',
                          }}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          referrerPolicy="strict-origin-when-cross-origin"
                          allowFullScreen
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsInlineVideoPlaying(false);
                          }}
                          style={{
                            position: 'absolute',
                            top: '8px',
                            right: '8px',
                            zIndex: 10,
                            background: 'rgba(15, 23, 42, 0.85)',
                            color: '#FFFFFF',
                            border: '1px solid rgba(255, 255, 255, 0.3)',
                            borderRadius: '4px',
                            padding: '4px 10px',
                            fontSize: '11.5px',
                            fontWeight: '700',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.3)',
                          }}
                          title="Đóng video thu nhỏ về ảnh bìa"
                        >
                          ✕ Thu nhỏ
                        </button>
                      </div>
                    ) : (
                      <div
                        style={{ position: 'relative', width: '100%', height: '100%', cursor: 'pointer' }}
                        onClick={() => setIsInlineVideoPlaying(true)}
                        title={`Phát trực tiếp: ${companyVideo.title}`}
                      >
                        <img
                          src={companyVideo.thumb}
                          alt={companyVideo.title}
                          className="mccain-video-img"
                        />
                        <div
                          className="mccain-play-btn"
                          title={companyVideo.title}
                        >
                          <FaPlay size={18} />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Bên phải: Xếp dọc Thẻ thương hiệu & Xem bộ sưu tập 3 ảnh */}
                  <div className="mccain-media-stack">
                    <div className="mccain-brand-tile">
                      <img src={resolveCompanyLogo(selectedCompany)} alt={selectedCompany.name} />
                    </div>

                    <div
                      className="mccain-gallery-tile"
                      onClick={() => {
                        setGalleryPhotoIndex(0);
                        setIsGalleryModalOpen(true);
                      }}
                    >
                      <img
                        src={galleryPhotos[0]?.url}
                        alt="Không gian làm việc"
                      />
                      <div className="mccain-gallery-overlay">
                        <FaImage size={20} />
                        <span className="mccain-gallery-text">XEM BỘ SƯU TẬP ẢNH (3 ẢNH)</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mccain-media-row mccain-media-row--no-video" id="company-media-section" style={{ gridTemplateColumns: '1fr 1.6fr' }}>
                  <div className="mccain-brand-tile" style={{ height: '140px' }}>
                    <img src={resolveCompanyLogo(selectedCompany)} alt={selectedCompany.name} style={{ maxHeight: '72px' }} />
                  </div>

                  <div
                    className="mccain-gallery-tile"
                    style={{ height: '140px' }}
                    onClick={() => {
                      setGalleryPhotoIndex(0);
                      setIsGalleryModalOpen(true);
                    }}
                  >
                    <img
                      src={galleryPhotos[0]?.url}
                      alt="Không gian làm việc"
                    />
                    <div className="mccain-gallery-overlay">
                      <FaImage size={22} />
                      <span className="mccain-gallery-text">XEM BỘ SƯU TẬP ẢNH (3 ẢNH)</span>
                    </div>
                  </div>
                </div>
              )}

              {/* 3. Khối Việc làm mới đăng tuyển (Tích hợp lọc theo phòng ban) */}
              <div className="mccain-section-card" id="company-jobs-section">
                <div className="mccain-sec-header">
                  <div>
                    <h2 className="mccain-sec-title">
                      Việc làm mới đăng tuyển tại {selectedCompany.shortName || selectedCompany.name} ({displayedJobs.length})
                    </h2>
                    {selectedDept && (
                      <div className="d-flex align-items-center gap-2 mt-2">
                        <span className="badge bg-primary px-3 py-1 rounded-pill fw-semibold">
                          Đang lọc: {selectedDept.name} ({displayedJobs.length} việc làm)
                        </span>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary rounded-pill py-0 px-2"
                          style={{ fontSize: '12px' }}
                          onClick={() => setSelectedDept(null)}
                        >
                          ✕ Bỏ lọc
                        </button>
                      </div>
                    )}
                  </div>
                  <Link
                    to={`/jobs/search?keyword=${encodeURIComponent(selectedCompany.shortName || selectedCompany.name)}`}
                    className="mccain-sec-link"
                  >
                    XEM TẤT CẢ VIỆC LÀM ({jobsList.length}) →
                  </Link>
                </div>

                {/* Danh sách việc làm hiển thị chuẩn giao diện trang Tìm việc làm (/jobs) */}
                <div className="d-flex flex-column gap-3">
                  {(selectedDept ? displayedJobs : displayedJobs.slice(0, 8)).map((job) => {
                    const formattedJob = {
                      ...job,
                      company: {
                        id: selectedCompany.id,
                        name: selectedCompany.shortName || selectedCompany.name,
                        logoUrl: resolveCompanyLogo(selectedCompany),
                        size: selectedCompany.size || '1.000+ nhân sự',
                        verified: true,
                      },
                      category: {
                        name: job.department || 'Chuyên môn',
                      },
                      skills: job.skills || selectedCompany.skills?.slice(0, 3) || ['Kỹ năng chuyên môn', 'Làm việc nhóm'],
                    };
                    return (
                      <JobCard key={job.id} job={formattedJob} variant="search-item" />
                    );
                  })}
                </div>
              </div>

              {/* 4. Khối Cơ sở & Không gian làm việc tại TẬP ĐOÀN CÔNG NGHỆ FPT */}
              <div className="mccain-section-card" id="company-offices-section">
                <div className="mccain-sec-header">
                  <h2 className="mccain-sec-title">
                    Cơ sở &amp; Không gian làm việc tại {selectedCompany.name}
                  </h2>
                  <button
                    type="button"
                    className="btn btn-link mccain-sec-link p-0"
                    onClick={() => setIsOfficeModalOpen(true)}
                  >
                    TÌM HIỂU THÊM →
                  </button>
                </div>

                {/* Hộp thông tin Mô hình làm việc Hybrid / Flexible Workspace */}
                <div className="mccain-hybrid-box">
                  <div className="mccain-hybrid-header">
                    <FaBuilding className="text-primary" size={18} />
                    <h3 className="mccain-hybrid-title">Mô hình không gian làm việc</h3>
                  </div>
                  <div className="mccain-hybrid-sub">
                    {companyTheme.workModel || selectedCompany.workModel || 'Nhân sự kết hợp linh hoạt giữa làm việc từ xa và tại văn phòng hiện đại.'}
                  </div>
                  <p className="mccain-hybrid-body">
                    Tại tất cả các cơ sở và campus làm việc, chúng tôi tin rằng sự gắn kết và tinh thần đồng đội mang lại hiệu quả cao nhất. Tiêu chuẩn làm việc áp dụng chế độ đãi ngộ hàng đầu, trang bị đầy đủ máy tính cấu hình cao và không gian làm việc số hóa hiện đại.
                  </p>
                  <div className="mccain-flexible-pill">
                    Tiêu chuẩn làm việc: <strong>{companyTheme.workModel || selectedCompany.workModel || 'Mô hình Hybrid linh hoạt'}</strong>
                  </div>
                </div>

                {/* Built In Map Snippet: Trụ sở chính HQ */}
                <div className="builtin-map-card">
                  <div className="builtin-map-frame-wrap">
                    <iframe
                      title="Bản đồ vị trí trụ sở"
                      src={`https://www.google.com/maps?q=${encodeURIComponent(
                        companyTheme.address || companyTheme.location || selectedCompany.address || (officeSites[0] && officeSites[0].address) || 'Hà Nội'
                      )}&output=embed`}
                      className="builtin-map-iframe"
                      loading="lazy"
                    />
                  </div>
                  <div className="builtin-map-footer">
                    <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
                      <div className="d-flex align-items-center gap-2">
                        <span className="mccain-hq-badge">{officeSites[0]?.tag || 'HQ'}</span>
                        <strong className="text-dark fs-6">{officeSites[0]?.title || selectedCompany.name}</strong>
                      </div>
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                          companyTheme.address || companyTheme.location || selectedCompany.address || (officeSites[0] && officeSites[0].address) || 'Hà Nội'
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                        style={{ fontSize: '12px', borderRadius: '6px' }}
                      >
                        <span>Mở Google Maps</span>
                        <span>↗</span>
                      </a>
                    </div>
                    <div className="text-muted small mt-1">
                      📍 {companyTheme.address || companyTheme.location || selectedCompany.address || officeSites[0]?.address} • {officeSites[0]?.meta || 'Trụ sở chính làm việc'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 4. CÔNG NGHỆ VÀ CÔNG CỤ SỬ DỤNG (BUILT IN TECH STACK) */}
            <div className="mccain-section-card" id="company-tech-section">
              <div className="mccain-sec-header">
                <h3 className="mccain-sec-title">Công nghệ chúng tôi sử dụng (Technology We Use)</h3>
                <span className="badge bg-light text-dark border px-3 py-2 fw-bold" style={{ fontSize: '12px' }}>
                  {filteredTechStack.length} Công nghệ
                </span>
              </div>

              {/* Thanh Tabs chuẩn Built In (Alliant Credit Union): ENGINEERING, PRODUCT, SALES & MARKETING */}
              <div className="builtin-tech-tabs-nav">
                {[
                  { key: 'ENGINEERING', label: 'ENGINEERING' },
                  { key: 'PRODUCT', label: 'PRODUCT' },
                  { key: 'MARKETING', label: 'SALES & MARKETING' },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    className={`builtin-tech-tab-btn ${techPillar === tab.key ? 'builtin-tech-tab-btn--active' : ''}`}
                    onClick={() => setTechPillar(tab.key)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Lưới Tech Stack Card với Logo chính hãng và phân loại */}
              {filteredTechStack.length === 0 ? (
                <div className="p-4 text-center text-muted bg-light rounded border">
                  Chưa có công nghệ nào thuộc phân loại này được chọn.
                </div>
              ) : (
                <div className="builtin-tech-grid">
                  {filteredTechStack.map((tech, tIdx) => (
                    <div key={tIdx} className="builtin-tech-card">
                      <div className="builtin-tech-logo-wrap">
                        <img
                          src={tech.logo}
                          alt={tech.name}
                          className="builtin-tech-logo-img"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                            if (e.currentTarget.nextElementSibling) {
                              e.currentTarget.nextElementSibling.style.display = 'flex';
                            }
                          }}
                        />
                        <div className="builtin-tech-fallback-icon">
                          {tech.name.charAt(0)}
                        </div>
                      </div>
                      <div className="builtin-tech-info">
                        <div className="builtin-tech-name" title={tech.name}>
                          {tech.name}
                        </div>
                        <div className="builtin-tech-category">{tech.category}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* MODAL 1: VIDEO VĂN HÓA DOANH NGHIỆP */}
        {isVideoModalOpen && (
          <div className="mccain-modal-backdrop" onClick={() => setIsVideoModalOpen(false)}>
            <div
              className="mccain-modal-container"
              onClick={(e) => e.stopPropagation()}
              style={{ maxWidth: '820px' }}
            >
              <div className="mccain-modal-header">
                <h3 className="mccain-modal-title">
                  Văn hóa &amp; Môi trường làm việc tại {selectedCompany.name}
                </h3>
                <button
                  type="button"
                  className="mccain-modal-close-btn"
                  onClick={() => setIsVideoModalOpen(false)}
                >
                  <FaTimes />
                </button>
              </div>
              <div
                className="mccain-modal-body p-0"
                style={{
                  position: 'relative',
                  paddingBottom: '56.25%',
                  height: 0,
                  overflow: 'hidden',
                  background: '#000',
                }}
              >
                <iframe
                  title={companyVideo?.title || "Video văn hóa doanh nghiệp"}
                  src={companyVideo?.youtubeUrl ? `${companyVideo.youtubeUrl}?autoplay=1&rel=0` : ''}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    border: 0,
                  }}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              </div>
            </div>
          </div>
        )}

        {/* MODAL 2: BỘ SƯU TẬP ẢNH (GALLERY LIGHTBOX) */}
        {isGalleryModalOpen && (
          <div className="mccain-modal-backdrop" onClick={() => setIsGalleryModalOpen(false)}>
            <div
              className="mccain-modal-container"
              onClick={(e) => e.stopPropagation()}
              style={{ maxWidth: '980px' }}
            >
              <div className="mccain-modal-header">
                <div>
                  <h3 className="mccain-modal-title">
                    Bộ sưu tập Cơ sở &amp; Không gian làm việc
                  </h3>
                  <div className="text-muted small">
                    {galleryPhotos[galleryPhotoIndex]?.title} ({galleryPhotoIndex + 1}/{galleryPhotos.length})
                  </div>
                </div>
                <button
                  type="button"
                  className="mccain-modal-close-btn"
                  onClick={() => setIsGalleryModalOpen(false)}
                >
                  <FaTimes />
                </button>
              </div>
              <div className="mccain-modal-body">
                <div className="mccain-gallery-main-view">
                  <img src={galleryPhotos[galleryPhotoIndex].url} alt="" />
                  <button
                    type="button"
                    className="mccain-gallery-nav-btn mccain-gallery-nav-btn--prev"
                    onClick={() =>
                      setGalleryPhotoIndex((i) => (i > 0 ? i - 1 : galleryPhotos.length - 1))
                    }
                  >
                    <FaChevronLeft />
                  </button>
                  <button
                    type="button"
                    className="mccain-gallery-nav-btn mccain-gallery-nav-btn--next"
                    onClick={() =>
                      setGalleryPhotoIndex((i) => (i + 1) % galleryPhotos.length)
                    }
                  >
                    <FaChevronRight />
                  </button>
                </div>
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <div>
                    <span className="badge bg-primary me-2">
                      {galleryPhotos[galleryPhotoIndex]?.category}
                    </span>
                    <span className="fw-semibold text-dark">
                      {galleryPhotos[galleryPhotoIndex]?.desc}
                    </span>
                  </div>
                </div>
                <div className="mccain-gallery-strip">
                  {galleryPhotos.map((p, pIdx) => (
                    <div
                      key={pIdx}
                      className={`mccain-gallery-thumb ${
                        galleryPhotoIndex === pIdx ? 'mccain-gallery-thumb--active' : ''
                      }`}
                      onClick={() => setGalleryPhotoIndex(pIdx)}
                    >
                      <img src={p.url} alt="" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODAL 3: CHI TIẾT MẠNG LƯỚI CƠ SỞ & CAMPUS */}
        {isOfficeModalOpen && (
          <div className="mccain-modal-backdrop" onClick={() => setIsOfficeModalOpen(false)}>
            <div
              className="mccain-modal-container"
              onClick={(e) => e.stopPropagation()}
              style={{ maxWidth: '860px' }}
            >
              <div className="mccain-modal-header">
                <div>
                  <h3 className="mccain-modal-title">
                    Mạng lưới Cơ sở &amp; Văn phòng tại {selectedCompany.name}
                  </h3>
                  <div className="text-muted small">
                    Thông tin chi tiết các Campus và trung tâm nghiên cứu công nghệ
                  </div>
                </div>
                <button
                  type="button"
                  className="mccain-modal-close-btn"
                  onClick={() => setIsOfficeModalOpen(false)}
                >
                  <FaTimes />
                </button>
              </div>
              <div className="mccain-modal-body">
                <div className="d-flex flex-column gap-4">
                  {officeSites.map((site) => (
                    <div
                      key={site.id}
                      className="p-3 border rounded-3 bg-light d-flex flex-column flex-md-row gap-3"
                    >
                      <img
                        src={site.image}
                        alt={site.title}
                        style={{
                          width: '100%',
                          maxWidth: '240px',
                          height: '140px',
                          objectFit: 'cover',
                          borderRadius: '8px',
                        }}
                      />
                      <div className="d-flex flex-column justify-content-between">
                        <div>
                          <div className="d-flex align-items-center gap-2 mb-1">
                            <span className="badge bg-primary">{site.tag}</span>
                            <h4 className="fs-6 fw-bold text-dark m-0">{site.title}</h4>
                          </div>
                          <div className="text-muted small mb-2">📍 {site.address}</div>
                          <div className="text-secondary small mb-2">{site.meta}</div>
                          <div className="text-dark small fw-semibold">
                            ✨ Điểm nổi bật: {site.features}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // GIAO DIỆN CHÍNH: DANH SÁCH DOANH NGHIỆP HÀNG ĐẦU
  return (
    <div className="companies-page-root">
      {/* 1. HERO SECTION (Title + Search Bar - scrolls away naturally) */}
      <section className="builtin-companies-hero-wrap">
        <div className="builtin-hero-inner">
          <h1 className="builtin-hero-title">
            Khám phá các công ty công nghệ hàng đầu
          </h1>

          {/* Thanh tìm kiếm công ty (Search Bar) */}
          <form className="builtin-search-bar" onSubmit={handleSearchSubmit}>
            <FaSearch size={16} className="builtin-search-icon" />
            <input
              type="text"
              className="builtin-search-input"
              placeholder="Tìm kiếm công ty theo tên, kỹ năng, ngành nghề..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
            {searchInput && (
              <button
                type="button"
                className="builtin-search-clear"
                onClick={() => {
                  setSearchInput('');
                  updateFilters({ keyword: '', page: 1 });
                }}
                aria-label="Xóa từ khóa"
              >
                ✕
              </button>
            )}
            <button type="submit" className="builtin-search-submit-btn">
              Tìm công ty
            </button>
          </form>
        </div>
      </section>

      {/* 2. STICKY FILTER BAR (Cố định các button đi theo khi lướt xuống) */}
      <div className="builtin-filter-sticky-bar">
        <div className="builtin-hero-inner">
          {/* Thanh lọc chuẩn Built In theo đúng ảnh mẫu (Single-row Toolbar) */}
          <div className="builtin-filter-bar">
            {/* Thẻ Địa điểm trắng bo góc kèm icon GPS */}
            <div className={`builtin-location-box ${filters.location !== 'all' ? 'builtin-location-box--active' : ''}`}>
              <div className="builtin-location-content">
                <span className="builtin-location-label">ĐỊA ĐIỂM</span>
                <select
                  className="builtin-location-select"
                  value={filters.location}
                  onChange={(e) => updateFilters({ location: e.target.value, page: 1 })}
                >
                  <option value="all">Việt Nam</option>
                  <option value="Hà Nội">Hà Nội</option>
                  <option value="Hồ Chí Minh">TP. Hồ Chí Minh</option>
                  <option value="Đà Nẵng">Đà Nẵng</option>
                </select>
              </div>

              <button
                type="button"
                className="builtin-gps-btn"
                title={filters.location !== 'all' ? 'Đặt lại toàn quốc' : 'Định vị GPS vị trí hiện tại'}
                onClick={handleGpsDetect}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#EA580C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="7" />
                  <line x1="12" y1="1" x2="12" y2="5" />
                  <line x1="12" y1="19" x2="12" y2="23" />
                  <line x1="5" y1="12" x2="1" y2="12" />
                  <line x1="23" y1="12" x2="19" y2="12" />
                  <circle cx="12" cy="12" r="2" fill="#EA580C" />
                </svg>
              </button>
            </div>

            {/* Hình thức làm việc (Office Type) */}
            <div className={`builtin-pill-wrap ${filters.officeType !== 'all' ? 'builtin-pill-wrap--active' : ''}`}>
              <select
                className="builtin-pill-select"
                value={filters.officeType}
                onChange={(e) => updateFilters({ officeType: e.target.value, page: 1 })}
              >
                <option value="all">Hình thức làm việc</option>
                <option value="onsite">Tại văn phòng</option>
                <option value="hybrid">Linh hoạt (Hybrid)</option>
                <option value="remote">Làm việc từ xa</option>
              </select>
              <span className="builtin-pill-caret">▼</span>
            </div>

            {/* Ngành nghề (Industry) */}
            <div className={`builtin-pill-wrap ${filters.industry !== 'ALL' ? 'builtin-pill-wrap--active' : ''}`}>
              <select
                className="builtin-pill-select"
                value={filters.industry}
                onChange={(e) => updateFilters({ industry: e.target.value, page: 1 })}
              >
                <option value="ALL">Ngành nghề</option>
                <option value="IT - Phần mềm">Công nghệ thông tin</option>
                <option value="Kinh doanh">Kinh doanh - Bán hàng</option>
                <option value="Ngân hàng">Tài chính - Ngân hàng</option>
                <option value="Sản xuất">Sản xuất - Vận hành</option>
                <option value="Bất động sản">Bất động sản</option>
                <option value="Dịch vụ Khách hàng">Dịch vụ - CSKH</option>
              </select>
              <span className="builtin-pill-caret">▼</span>
            </div>

            {/* Quy mô công ty (Company Size) */}
            <div className={`builtin-pill-wrap ${filters.size !== 'all' ? 'builtin-pill-wrap--active' : ''}`}>
              <select
                className="builtin-pill-select"
                value={filters.size}
                onChange={(e) => updateFilters({ size: e.target.value, page: 1 })}
              >
                <option value="all">Quy mô công ty</option>
                <option value="1-50">1 - 50 nhân sự</option>
                <option value="50-200">50 - 200 nhân sự</option>
                <option value="200-500">200 - 500 nhân sự</option>
                <option value="500-1000">500 - 1.000 nhân sự</option>
                <option value="1000-5000">1.000 - 5.000 nhân sự</option>
                <option value="10000+">10.000+ nhân sự</option>
              </select>
              <span className="builtin-pill-caret">▼</span>
            </div>

            {/* Phân cách đứng */}
            <div className="builtin-divider" />

            {/* Tất cả bộ lọc (All Filters Offcanvas) */}
            <button
              type="button"
              className={`builtin-all-filters-btn ${activeChips.length > 0 ? 'builtin-all-filters-btn--active' : ''}`}
              onClick={() => setShowAllFilters(true)}
              title="Mở tất cả bộ lọc"
            >
              <span>Tất cả bộ lọc</span>
              {activeChips.length > 0 && (
                <span
                  className="badge bg-white text-danger font-monospace fw-bold rounded-pill"
                  style={{ fontSize: '10px', padding: '2px 6px' }}
                >
                  +{activeChips.length}
                </span>
              )}
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="4" y1="21" x2="4" y2="14" />
                <line x1="4" y1="10" x2="4" y2="3" />
                <line x1="12" y1="21" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12" y2="3" />
                <line x1="20" y1="21" x2="20" y2="16" />
                <line x1="20" y1="12" x2="20" y2="3" />
                <line x1="1" y1="14" x2="7" y2="14" />
                <line x1="9" y1="8" x2="15" y2="8" />
                <line x1="17" y1="16" x2="23" y2="16" />
              </svg>
            </button>

            {/* Xóa lọc (Reset) */}
            <button
              type="button"
              className="builtin-reset-btn"
              onClick={handleResetFilters}
            >
              Xóa lọc
            </button>
          </div>
        </div>
      </div>

      {/* OFFCANVAS ALL FILTERS DRAWER (Chuẩn phong cách BuiltIn.com/companies) */}
      {showAllFilters && (
        <div
          className="builtin-offcanvas-backdrop"
          onClick={() => setShowAllFilters(false)}
        />
      )}

      <div
        className={`builtin-offcanvas ${showAllFilters ? 'builtin-offcanvas--open' : ''}`}
        aria-hidden={!showAllFilters}
      >
        <div className="builtin-offcanvas-header">
          <h2 className="builtin-offcanvas-title">Tất cả bộ lọc</h2>
          <button
            type="button"
            className="builtin-offcanvas-close"
            onClick={() => setShowAllFilters(false)}
            aria-label="Đóng bộ lọc"
          >
            ✕
          </button>
        </div>

        <div className="builtin-offcanvas-body">
          {activeChips.length > 0 && (
            <div className="p-3 rounded-3 mb-3" style={{ background: '#FFF7ED', border: '1px solid #FFEDD5' }}>
              <div className="d-flex justify-content-between align-items-center mb-2">
                <span className="small fw-bold text-dark">
                  Đang chọn ({activeChips.length} tiêu chí)
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-link text-decoration-none p-0 text-danger small fw-semibold"
                  onClick={handleResetFilters}
                >
                  Xóa tất cả
                </button>
              </div>
              <div className="d-flex flex-wrap gap-1">
                {activeChips.map((chip) => (
                  <span
                    key={chip.key}
                    className="badge bg-white text-dark border d-inline-flex align-items-center gap-1 py-1 px-2"
                    style={{ fontSize: '11px', cursor: 'pointer' }}
                    onClick={() => chip.clearVal()}
                    title="Nhấn để gỡ"
                  >
                    {chip.label}
                    <FaTimes size={8} className="text-muted" />
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 1. Từ khóa / Tên công ty */}
          <div className="builtin-offcanvas-section">
            <div className="builtin-offcanvas-section-title">
              <span>Tên doanh nghiệp hoặc từ khóa</span>
              {filters.keyword && (
                <button
                  type="button"
                  className="btn btn-link text-muted p-0 text-decoration-none small"
                  style={{ fontSize: '11.5px' }}
                  onClick={() => updateFilters({ keyword: '', page: 1 })}
                >
                  Xóa
                </button>
              )}
            </div>
            <div className="job-filter-input-wrap">
              <FaSearch size={12} className="text-muted ms-2.5 flex-shrink-0" />
              <input
                type="text"
                className="job-filter-input"
                placeholder="Nhập tên doanh nghiệp, kỹ năng, chức danh..."
                value={filters.keyword}
                onChange={(e) => updateFilters({ keyword: e.target.value, page: 1 })}
              />
              {filters.keyword && (
                <button
                  type="button"
                  className="job-filter-clear-btn"
                  onClick={() => updateFilters({ keyword: '', page: 1 })}
                  aria-label="Xóa từ khóa"
                >
                  <FaTimes size={10} />
                </button>
              )}
            </div>
          </div>

          {/* 2. Hình thức làm việc */}
          <div className="builtin-offcanvas-section">
            <div className="builtin-offcanvas-section-title">
              <span>Hình thức làm việc (Office Type)</span>
              {filters.officeType !== 'all' && (
                <button
                  type="button"
                  className="btn btn-link text-muted p-0 text-decoration-none small"
                  style={{ fontSize: '11.5px' }}
                  onClick={() => updateFilters({ officeType: 'all', page: 1 })}
                >
                  Đặt lại
                </button>
              )}
            </div>
            <div className="builtin-offcanvas-radio-list">
              {[
                { value: 'all', label: 'Tất cả hình thức' },
                { value: 'onsite', label: 'Tại văn phòng (On-site)' },
                { value: 'hybrid', label: 'Linh hoạt (Hybrid)' },
                { value: 'remote', label: 'Làm việc từ xa (Fully Remote)' },
              ].map((opt) => (
                <label
                  key={opt.value}
                  className={`builtin-offcanvas-radio-item ${filters.officeType === opt.value ? 'builtin-offcanvas-radio-item--active' : ''}`}
                >
                  <input
                    type="radio"
                    name="comp_filter_office"
                    value={opt.value}
                    checked={filters.officeType === opt.value}
                    onChange={() => updateFilters({ officeType: opt.value, page: 1 })}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* 3. Ngành nghề */}
          <div className="builtin-offcanvas-section">
            <div className="builtin-offcanvas-section-title">
              <span>Ngành nghề kinh doanh</span>
              {filters.industry !== 'ALL' && (
                <button
                  type="button"
                  className="btn btn-link text-muted p-0 text-decoration-none small"
                  style={{ fontSize: '11.5px' }}
                  onClick={() => updateFilters({ industry: 'ALL', page: 1 })}
                >
                  Đặt lại
                </button>
              )}
            </div>
            <div className="builtin-offcanvas-radio-list">
              {[
                { value: 'ALL', label: 'Tất cả ngành nghề' },
                { value: 'IT - Phần mềm', label: 'Công nghệ thông tin' },
                { value: 'Kinh doanh', label: 'Kinh doanh - Bán hàng' },
                { value: 'Ngân hàng', label: 'Tài chính - Ngân hàng' },
                { value: 'Sản xuất', label: 'Sản xuất - Vận hành' },
                { value: 'Bất động sản', label: 'Bất động sản' },
                { value: 'Dịch vụ Khách hàng', label: 'Dịch vụ - CSKH' },
              ].map((opt) => (
                <label
                  key={opt.value}
                  className={`builtin-offcanvas-radio-item ${filters.industry === opt.value ? 'builtin-offcanvas-radio-item--active' : ''}`}
                >
                  <input
                    type="radio"
                    name="comp_filter_industry"
                    value={opt.value}
                    checked={filters.industry === opt.value}
                    onChange={() => updateFilters({ industry: opt.value, page: 1 })}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* 4. Quy mô công ty */}
          <div className="builtin-offcanvas-section">
            <div className="builtin-offcanvas-section-title">
              <span>Quy mô công ty (Company Size)</span>
              {filters.size !== 'all' && (
                <button
                  type="button"
                  className="btn btn-link text-muted p-0 text-decoration-none small"
                  style={{ fontSize: '11.5px' }}
                  onClick={() => updateFilters({ size: 'all', page: 1 })}
                >
                  Đặt lại
                </button>
              )}
            </div>
            <div className="builtin-offcanvas-radio-list">
              {[
                { value: 'all', label: 'Tất cả quy mô' },
                { value: '1-50', label: '1 - 50 nhân sự' },
                { value: '50-200', label: '50 - 200 nhân sự' },
                { value: '200-500', label: '200 - 500 nhân sự' },
                { value: '500-1000', label: '500 - 1.000 nhân sự' },
                { value: '1000-5000', label: '1.000 - 5.000 nhân sự' },
                { value: '10000+', label: '10.000+ nhân sự' },
              ].map((opt) => (
                <label
                  key={opt.value}
                  className={`builtin-offcanvas-radio-item ${filters.size === opt.value ? 'builtin-offcanvas-radio-item--active' : ''}`}
                >
                  <input
                    type="radio"
                    name="comp_filter_size"
                    value={opt.value}
                    checked={filters.size === opt.value}
                    onChange={() => updateFilters({ size: opt.value, page: 1 })}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* 5. Địa điểm */}
          <div className="builtin-offcanvas-section">
            <div className="builtin-offcanvas-section-title">
              <span>Địa điểm (Location)</span>
              {filters.location !== 'all' && (
                <button
                  type="button"
                  className="btn btn-link text-muted p-0 text-decoration-none small"
                  style={{ fontSize: '11.5px' }}
                  onClick={() => updateFilters({ location: 'all', page: 1 })}
                >
                  Đặt lại
                </button>
              )}
            </div>
            <div className="builtin-offcanvas-radio-list">
              {[
                { value: 'all', label: 'Toàn quốc (Việt Nam)' },
                { value: 'Hà Nội', label: 'Hà Nội' },
                { value: 'Hồ Chí Minh', label: 'TP. Hồ Chí Minh' },
                { value: 'Đà Nẵng', label: 'Đà Nẵng' },
              ].map((opt) => (
                <label
                  key={opt.value}
                  className={`builtin-offcanvas-radio-item ${filters.location === opt.value ? 'builtin-offcanvas-radio-item--active' : ''}`}
                >
                  <input
                    type="radio"
                    name="comp_filter_location"
                    value={opt.value}
                    checked={filters.location === opt.value}
                    onChange={() => updateFilters({ location: opt.value, page: 1 })}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="builtin-offcanvas-footer">
          <button
            type="button"
            className="btn btn-link text-uppercase text-muted fw-bold p-0 text-decoration-none"
            style={{ fontSize: '13px', letterSpacing: '0.04em' }}
            onClick={handleResetFilters}
          >
            Xóa tất cả
          </button>
          <button
            type="button"
            className="builtin-offcanvas-submit-btn"
            onClick={() => setShowAllFilters(false)}
          >
            Xem kết quả ({filteredCompanies.length})
          </button>
        </div>
      </div>

      {/* 2. COMPANY SECTION */}
      <div className="container py-4" id="companies-list-section" style={{ maxWidth: '1280px' }}>
        {/* Active chips strip */}
        {activeChips.length > 0 && (
          <div className="filter-active-chips-wrap mb-3">
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                className="filter-active-chip"
                onClick={() => chip.clearVal()}
                title={`Bỏ lọc ${chip.label}`}
              >
                <span>{chip.label}</span>
                <FaTimes size={9} />
              </button>
            ))}
            <button
              type="button"
              className="btn btn-sm btn-link text-decoration-none text-muted p-0 ms-2 small"
              onClick={handleResetFilters}
            >
              Xóa tất cả
            </button>
          </div>
        )}

        {/* Section Header */}
        <div className="companies-section-header">
          <div>
            <h2 className="companies-section-title">Doanh nghiệp nổi bật</h2>
            <p className="companies-section-subtitle">
              Khám phá môi trường làm việc và cơ hội nghề nghiệp từ các doanh nghiệp hàng đầu.
            </p>
          </div>

          <div>
            {filters.industry !== 'ALL' || filters.keyword || filters.location !== 'all' || filters.officeType !== 'all' || filters.size !== 'all' ? (
              <button
                type="button"
                className="btn btn-link text-decoration-none p-0 text-secondary small fw-semibold"
                onClick={handleResetFilters}
              >
                Xem tất cả →
              </button>
            ) : (
              <span className="small text-muted fw-semibold">
                Hiển thị {(filters.page - 1) * PAGE_SIZE + 1} - {Math.min(filters.page * PAGE_SIZE, totalElements)} trên {totalElements} doanh nghiệp
              </span>
            )}
          </div>
        </div>

        {/* 4. COMPANY CARDS (3-COLUMN RESPONSIVE GRID - ITVIEC STYLE) */}
        {filteredCompanies.length === 0 ? (
          <div className="card border-0 shadow-sm rounded-4 p-5 text-center bg-white my-4">
            <FaBuilding size={42} className="text-muted mb-2 mx-auto" />
            <h3 className="h6 fw-bold text-dark mb-1">Không tìm thấy công ty phù hợp</h3>
            <p className="text-muted small mb-3">Vui lòng thử lại với từ khóa tìm kiếm hoặc danh mục khác.</p>
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary mx-auto"
              onClick={handleResetFilters}
            >
              Xem tất cả doanh nghiệp
            </button>
          </div>
        ) : (
          <>
            <div className="row g-4 top-employers-container">
              {paginatedCompanies.map((comp) => {
                const compSkills = getCompanySkills(comp);
                const jobsCount = comp.jobs?.length || 0;
                const locationText = getCompanyLocation(comp);
                const compBranding = getCompanyBranding(comp);

                return (
                  <div key={comp.id} className="col-12 col-md-6 col-xl-4">
                    <Link
                      to={`/companies?id=${comp.id}`}
                      className="top-employer-item text-decoration-none position-relative"
                    >
                      {/* Background ripple vector */}
                      <div className="top-employer-bg-pattern">
                        <img src="/images/bg-top-emp.svg" alt="" aria-hidden="true" />
                      </div>

                      {/* Nút Quan tâm công ty góc trên phải */}
                      <button
                        type="button"
                        className={`top-employer-follow-btn ${
                          followedIds.some((id) => Number(id) === Number(comp.id))
                            ? 'top-employer-follow-btn--active'
                            : ''
                        }`}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleToggleFollowCard(comp.id, comp.name);
                        }}
                        title={
                          followedIds.some((id) => Number(id) === Number(comp.id))
                            ? 'Bỏ quan tâm công ty'
                            : 'Quan tâm công ty này'
                        }
                      >
                        {followedIds.some((id) => Number(id) === Number(comp.id)) ? (
                          <FaBookmark size={11} />
                        ) : (
                          <FaRegBookmark size={11} />
                        )}
                        <span>
                          {followedIds.some((id) => Number(id) === Number(comp.id))
                            ? 'Đã quan tâm'
                            : 'Quan tâm'}
                        </span>
                      </button>

                      {/* Fallback initials nếu ảnh logo bị lỗi */}
                      <div className="top-employer-img-wrap">
                        {resolveCompanyLogo(comp) ? (
                          <img
                            src={resolveCompanyLogo(comp)}
                            alt={comp.name}
                            className="top-employer-logo-img"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                              if (e.currentTarget.nextElementSibling) {
                                e.currentTarget.nextElementSibling.style.display = 'flex';
                              }
                            }}
                          />
                        ) : null}
                        <div
                          className={`top-employer-logo-fallback ${!resolveCompanyLogo(comp) ? 'd-flex' : ''}`}
                          style={{
                            background: '#F1F5F9',
                            color: '#1E293B',
                            fontWeight: 800,
                            borderRadius: '8px',
                          }}
                        >
                          {(comp.shortName || comp.name).charAt(0).toUpperCase()}
                        </div>
                      </div>

                      {/* Centered Title & Skill Tags */}
                      <div className="top-employer-content">
                        <h3 className="top-employer-name" title={comp.name}>
                          {comp.name}
                        </h3>

                        <div className="top-employer-tags">
                          {compSkills.map((skill, sIdx) => (
                            <span
                              key={sIdx}
                              className="top-employer-tag"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setSearchKeyword(skill);
                                setPage(1);
                                const el = document.getElementById('companies-list-section');
                                if (el) el.scrollIntoView({ behavior: 'smooth' });
                              }}
                              title={`Tìm các công ty với kỹ năng ${skill}`}
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Split Footer: Location + Jobs Count */}
                      <div className="top-employer-footer">
                        <div className="top-employer-location text-truncate" title={locationText}>
                          {locationText}
                        </div>

                        <div className="top-employer-jobs-count">
                          <span className="top-employer-online-dot">
                            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                              <circle opacity="0.2" cx="10" cy="10" r="10" fill="#0AB305" />
                              <circle opacity="0.5" cx="10" cy="10" r="6" fill="#0AB305" />
                              <circle cx="10" cy="10" r="4" fill="#0AB305" />
                            </svg>
                          </span>
                          <span>
                            {jobsCount} Việc làm
                          </span>
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="top-employer-chevron"
                          >
                            <polyline points="9 18 15 12 9 6" />
                          </svg>
                        </div>
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>

            {/* Phân trang chuẩn 10-20 công ty/trang */}
            <div className="d-flex justify-content-center mt-5 mb-2">
              <Pagination
                page={filters.page}
                totalPages={totalPages}
                onChange={handlePageChange}
                alwaysShow
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
