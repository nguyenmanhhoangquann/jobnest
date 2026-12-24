package com.jobnest.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jobnest.dto.ApplicationResponse;
import com.jobnest.entity.Application;
import com.jobnest.entity.Interview;
import com.jobnest.entity.InterviewAuditLog;
import com.jobnest.entity.Job;
import com.jobnest.entity.Notification;
import com.jobnest.entity.User;
import com.jobnest.repository.ApplicationRepository;
import com.jobnest.repository.InterviewAuditLogRepository;
import com.jobnest.repository.InterviewRepository;
import com.jobnest.repository.JobRepository;
import com.jobnest.repository.NotificationRepository;
import com.jobnest.repository.UserRepository;
import jakarta.persistence.criteria.Predicate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.List;

@Service
public class ApplicationService {

    private final ApplicationRepository applicationRepository;
    private final JobRepository jobRepository;
    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;
    private final InterviewRepository interviewRepository;
    private final InterviewAuditLogRepository interviewAuditLogRepository;
    private final TrashService trashService;

    // Backwards-compatible constructors for existing unit tests
    public ApplicationService(
            ApplicationRepository applicationRepository,
            JobRepository jobRepository,
            NotificationRepository notificationRepository,
            UserRepository userRepository,
            ObjectMapper objectMapper
    ) {
        this(applicationRepository, jobRepository, notificationRepository, userRepository, objectMapper, null, null, null);
    }

    public ApplicationService(
            ApplicationRepository applicationRepository,
            JobRepository jobRepository,
            NotificationRepository notificationRepository,
            UserRepository userRepository,
            ObjectMapper objectMapper,
            InterviewRepository interviewRepository,
            InterviewAuditLogRepository interviewAuditLogRepository
    ) {
        this(applicationRepository, jobRepository, notificationRepository, userRepository, objectMapper,
                interviewRepository, interviewAuditLogRepository, null);
    }

    @Autowired
    public ApplicationService(
            ApplicationRepository applicationRepository,
            JobRepository jobRepository,
            NotificationRepository notificationRepository,
            UserRepository userRepository,
            ObjectMapper objectMapper,
            InterviewRepository interviewRepository,
            InterviewAuditLogRepository interviewAuditLogRepository,
            TrashService trashService
    ) {
        this.applicationRepository = applicationRepository;
        this.jobRepository = jobRepository;
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
        this.objectMapper = objectMapper;
        this.interviewRepository = interviewRepository;
        this.interviewAuditLogRepository = interviewAuditLogRepository;
        this.trashService = trashService;
    }

    @Value("${app.upload-dir:./uploads}")
    private String uploadDir;

    private static final java.util.regex.Pattern VN_PHONE_PATTERN = java.util.regex.Pattern.compile("^0[0-9]{9}$");

