package com.jobnest.service;

import com.jobnest.dto.JobCreateRequest;
import com.jobnest.dto.JobDto;
import com.jobnest.entity.Category;
import com.jobnest.entity.Company;
import com.jobnest.entity.Job;
import com.jobnest.entity.SavedJob;
import com.jobnest.entity.User;
import com.jobnest.repository.CategoryRepository;
import com.jobnest.repository.CompanyRepository;
import com.jobnest.repository.JobRepository;
import com.jobnest.repository.SavedJobRepository;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
public class JobService {

    private final JobRepository jobRepository;
    private final CategoryRepository categoryRepository;
    private final CompanyRepository companyRepository;
    private final SavedJobRepository savedJobRepository;
    private final com.jobnest.repository.ApplicationRepository applicationRepository;
    private final AiService aiService;
    private final TrashService trashService;

    // Backwards-compatible constructor for existing unit tests
    public JobService(
            JobRepository jobRepository,
            CategoryRepository categoryRepository,
            CompanyRepository companyRepository,
            SavedJobRepository savedJobRepository,
            com.jobnest.repository.ApplicationRepository applicationRepository,
            AiService aiService
    ) {
        this(jobRepository, categoryRepository, companyRepository, savedJobRepository, applicationRepository, aiService, null);
    }

    @Autowired
    public JobService(
            JobRepository jobRepository,
            CategoryRepository categoryRepository,
            CompanyRepository companyRepository,
            SavedJobRepository savedJobRepository,
            com.jobnest.repository.ApplicationRepository applicationRepository,
            AiService aiService,
            TrashService trashService
    ) {
        this.jobRepository = jobRepository;
        this.categoryRepository = categoryRepository;
        this.companyRepository = companyRepository;
        this.savedJobRepository = savedJobRepository;
        this.applicationRepository = applicationRepository;
        this.aiService = aiService;
        this.trashService = trashService;
    }

