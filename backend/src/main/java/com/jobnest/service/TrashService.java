package com.jobnest.service;

import com.jobnest.entity.*;
import com.jobnest.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class TrashService {

    public static final int RETENTION_DAYS = 30;
    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final JobRepository jobRepository;
    private final ApplicationRepository applicationRepository;
    private final CandidateResumeRepository resumeRepository;
    private final CompanyRepository companyRepository;
    private final UserRepository userRepository;
    private final ReportRepository reportRepository;
    private final SavedJobRepository savedJobRepository;
    private final InterviewRepository interviewRepository;
    private final InterviewFeedbackRepository feedbackRepository;
    private final NotificationRepository notificationRepository;
    private final CompanyMemberRepository companyMemberRepository;
    private final TrashAuditLogRepository trashAuditLogRepository;

    @Value("${app.upload-dir:./uploads}")
    private String uploadDir;

    // ==================== AUDIT LOG HELPER ====================

    public void recordAudit(
            String entityType,
            Long entityId,
            String entityTitle,
            Long companyId,
            String action,
            User actor,
            String reason,
            String details
    ) {
        trashAuditLogRepository.save(TrashAuditLog.builder()
                .entityType(entityType)
                .entityId(entityId)
                .entityTitle(truncate(entityTitle, 290))
                .companyId(companyId)
                .action(action)
                .actorId(actor != null ? actor.getId() : null)
                .actorName(actor != null ? actorLabel(actor) : "Hệ thống (Auto-Purge)")
                .actorRole(actor != null && actor.getRole() != null ? actor.getRole().name() : "SYSTEM")
                .reason(reason)
                .details(details)
                .createdAt(LocalDateTime.now(VN_ZONE))
                .build());
    }

    // ==================== LIST TRASH (ROLE-SCOPED) ====================

    @Transactional(readOnly = true)
    public Map<String, Object> listTrash(User user, String typeFilter, String keyword, String fromDateStr, String toDateStr) {
        requireTrashAccess(user);
        boolean isAdmin = user.getRole() == Role.ADMIN;
        boolean isEmployer = user.getRole() == Role.EMPLOYER;
        boolean isCandidate = user.getRole() == Role.CANDIDATE;

        String tf = (typeFilter != null && !typeFilter.isBlank() && !"ALL".equalsIgnoreCase(typeFilter))
                ? typeFilter.trim().toUpperCase() : null;
        String kw = (keyword != null && !keyword.isBlank()) ? keyword.trim().toLowerCase() : null;
        LocalDate fromDate = parseDateOptional(fromDateStr);
        LocalDate toDate = parseDateOptional(toDateStr);
        LocalDateTime now = LocalDateTime.now(VN_ZONE);

        List<Map<String, Object>> allItems = new ArrayList<>();
        Map<String, Long> counts = new LinkedHashMap<>();
        counts.put("ALL", 0L);

        // 1. JOBS (ADMIN + EMPLOYER scoped to own company)
        if (isAdmin || isEmployer) {
            long c = 0;
            for (Job j : jobRepository.findAll()) {
                if (!Boolean.TRUE.equals(j.getIsDeleted())) continue;
                if (!isAdmin && !employerOwnsJob(user, j)) continue;
                c++;
                allItems.add(mapTrashItem(
                        "JOB", j.getId(), j.getTitle(),
                        j.getCompany() != null ? j.getCompany().getName() : "",
                        j.getDeletedByName(), j.getDeletedAt(), j.getDeletedReason(), j.getScheduledPurgeAt(),
                        j.getPreviousStatus() != null ? j.getPreviousStatus() : j.getStatus(),
                        now
                ));
            }
            counts.put("JOB", c);
        }

        // 2. APPLICATIONS (EMPLOYER scoped to own company + CANDIDATE scoped to own withdrawn apps; ADMIN excluded for privacy)
        if (isEmployer || isCandidate) {
            long c = 0;
            for (Application a : applicationRepository.findAll()) {
                if (!Boolean.TRUE.equals(a.getIsDeleted())) continue;
                if (isEmployer && !employerOwnsApplication(user, a)) continue;
                if (isCandidate && (a.getCandidate() == null || !a.getCandidate().getId().equals(user.getId()))) continue;
                c++;
                String title = (a.getApplicantName() != null && !a.getApplicantName().isBlank()
                        ? a.getApplicantName()
                        : (a.getCandidate() != null ? a.getCandidate().getFullName() : "Ứng viên"))
                        + " — " + (a.getJob() != null ? a.getJob().getTitle() : "Tin tuyển dụng");
                allItems.add(mapTrashItem(
                        "APPLICATION", a.getId(), title,
                        a.getJob() != null && a.getJob().getCompany() != null ? a.getJob().getCompany().getName() : "",
                        a.getDeletedByName(), a.getDeletedAt(), a.getDeletedReason(), a.getScheduledPurgeAt(),
                        a.getPreviousStatus() != null ? a.getPreviousStatus() : a.getStatus(),
                        now
                ));
            }
            counts.put("APPLICATION", c);
        }

        // 3. RESUMES / CV (CANDIDATE scoped to own CVs only; ADMIN excluded for privacy)
        if (isCandidate) {
            long c = 0;
            for (CandidateResume r : resumeRepository.findAll()) {
                if (!Boolean.TRUE.equals(r.getIsDeleted())) continue;
                if (r.getUser() == null || !r.getUser().getId().equals(user.getId())) continue;
                c++;
                allItems.add(mapTrashItem(
                        "RESUME", r.getId(), r.getName() + " (" + r.getFileName() + ")",
                        r.getUser() != null ? r.getUser().getFullName() : "",
                        r.getDeletedByName(), r.getDeletedAt(), r.getDeletedReason(), r.getScheduledPurgeAt(),
                        "CV",
                        now
                ));
            }
            counts.put("RESUME", c);
        }

        // 4. COMPANIES (ADMIN only)
        if (isAdmin) {
            long c = 0;
            for (Company comp : companyRepository.findAll()) {
                if (!Boolean.TRUE.equals(comp.getIsDeleted())) continue;
                c++;
                allItems.add(mapTrashItem(
                        "COMPANY", comp.getId(), comp.getName(),
                        comp.getLocation() != null ? comp.getLocation() : "",
                        comp.getDeletedByName(), comp.getDeletedAt(), comp.getDeletedReason(), comp.getScheduledPurgeAt(),
                        comp.getPreviousStatus() != null ? comp.getPreviousStatus() : comp.getStatus(),
                        now
                ));
            }
            counts.put("COMPANY", c);
        }

        // 5. USERS / ACCOUNTS (ADMIN only — deactivated/archived)
        if (isAdmin) {
            long c = 0;
            for (User u : userRepository.findAll()) {
                if (!Boolean.TRUE.equals(u.getIsDeleted())) continue;
                c++;
                allItems.add(mapTrashItem(
                        "USER", u.getId(), (u.getFullName() != null ? u.getFullName() : u.getUsername()) + " (" + u.getEmail() + ")",
                        u.getRole() != null ? u.getRole().name() : "",
                        u.getDeletedByName(), u.getDeletedAt(), u.getDeletedReason(), u.getScheduledPurgeAt(),
                        "DISABLED",
                        now
                ));
            }
            counts.put("USER", c);
        }

        // 6. REPORTS (ADMIN only)
        if (isAdmin) {
            long c = 0;
            for (Report r : reportRepository.findAll()) {
                if (!Boolean.TRUE.equals(r.getIsDeleted())) continue;
                c++;
                allItems.add(mapTrashItem(
                        "REPORT", r.getId(), (r.getTargetTitle() != null ? r.getTargetTitle() : "Báo cáo #" + r.getId()),
                        r.getCompanyName() != null ? r.getCompanyName() : "",
                        r.getDeletedByName(), r.getDeletedAt(), r.getDeletedReason(), r.getScheduledPurgeAt(),
                        r.getStatus(),
                        now
                ));
            }
            counts.put("REPORT", c);
        }

        counts.put("ALL", (long) allItems.size());

        // Filter & sort newest deleted first
        List<Map<String, Object>> filtered = allItems.stream()
                .filter(item -> tf == null || tf.equalsIgnoreCase(String.valueOf(item.get("type"))))
                .filter(item -> {
                    if (kw == null) return true;
                    String title = String.valueOf(item.getOrDefault("title", "")).toLowerCase();
                    String sub = String.valueOf(item.getOrDefault("subtitle", "")).toLowerCase();
                    String by = String.valueOf(item.getOrDefault("deletedByName", "")).toLowerCase();
                    String reason = String.valueOf(item.getOrDefault("deletedReason", "")).toLowerCase();
                    return title.contains(kw) || sub.contains(kw) || by.contains(kw) || reason.contains(kw);
                })
                .filter(item -> {
                    LocalDateTime delAt = (LocalDateTime) item.get("deletedAt");
                    if (delAt == null) return true;
                    LocalDate d = delAt.toLocalDate();
                    if (fromDate != null && d.isBefore(fromDate)) return false;
                    if (toDate != null && d.isAfter(toDate)) return false;
                    return true;
                })
                .sorted((a, b) -> {
                    LocalDateTime t1 = (LocalDateTime) a.get("deletedAt");
                    LocalDateTime t2 = (LocalDateTime) b.get("deletedAt");
                    if (t1 == null && t2 == null) return 0;
                    if (t1 == null) return 1;
                    if (t2 == null) return -1;
                    return t2.compareTo(t1);
                })
                .toList();

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("items", filtered);
        response.put("counts", counts);
        response.put("retentionDays", RETENTION_DAYS);
        response.put("canViewAudit", isAdmin || isEmployer);
        return response;
    }

    @Transactional(readOnly = true)
    public List<TrashAuditLog> getAuditLogs(User user) {
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        }
        if (user.getRole() == Role.ADMIN) {
            return trashAuditLogRepository.findTop200ByOrderByCreatedAtDesc();
        }
        if (user.getRole() == Role.EMPLOYER) {
            Company company = resolveEmployerCompany(user);
            if (company == null) return List.of();
            return trashAuditLogRepository.findTop200ByCompanyIdOrderByCreatedAtDesc(company.getId());
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền xem nhật ký kiểm toán dữ liệu");
    }

    // ==================== SOFT DELETE HELPERS ====================

    @Transactional
    public void softDeleteJob(Job job, User actor, String reason) {
        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        job.setPreviousStatus(job.getStatus());
        job.setIsDeleted(true);
        job.setDeletedAt(now);
        job.setDeletedById(actor != null ? actor.getId() : null);
        job.setDeletedByName(actorLabel(actor));
        job.setDeletedReason(reason);
        job.setScheduledPurgeAt(now.plusDays(RETENTION_DAYS));
        jobRepository.save(job);
        recordAudit("JOB", job.getId(), job.getTitle(),
                job.getCompany() != null ? job.getCompany().getId() : null,
                "SOFT_DELETE", actor, reason,
                "Chuyển tin tuyển dụng vào thùng rác (giữ nguyên toàn bộ hồ sơ ứng tuyển & lịch phỏng vấn liên quan).");
    }

    @Transactional
    public void softDeleteApplication(Application app, User actor, String reason) {
        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        app.setPreviousStatus(app.getStatus());
        app.setIsDeleted(true);
        app.setDeletedAt(now);
        app.setDeletedById(actor != null ? actor.getId() : null);
        app.setDeletedByName(actorLabel(actor));
        app.setDeletedReason(reason);
        app.setScheduledPurgeAt(now.plusDays(RETENTION_DAYS));
        applicationRepository.save(app);
        String title = (app.getApplicantName() != null ? app.getApplicantName() : "Ứng viên")
                + " — " + (app.getJob() != null ? app.getJob().getTitle() : "");
        recordAudit("APPLICATION", app.getId(), title,
                app.getJob() != null && app.getJob().getCompany() != null ? app.getJob().getCompany().getId() : null,
                "SOFT_DELETE", actor, reason,
                "Chuyển hồ sơ ứng tuyển vào thùng rác (lịch sử đánh giá phỏng vấn vẫn được bảo toàn).");
    }

    @Transactional
    public void softDeleteResume(CandidateResume resume, User actor, String reason) {
        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        boolean wasDefault = Boolean.TRUE.equals(resume.getIsDefault());
        resume.setIsDefault(false);
        resume.setIsDeleted(true);
        resume.setDeletedAt(now);
        resume.setDeletedById(actor != null ? actor.getId() : null);
        resume.setDeletedByName(actorLabel(actor));
        resume.setDeletedReason(reason);
        resume.setScheduledPurgeAt(now.plusDays(RETENTION_DAYS));
        resumeRepository.save(resume);

        if (wasDefault && resume.getUser() != null) {
            List<CandidateResume> remaining = resumeRepository
                    .findByUserIdOrderByIsDefaultDescUpdatedAtDesc(resume.getUser().getId())
                    .stream()
                    .filter(r -> !Boolean.TRUE.equals(r.getIsDeleted()))
                    .toList();
            if (!remaining.isEmpty()) {
                remaining.get(0).setIsDefault(true);
                resumeRepository.save(remaining.get(0));
            }
        }
        recordAudit("RESUME", resume.getId(), resume.getName() + " (" + resume.getFileName() + ")",
                null, "SOFT_DELETE", actor, reason, "Chuyển CV vào thùng rác cá nhân.");
    }

    @Transactional
    public void softDeleteCompany(Company company, User actor, String reason) {
        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        company.setPreviousStatus(company.getStatus());
        company.setStatus("SUSPENDED");
        company.setIsDeleted(true);
        company.setDeletedAt(now);
        company.setDeletedById(actor != null ? actor.getId() : null);
        company.setDeletedByName(actorLabel(actor));
        company.setDeletedReason(reason);
        company.setScheduledPurgeAt(now.plusDays(RETENTION_DAYS));
        companyRepository.save(company);

        // Chuyển các tin đang mở của công ty vào thùng rác mềm (KHÔNG xóa hồ sơ ứng tuyển)
        for (Job j : jobRepository.findByCompanyId(company.getId())) {
            if (!Boolean.TRUE.equals(j.getIsDeleted())) {
                softDeleteJob(j, actor, "Tự động ẩn do doanh nghiệp \"" + company.getName() + "\" được chuyển vào thùng rác");
            }
        }
        recordAudit("COMPANY", company.getId(), company.getName(), company.getId(),
                "SOFT_DELETE", actor, reason, "Tạm khóa và chuyển doanh nghiệp vào thùng rác (không xóa lịch sử ứng tuyển).");
    }

    @Transactional
    public void softDeleteUser(User target, User actor, String reason) {
        if (target.getRole() == Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể xóa/lưu trữ tài khoản Quản trị viên");
        }
        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        target.setEnabled(false);
        target.setIsDeleted(true);
        target.setDeletedAt(now);
        target.setDeletedById(actor != null ? actor.getId() : null);
        target.setDeletedByName(actorLabel(actor));
        target.setDeletedReason(reason);
        target.setScheduledPurgeAt(now.plusDays(RETENTION_DAYS));
        userRepository.save(target);
        recordAudit("USER", target.getId(), target.getUsername() + " (" + target.getEmail() + ")",
                null, "SOFT_DELETE", actor, reason,
                "Vô hiệu hóa và lưu trữ tài khoản (giữ nguyên toàn bộ liên kết lịch sử tuyển dụng & phỏng vấn).");
    }

    @Transactional
    public void softDeleteReport(Report report, User actor, String reason) {
        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        report.setIsDeleted(true);
        report.setDeletedAt(now);
        report.setDeletedById(actor != null ? actor.getId() : null);
        report.setDeletedByName(actorLabel(actor));
        report.setDeletedReason(reason);
        report.setScheduledPurgeAt(now.plusDays(RETENTION_DAYS));
        reportRepository.save(report);
        recordAudit("REPORT", report.getId(), report.getTargetTitle() != null ? report.getTargetTitle() : "Báo cáo #" + report.getId(),
                null, "SOFT_DELETE", actor, reason, "Chuyển báo cáo vi phạm vào thùng rác.");
    }

    // ==================== RESTORE WITH CONFLICT CHECKS ====================

    @Transactional
    public Map<String, Object> restoreItem(String typeRaw, Long id, User user) {
        requireTrashAccess(user);
        String type = typeRaw.trim().toUpperCase();
        boolean isAdmin = user.getRole() == Role.ADMIN;
        List<String> warnings = new ArrayList<>();

        switch (type) {
            case "JOB" -> {
                Job job = jobRepository.findById(id)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tin tuyển dụng"));
                if (!Boolean.TRUE.equals(job.getIsDeleted())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tin tuyển dụng này không nằm trong thùng rác");
                }
                if (!isAdmin && !employerOwnsJob(user, job)) {
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền khôi phục tin của doanh nghiệp khác");
                }
                if (job.getCompany() != null && (Boolean.TRUE.equals(job.getCompany().getIsDeleted())
                        || "SUSPENDED".equalsIgnoreCase(job.getCompany().getStatus()))) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Doanh nghiệp \"" + job.getCompany().getName() + "\" đang bị tạm khóa hoặc ở trong thùng rác. Vui lòng khôi phục doanh nghiệp trước.");
                }
                String restoredStatus = job.getPreviousStatus() != null && !job.getPreviousStatus().isBlank()
                        ? job.getPreviousStatus() : "ACTIVE";
                // Kiểm tra tin đã quá hạn nộp hồ sơ -> khôi phục ở trạng thái PAUSED thay vì tự đăng lại
                if (isIsoDateExpired(job.getDeadline()) && "ACTIVE".equalsIgnoreCase(restoredStatus)) {
                    restoredStatus = "PAUSED";
                    warnings.add("Tin tuyển dụng đã quá hạn nộp (" + job.getDeadline() + "), hệ thống khôi phục ở trạng thái TẠM ẨN (PAUSED). Vui lòng gia hạn trước khi mở tuyển lại.");
                }
                job.setIsDeleted(false);
                job.setDeletedAt(null);
                job.setDeletedById(null);
                job.setDeletedByName(null);
                job.setDeletedReason(null);
                job.setScheduledPurgeAt(null);
                job.setStatus(restoredStatus);
                jobRepository.save(job);
                recordAudit("JOB", job.getId(), job.getTitle(),
                        job.getCompany() != null ? job.getCompany().getId() : null,
                        "RESTORE", user, null, "Khôi phục tin về trạng thái " + restoredStatus + ".");
            }
            case "APPLICATION" -> {
                Application app = applicationRepository.findById(id)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy hồ sơ ứng tuyển"));
                if (!Boolean.TRUE.equals(app.getIsDeleted())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Hồ sơ này không nằm trong thùng rác");
                }
                boolean isOwnerCand = app.getCandidate() != null && app.getCandidate().getId().equals(user.getId());
                if (!employerOwnsApplication(user, app) && !isOwnerCand) {
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Quản trị viên hoặc người dùng khác không có quyền truy cập/khôi phục hồ sơ CV cá nhân này");
                }
                if (app.getJob() == null) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Tin tuyển dụng gốc không còn tồn tại, không thể khôi phục hồ sơ");
                }
                if (Boolean.TRUE.equals(app.getJob().getIsDeleted())) {
                    warnings.add("Tin tuyển dụng gốc đang nằm trong thùng rác. Bạn có thể khôi phục tin để đồng bộ hiển thị.");
                }
                String restoredStatus = app.getPreviousStatus() != null && !app.getPreviousStatus().isBlank()
                        ? app.getPreviousStatus() : app.getStatus();
                app.setIsDeleted(false);
                app.setDeletedAt(null);
                app.setDeletedById(null);
                app.setDeletedByName(null);
                app.setDeletedReason(null);
                app.setScheduledPurgeAt(null);
                app.setStatus(restoredStatus);
                applicationRepository.save(app);
                recordAudit("APPLICATION", app.getId(),
                        (app.getApplicantName() != null ? app.getApplicantName() : "Ứng viên") + " — " + app.getJob().getTitle(),
                        app.getJob().getCompany() != null ? app.getJob().getCompany().getId() : null,
                        "RESTORE", user, null, "Khôi phục hồ sơ về trạng thái " + restoredStatus + ".");
            }
            case "RESUME" -> {
                CandidateResume resume = resumeRepository.findById(id)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy CV"));
                if (!Boolean.TRUE.equals(resume.getIsDeleted())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "CV này không nằm trong thùng rác");
                }
                if (resume.getUser() == null || !resume.getUser().getId().equals(user.getId())) {
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ chủ sở hữu CV mới được khôi phục CV cá nhân này");
                }
                boolean hasOtherActive = resume.getUser() != null && resumeRepository
                        .findByUserIdOrderByIsDefaultDescUpdatedAtDesc(resume.getUser().getId())
                        .stream().anyMatch(r -> !Boolean.TRUE.equals(r.getIsDeleted()));
                resume.setIsDeleted(false);
                resume.setDeletedAt(null);
                resume.setDeletedById(null);
                resume.setDeletedByName(null);
                resume.setDeletedReason(null);
                resume.setScheduledPurgeAt(null);
                if (!hasOtherActive) resume.setIsDefault(true);
                resumeRepository.save(resume);
                recordAudit("RESUME", resume.getId(), resume.getName() + " (" + resume.getFileName() + ")",
                        null, "RESTORE", user, null, "Khôi phục CV về kho hồ sơ cá nhân.");
            }
            case "COMPANY" -> {
                if (!isAdmin) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ Quản trị viên mới được khôi phục doanh nghiệp");
                Company company = companyRepository.findById(id)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy doanh nghiệp"));
                if (!Boolean.TRUE.equals(company.getIsDeleted())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Doanh nghiệp này không nằm trong thùng rác");
                }
                String restoredStatus = company.getPreviousStatus() != null && !company.getPreviousStatus().isBlank()
                        ? company.getPreviousStatus() : "ACTIVE";
                company.setIsDeleted(false);
                company.setDeletedAt(null);
                company.setDeletedById(null);
                company.setDeletedByName(null);
                company.setDeletedReason(null);
                company.setScheduledPurgeAt(null);
                company.setStatus(restoredStatus);
                companyRepository.save(company);
                recordAudit("COMPANY", company.getId(), company.getName(), company.getId(),
                        "RESTORE", user, null, "Khôi phục doanh nghiệp về trạng thái " + restoredStatus + ".");
            }
            case "USER" -> {
                if (!isAdmin) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ Quản trị viên mới được khôi phục tài khoản");
                User target = userRepository.findById(id)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản"));
                if (!Boolean.TRUE.equals(target.getIsDeleted())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tài khoản này không nằm trong thùng rác");
                }
                target.setIsDeleted(false);
                target.setEnabled(true);
                target.setDeletedAt(null);
                target.setDeletedById(null);
                target.setDeletedByName(null);
                target.setDeletedReason(null);
                target.setScheduledPurgeAt(null);
                userRepository.save(target);
                recordAudit("USER", target.getId(), target.getUsername() + " (" + target.getEmail() + ")",
                        null, "RESTORE", user, null, "Khôi phục và mở khóa tài khoản.");
            }
            case "REPORT" -> {
                if (!isAdmin) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ Quản trị viên mới được khôi phục báo cáo");
                Report report = reportRepository.findById(id)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy báo cáo"));
                report.setIsDeleted(false);
                report.setDeletedAt(null);
                report.setDeletedById(null);
                report.setDeletedByName(null);
                report.setDeletedReason(null);
                report.setScheduledPurgeAt(null);
                reportRepository.save(report);
                recordAudit("REPORT", report.getId(), report.getTargetTitle() != null ? report.getTargetTitle() : "Báo cáo #" + report.getId(),
                        null, "RESTORE", user, null, "Khôi phục báo cáo vi phạm.");
            }
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Loại đối tượng không hợp lệ: " + type);
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("message", warnings.isEmpty() ? "Khôi phục dữ liệu thành công" : "Đã khôi phục (có lưu ý): " + String.join(" ", warnings));
        res.put("warnings", warnings);
        return res;
    }

    // ==================== PERMANENT DELETE WITH DEPENDENCY CHECKS ====================

    @Transactional
    public Map<String, Object> permanentDelete(String typeRaw, Long id, User user, String reason) {
        if (user != null) requireTrashAccess(user);
        String type = typeRaw.trim().toUpperCase();
        boolean isAdmin = user == null || user.getRole() == Role.ADMIN;
        String actionName = user == null ? "AUTO_PURGE" : "PERMANENT_DELETE";

        switch (type) {
            case "JOB" -> {
                Job job = jobRepository.findById(id)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tin tuyển dụng"));
                if (!Boolean.TRUE.equals(job.getIsDeleted())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ được xóa vĩnh viễn dữ liệu đang nằm trong thùng rác");
                }
                if (!isAdmin && !employerOwnsJob(user, job)) {
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền xóa vĩnh viễn tin của doanh nghiệp khác");
                }
                // Bảo vệ kiểm toán: không xóa vĩnh viễn tin đã có đánh giá phỏng vấn chính thức
                List<Application> linkedApps = applicationRepository.findAll().stream()
                        .filter(a -> a.getJob() != null && job.getId().equals(a.getJob().getId()))
                        .toList();
                for (Application app : linkedApps) {
                    if (hasSubmittedInterviewFeedback(app.getId())) {
                        throw new ResponseStatusException(HttpStatus.CONFLICT,
                                "Không thể xóa vĩnh viễn tin tuyển dụng vì đang chứa hồ sơ có đánh giá phỏng vấn chính thức cần lưu giữ kiểm toán.");
                    }
                }
                Long companyId = job.getCompany() != null ? job.getCompany().getId() : null;
                String title = job.getTitle();
                savedJobRepository.deleteByJobId(job.getId());
                for (Application app : linkedApps) {
                    if (interviewRepository.findByApplicationIdOrderByCreatedAtDesc(app.getId()).isEmpty()) {
                        deletePhysicalCvIfUnused(app.getCvUrl(), app.getId());
                        applicationRepository.delete(app);
                    } else {
                        throw new ResponseStatusException(HttpStatus.CONFLICT,
                                "Không thể xóa vĩnh viễn tin tuyển dụng vì đang có lịch sử phỏng vấn liên kết (hồ sơ #" + app.getId() + ").");
                    }
                }
                jobRepository.delete(job);
                recordAudit("JOB", id, title, companyId, actionName, user, reason, "Xóa vĩnh viễn tin tuyển dụng và dữ liệu phụ thuộc không có lịch sử kiểm toán.");
            }
            case "APPLICATION" -> {
                Application app = applicationRepository.findById(id)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy hồ sơ ứng tuyển"));
                if (!Boolean.TRUE.equals(app.getIsDeleted())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ được xóa vĩnh viễn hồ sơ đang nằm trong thùng rác");
                }
                boolean isScheduledPurge = user == null;
                boolean isOwnerCand = !isScheduledPurge && app.getCandidate() != null && app.getCandidate().getId().equals(user.getId());
                if (!isScheduledPurge && !employerOwnsApplication(user, app) && !isOwnerCand) {
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Quản trị viên hoặc người dùng khác không có quyền xóa vĩnh viễn hồ sơ CV cá nhân này");
                }
                if (hasSubmittedInterviewFeedback(app.getId()) || !interviewRepository.findByApplicationIdOrderByCreatedAtDesc(app.getId()).isEmpty()) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Không thể xóa vĩnh viễn hồ sơ đã có lịch phỏng vấn hoặc đánh giá chính thức. Vui lòng giữ lại để bảo toàn lịch sử kiểm toán.");
                }
                Long companyId = app.getJob() != null && app.getJob().getCompany() != null ? app.getJob().getCompany().getId() : null;
                String title = (app.getApplicantName() != null ? app.getApplicantName() : "Ứng viên")
                        + " — " + (app.getJob() != null ? app.getJob().getTitle() : "");
                deletePhysicalCvIfUnused(app.getCvUrl(), app.getId());
                applicationRepository.delete(app);
                recordAudit("APPLICATION", id, title, companyId, actionName, user, reason, "Xóa vĩnh viễn hồ sơ ứng tuyển và xử lý tệp CV đính kèm an toàn.");
            }
            case "RESUME" -> {
                CandidateResume resume = resumeRepository.findById(id)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy CV"));
                if (!Boolean.TRUE.equals(resume.getIsDeleted())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ được xóa vĩnh viễn CV đang nằm trong thùng rác");
                }
                boolean isScheduledResumePurge = user == null;
                if (!isScheduledResumePurge && (resume.getUser() == null || !resume.getUser().getId().equals(user.getId()))) {
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ chủ sở hữu CV mới được xóa vĩnh viễn CV cá nhân này");
                }
                String title = resume.getName() + " (" + resume.getFileName() + ")";
                resumeRepository.delete(resume);
                recordAudit("RESUME", id, title, null, actionName, user, reason, "Xóa vĩnh viễn tệp CV khỏi kho cá nhân (không ảnh hưởng bản sao CV đã nộp cho NTD).");
            }
            case "COMPANY" -> {
                if (!isAdmin) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ Quản trị viên mới được xóa vĩnh viễn doanh nghiệp");
                Company company = companyRepository.findById(id)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy doanh nghiệp"));
                if (!Boolean.TRUE.equals(company.getIsDeleted())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ được xóa vĩnh viễn doanh nghiệp đang nằm trong thùng rác");
                }
                if (!jobRepository.findByCompanyId(company.getId()).isEmpty()
                        || !interviewRepository.findByCompanyIdOrderByInterviewDateDescStartTimeDesc(company.getId()).isEmpty()) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Doanh nghiệp vẫn còn tin tuyển dụng hoặc lịch sử phỏng vấn liên kết. Chỉ được tạm khóa/lưu trữ, không thể xóa vĩnh viễn.");
                }
                String title = company.getName();
                companyRepository.delete(company);
                recordAudit("COMPANY", id, title, id, actionName, user, reason, "Xóa vĩnh viễn doanh nghiệp không còn dữ liệu phụ thuộc.");
            }
            case "USER" -> {
                if (!isAdmin) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ Quản trị viên mới được xử lý tài khoản");
                User target = userRepository.findById(id)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản"));
                boolean hasLinks = !jobRepository.findByEmployerId(id).isEmpty()
                        || applicationRepository.findAll().stream().anyMatch(a -> a.getCandidate() != null && id.equals(a.getCandidate().getId()))
                        || !companyMemberRepository.findByUserId(id).isEmpty()
                        || !interviewRepository.findByCandidateIdOrderByInterviewDateDescStartTimeDesc(id).isEmpty();
                if (hasLinks) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Tài khoản đã gắn với dữ liệu tuyển dụng/phỏng vấn/kiểm toán. Hệ thống chỉ cho phép vô hiệu hóa để bảo toàn toàn vẹn dữ liệu.");
                }
                String title = target.getUsername() + " (" + target.getEmail() + ")";
                notificationRepository.deleteByUserId(id);
                savedJobRepository.deleteByUserId(id);
                resumeRepository.deleteByUserId(id);
                userRepository.delete(target);
                recordAudit("USER", id, title, null, actionName, user, reason, "Xóa vĩnh viễn tài khoản chưa từng phát sinh dữ liệu tuyển dụng.");
            }
            case "REPORT" -> {
                if (!isAdmin) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ Quản trị viên mới được xóa vĩnh viễn báo cáo");
                Report report = reportRepository.findById(id)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy báo cáo"));
                if (!Boolean.TRUE.equals(report.getIsDeleted())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ được xóa vĩnh viễn báo cáo đang nằm trong thùng rác");
                }
                String title = report.getTargetTitle() != null ? report.getTargetTitle() : "Báo cáo #" + id;
                reportRepository.delete(report);
                recordAudit("REPORT", id, title, null, actionName, user, reason, "Xóa vĩnh viễn báo cáo vi phạm.");
            }
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Loại đối tượng không hợp lệ: " + type);
        }

        return Map.of("success", true, "message", "Đã xóa vĩnh viễn dữ liệu thành công");
    }

    @Transactional
    public Map<String, Object> bulkPermanentDelete(List<Map<String, Object>> targets, User user, String reason) {
        requireTrashAccess(user);
        if (targets == null || targets.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng chọn ít nhất 1 mục trong thùng rác");
        }
        int deletedCount = 0;
        List<Map<String, Object>> blocked = new ArrayList<>();
        for (Map<String, Object> t : targets) {
            String type = t.get("type") != null ? String.valueOf(t.get("type")) : "";
            Long id = null;
            if (t.get("id") instanceof Number n) id = n.longValue();
            else if (t.get("id") != null) {
                try { id = Long.parseLong(String.valueOf(t.get("id"))); } catch (Exception ignored) {}
            }
            if (type.isBlank() || id == null) continue;
            try {
                permanentDelete(type, id, user, reason);
                deletedCount++;
            } catch (ResponseStatusException e) {
                blocked.add(Map.of("type", type, "id", id, "reason", e.getReason() != null ? e.getReason() : "Không thể xóa"));
            }
        }
        return Map.of(
                "success", true,
                "deletedCount", deletedCount,
                "blockedCount", blocked.size(),
                "blockedItems", blocked,
                "message", blocked.isEmpty()
                        ? "Đã xóa vĩnh viễn " + deletedCount + " mục."
                        : "Đã xóa " + deletedCount + " mục; " + blocked.size() + " mục được giữ lại do còn dữ liệu kiểm toán/liên kết."
        );
    }

    // ==================== 30-DAY AUTO-PURGE SCHEDULER ====================

    @Transactional
    public int purgeExpiredTrashItems() {
        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        int purged = 0;

        for (Report r : reportRepository.findAll()) {
            if (Boolean.TRUE.equals(r.getIsDeleted()) && r.getScheduledPurgeAt() != null && !r.getScheduledPurgeAt().isAfter(now)) {
                try { permanentDelete("REPORT", r.getId(), null, "Tự động dọn sau 30 ngày lưu trữ"); purged++; } catch (Exception ignored) {}
            }
        }
        for (CandidateResume r : resumeRepository.findAll()) {
            if (Boolean.TRUE.equals(r.getIsDeleted()) && r.getScheduledPurgeAt() != null && !r.getScheduledPurgeAt().isAfter(now)) {
                try { permanentDelete("RESUME", r.getId(), null, "Tự động dọn sau 30 ngày lưu trữ"); purged++; } catch (Exception ignored) {}
            }
        }
        for (Application a : applicationRepository.findAll()) {
            if (Boolean.TRUE.equals(a.getIsDeleted()) && a.getScheduledPurgeAt() != null && !a.getScheduledPurgeAt().isAfter(now)) {
                try { permanentDelete("APPLICATION", a.getId(), null, "Tự động dọn sau 30 ngày lưu trữ"); purged++; } catch (Exception ignored) {}
            }
        }
        for (Job j : jobRepository.findAll()) {
            if (Boolean.TRUE.equals(j.getIsDeleted()) && j.getScheduledPurgeAt() != null && !j.getScheduledPurgeAt().isAfter(now)) {
                try { permanentDelete("JOB", j.getId(), null, "Tự động dọn sau 30 ngày lưu trữ"); purged++; } catch (Exception ignored) {}
            }
        }
        if (purged > 0) {
            log.info("Trash auto-purge completed: {} expired record(s) permanently removed.", purged);
        }
        return purged;
    }

    // ==================== PRIVATE HELPERS ====================

    private void requireTrashAccess(User user) {
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        }
        if (user.getRole() == Role.INTERVIEWER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Người phỏng vấn không có quyền truy cập hoặc quản lý thùng rác doanh nghiệp");
        }
    }

    private boolean hasSubmittedInterviewFeedback(Long applicationId) {
        for (Interview iv : interviewRepository.findByApplicationIdOrderByCreatedAtDesc(applicationId)) {
            if (!feedbackRepository.findByInterviewIdAndStatusOrderBySubmittedAtDesc(iv.getId(), "SUBMITTED").isEmpty()) {
                return true;
            }
        }
        return false;
    }

    private void deletePhysicalCvIfUnused(String cvUrl, Long excludingApplicationId) {
        if (cvUrl == null || !cvUrl.startsWith("/files/")) return;
        boolean stillReferenced = applicationRepository.findAll().stream()
                .anyMatch(a -> !Objects.equals(a.getId(), excludingApplicationId) && cvUrl.equals(a.getCvUrl()));
        if (stillReferenced) return;
        try {
            String diskName = cvUrl.substring("/files/".length());
            // Không xóa file mẫu tĩnh
            if (diskName.startsWith("cv_sample") || diskName.startsWith("cv_hung_") || diskName.startsWith("cv_bao_")
                    || diskName.startsWith("cv_linh_") || diskName.startsWith("cv_mai_") || diskName.startsWith("cv_tuan_")) {
                return;
            }
            Path root = Paths.get(uploadDir).toAbsolutePath().normalize();
            Path target = root.resolve(diskName).normalize();
            if (target.startsWith(root) && Files.exists(target)) {
                Files.delete(target);
            }
        } catch (Exception e) {
            log.warn("Không thể xóa tệp CV vật lý {}: {}", cvUrl, e.getMessage());
        }
    }

    private boolean employerOwnsJob(User employer, Job job) {
        if (job == null) return false;
        boolean byId = job.getEmployer() != null && Objects.equals(job.getEmployer().getId(), employer.getId());
        boolean byComp = employer.getCompanyName() != null && !employer.getCompanyName().isBlank()
                && job.getCompany() != null && employer.getCompanyName().equalsIgnoreCase(job.getCompany().getName());
        return byId || byComp;
    }

    private boolean employerOwnsApplication(User employer, Application app) {
        return app != null && app.getJob() != null && employerOwnsJob(employer, app.getJob());
    }

    private Company resolveEmployerCompany(User employer) {
        if (employer.getCompanyName() == null || employer.getCompanyName().isBlank()) return null;
        return companyRepository.findByNameIgnoreCase(employer.getCompanyName().trim()).orElse(null);
    }

    private boolean isIsoDateExpired(String deadline) {
        if (deadline == null || deadline.length() < 10) return false;
        try {
            LocalDate d = LocalDate.parse(deadline.substring(0, 10));
            return d.isBefore(LocalDate.now(VN_ZONE));
        } catch (Exception e) {
            return false;
        }
    }

    private Map<String, Object> mapTrashItem(
            String type,
            Long id,
            String title,
            String subtitle,
            String deletedByName,
            LocalDateTime deletedAt,
            String deletedReason,
            LocalDateTime scheduledPurgeAt,
            String previousStatus,
            LocalDateTime now
    ) {
        long daysLeft = scheduledPurgeAt != null ? Math.max(0, ChronoUnit.DAYS.between(now.toLocalDate(), scheduledPurgeAt.toLocalDate())) : RETENTION_DAYS;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("type", type);
        m.put("id", id);
        m.put("title", title);
        m.put("subtitle", subtitle);
        m.put("deletedByName", deletedByName != null ? deletedByName : "Hệ thống");
        m.put("deletedAt", deletedAt);
        m.put("deletedReason", deletedReason);
        m.put("scheduledPurgeAt", scheduledPurgeAt);
        m.put("daysUntilPurge", daysLeft);
        m.put("previousStatus", previousStatus);
        return m;
    }

    private String actorLabel(User actor) {
        if (actor == null) return "Hệ thống";
        if (actor.getDisplayName() != null && !actor.getDisplayName().isBlank()) return actor.getDisplayName();
        if (actor.getFullName() != null && !actor.getFullName().isBlank()) return actor.getFullName();
        return actor.getUsername();
    }

    private String truncate(String s, int max) {
        if (s == null) return null;
        return s.length() <= max ? s : s.substring(0, max);
    }

    private LocalDate parseDateOptional(String s) {
        if (s == null || s.isBlank()) return null;
        try { return LocalDate.parse(s.trim()); } catch (Exception e) { return null; }
    }
}