    private String normalizeOptionalPhone(String rawPhone, boolean required) {
        String normalized = rawPhone != null ? rawPhone.replaceAll("[\\s.-]+", "").trim() : "";
        if (normalized.isEmpty()) {
            if (required) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập số điện thoại");
            }
            return "";
        }
        if (!VN_PHONE_PATTERN.matcher(normalized).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Số điện thoại phải gồm đúng 10 chữ số và bắt đầu bằng số 0 (VD: 0978399177)");
        }
        return normalized;
    }

    @Transactional
    public ApplicationResponse applyJob(Long jobId, String fullName, String email, String phone,
                                        String coverLetter, MultipartFile cvFile, User candidate) {

        if (candidate == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập để nộp hồ sơ");
        }
        if (candidate.getRole() != com.jobnest.entity.Role.CANDIDATE) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ tài khoản Ứng viên mới được phép nộp hồ sơ ứng tuyển");
        }

        Job job = jobRepository.findById(jobId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy việc làm"));

        if (job.getStatus() != null && !"ACTIVE".equalsIgnoreCase(job.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tin tuyển dụng hiện không ở trạng thái đang tuyển dụng");
        }
        if (job.getCompany() != null && "SUSPENDED".equalsIgnoreCase(job.getCompany().getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Doanh nghiệp này hiện đang bị tạm khóa tuyển dụng");
        }
        if (JobService.isDeadlineExpired(job.getDeadline())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tin tuyển dụng này đã hết hạn nộp hồ sơ");
        }

        if (applicationRepository.existsByCandidateIdAndJobId(candidate.getId(), jobId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Bạn đã nộp hồ sơ ứng tuyển vào vị trí này rồi");
        }

        if (cvFile != null && !cvFile.isEmpty()) {
            if (cvFile.getSize() > 10L * 1024 * 1024) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dung lượng file CV không được vượt quá 10MB");
            }
            String orig = cvFile.getOriginalFilename() != null ? cvFile.getOriginalFilename().toLowerCase() : "";
            if (!orig.isEmpty() && !(orig.endsWith(".pdf") || orig.endsWith(".doc") || orig.endsWith(".docx")
                    || orig.endsWith(".png") || orig.endsWith(".jpg") || orig.endsWith(".jpeg"))) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ chấp nhận CV định dạng PDF, DOC, DOCX hoặc ảnh PNG/JPG");
            }
        }

        String cvUrl = "/files/cv_sample.pdf";
        byte[] cvData = null;
        String cvContentType = null;
        String cvFileName = null;
        if (cvFile != null && !cvFile.isEmpty()) {
            try {
                cvData = cvFile.getBytes();
                cvContentType = cvFile.getContentType() != null ? cvFile.getContentType() : "application/pdf";
                cvFileName = cvFile.getOriginalFilename() != null ? cvFile.getOriginalFilename() : "cv.pdf";
                // Lưu nhị phân CV bảo mật trong MySQL (LONGBLOB), KHÔNG ghi bản sao ra thư mục công khai
                cvUrl = "/api/applications/pending/cv";
            } catch (IOException e) {
                throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể đọc dữ liệu file CV: " + e.getMessage());
            }
        }

        String cleanName = (fullName != null && !fullName.isBlank()) ? fullName.trim() : candidate.getFullName();
        String cleanEmail = (email != null && !email.isBlank()) ? email.trim() : candidate.getEmail();
        String cleanPhoneInput = (phone != null && !phone.isBlank()) ? phone : candidate.getPhone();
        String cleanPhone = (cleanPhoneInput != null && !cleanPhoneInput.isBlank())
                ? normalizeOptionalPhone(cleanPhoneInput, false)
                : "";

        // Cập nhật hồ sơ ứng viên nếu trước đó chưa có SĐT/email/tên
        boolean candidateUpdated = false;
        if ((candidate.getPhone() == null || candidate.getPhone().isBlank()) && cleanPhone != null && !cleanPhone.isBlank()) {
            candidate.setPhone(cleanPhone);
            candidateUpdated = true;
        }
        if ((candidate.getEmail() == null || candidate.getEmail().isBlank()) && cleanEmail != null && !cleanEmail.isBlank()) {
            candidate.setEmail(cleanEmail);
            candidateUpdated = true;
        }
        if ((candidate.getFullName() == null || candidate.getFullName().isBlank()) && cleanName != null && !cleanName.isBlank()) {
            candidate.setFullName(cleanName);
            candidateUpdated = true;
        }
        if (candidateUpdated) {
            userRepository.save(candidate);
        }

        Application application = Application.builder()
                .job(job)
                .candidate(candidate)
                .status("PENDING")
                .cvUrl(cvUrl)
                .cvData(cvData)
                .cvContentType(cvContentType)
                .cvFileName(cvFileName)
                .applicantName(cleanName)
                .applicantEmail(cleanEmail)
                .applicantPhone(cleanPhone)
                .coverLetter(coverLetter)
                .build();

        Application saved = applicationRepository.save(application);
        if (cvData != null && cvData.length > 0) {
            saved.setCvUrl("/api/applications/" + saved.getId() + "/cv");
            saved = applicationRepository.save(saved);
        }

        // Tạo thông báo cho ứng viên
        notificationRepository.save(Notification.builder()
                .user(candidate)
                .content("Hồ sơ ứng tuyển cho vị trí \"" + job.getTitle() + "\" đã được gửi thành công.")
                .isRead(false)
                .build());

        // Tạo thông báo cho nhà tuyển dụng nếu có
        if (job.getEmployer() != null) {
            notificationRepository.save(Notification.builder()
                    .user(job.getEmployer())
                    .content("Ứng viên " + (fullName != null ? fullName : candidate.getFullName()) +
                            " vừa nộp hồ sơ ứng tuyển vào vị trí \"" + job.getTitle() + "\".")
                    .isRead(false)
                    .build());
        }

        return mapToResponse(saved);
    }

    public Page<ApplicationResponse> getMyApplications(String status, Pageable pageable, User candidate) {
        Specification<Application> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.or(
                    cb.isNull(root.get("isDeleted")),
                    cb.isFalse(root.get("isDeleted"))
            ));
            predicates.add(cb.equal(root.get("candidate").get("id"), candidate.getId()));
            predicates.add(cb.or(
                    cb.isNull(root.get("candidateHidden")),
                    cb.isFalse(root.get("candidateHidden"))
            ));
            if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<Application> page = applicationRepository.findAll(spec, pageable);
        return page.map(this::mapToResponse);
    }

    public Page<ApplicationResponse> getReceivedApplications(Long jobId, String status, String keyword,
                                                             Pageable pageable, User employer) {
        if (employer == null || employer.getRole() == com.jobnest.entity.Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Quản trị viên không có quyền xem hồ sơ CV ứng viên hoặc lịch phỏng vấn của nhà tuyển dụng.");
        }

        Specification<Application> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.or(
                    cb.isNull(root.get("isDeleted")),
                    cb.isFalse(root.get("isDeleted"))
            ));

            // Chỉ cho phép nhà tuyển dụng xem hồ sơ thuộc tin / công ty của mình
            Predicate byEmployerId = cb.equal(root.get("job").get("employer").get("id"), employer.getId());
            if (employer.getCompanyName() != null && !employer.getCompanyName().isBlank()) {
                Predicate byCompanyName = cb.equal(root.get("job").get("company").get("name"), employer.getCompanyName());
                predicates.add(cb.or(byEmployerId, byCompanyName));
            } else {
                predicates.add(byEmployerId);
            }

            if (jobId != null) {
                predicates.add(cb.equal(root.get("job").get("id"), jobId));
            }

            if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
                predicates.add(cb.equal(root.get("status"), status));
            }

            if (keyword != null && !keyword.trim().isEmpty()) {
                String kw = "%" + keyword.trim().toLowerCase() + "%";
                Predicate pName = cb.like(cb.lower(root.get("candidate").get("fullName")), kw);
                Predicate pEmail = cb.like(cb.lower(root.get("candidate").get("email")), kw);
                Predicate pAppName = cb.like(cb.lower(root.get("applicantName")), kw);
                Predicate pAppEmail = cb.like(cb.lower(root.get("applicantEmail")), kw);
                Predicate pTitle = cb.like(cb.lower(root.get("job").get("title")), kw);
                predicates.add(cb.or(pName, pEmail, pAppName, pAppEmail, pTitle));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<Application> page = applicationRepository.findAll(spec, pageable);
        return page.map(this::mapToResponse);
    }

    private boolean canManageApplication(Application app, User user) {
        if (user == null || user.getRole() == com.jobnest.entity.Role.ADMIN) return false;
        boolean isOwner = app.getJob() != null && app.getJob().getEmployer() != null
                && app.getJob().getEmployer().getId().equals(user.getId());
        boolean isCompanyMatch = user.getCompanyName() != null && !user.getCompanyName().isBlank()
                && app.getJob() != null && app.getJob().getCompany() != null
                && user.getCompanyName().equalsIgnoreCase(app.getJob().getCompany().getName());
        return isOwner || isCompanyMatch;
    }

    private static final java.util.Set<String> VALID_APP_STATUSES = java.util.Set.of(
            "PENDING", "VIEWED", "INTERVIEW", "ACCEPTED", "REJECTED"
    );

    @Transactional
    public void updateStatus(Long id, String status, User employer) {
        Application app = applicationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy hồ sơ"));

        if (!canManageApplication(app, employer)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền cập nhật trạng thái hồ sơ của doanh nghiệp khác");
        }

        if (status == null || status.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Trạng thái hồ sơ không được để trống");
        }
        String nextStatus = status.trim().toUpperCase();
        if (!VALID_APP_STATUSES.contains(nextStatus)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Trạng thái hồ sơ không hợp lệ (chỉ hỗ trợ: PENDING, VIEWED, INTERVIEW, ACCEPTED, REJECTED)");
        }

        String currentStatus = app.getStatus() != null ? app.getStatus().trim().toUpperCase() : "PENDING";
        if (!currentStatus.equals(nextStatus)) {
            boolean invalidRevert = ("ACCEPTED".equals(currentStatus) || "REJECTED".equals(currentStatus) || "INTERVIEW".equals(currentStatus))
                    && ("PENDING".equals(nextStatus) || "VIEWED".equals(nextStatus));
            if (invalidRevert && employer.getRole() != com.jobnest.entity.Role.ADMIN) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Không thể chuyển ngược hồ sơ đã xử lý (" + currentStatus + ") về trạng thái " + nextStatus);
            }
        }

        app.setStatus(nextStatus);
        applicationRepository.save(app);

        // Thông báo cho ứng viên
        String statusText = switch (nextStatus) {
            case "ACCEPTED" -> "được Chấp nhận (Phù hợp)";
            case "INTERVIEW" -> "được mời tham gia Phỏng vấn";
            case "VIEWED" -> "đã được Nhà tuyển dụng xem";
            case "REJECTED" -> "chưa phù hợp lần này";
            default -> "đang chờ xem xét";
        };

        notificationRepository.save(Notification.builder()
                .user(app.getCandidate())
                .content("Hồ sơ vị trí \"" + app.getJob().getTitle() + "\" của bạn: " + statusText + ".")
                .isRead(false)
                .build());
    }

    private static final java.time.ZoneId VN_ZONE = java.time.ZoneId.of("Asia/Ho_Chi_Minh");
    private static final java.time.format.DateTimeFormatter INTERVIEW_FMT =
            java.time.format.DateTimeFormatter.ofPattern("HH:mm 'ngày' dd/MM/yyyy");

    /**
     * Gửi thư mời phỏng vấn: lưu lịch phỏng vấn vào hồ sơ, chuyển trạng thái sang INTERVIEW
     * và tạo đúng 1 thông báo chi tiết cho ứng viên (trong cùng 1 transaction).
     */
    @Transactional
    public ApplicationResponse scheduleInterview(Long id, String dateStr, String timeStr, String type,
                                                 String location, String message, User employer) {
        Application app = applicationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy hồ sơ"));
        if (!canManageApplication(app, employer)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền mời phỏng vấn hồ sơ của doanh nghiệp khác");
        }

        String currentStatus = app.getStatus() != null ? app.getStatus().trim().toUpperCase() : "PENDING";
        if (("ACCEPTED".equals(currentStatus) || "REJECTED".equals(currentStatus))
                && employer.getRole() != com.jobnest.entity.Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Hồ sơ đã có kết quả (" + currentStatus + "), không thể mời phỏng vấn lại");
        }

        java.time.LocalDateTime interviewAt;
        try {
            interviewAt = java.time.LocalDate.parse(dateStr == null ? "" : dateStr.trim())
                    .atTime(java.time.LocalTime.parse(timeStr == null ? "" : timeStr.trim()));
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ngày/giờ phỏng vấn không hợp lệ");
        }
        if (!interviewAt.isAfter(java.time.LocalDateTime.now(VN_ZONE))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thời gian phỏng vấn phải ở tương lai");
        }

        String cleanType = "OFFLINE".equalsIgnoreCase(type == null ? "" : type.trim()) ? "OFFLINE" : "ONLINE";
        String cleanLocation = location != null ? location.trim() : "";
        if ("ONLINE".equals(cleanType) && !cleanLocation.matches("(?i)^https?://\\S+$")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập link phòng họp hợp lệ (bắt đầu bằng https://)");
        }
        if ("OFFLINE".equals(cleanType) && cleanLocation.length() < 5) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập địa chỉ phỏng vấn trực tiếp");
        }
        if (cleanLocation.length() > 500) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Link/địa chỉ phỏng vấn quá dài (tối đa 500 ký tự)");
        }
        String cleanMessage = message != null ? message.trim() : "";
        if (cleanMessage.length() > 2000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Lời nhắn quá dài (tối đa 2000 ký tự)");
        }

        boolean isReschedule = "INTERVIEW".equals(currentStatus) && app.getInterviewAt() != null;
        app.setStatus("INTERVIEW");
        app.setInterviewAt(interviewAt);
        app.setInterviewType(cleanType);
        app.setInterviewLocation(cleanLocation);
        app.setInterviewMessage(cleanMessage.isEmpty() ? null : cleanMessage);
        Application saved = applicationRepository.save(app);

        // Đồng bộ trực tiếp sang bảng `interviews` để xuất hiện ngay tại Quản lý phỏng vấn & Điều phối nhân viên
        syncToInterviewsTable(saved, employer, interviewAt, cleanType, cleanLocation, cleanMessage, isReschedule);

        String jobTitle = app.getJob() != null ? app.getJob().getTitle() : "";
        StringBuilder content = new StringBuilder();
        content.append(isReschedule ? "Lịch phỏng vấn vị trí \"" : "Chúc mừng! Bạn được mời phỏng vấn vị trí \"")
                .append(jobTitle)
                .append(isReschedule ? "\" đã được cập nhật. " : "\". ")
                .append("Thời gian: ").append(interviewAt.format(INTERVIEW_FMT)).append(". ")
                .append("ONLINE".equals(cleanType) ? "Hình thức: Online qua " : "Hình thức: Trực tiếp tại ")
                .append(cleanLocation).append(".");
        if (!cleanMessage.isEmpty()) {
            content.append(" Lời nhắn: \"").append(cleanMessage).append("\"");
        }
        notificationRepository.save(Notification.builder()
                .user(app.getCandidate())
                .content(content.toString())
                .isRead(false)
                .build());

        return mapToResponse(saved);
    }

    private void syncToInterviewsTable(
            Application app,
            User actor,
            java.time.LocalDateTime interviewAt,
            String cleanType,
            String cleanLocation,
            String cleanMessage,
            boolean isReschedule
    ) {
        if (interviewRepository == null || app.getJob() == null || app.getJob().getCompany() == null || app.getCandidate() == null) {
            return;
        }
        String normalizedType = "ONLINE".equalsIgnoreCase(cleanType) ? "ONLINE" : "ONSITE";
        java.time.LocalDate date = interviewAt.toLocalDate();
        java.time.LocalTime startTime = interviewAt.toLocalTime();
        java.time.LocalTime endTime = startTime.isAfter(java.time.LocalTime.of(22, 59))
                ? java.time.LocalTime.of(23, 59)
                : startTime.plusHours(1);
        java.time.LocalDateTime now = java.time.LocalDateTime.now(VN_ZONE);

        List<Interview> existingList = interviewRepository.findByApplicationIdOrderByCreatedAtDesc(app.getId());
        Interview target = existingList.stream()
                .filter(iv -> !"CANCELLED".equals(iv.getStatus()) && !"COMPLETED".equals(iv.getStatus()) && !"NO_SHOW".equals(iv.getStatus()))
                .findFirst()
                .orElse(null);

        boolean created = (target == null);
        if (created) {
            target = Interview.builder()
                    .company(app.getJob().getCompany())
                    .application(app)
                    .job(app.getJob())
                    .candidate(app.getCandidate())
                    .createdBy(actor)
                    .roundNumber(existingList.size() + 1)
                    .status("PENDING")
                    .createdAt(now)
                    .build();
        } else if (isReschedule) {
            target.setStatus("RESCHEDULED");
        }

        target.setInterviewDate(date);
        target.setStartTime(startTime);
        target.setEndTime(endTime);
        target.setInterviewType(normalizedType);
        if ("ONLINE".equals(normalizedType)) {
            target.setMeetingLink(cleanLocation);
            target.setMeetingPlatform(cleanLocation.toLowerCase().contains("zoom") ? "ZOOM"
                    : cleanLocation.toLowerCase().contains("meet.google") ? "GOOGLE_MEET"
                    : cleanLocation.toLowerCase().contains("teams") ? "TEAMS" : "OTHER");
        } else {
            target.setAddress(cleanLocation);
        }
        target.setNotes(cleanMessage.isEmpty() ? null : cleanMessage);
        target.setUpdatedAt(now);

        Interview savedIv = interviewRepository.save(target);
        if (interviewAuditLogRepository != null) {
            interviewAuditLogRepository.save(InterviewAuditLog.builder()
                    .interview(savedIv)
                    .actor(actor)
                    .actorName(actor.getDisplayName() != null ? actor.getDisplayName() : actor.getFullName())
                    .action(created ? "SYNCED_FROM_APPLICATION" : "RESCHEDULED_FROM_APPLICATION")
                    .newValue((created ? "Tạo" : "Cập nhật") + " lịch từ Hồ sơ ứng viên #" + app.getId()
                            + ": " + interviewAt.format(INTERVIEW_FMT) + " (" + normalizedType + ")")
                    .createdAt(now)
                    .build());
        }
    }

    @Transactional
    public void updateNote(Long id, String note, User user) {
        Application app = applicationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy hồ sơ"));
        if (!canManageApplication(app, user)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền ghi chú trên hồ sơ của doanh nghiệp khác");
        }
        app.setInternalNote(note);
        applicationRepository.save(app);
    }

    @Transactional
    public ApplicationResponse updateMyApplication(Long id, String fullName, String email, String phone,
                                                   String coverLetter, MultipartFile cvFile, User candidate) {
        if (candidate == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        }
        Application app = applicationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy hồ sơ ứng tuyển"));
        if (app.getCandidate() == null || !app.getCandidate().getId().equals(candidate.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền chỉnh sửa hồ sơ của người khác");
        }
        String currentStatus = app.getStatus() != null ? app.getStatus().trim().toUpperCase() : "PENDING";
        if (!"PENDING".equals(currentStatus)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Chỉ có thể chỉnh sửa đơn ứng tuyển khi đang ở trạng thái Chờ duyệt (PENDING)");
        }

        if (fullName != null) {
            String trimmed = fullName.trim();
            if (trimmed.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Họ và tên không được để trống");
            }
            app.setApplicantName(trimmed);
        }
        if (email != null) {
            String trimmedEmail = email.trim();
            if (trimmedEmail.isEmpty() || !trimmedEmail.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email liên hệ không hợp lệ");
            }
            app.setApplicantEmail(trimmedEmail);
        }
        if (phone != null) {
            app.setApplicantPhone(normalizeOptionalPhone(phone, true));
        }
        if (coverLetter != null) {
            app.setCoverLetter(coverLetter.trim());
        }

        if (cvFile != null && !cvFile.isEmpty()) {
            if (cvFile.getSize() > 10L * 1024 * 1024) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dung lượng file CV không được vượt quá 10MB");
            }
            String orig = cvFile.getOriginalFilename() != null ? cvFile.getOriginalFilename().toLowerCase() : "";
            if (!orig.isEmpty() && !(orig.endsWith(".pdf") || orig.endsWith(".doc") || orig.endsWith(".docx")
                    || orig.endsWith(".png") || orig.endsWith(".jpg") || orig.endsWith(".jpeg"))) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ chấp nhận CV định dạng PDF, DOC, DOCX hoặc ảnh PNG/JPG");
            }
            try {
                app.setCvData(cvFile.getBytes());
                app.setCvContentType(cvFile.getContentType() != null ? cvFile.getContentType() : "application/pdf");
                app.setCvFileName(cvFile.getOriginalFilename() != null ? cvFile.getOriginalFilename() : "cv.pdf");
                app.setCvUrl("/api/applications/" + app.getId() + "/cv");
            } catch (IOException e) {
                throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể cập nhật file CV: " + e.getMessage());
            }
        }

        return mapToResponse(applicationRepository.save(app));
    }

    @Transactional
    public void deleteApplication(Long id, User user) {
        Application app = applicationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy hồ sơ"));

        if (canManageApplication(app, user)) {
            softDeleteAppSafe(app, user, "Chuyển vào thùng rác bởi Nhà tuyển dụng");
            return;
        }

        boolean isCandidateOwner = user != null && app.getCandidate() != null
                && app.getCandidate().getId().equals(user.getId());
        if (!isCandidateOwner) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền xóa hồ sơ này");
        }

        String status = app.getStatus() != null ? app.getStatus().trim().toUpperCase() : "PENDING";
        if ("PENDING".equals(status)) {
            // Rút đơn khi NTD chưa xem -> chuyển vào Thùng rác (có thể khôi phục)
            softDeleteAppSafe(app, user, "Ứng viên rút đơn ứng tuyển");
            return;
        }
        if ("ACCEPTED".equals(status) || "REJECTED".equals(status)) {
            // Hồ sơ đã có kết quả -> ẩn khỏi danh sách ứng viên, giữ lịch sử bên NTD
            app.setCandidateHidden(true);
            applicationRepository.save(app);
            return;
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Hồ sơ đang được Nhà tuyển dụng xem xét hoặc phỏng vấn, không thể tự xóa lúc này");
    }

    @Transactional
    public java.util.Map<String, Object> bulkDeleteApplications(List<Long> ids, User user) {
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        }
        if (ids == null || ids.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng chọn ít nhất 1 hồ sơ để xóa");
        }
        int deletedCount = 0;
        int hiddenCount = 0;
        List<Long> skippedIds = new ArrayList<>();

        for (Long id : ids) {
            if (id == null) continue;
            Application app = applicationRepository.findById(id).orElse(null);
            if (app == null) {
                skippedIds.add(id);
                continue;
            }
            if (canManageApplication(app, user)) {
                softDeleteAppSafe(app, user, "Chuyển hàng loạt vào thùng rác bởi Nhà tuyển dụng");
                deletedCount++;
                continue;
            }
            boolean isCandidateOwner = app.getCandidate() != null && app.getCandidate().getId().equals(user.getId());
            if (!isCandidateOwner) {
                skippedIds.add(id);
                continue;
            }
            String status = app.getStatus() != null ? app.getStatus().trim().toUpperCase() : "PENDING";
            if ("PENDING".equals(status)) {
                softDeleteAppSafe(app, user, "Ứng viên rút đơn hàng loạt");
                deletedCount++;
            } else if ("ACCEPTED".equals(status) || "REJECTED".equals(status)) {
                app.setCandidateHidden(true);
                applicationRepository.save(app);
                hiddenCount++;
            } else {
                skippedIds.add(id);
            }
        }

        return java.util.Map.of(
                "success", true,
                "deletedCount", deletedCount,
                "hiddenCount", hiddenCount,
                "skippedCount", skippedIds.size(),
                "skippedIds", skippedIds
        );
    }

    private void softDeleteAppSafe(Application app, User actor, String reason) {
        if (trashService != null) {
            trashService.softDeleteApplication(app, actor, reason);
        } else {
            java.time.LocalDateTime now = java.time.LocalDateTime.now(VN_ZONE);
            app.setPreviousStatus(app.getStatus());
            app.setIsDeleted(true);
            app.setDeletedAt(now);
            app.setDeletedById(actor != null ? actor.getId() : null);
            app.setDeletedByName(actor != null ? (actor.getDisplayName() != null ? actor.getDisplayName() : actor.getFullName()) : "Hệ thống");
            app.setDeletedReason(reason);
            app.setScheduledPurgeAt(now.plusDays(30));
            applicationRepository.save(app);
        }
    }

    public ApplicationResponse mapToResponse(Application app) {
        List<String> strengths = new ArrayList<>();
        List<String> weaknesses = new ArrayList<>();

        if (app.getAiStrengthsJson() != null && !app.getAiStrengthsJson().isBlank()) {
            try {
                strengths = objectMapper.readValue(app.getAiStrengthsJson(), new TypeReference<List<String>>() {});
            } catch (Exception ignored) {}
        }

        if (app.getAiWeaknessesJson() != null && !app.getAiWeaknessesJson().isBlank()) {
            try {
                weaknesses = objectMapper.readValue(app.getAiWeaknessesJson(), new TypeReference<List<String>>() {});
            } catch (Exception ignored) {}
        }

        ApplicationResponse.AiReviewDto reviewDto = null;
        if (app.getAiScore() != null) {
            reviewDto = ApplicationResponse.AiReviewDto.builder()
                    .score(app.getAiScore())
                    .verdict(app.getAiVerdict())
                    .strengths(strengths)
                    .weaknesses(weaknesses)
                    .summary(app.getAiSummary())
                    .build();
        }

        String jobLoc = "";
        if (app.getJob() != null) {
            if (app.getJob().getLocation() != null && !app.getJob().getLocation().isBlank()) {
                jobLoc = app.getJob().getLocation();
            } else if (app.getJob().getArea() != null && !app.getJob().getArea().isBlank()) {
                jobLoc = app.getJob().getArea();
            }
        }

        return ApplicationResponse.builder()
                .id(app.getId())
                .jobId(app.getJob() != null ? app.getJob().getId() : null)
                .jobTitle(app.getJob() != null ? app.getJob().getTitle() : "")
                .jobLocation(jobLoc)
                .companyName(app.getJob() != null && app.getJob().getCompany() != null ? app.getJob().getCompany().getName() : "")
                .candidate(ApplicationResponse.CandidateDto.builder()
                        .id(app.getCandidate().getId())
                        .fullName(app.getApplicantName() != null && !app.getApplicantName().isBlank() ? app.getApplicantName() : app.getCandidate().getFullName())
                        .email(app.getApplicantEmail() != null && !app.getApplicantEmail().isBlank() ? app.getApplicantEmail() : app.getCandidate().getEmail())
                        .phone(app.getApplicantPhone() != null && !app.getApplicantPhone().isBlank() ? app.getApplicantPhone() : app.getCandidate().getPhone())
                        .avatarUrl(app.getCandidate().getAvatarUrl())
                        .build())
                .appliedAt(app.getAppliedAt())
                .status(app.getStatus())
                .cvUrl(app.getCvUrl())
                .coverLetter(app.getCoverLetter())
                .internalNote(app.getInternalNote())
                .aiScore(app.getAiScore())
                .aiReview(reviewDto)
                .interviewAt(app.getInterviewAt())
                .interviewType(app.getInterviewType())
                .interviewLocation(app.getInterviewLocation())
                .interviewMessage(app.getInterviewMessage())
                .build();
    }
}