    public Page<JobDto> getJobs(String keyword, String category, String area, String jobType,
                               String experience, String position, Integer salaryMin, Integer salaryMax,
                               String salary, Pageable pageable, User currentUser) {

        Specification<Job> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            // Loại trừ tin đã đưa vào Thùng rác (soft-deleted)
            predicates.add(cb.or(cb.isNull(root.get("isDeleted")), cb.isFalse(root.get("isDeleted"))));

            // Chỉ hiển thị tin đang tuyển (ACTIVE hoặc null) ra sàn công khai
            predicates.add(cb.or(cb.isNull(root.get("status")), cb.equal(cb.upper(root.get("status")), "ACTIVE")));

            // Ẩn tin của doanh nghiệp đang bị Admin tạm khóa (SUSPENDED)
            var companyJoin = root.join("company", JoinType.LEFT);
            predicates.add(cb.or(
                    cb.isNull(companyJoin.get("status")),
                    cb.notEqual(cb.upper(companyJoin.get("status")), "SUSPENDED")
            ));

            // Ẩn tin đã quá hạn nộp hồ sơ (định dạng ISO yyyy-MM-dd)
            String todayIso = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh")).toString();
            predicates.add(cb.or(
                    cb.isNull(root.get("deadline")),
                    cb.notLike(root.get("deadline"), "____-__-__%"),
                    cb.greaterThanOrEqualTo(cb.substring(root.get("deadline"), 1, 10), todayIso)
            ));

            if (keyword != null && !keyword.trim().isEmpty()) {
                String kw = "%" + keyword.trim().toLowerCase() + "%";
                Predicate pTitle = cb.like(cb.lower(root.get("title")), kw);
                Predicate pDesc = cb.like(cb.lower(root.get("description")), kw);
                Predicate pReq = cb.like(cb.lower(root.get("requirements")), kw);
                Predicate pComp = cb.like(cb.lower(companyJoin.get("name")), kw);
                predicates.add(cb.or(pTitle, pDesc, pReq, pComp));
            }

            if (category != null && !category.trim().isEmpty() && !"all".equalsIgnoreCase(category) && !"Tất cả".equalsIgnoreCase(category)) {
                predicates.add(cb.equal(cb.lower(root.join("category", JoinType.LEFT).get("slug")), category.trim().toLowerCase()));
            }

            if (area != null && !area.trim().isEmpty() && !"all".equalsIgnoreCase(area) && !"Tất cả".equalsIgnoreCase(area)) {
                String cleanArea = area.trim().toLowerCase();
                String mappedLocation = switch (cleanArea) {
                    case "ha-noi" -> "hà nội";
                    case "ho-chi-minh" -> "hồ chí minh";
                    case "da-nang" -> "đà nẵng";
                    case "hai-phong" -> "hải phòng";
                    case "can-tho" -> "cần thơ";
                    case "bac-ninh" -> "bắc ninh";
                    case "binh-duong" -> "bình dương";
                    case "mien-bac" -> "miền bắc";
                    case "mien-trung" -> "miền trung";
                    case "mien-nam" -> "miền nam";
                    default -> cleanArea;
                };
                List<Predicate> areaPreds = new ArrayList<>();
                areaPreds.add(cb.equal(cb.lower(root.get("area")), cleanArea));
                areaPreds.add(cb.like(cb.lower(root.get("region")), "%" + mappedLocation + "%"));
                areaPreds.add(cb.like(cb.lower(root.get("location")), "%" + mappedLocation + "%"));
                if ("ho-chi-minh".equals(cleanArea)) {
                    areaPreds.add(cb.like(cb.lower(root.get("location")), "%hcm%"));
                }
                predicates.add(cb.or(areaPreds.toArray(new Predicate[0])));
            }

            if (jobType != null && !jobType.trim().isEmpty() && !"all".equalsIgnoreCase(jobType) && !"ALL".equalsIgnoreCase(jobType)) {
                String jtRaw = jobType.trim();
                String jtNorm = jtRaw.toUpperCase().replace('-', '_');
                predicates.add(cb.or(
                        cb.equal(cb.upper(root.get("jobType")), jtNorm),
                        cb.equal(cb.lower(root.get("jobType")), jtRaw.toLowerCase())
                ));
            }

            if (experience != null && !experience.trim().isEmpty() && !"all".equalsIgnoreCase(experience) && !"ALL".equalsIgnoreCase(experience)) {
                String expRaw = experience.trim().toLowerCase();
                String expMapped = switch (expRaw) {
                    case "no-exp", "none" -> "none";
                    case "1-year", "lt1" -> "lt1";
                    case "2-years", "1-2" -> "1-2";
                    case "3-years", "2-5" -> "2-5";
                    case "5-plus", "5+", "gt5" -> "gt5";
                    default -> expRaw;
                };
                Predicate pExp = cb.equal(cb.lower(root.get("experience")), expMapped);
                Predicate pExpRaw = cb.equal(cb.lower(root.get("experience")), expRaw);
                predicates.add(cb.or(pExp, pExpRaw));
            }

            if (position != null && !position.trim().isEmpty() && !"all".equalsIgnoreCase(position) && !"ALL".equalsIgnoreCase(position)) {
                predicates.add(cb.equal(cb.lower(root.get("position")), position.trim().toLowerCase()));
            }

            if (salaryMin != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("salaryMin"), salaryMin));
            }

            if (salaryMax != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("salaryMax"), salaryMax));
            }

            if (salary != null && !salary.isBlank() && !"all".equalsIgnoreCase(salary)) {
                String salLower = salary.trim().toLowerCase();
                if (salLower.contains("deal") || salLower.contains("thoa-thuan")) {
                    predicates.add(cb.or(
                            cb.and(cb.isNull(root.get("salaryMin")), cb.isNull(root.get("salaryMax"))),
                            cb.like(cb.lower(root.get("salaryText")), "%thỏa thuận%")
                    ));
                } else if (salLower.contains("under")) {
                    predicates.add(cb.and(cb.isNotNull(root.get("salaryMax")), cb.le(root.get("salaryMax"), 10)));
                } else if (salLower.contains("10-20") || salLower.contains("10-15") || salLower.contains("15-20")) {
                    predicates.add(cb.and(cb.ge(root.get("salaryMax"), 10), cb.le(root.get("salaryMin"), 20)));
                } else if (salLower.contains("20-30") || salLower.contains("20-25") || salLower.contains("25-30")) {
                    predicates.add(cb.and(cb.ge(root.get("salaryMax"), 20), cb.le(root.get("salaryMin"), 30)));
                } else if (salLower.contains("over") || salLower.contains("above") || salLower.contains("30")) {
                    predicates.add(cb.and(cb.isNotNull(root.get("salaryMax")), cb.ge(root.get("salaryMax"), 30)));
                }
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<Job> jobs = jobRepository.findAll(spec, pageable);
        return jobs.map(j -> mapToDto(j, currentUser));
    }

    public List<JobDto> getRandomJobs(String type, String area, Integer limit, User currentUser) {
        int max = (limit != null && limit > 0) ? limit : 9;
        String filterType = (type != null && !"ALL".equalsIgnoreCase(type) && !"all".equalsIgnoreCase(type)) ? type : null;
        String filterArea = (area != null && !"ALL".equalsIgnoreCase(area) && !"all".equalsIgnoreCase(area) && !"Tất cả".equalsIgnoreCase(area)) ? area : null;

        List<Job> jobs = jobRepository.findRandomJobsFilter(filterType, filterArea, max);
        return jobs.stream().map(j -> mapToDto(j, currentUser)).collect(Collectors.toList());
    }

    public static boolean isDeadlineExpired(String deadline) {
        if (deadline == null || deadline.isBlank()) return false;
        String clean = deadline.trim();
        if (clean.contains("T")) clean = clean.substring(0, clean.indexOf('T'));
        java.time.LocalDate parsed = null;
        try {
            if (clean.matches("\\d{4}-\\d{2}-\\d{2}")) {
                parsed = java.time.LocalDate.parse(clean);
            } else if (clean.matches("\\d{1,2}/\\d{1,2}/\\d{4}")) {
                parsed = java.time.LocalDate.parse(clean, java.time.format.DateTimeFormatter.ofPattern("d/M/yyyy"));
            }
        } catch (Exception ignored) {
            return false;
        }
        return parsed != null && parsed.isBefore(java.time.LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh")));
    }

    public JobDto getJobDetail(Long id, User currentUser) {
        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy công việc"));

        if (Boolean.TRUE.equals(job.getIsDeleted())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tin tuyển dụng đã được chuyển vào Thùng rác");
        }
        boolean isActiveStatus = job.getStatus() == null || "ACTIVE".equalsIgnoreCase(job.getStatus());
        boolean isCompanySuspended = job.getCompany() != null && "SUSPENDED".equalsIgnoreCase(job.getCompany().getStatus());
        if (!isActiveStatus || isCompanySuspended) {
            boolean canPreview = false;
            if (currentUser != null) {
                if (currentUser.getRole() == com.jobnest.entity.Role.ADMIN) {
                    canPreview = true;
                } else {
                    boolean isOwner = job.getEmployer() != null && job.getEmployer().getId().equals(currentUser.getId());
                    boolean isCompanyMatch = currentUser.getCompanyName() != null && !currentUser.getCompanyName().isBlank()
                            && job.getCompany() != null && currentUser.getCompanyName().equalsIgnoreCase(job.getCompany().getName());
                    canPreview = isOwner || isCompanyMatch;
                }
            }
            if (!canPreview) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tin tuyển dụng không khả dụng hoặc đang chờ kiểm duyệt");
            }
        }
        return mapToDto(job, currentUser);
    }

    public List<java.util.Map<String, Object>> getSalaryStats() {
        List<Job> activeJobs = jobRepository.findAll().stream()
                .filter(j -> !Boolean.TRUE.equals(j.getIsDeleted())
                        && (j.getStatus() == null || "ACTIVE".equalsIgnoreCase(j.getStatus()))
                        && (j.getCompany() == null || !"SUSPENDED".equalsIgnoreCase(j.getCompany().getStatus())))
                .collect(Collectors.toList());

        java.util.Map<String, List<Job>> byCategory = activeJobs.stream()
                .collect(Collectors.groupingBy(j -> j.getCategory() != null ? j.getCategory().getName() : "Khác"));

        List<java.util.Map<String, Object>> stats = new ArrayList<>();
        for (java.util.Map.Entry<String, List<Job>> entry : byCategory.entrySet()) {
            List<Job> catJobs = entry.getValue();
            List<Double> midpoints = new ArrayList<>();
            Integer minSal = null;
            Integer maxSal = null;
            for (Job j : catJobs) {
                Integer lo = j.getSalaryMin();
                Integer hi = j.getSalaryMax();
                if (lo != null && lo > 0 && hi != null && hi > 0) {
                    midpoints.add((lo + hi) / 2.0);
                    minSal = minSal == null ? lo : Math.min(minSal, lo);
                    maxSal = maxSal == null ? hi : Math.max(maxSal, hi);
                } else if (hi != null && hi > 0) {
                    midpoints.add((double) hi);
                    minSal = minSal == null ? hi : Math.min(minSal, hi);
                    maxSal = maxSal == null ? hi : Math.max(maxSal, hi);
                } else if (lo != null && lo > 0) {
                    midpoints.add((double) lo);
                    minSal = minSal == null ? lo : Math.min(minSal, lo);
                    maxSal = maxSal == null ? lo : Math.max(maxSal, lo);
                }
            }
            double avg = midpoints.isEmpty() ? 0 : Math.round(midpoints.stream().mapToDouble(Double::doubleValue).average().orElse(0) * 10.0) / 10.0;
            java.util.Map<String, Object> row = new java.util.LinkedHashMap<>();
            row.put("category", entry.getKey());
            row.put("jobCount", catJobs.size());
            row.put("withSalaryCount", midpoints.size());
            row.put("avgSalary", avg);
            row.put("minSalary", minSal != null ? minSal : 0);
            row.put("maxSalary", maxSal != null ? maxSal : 0);
            stats.add(row);
        }
        stats.sort((a, b) -> Integer.compare((Integer) b.get("jobCount"), (Integer) a.get("jobCount")));
        return stats;
    }

    public List<JobDto> getMyJobs(User employer) {
        if (employer == null) return List.of();
        List<Job> jobs;
        if (employer.getRole() == com.jobnest.entity.Role.ADMIN) {
            jobs = jobRepository.findAll();
        } else {
            jobs = jobRepository.findByEmployerId(employer.getId());
            if (jobs.isEmpty() && employer.getCompanyName() != null && !employer.getCompanyName().isBlank()) {
                jobs = jobRepository.findAll().stream()
                        .filter(j -> j.getCompany() != null && employer.getCompanyName().equalsIgnoreCase(j.getCompany().getName()))
                        .collect(Collectors.toList());
            }
        }
        return jobs.stream()
                .filter(j -> !Boolean.TRUE.equals(j.getIsDeleted()))
                .map(j -> mapToDto(j, employer))
                .collect(Collectors.toList());
    }

    private String deriveAreaFromLocation(String location, String explicitArea) {
        if (explicitArea != null && !explicitArea.isBlank()) return explicitArea.trim();
        if (location == null) return "ha-noi";
        String l = location.toLowerCase();
        if (l.contains("hồ chí minh") || l.contains("hcm") || l.contains("sài gòn")) return "ho-chi-minh";
        if (l.contains("đà nẵng") || l.contains("da nang")) return "da-nang";
        if (l.contains("hải phòng") || l.contains("hai phong")) return "hai-phong";
        if (l.contains("cần thơ") || l.contains("can tho")) return "can-tho";
        if (l.contains("bắc ninh") || l.contains("bac ninh")) return "bac-ninh";
        if (l.contains("bình dương") || l.contains("binh duong")) return "binh-duong";
        return "ha-noi";
    }

    private String deriveRegionFromArea(String area, String explicitRegion) {
        if (explicitRegion != null && !explicitRegion.isBlank()) return explicitRegion.trim();
        if (area == null) return "Miền Bắc";
        return switch (area) {
            case "ho-chi-minh", "can-tho", "binh-duong", "mien-nam" -> "Miền Nam";
            case "da-nang", "mien-trung" -> "Miền Trung";
            default -> "Miền Bắc";
        };
    }

    private int[] parseSalaryRange(String salaryText, Integer minIn, Integer maxIn) {
        if (minIn != null || maxIn != null) return new int[] { minIn != null ? minIn : 0, maxIn != null ? maxIn : (minIn != null ? minIn : 0) };
        if (salaryText == null || salaryText.toLowerCase().contains("thỏa thuận")) return null;
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("(\\d+)").matcher(salaryText);
        List<Integer> nums = new ArrayList<>();
        while (m.find() && nums.size() < 2) {
            try { nums.add(Integer.parseInt(m.group(1))); } catch (Exception ignored) {}
        }
        if (nums.isEmpty()) return null;
        if (nums.size() == 1) return new int[] { nums.get(0), nums.get(0) };
        return new int[] { Math.min(nums.get(0), nums.get(1)), Math.max(nums.get(0), nums.get(1)) };
    }

    @Transactional
    public JobDto createJob(JobCreateRequest request, User employer) {
        if (employer == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        }
        if (employer.getRole() != com.jobnest.entity.Role.EMPLOYER && employer.getRole() != com.jobnest.entity.Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ Nhà tuyển dụng hoặc Quản trị viên mới có quyền đăng tin tuyển dụng");
        }
        if (request.getTitle() == null || request.getTitle().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tiêu đề công việc không được để trống");
        }

        Category category = null;
        if (request.getCategoryId() != null) {
            category = categoryRepository.findById(request.getCategoryId()).orElse(null);
        }
        if (category == null && request.getCategory() != null) {
            category = categoryRepository.findBySlug(request.getCategory().toLowerCase()).orElse(null);
        }
        if (category == null) {
            category = categoryRepository.findAll().stream().findFirst().orElse(null);
        }

        Company company = null;
        if (employer.getCompanyName() != null && !employer.getCompanyName().isBlank()) {
            company = companyRepository.findByName(employer.getCompanyName()).orElse(null);
            if (company == null) {
                company = companyRepository.save(Company.builder()
                        .name(employer.getCompanyName())
                        .location(request.getLocation() != null ? request.getLocation() : "Hà Nội")
                        .build());
            }
        }
        if (company == null) {
            company = companyRepository.findAll().stream().findFirst().orElse(null);
        }
        if (company != null && "SUSPENDED".equalsIgnoreCase(company.getStatus())
                && employer.getRole() != com.jobnest.entity.Role.ADMIN) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Doanh nghiệp của bạn hiện đang bị Quản trị viên tạm khóa, không thể đăng tin mới"
            );
        }

        String resolvedArea = deriveAreaFromLocation(request.getLocation(), request.getArea());
        String resolvedRegion = deriveRegionFromArea(resolvedArea, request.getRegion());
        int[] salRange = parseSalaryRange(request.getSalaryText(), request.getSalaryMin(), request.getSalaryMax());

        String skillsCsv = (request.getSkills() != null && !request.getSkills().isEmpty())
                ? request.getSkills().stream().map(String::trim).filter(s -> !s.isEmpty()).collect(Collectors.joining(", "))
                : null;

        Job job = Job.builder()
                .title(request.getTitle().trim())
                .category(category)
                .company(company)
                .employer(employer)
                .location(request.getLocation())
                .area(resolvedArea)
                .region(resolvedRegion)
                .salaryText(request.getSalaryText())
                .salaryMin(salRange != null ? salRange[0] : request.getSalaryMin())
                .salaryMax(salRange != null ? salRange[1] : request.getSalaryMax())
                .position(request.getPosition())
                .jobType(request.getJobType() != null ? request.getJobType().toUpperCase().replace('-', '_') : "FULL_TIME")
                .experience(request.getExperience())
                .deadline(request.getDeadline())
                .quantity(request.getQuantity() != null ? request.getQuantity() : 1)
                .description(request.getDescription())
                .requirements(request.getRequirements())
                .benefits(request.getBenefits())
                .department(request.getDepartment())
                .address(request.getAddress())
                .skills(skillsCsv)
                .isHot(true)
                .isUrgent(false)
                .isTop(false)
                .status("PENDING")
                .build();

        if (aiService != null) {
            aiService.applyJobModeration(job);
        }

        Job saved = jobRepository.save(job);
        return mapToDto(saved, employer);
    }

    @Transactional
    public JobDto updateJob(Long id, JobCreateRequest request, User employer) {
        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy công việc"));

        if (employer == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        }

        if (employer.getRole() != com.jobnest.entity.Role.ADMIN) {
            boolean isOwner = job.getEmployer() != null && job.getEmployer().getId().equals(employer.getId());
            boolean isCompanyMatch = employer.getCompanyName() != null && !employer.getCompanyName().isBlank()
                    && job.getCompany() != null && employer.getCompanyName().equalsIgnoreCase(job.getCompany().getName());
            if (!isOwner && !isCompanyMatch) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền thao tác trên tin của công ty khác");
            }
        }

        String prevStatus = job.getStatus() != null ? job.getStatus().toUpperCase() : "ACTIVE";
        boolean contentChanged =
                (request.getTitle() != null && !request.getTitle().equals(job.getTitle()))
                || (request.getDescription() != null && !request.getDescription().equals(job.getDescription()))
                || (request.getRequirements() != null && !request.getRequirements().equals(job.getRequirements()))
                || (request.getBenefits() != null && !request.getBenefits().equals(job.getBenefits()))
                || (request.getSalaryText() != null && !request.getSalaryText().equals(job.getSalaryText()))
                || (request.getLocation() != null && !request.getLocation().equals(job.getLocation()))
                || (request.getAddress() != null && !request.getAddress().equals(job.getAddress()));

        if (request.getTitle() != null) job.setTitle(request.getTitle());
        if (request.getCategoryId() != null) {
            categoryRepository.findById(request.getCategoryId()).ifPresent(job::setCategory);
        } else if (request.getCategory() != null && !request.getCategory().isBlank()) {
            categoryRepository.findBySlug(request.getCategory().toLowerCase()).ifPresent(job::setCategory);
        }
        if (request.getLocation() != null) {
            job.setLocation(request.getLocation());
            String resolvedArea = deriveAreaFromLocation(request.getLocation(), request.getArea());
            job.setArea(resolvedArea);
            job.setRegion(deriveRegionFromArea(resolvedArea, request.getRegion()));
        } else {
            if (request.getArea() != null) job.setArea(request.getArea());
            if (request.getRegion() != null) job.setRegion(request.getRegion());
        }
        if (request.getSalaryText() != null) {
            job.setSalaryText(request.getSalaryText());
            int[] salRange = parseSalaryRange(request.getSalaryText(), request.getSalaryMin(), request.getSalaryMax());
            job.setSalaryMin(salRange != null ? salRange[0] : request.getSalaryMin());
            job.setSalaryMax(salRange != null ? salRange[1] : request.getSalaryMax());
        } else {
            if (request.getSalaryMin() != null) job.setSalaryMin(request.getSalaryMin());
            if (request.getSalaryMax() != null) job.setSalaryMax(request.getSalaryMax());
        }
        if (request.getQuantity() != null) job.setQuantity(request.getQuantity());
        if (request.getPosition() != null) job.setPosition(request.getPosition());
        if (request.getJobType() != null) job.setJobType(request.getJobType().toUpperCase().replace('-', '_'));
        if (request.getExperience() != null) job.setExperience(request.getExperience());
        if (request.getDeadline() != null) job.setDeadline(request.getDeadline());
        if (request.getDescription() != null) job.setDescription(request.getDescription());
        if (request.getRequirements() != null) job.setRequirements(request.getRequirements());
        if (request.getBenefits() != null) job.setBenefits(request.getBenefits());
        if (request.getDepartment() != null) job.setDepartment(request.getDepartment());
        if (request.getAddress() != null) job.setAddress(request.getAddress());
        if (request.getSkills() != null) {
            String skillsCsv = request.getSkills().stream()
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .collect(Collectors.joining(", "));
            job.setSkills(skillsCsv);
        }
        if (request.getStatus() != null && !request.getStatus().isBlank()) {
            String nextStatus = request.getStatus().trim().toUpperCase();
            if (employer.getRole() == com.jobnest.entity.Role.ADMIN) {
                job.setStatus(nextStatus);
            } else {
                boolean validEmployerToggle =
                        ("PAUSED".equals(nextStatus) && "ACTIVE".equals(prevStatus))
                        || ("ACTIVE".equals(nextStatus) && "PAUSED".equals(prevStatus))
                        || nextStatus.equals(prevStatus);
                if (!validEmployerToggle) {
                    throw new ResponseStatusException(
                            HttpStatus.BAD_REQUEST,
                            "Tin đang chờ duyệt hoặc bị từ chối không thể chuyển trạng thái trực tiếp; hãy chờ Quản trị viên kiểm duyệt"
                    );
                }
                job.setStatus(nextStatus);
            }
        } else if (employer.getRole() != com.jobnest.entity.Role.ADMIN && contentChanged) {
            // Khi NTD chỉnh sửa nội dung tin đã duyệt (ACTIVE) hoặc tin bị từ chối (REJECTED), chuyển về PENDING chờ Admin duyệt lại
            if ("ACTIVE".equals(prevStatus) || "REJECTED".equals(prevStatus)) {
                job.setStatus("PENDING");
                job.setRejectionReason(null);
            }
        }

        if ((contentChanged || job.getAiRiskLevel() == null) && aiService != null) {
            aiService.applyJobModeration(job);
        }

        Job updated = jobRepository.save(job);
        return mapToDto(updated, employer);
    }

    @Transactional
    public void deleteJob(Long id, User employer) {
        deleteJob(id, employer, null);
    }

    @Transactional
    public void deleteJob(Long id, User employer, String reason) {
        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy công việc"));

        if (employer == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        }

        if (employer.getRole() != com.jobnest.entity.Role.ADMIN) {
            boolean isOwner = job.getEmployer() != null && job.getEmployer().getId().equals(employer.getId());
            boolean isCompanyMatch = employer.getCompanyName() != null && !employer.getCompanyName().isBlank()
                    && job.getCompany() != null && job.getCompany().getName() != null
                    && employer.getCompanyName().equalsIgnoreCase(job.getCompany().getName());
            if (!isOwner && !isCompanyMatch) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền xóa tin của công ty khác");
            }
        }
        if (trashService != null) {
            trashService.softDeleteJob(job, employer, reason);
        } else {
            // Fallback an toàn trong unit test cũ không inject TrashService
            job.setPreviousStatus(job.getStatus());
            job.setIsDeleted(true);
            job.setDeletedAt(java.time.LocalDateTime.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh")));
            job.setDeletedById(employer.getId());
            job.setDeletedByName(employer.getDisplayName() != null ? employer.getDisplayName() : employer.getFullName());
            job.setDeletedReason(reason);
            job.setScheduledPurgeAt(java.time.LocalDateTime.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh")).plusDays(30));
            jobRepository.save(job);
        }
    }

    @Transactional
    public void saveJob(Long jobId, User candidate) {
        Job job = jobRepository.findById(jobId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy công việc"));

        if (!savedJobRepository.existsByUserIdAndJobId(candidate.getId(), jobId)) {
            savedJobRepository.save(SavedJob.builder()
                    .user(candidate)
                    .job(job)
                    .build());
        }
    }

    @Transactional
    public void unsaveJob(Long jobId, User candidate) {
        savedJobRepository.deleteByUserIdAndJobId(candidate.getId(), jobId);
    }

    public Page<JobDto> getSavedJobs(Pageable pageable, User candidate) {
        Page<SavedJob> page = savedJobRepository.findByUserIdOrderBySavedAtDesc(candidate.getId(), pageable);
        return page.map(sj -> {
            JobDto dto = mapToDto(sj.getJob(), candidate);
            dto.setSaved(true);
            return dto;
        });
    }

    public JobDto mapToDto(Job job, User currentUser) {
        boolean isSaved = false;
        if (currentUser != null && currentUser.getId() != null) {
            isSaved = savedJobRepository.existsByUserIdAndJobId(currentUser.getId(), job.getId());
        }

        JobDto.CategoryDto catDto = null;
        if (job.getCategory() != null) {
            catDto = JobDto.CategoryDto.builder()
                    .id(job.getCategory().getId())
                    .slug(job.getCategory().getSlug())
                    .name(job.getCategory().getName())
                    .build();
        }

        JobDto.CompanyDto compDto = null;
        if (job.getCompany() != null) {
            String rawLogo = job.getCompany().getLogoUrl();
            String lightLogo = (rawLogo != null && rawLogo.startsWith("data:image/"))
                    ? "/api/companies/" + job.getCompany().getId() + "/logo?v=" + rawLogo.length()
                    : rawLogo;
            compDto = JobDto.CompanyDto.builder()
                    .id(job.getCompany().getId())
                    .name(job.getCompany().getName())
                    .logoUrl(lightLogo)
                    .location(job.getCompany().getLocation())
                    .verified(Boolean.TRUE.equals(job.getCompany().getVerified()))
                    .build();
        }

        List<String> skillsList = (job.getSkills() != null && !job.getSkills().isBlank())
                ? java.util.Arrays.stream(job.getSkills().split(",")).map(String::trim).filter(s -> !s.isEmpty()).collect(Collectors.toList())
                : java.util.Collections.emptyList();

        return JobDto.builder()
                .id(job.getId())
                .title(job.getTitle())
                .salaryText(job.getSalaryText())
                .salaryMin(job.getSalaryMin())
                .salaryMax(job.getSalaryMax())
                .location(job.getLocation())
                .area(job.getArea())
                .region(job.getRegion())
                .jobType(job.getJobType())
                .experience(job.getExperience())
                .position(job.getPosition())
                .category(catDto)
                .company(compDto)
                .isHot(job.getIsHot() != null && job.getIsHot())
                .isUrgent(job.getIsUrgent() != null && job.getIsUrgent())
                .isTop(job.getIsTop() != null && job.getIsTop())
                .status(job.getStatus() != null && !job.getStatus().isBlank() ? job.getStatus() : "ACTIVE")
                .rejectionReason(job.getRejectionReason())
                .aiRiskScore(job.getAiRiskScore())
                .aiRiskLevel(job.getAiRiskLevel())
                .aiFlags(job.getAiFlags())
                .aiSummary(job.getAiSummary())
                .saved(isSaved)
                .description(job.getDescription())
                .requirements(job.getRequirements())
                .benefits(job.getBenefits())
                .department(job.getDepartment())
                .address(job.getAddress())
                .skills(skillsList)
                .employerId(job.getEmployer() != null ? job.getEmployer().getId() : null)
                .quantity(job.getQuantity())
                .deadline(job.getDeadline())
                .createdAt(job.getCreatedAt())
                .updatedAt(job.getUpdatedAt())
                .build();
    }
}
