package com.jobnest.controller;

import com.jobnest.dto.JobDto;
import com.jobnest.dto.UserDto;
import com.jobnest.entity.Role;
import com.jobnest.entity.User;
import com.jobnest.repository.ApplicationRepository;
import com.jobnest.repository.CompanyRepository;
import com.jobnest.repository.JobRepository;
import com.jobnest.repository.NotificationRepository;
import com.jobnest.repository.ReportRepository;
import com.jobnest.repository.UserRepository;
import com.jobnest.service.AuthService;
import com.jobnest.service.JobService;
import com.jobnest.service.TrashService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final UserRepository userRepository;
    private final JobRepository jobRepository;
    private final CompanyRepository companyRepository;
    private final ApplicationRepository applicationRepository;
    private final NotificationRepository notificationRepository;
    private final com.jobnest.repository.SavedJobRepository savedJobRepository;
    private final com.jobnest.repository.CandidateResumeRepository candidateResumeRepository;
    private final ReportRepository reportRepository;
    private final AuthService authService;
    private final JobService jobService;
    private final org.springframework.security.crypto.password.PasswordEncoder passwordEncoder;
    private final TrashService trashService;

    // Backwards-compatible constructor for existing unit tests
    public AdminController(
            UserRepository userRepository,
            JobRepository jobRepository,
            CompanyRepository companyRepository,
            ApplicationRepository applicationRepository,
            NotificationRepository notificationRepository,
            com.jobnest.repository.SavedJobRepository savedJobRepository,
            com.jobnest.repository.CandidateResumeRepository candidateResumeRepository,
            ReportRepository reportRepository,
            AuthService authService,
            JobService jobService,
            org.springframework.security.crypto.password.PasswordEncoder passwordEncoder
    ) {
        this(userRepository, jobRepository, companyRepository, applicationRepository,
                notificationRepository, savedJobRepository, candidateResumeRepository,
                reportRepository, authService, jobService, passwordEncoder, null);
    }

    @Autowired
    public AdminController(
            UserRepository userRepository,
            JobRepository jobRepository,
            CompanyRepository companyRepository,
            ApplicationRepository applicationRepository,
            NotificationRepository notificationRepository,
            com.jobnest.repository.SavedJobRepository savedJobRepository,
            com.jobnest.repository.CandidateResumeRepository candidateResumeRepository,
            ReportRepository reportRepository,
            AuthService authService,
            JobService jobService,
            org.springframework.security.crypto.password.PasswordEncoder passwordEncoder,
            TrashService trashService
    ) {
        this.userRepository = userRepository;
        this.jobRepository = jobRepository;
        this.companyRepository = companyRepository;
        this.applicationRepository = applicationRepository;
        this.notificationRepository = notificationRepository;
        this.savedJobRepository = savedJobRepository;
        this.candidateResumeRepository = candidateResumeRepository;
        this.reportRepository = reportRepository;
        this.authService = authService;
        this.jobService = jobService;
        this.passwordEncoder = passwordEncoder;
        this.trashService = trashService;
    }

    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> getStats() {
        List<User> allUsers = userRepository.findAll().stream()
                .filter(u -> !Boolean.TRUE.equals(u.getIsDeleted()))
                .toList();
        long totalUsers = allUsers.size();
        long totalEmployers = allUsers.stream().filter(u -> u.getRole() == Role.EMPLOYER).count();
        long totalCandidates = allUsers.stream().filter(u -> u.getRole() == Role.CANDIDATE).count();
        long activeJobs = jobRepository.findAll().stream()
                .filter(j -> !Boolean.TRUE.equals(j.getIsDeleted()) && (j.getStatus() == null || "ACTIVE".equalsIgnoreCase(j.getStatus())))
                .count();
        long totalApplications = applicationRepository.findAll().stream()
                .filter(a -> !Boolean.TRUE.equals(a.getIsDeleted()))
                .count();
        long pendingReports = reportRepository.findAll().stream()
                .filter(r -> !Boolean.TRUE.equals(r.getIsDeleted()) && "PENDING".equalsIgnoreCase(r.getStatus()))
                .count();
        long pendingCompanies = companyRepository.findAll().stream()
                .filter(c -> !Boolean.TRUE.equals(c.getIsDeleted()) && ("PENDING".equalsIgnoreCase(c.getStatus()) || Boolean.FALSE.equals(c.getVerified())))
                .count();
        long totalCompanies = companyRepository.findAll().stream()
                .filter(c -> !Boolean.TRUE.equals(c.getIsDeleted()))
                .count();

        Map<String, Object> stats = new HashMap<>();
        stats.put("totalUsers", totalUsers);
        stats.put("totalEmployers", totalEmployers);
        stats.put("totalCandidates", totalCandidates);
        stats.put("activeJobs", activeJobs);
        stats.put("totalApplications", totalApplications);
        stats.put("pendingReports", pendingReports);
        stats.put("pendingCompanies", pendingCompanies);
        stats.put("totalCompanies", totalCompanies);

        return ResponseEntity.ok(stats);
    }

    private String formatDateRange(java.time.LocalDate start, java.time.LocalDate end, java.time.format.DateTimeFormatter dayFmt) {
        if (start.getMonthValue() == end.getMonthValue()) {
            return String.format("%02d–%02d/%02d", start.getDayOfMonth(), end.getDayOfMonth(), end.getMonthValue());
        }
        return start.format(dayFmt) + "–" + end.format(dayFmt);
    }

    @GetMapping("/application-trends")
    public ResponseEntity<Map<String, Object>> getApplicationTrends() {
        List<com.jobnest.entity.Application> allApps = applicationRepository.findAll();
        java.time.ZoneId vnZone = java.time.ZoneId.of("Asia/Ho_Chi_Minh");
        java.time.LocalDate today = java.time.LocalDate.now(vnZone);
        java.time.format.DateTimeFormatter dayFmt = java.time.format.DateTimeFormatter.ofPattern("dd/MM");

        // 1. 7 ngày gần nhất (mỗi cột = 1 ngày)
        List<Map<String, Object>> last7 = new java.util.ArrayList<>();
        for (int i = 6; i >= 0; i--) {
            java.time.LocalDate d = today.minusDays(i);
            long count = allApps.stream()
                    .filter(a -> a.getAppliedAt() != null && a.getAppliedAt().toLocalDate().equals(d))
                    .count();
            Map<String, Object> point = new java.util.LinkedHashMap<>();
            point.put("date", d.format(dayFmt));
            point.put("rangeLabel", "Ngày " + d.format(dayFmt));
            point.put("startDate", d.toString());
            point.put("endDate", d.toString());
            point.put("applications", count);
            last7.add(point);
        }

        // 2. 30 ngày gần nhất (6 cụm, mỗi cụm 5 ngày)
        List<Map<String, Object>> last30 = new java.util.ArrayList<>();
        for (int b = 5; b >= 0; b--) {
            java.time.LocalDate end = today.minusDays((long) b * 5);
            java.time.LocalDate start = end.minusDays(4);
            long count = allApps.stream()
                    .filter(a -> {
                        if (a.getAppliedAt() == null) return false;
                        java.time.LocalDate ad = a.getAppliedAt().toLocalDate();
                        return !ad.isBefore(start) && !ad.isAfter(end);
                    })
                    .count();
            Map<String, Object> point = new java.util.LinkedHashMap<>();
            point.put("date", formatDateRange(start, end, dayFmt));
            point.put("rangeLabel", "Từ " + start.format(dayFmt) + " đến " + end.format(dayFmt));
            point.put("startDate", start.toString());
            point.put("endDate", end.toString());
            point.put("applications", count);
            last30.add(point);
        }

        // 3. 90 ngày gần nhất (6 cụm, mỗi cụm 15 ngày)
        List<Map<String, Object>> last90 = new java.util.ArrayList<>();
        for (int b = 5; b >= 0; b--) {
            java.time.LocalDate end = today.minusDays((long) b * 15);
            java.time.LocalDate start = end.minusDays(14);
            long count = allApps.stream()
                    .filter(a -> {
                        if (a.getAppliedAt() == null) return false;
                        java.time.LocalDate ad = a.getAppliedAt().toLocalDate();
                        return !ad.isBefore(start) && !ad.isAfter(end);
                    })
                    .count();
            Map<String, Object> point = new java.util.LinkedHashMap<>();
            point.put("date", formatDateRange(start, end, dayFmt));
            point.put("rangeLabel", "Từ " + start.format(dayFmt) + " đến " + end.format(dayFmt));
            point.put("startDate", start.toString());
            point.put("endDate", end.toString());
            point.put("applications", count);
            last90.add(point);
        }

        Map<String, Object> series = new java.util.LinkedHashMap<>();
        series.put("7 ngày", last7);
        series.put("30 ngày", last30);
        series.put("90 ngày", last90);

        Map<String, Object> response = new java.util.LinkedHashMap<>();
        response.put("totalApplications", allApps.size());
        response.put("series", series);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/users")
    public ResponseEntity<List<UserDto>> getAllUsers() {
        List<UserDto> users = userRepository.findAll()
                .stream()
                .filter(u -> !Boolean.TRUE.equals(u.getIsDeleted()))
                .map(authService::mapToDto)
                .collect(Collectors.toList());
        return ResponseEntity.ok(users);
    }

    @DeleteMapping("/users/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteUser(
            @PathVariable Long id,
            @RequestParam(required = false) String reason,
            @AuthenticationPrincipal User admin
    ) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy người dùng"));

        if (user.getRole() == Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể xóa tài khoản Quản trị viên");
        }

        if (trashService != null) {
            trashService.softDeleteUser(user, admin, reason != null && !reason.isBlank() ? reason : "Admin vô hiệu hóa và chuyển vào thùng rác");
        } else {
            user.setEnabled(false);
            user.setIsDeleted(true);
            userRepository.save(user);
        }
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã vô hiệu hóa và chuyển tài khoản vào Thùng rác (lịch sử tuyển dụng được bảo toàn)"
        ));
    }

    @GetMapping("/jobs")
    public ResponseEntity<List<JobDto>> getAdminJobs() {
        List<JobDto> jobs = jobRepository.findAll()
                .stream()
                .filter(j -> !Boolean.TRUE.equals(j.getIsDeleted()))
                .map(j -> jobService.mapToDto(j, null))
                .collect(Collectors.toList());
        return ResponseEntity.ok(jobs);
    }

    @DeleteMapping("/jobs/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteJob(
            @PathVariable Long id,
            @RequestParam(required = false) String reason,
            @AuthenticationPrincipal User admin
    ) {
        com.jobnest.entity.Job job = jobRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tin tuyển dụng"));
        if (trashService != null) {
            trashService.softDeleteJob(job, admin, reason != null && !reason.isBlank() ? reason : "Admin chuyển tin vào thùng rác");
        } else {
            job.setIsDeleted(true);
            jobRepository.save(job);
        }
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã chuyển tin tuyển dụng vào Thùng rác (có thể khôi phục trong 30 ngày)"
        ));
    }

    @PatchMapping("/jobs/{id}/toggle-hot")
    public ResponseEntity<Map<String, Object>> toggleJobHot(@PathVariable Long id) {
        com.jobnest.entity.Job job = jobRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tin tuyển dụng"));
        job.setIsHot(job.getIsHot() == null || !job.getIsHot());
        jobRepository.save(job);
        return ResponseEntity.ok(Map.of("success", true, "isHot", job.getIsHot(), "message", "Đã cập nhật trạng thái tin HOT"));
    }

    @GetMapping("/companies")
    public ResponseEntity<List<Map<String, Object>>> getCompanies() {
        List<Map<String, Object>> list = companyRepository.findAllSummaries().stream().map(c -> {
            Map<String, Object> m = new java.util.LinkedHashMap<>();
            m.put("id", c.getId());
            m.put("name", c.getName());
            m.put("industry", c.getIndustry());
            m.put("location", c.getLocation());
            m.put("size", c.getSize());
            m.put("website", c.getWebsite());
            m.put("logoUrl", c.getLogoUrl());
            m.put("logo", c.getLogoUrl());
            m.put("coverUrl", c.getCoverUrl());
            m.put("verified", c.getVerified());
            m.put("status", c.getStatus());
            return m;
        }).collect(Collectors.toList());
        return ResponseEntity.ok(list);
    }

    @DeleteMapping("/companies/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteCompany(
            @PathVariable Long id,
            @RequestParam(required = false) String reason,
            @AuthenticationPrincipal User admin
    ) {
        com.jobnest.entity.Company company = companyRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy doanh nghiệp"));
        if (trashService != null) {
            trashService.softDeleteCompany(company, admin, reason != null && !reason.isBlank() ? reason : "Admin chuyển doanh nghiệp vào thùng rác");
        } else {
            company.setIsDeleted(true);
            company.setStatus("SUSPENDED");
            companyRepository.save(company);
        }
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã tạm khóa và chuyển doanh nghiệp vào Thùng rác (lịch sử tuyển dụng được bảo toàn)"
        ));
    }

    @PatchMapping("/users/{id}/toggle-lock")
    @Transactional
    public ResponseEntity<Map<String, Object>> toggleUserLock(@PathVariable Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy người dùng #" + id));
        if (user.getRole() == Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể khóa tài khoản Quản trị viên");
        }
        boolean nextEnabled = !Boolean.TRUE.equals(user.getEnabled() == null ? Boolean.TRUE : user.getEnabled());
        user.setEnabled(nextEnabled);
        userRepository.save(user);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "enabled", nextEnabled,
                "status", nextEnabled ? "ACTIVE" : "LOCKED",
                "message", nextEnabled ? "Đã mở khóa tài khoản thành công" : "Đã khóa tài khoản thành công"
        ));
    }

    @PatchMapping("/users/{id}/status")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateUserStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> body
    ) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy người dùng #" + id));
        String status = body.get("status") != null ? body.get("status").trim().toUpperCase() : "";
        boolean enabled = "ACTIVE".equals(status);
        if (!enabled && user.getRole() == Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể khóa tài khoản Quản trị viên");
        }
        user.setEnabled(enabled);
        userRepository.save(user);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "enabled", enabled,
                "status", enabled ? "ACTIVE" : "LOCKED",
                "message", enabled ? "Đã chuyển tài khoản sang Đang hoạt động" : "Đã khóa tài khoản thành công"
        ));
    }

    @PatchMapping("/companies/{id}/status")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateCompanyStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> body
    ) {
        com.jobnest.entity.Company company = companyRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy doanh nghiệp #" + id));
        String status = body.get("status") != null ? body.get("status").trim().toUpperCase() : "VERIFIED";
        company.setStatus(status);
        company.setVerified("VERIFIED".equals(status));
        companyRepository.save(company);
        String label = "VERIFIED".equals(status) ? "Đã xác minh"
                : ("SUSPENDED".equals(status) ? "Tạm khóa" : "Chờ xác minh");
        return ResponseEntity.ok(Map.of(
                "success", true,
                "status", status,
                "verified", company.getVerified(),
                "message", "Đã chuyển doanh nghiệp sang trạng thái " + label
        ));
    }

    @PatchMapping("/companies/{id}/toggle-verify")
    @Transactional
    public ResponseEntity<Map<String, Object>> toggleCompanyVerify(@PathVariable Long id) {
        com.jobnest.entity.Company company = companyRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy doanh nghiệp #" + id));
        boolean nextVerified = !Boolean.TRUE.equals(company.getVerified() == null ? Boolean.TRUE : company.getVerified());
        company.setVerified(nextVerified);
        company.setStatus(nextVerified ? "VERIFIED" : "PENDING");
        companyRepository.save(company);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "verified", nextVerified,
                "message", nextVerified ? "Đã xác minh doanh nghiệp thành công" : "Đã chuyển doanh nghiệp sang chờ xác minh"
        ));
    }

    private String readBodyStr(Map<String, Object> body, String key) {
        if (body == null) return "";
        Object val = body.get(key);
        return val != null ? String.valueOf(val).trim() : "";
    }

    private List<String> parseSkillTokens(Object raw) {
        if (raw == null) return List.of();
        java.util.Map<String, String> dedup = new java.util.LinkedHashMap<>();
        java.util.function.Consumer<String> addToken = token -> {
            if (token == null) return;
            String t = token.trim();
            if (!t.isEmpty()) {
                dedup.putIfAbsent(t.toLowerCase(), t);
            }
        };
        if (raw instanceof List<?> list) {
            for (Object item : list) {
                if (item != null) {
                    for (String part : String.valueOf(item).split(",")) {
                        addToken.accept(part);
                    }
                }
            }
        } else {
            for (String part : String.valueOf(raw).split(",")) {
                addToken.accept(part);
            }
        }
        return new java.util.ArrayList<>(dedup.values());
    }

    @PostMapping("/companies")
    @Transactional
    public ResponseEntity<Map<String, Object>> createCompany(@RequestBody Map<String, Object> body) {
        String name = readBodyStr(body, "name");
        if (name.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tên doanh nghiệp không được để trống");
        }
        if (companyRepository.findByName(name).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Doanh nghiệp \"" + name + "\" đã tồn tại trong hệ thống");
        }

        String empUsername = readBodyStr(body, "employerUsername");
        String empPasswordRaw = readBodyStr(body, "employerPassword");
        String empPassword = !empPasswordRaw.isEmpty() ? empPasswordRaw : "123456";
        String empEmail = readBodyStr(body, "employerEmail");

        if (!empUsername.isEmpty()) {
            if (empUsername.length() < 3) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tên đăng nhập NTD phải có ít nhất 3 ký tự");
            }
            if (empPassword.length() < 6) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu NTD phải có ít nhất 6 ký tự");
            }
            if (userRepository.existsByUsername(empUsername)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Tài khoản đăng nhập \"" + empUsername + "\" đã tồn tại, vui lòng chọn tên khác");
            }
        }

        String industryRaw = readBodyStr(body, "industry");
        String industry = !industryRaw.isEmpty() ? industryRaw : "Công nghệ & Dịch vụ";
        String locationRaw = readBodyStr(body, "location");
        String location = !locationRaw.isEmpty() ? locationRaw : "Hà Nội";
        String logoRaw = readBodyStr(body, "logoUrl");
        String logoUrl = !logoRaw.isEmpty() ? logoRaw : null;

        List<String> skillTokens = parseSkillTokens(body != null ? body.get("skills") : null);
        List<String> techTokens = parseSkillTokens(body != null ? body.get("techStack") : null);
        if (skillTokens.isEmpty() && !techTokens.isEmpty()) {
            skillTokens = techTokens;
        } else if (techTokens.isEmpty() && !skillTokens.isEmpty()) {
            techTokens = skillTokens;
        }
        String skillsStr = !skillTokens.isEmpty() ? String.join(", ", skillTokens) : null;
        String techStackStr = !techTokens.isEmpty() ? String.join(", ", techTokens) : null;

        com.jobnest.entity.Company saved = companyRepository.save(com.jobnest.entity.Company.builder()
                .name(name)
                .industry(industry)
                .location(location)
                .verified(true)
                .status("VERIFIED")
                .logoUrl(logoUrl)
                .skills(skillsStr)
                .techStack(techStackStr)
                .build());

        UserDto createdEmployer = null;
        if (!empUsername.isEmpty()) {
            String finalEmail = !empEmail.isEmpty() ? empEmail : (empUsername + "@jobnest.vn");
            User employerUser = userRepository.save(User.builder()
                    .username(empUsername)
                    .password(passwordEncoder.encode(empPassword))
                    .role(Role.EMPLOYER)
                    .fullName("Ban Tuyển Dụng " + name)
                    .displayName(name)
                    .companyName(name)
                    .email(finalEmail)
                    .enabled(true)
                    .build());
            createdEmployer = authService.mapToDto(employerUser);
        }

        Map<String, Object> result = new java.util.LinkedHashMap<>();
        result.put("id", saved.getId());
        result.put("name", saved.getName());
        result.put("industry", saved.getIndustry());
        result.put("location", saved.getLocation());
        result.put("verified", saved.getVerified());
        result.put("skills", skillTokens);
        result.put("techStack", saved.getTechStack());
        if (createdEmployer != null) {
            result.put("employerUser", createdEmployer);
            result.put("employerUsername", empUsername);
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }

    @PatchMapping("/jobs/{id}/status")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateJobStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> body
    ) {
        com.jobnest.entity.Job job = jobRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tin tuyển dụng #" + id));
        String status = body.get("status");
        if (status == null || status.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Trạng thái tin tuyển dụng không hợp lệ");
        }
        String normalized = status.trim().toUpperCase();
        if (!java.util.Set.of("ACTIVE", "PENDING", "PAUSED", "REJECTED").contains(normalized)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Trạng thái tin chỉ chấp nhận: ACTIVE, PENDING, PAUSED hoặc REJECTED");
        }

        String reason = body.get("reason") != null ? body.get("reason").trim()
                : (body.get("rejectionReason") != null ? body.get("rejectionReason").trim() : "");
        if ("REJECTED".equals(normalized)) {
            if (reason.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập lý do từ chối tin tuyển dụng");
            }
            job.setRejectionReason(reason);
        } else if ("ACTIVE".equals(normalized)) {
            job.setRejectionReason(null);
        }

        job.setStatus(normalized);
        jobRepository.save(job);

        // Gửi thông báo ngược về cho Nhà tuyển dụng khi Admin duyệt / từ chối / tạm ẩn tin
        if (job.getEmployer() != null) {
            String notifContent = switch (normalized) {
                case "ACTIVE" -> "Tin tuyển dụng \"" + job.getTitle() + "\" của bạn đã được Quản trị viên phê duyệt và hiển thị công khai.";
                case "REJECTED" -> "Tin tuyển dụng \"" + job.getTitle() + "\" bị Quản trị viên từ chối. Lý do: " + reason + ". Bạn có thể chỉnh sửa và gửi duyệt lại.";
                case "PAUSED" -> "Tin tuyển dụng \"" + job.getTitle() + "\" đã được Quản trị viên chuyển sang trạng thái Tạm ẩn.";
                default -> "Tin tuyển dụng \"" + job.getTitle() + "\" đã được chuyển sang trạng thái Chờ duyệt.";
            };
            if (notifContent.length() > 480) {
                notifContent = notifContent.substring(0, 477) + "...";
            }
            notificationRepository.save(com.jobnest.entity.Notification.builder()
                    .user(job.getEmployer())
                    .content(notifContent)
                    .isRead(false)
                    .build());
        }

        Map<String, Object> result = new java.util.LinkedHashMap<>();
        result.put("success", true);
        result.put("status", job.getStatus());
        result.put("rejectionReason", job.getRejectionReason() != null ? job.getRejectionReason() : "");
        result.put("message", "Đã cập nhật trạng thái tin tuyển dụng thành " + job.getStatus());
        return ResponseEntity.ok(result);
    }

    @DeleteMapping("/reports/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteReport(
            @PathVariable Long id,
            @RequestParam(required = false) String reason,
            @AuthenticationPrincipal User admin
    ) {
        com.jobnest.entity.Report report = reportRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy báo cáo #" + id));
        if (trashService != null) {
            trashService.softDeleteReport(report, admin, reason != null && !reason.isBlank() ? reason : "Admin chuyển báo cáo vào thùng rác");
        } else {
            report.setIsDeleted(true);
            reportRepository.save(report);
        }
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã chuyển báo cáo vi phạm vào Thùng rác (có thể khôi phục trong 30 ngày)"
        ));
    }
}
