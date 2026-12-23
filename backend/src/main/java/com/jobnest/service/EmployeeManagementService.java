package com.jobnest.service;

import com.jobnest.dto.AuthResponse;
import com.jobnest.entity.*;
import com.jobnest.repository.*;
import com.jobnest.security.JwtService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class EmployeeManagementService {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter DATE_VN_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm");
    private static final int INVITATION_EXPIRY_DAYS = 7;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final Set<String> CLOSED_INTERVIEW_STATUSES = Set.of("CANCELLED", "COMPLETED", "NO_SHOW");

    private final CompanyRepository companyRepository;
    private final CompanyMemberRepository companyMemberRepository;
    private final EmployeeInvitationRepository employeeInvitationRepository;
    private final InterviewAssignmentRepository interviewAssignmentRepository;
    private final UserRepository userRepository;
    private final NotificationRepository notificationRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthService authService;
    private final EmailService emailService;
    private final InterviewRepository interviewRepository;
    private final InterviewAuditLogRepository auditLogRepository;

    // Backwards-compatible constructor for existing unit tests
    public EmployeeManagementService(
            CompanyRepository companyRepository,
            CompanyMemberRepository companyMemberRepository,
            EmployeeInvitationRepository employeeInvitationRepository,
            InterviewAssignmentRepository interviewAssignmentRepository,
            UserRepository userRepository,
            NotificationRepository notificationRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            AuthService authService,
            EmailService emailService
    ) {
        this(companyRepository, companyMemberRepository, employeeInvitationRepository,
                interviewAssignmentRepository, userRepository, notificationRepository,
                passwordEncoder, jwtService, authService, emailService, null, null);
    }

    @Autowired
    public EmployeeManagementService(
            CompanyRepository companyRepository,
            CompanyMemberRepository companyMemberRepository,
            EmployeeInvitationRepository employeeInvitationRepository,
            InterviewAssignmentRepository interviewAssignmentRepository,
            UserRepository userRepository,
            NotificationRepository notificationRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            AuthService authService,
            EmailService emailService,
            InterviewRepository interviewRepository,
            InterviewAuditLogRepository auditLogRepository
    ) {
        this.companyRepository = companyRepository;
        this.companyMemberRepository = companyMemberRepository;
        this.employeeInvitationRepository = employeeInvitationRepository;
        this.interviewAssignmentRepository = interviewAssignmentRepository;
        this.userRepository = userRepository;
        this.notificationRepository = notificationRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.authService = authService;
        this.emailService = emailService;
        this.interviewRepository = interviewRepository;
        this.auditLogRepository = auditLogRepository;
    }

    public Company resolveEmployerCompany(User employer) {
        if (employer == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        }
        if (employer.getRole() != Role.EMPLOYER && employer.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ Nhà tuyển dụng mới có quyền quản lý nhân sự doanh nghiệp");
        }
        String companyName = employer.getCompanyName() != null ? employer.getCompanyName().trim() : "";
        if (companyName.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tài khoản Nhà tuyển dụng chưa liên kết với doanh nghiệp nào");
        }
        return companyRepository.findByNameIgnoreCase(companyName)
                .or(() -> companyRepository.findByName(companyName))
                .orElseGet(() -> companyRepository.save(Company.builder()
                        .name(companyName)
                        .location("Hà Nội")
                        .industry("Công nghệ & Dịch vụ")
                        .verified(false)
                        .status("PENDING")
                        .build()));
    }

    @Transactional
    public Map<String, Object> inviteEmployee(
            User employer,
            String fullName,
            String email,
            String role,
            String message,
            String frontendOrigin
    ) {
        return inviteEmployee(employer, fullName, email, role, message, frontendOrigin, null, false);
    }

    @Transactional
    public Map<String, Object> inviteEmployee(
            User employer,
            String fullName,
            String email,
            String role,
            String message,
            String frontendOrigin,
            List<Long> interviewIds,
            boolean enforceInterviewSelection
    ) {
        Company company = resolveEmployerCompany(employer);

        String cleanEmail = email != null ? email.trim().toLowerCase() : "";
        if (!authService.isValidEmail(cleanEmail)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập địa chỉ email nhân viên hợp lệ");
        }
        if (employer.getEmail() != null && cleanEmail.equalsIgnoreCase(employer.getEmail().trim())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bạn không thể gửi lời mời tới chính email tài khoản của mình");
        }

        String normalizedRole = (role == null || role.isBlank()) ? "INTERVIEWER" : role.trim().toUpperCase();
        if (!"INTERVIEWER".equals(normalizedRole)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Hiện hệ thống chỉ hỗ trợ mời nhân viên với vai trò INTERVIEWER");
        }

        // Xác thực các cuộc phỏng vấn đang có hiện tại được chọn để điều phối
        List<Interview> selectedInterviews = new ArrayList<>();
        if (interviewRepository != null) {
            List<Interview> activeCompanyInterviews = getActiveCompanyInterviews(company);
            List<Long> distinctIds = interviewIds == null ? List.of() : interviewIds.stream().filter(Objects::nonNull).distinct().toList();
            if (enforceInterviewSelection && !activeCompanyInterviews.isEmpty() && distinctIds.isEmpty()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Vui lòng chọn ít nhất 1 cuộc phỏng vấn đang có hiện tại để phân công cho nhân viên."
                );
            }
            for (Long ivId : distinctIds) {
                Interview iv = interviewRepository.findById(ivId)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                                "Cuộc phỏng vấn #" + ivId + " không tồn tại trong hệ thống."));
                if (!iv.getCompany().getId().equals(company.getId())) {
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                            "Không thể phân công nhân viên vào cuộc phỏng vấn của doanh nghiệp khác.");
                }
                if (CLOSED_INTERVIEW_STATUSES.contains(String.valueOf(iv.getStatus()).toUpperCase())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "Cuộc phỏng vấn #" + ivId + " đã đóng (" + iv.getStatus() + "), chỉ được chọn cuộc phỏng vấn đang diễn ra/chờ xử lý.");
                }
                selectedInterviews.add(iv);
            }
        }

        Optional<User> existingUserOpt = userRepository.findByEmail(cleanEmail);
        if (existingUserOpt.isPresent()) {
            User existingUser = existingUserOpt.get();
            if (existingUser.getRole() == Role.ADMIN) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Không thể mời tài khoản Quản trị viên hệ thống làm nhân viên doanh nghiệp");
            }
            Optional<CompanyMember> existingMember = companyMemberRepository.findByCompanyIdAndUserId(company.getId(), existingUser.getId());
            if (existingMember.isPresent() && "ACTIVE".equalsIgnoreCase(existingMember.get().getStatus())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Nhân viên với email này đã là thành viên đang hoạt động của doanh nghiệp");
            }
        }

        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        Optional<EmployeeInvitation> pendingOpt = employeeInvitationRepository
                .findFirstByCompanyIdAndEmailIgnoreCaseAndStatusOrderByCreatedAtDesc(company.getId(), cleanEmail, "PENDING");
        if (pendingOpt.isPresent()) {
            EmployeeInvitation pending = pendingOpt.get();
            if (pending.getExpiresAt() != null && pending.getExpiresAt().isAfter(now)) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Đã có lời mời đang chờ xác nhận cho email này. Bạn có thể bấm \"Gửi lại\" trong danh sách lời mời."
                );
            } else {
                pending.setStatus("EXPIRED");
                employeeInvitationRepository.save(pending);
            }
        }

        String rawToken = generateSecureToken();
        String tokenHash = sha256Hex(rawToken);
        String serializedIds = selectedInterviews.isEmpty()
                ? null
                : selectedInterviews.stream().map(iv -> String.valueOf(iv.getId())).collect(Collectors.joining(","));

        EmployeeInvitation invitation = EmployeeInvitation.builder()
                .company(company)
                .email(cleanEmail)
                .fullName(fullName != null && !fullName.isBlank() ? fullName.trim() : null)
                .role(normalizedRole)
                .message(message != null && !message.isBlank() ? message.trim() : null)
                .assignedInterviewIds(serializedIds)
                .invitationTokenHash(tokenHash)
                .invitedBy(employer)
                .status("PENDING")
                .expiresAt(now.plusDays(INVITATION_EXPIRY_DAYS))
                .createdAt(now)
                .build();
        EmployeeInvitation saved = employeeInvitationRepository.save(invitation);

        String inviteLink = buildInviteLink(frontendOrigin, rawToken);
        EmailService.EmailDeliveryResult emailResult = sendInvitationEmail(saved, inviteLink);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("success", true);
        result.put("message", emailResult.sent()
                ? "Đã gửi lời mời tham gia doanh nghiệp qua email tới " + cleanEmail
                : "Đã tạo lời mời thành công. Máy chủ chưa bật kênh email, vui lòng sao chép liên kết lời mời để gửi nhân viên.");
        result.put("invitation", mapInvitation(saved, now));
        result.put("inviteLink", inviteLink);
        result.put("emailSent", emailResult.sent());
        result.put("emailChannel", emailResult.channel());
        return result;
    }

    @Transactional
    public Map<String, Object> getCompanyEmployees(User employer, String keyword) {
        Company company = resolveEmployerCompany(employer);
        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        String kw = keyword != null ? keyword.trim().toLowerCase() : "";

        List<CompanyMember> members = companyMemberRepository.findByCompanyIdOrderByJoinedAtDesc(company.getId());
        List<EmployeeInvitation> invitations = employeeInvitationRepository.findByCompanyIdOrderByCreatedAtDesc(company.getId());

        // Tự động cập nhật trạng thái EXPIRED cho lời mời quá hạn
        for (EmployeeInvitation inv : invitations) {
            if ("PENDING".equals(inv.getStatus()) && inv.getExpiresAt() != null && now.isAfter(inv.getExpiresAt())) {
                inv.setStatus("EXPIRED");
                employeeInvitationRepository.save(inv);
            }
        }

        List<Map<String, Object>> memberList = new ArrayList<>();
        int activeCount = 0;
        int disabledCount = 0;
        int revokedCount = 0;

        for (CompanyMember m : members) {
            if ("ACTIVE".equalsIgnoreCase(m.getStatus())) activeCount++;
            else if ("DISABLED".equalsIgnoreCase(m.getStatus())) disabledCount++;
            else revokedCount++;

            User u = m.getUser();
            if (!kw.isEmpty()) {
                String name = u != null && u.getFullName() != null ? u.getFullName().toLowerCase() : "";
                String email = u != null && u.getEmail() != null ? u.getEmail().toLowerCase() : "";
                String uname = u != null && u.getUsername() != null ? u.getUsername().toLowerCase() : "";
                if (!name.contains(kw) && !email.contains(kw) && !uname.contains(kw)) {
                    continue;
                }
            }
            memberList.add(mapMember(m, company.getId()));
        }

        List<Map<String, Object>> invitationList = new ArrayList<>();
        int pendingInviteCount = 0;
        for (EmployeeInvitation inv : invitations) {
            if ("PENDING".equals(inv.getStatus())) pendingInviteCount++;
            if (!kw.isEmpty()) {
                String name = inv.getFullName() != null ? inv.getFullName().toLowerCase() : "";
                String email = inv.getEmail() != null ? inv.getEmail().toLowerCase() : "";
                if (!name.contains(kw) && !email.contains(kw)) {
                    continue;
                }
            }
            invitationList.add(mapInvitation(inv, now));
        }

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalMembers", members.size());
        summary.put("activeMembers", activeCount);
        summary.put("disabledMembers", disabledCount);
        summary.put("revokedMembers", revokedCount);
        summary.put("pendingInvitations", pendingInviteCount);

        List<Map<String, Object>> currentInterviews = interviewRepository == null
                ? List.of()
                : getActiveCompanyInterviews(company).stream()
                        .map(this::mapInterviewOption)
                        .toList();

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("companyId", company.getId());
        response.put("companyName", company.getName());
        response.put("companyEmailDomain", resolveCompanyEmailDomain(company, employer));
        response.put("summary", summary);
        response.put("members", memberList);
        response.put("invitations", invitationList);
        response.put("currentInterviews", currentInterviews);
        return response;
    }

    private static final Set<String> PUBLIC_EMAIL_DOMAINS = Set.of(
            "gmail.com", "googlemail.com", "yahoo.com", "yahoo.com.vn",
            "hotmail.com", "outlook.com", "live.com", "icloud.com", "me.com"
    );

    public String resolveCompanyEmailDomain(Company company, User employer) {
        if (employer != null && employer.getEmail() != null && employer.getEmail().contains("@")) {
            String dom = employer.getEmail().substring(employer.getEmail().indexOf('@') + 1).trim().toLowerCase();
            if (!dom.isEmpty() && dom.contains(".") && !PUBLIC_EMAIL_DOMAINS.contains(dom)) {
                return dom;
            }
        }
        if (company != null && company.getWebsite() != null && !company.getWebsite().isBlank()) {
            try {
                String w = company.getWebsite().trim();
                if (!w.startsWith("http://") && !w.startsWith("https://")) w = "https://" + w;
                String host = java.net.URI.create(w).getHost();
                if (host != null && !host.isBlank()) {
                    host = host.toLowerCase().replaceFirst("^www\\.", "");
                    if (!PUBLIC_EMAIL_DOMAINS.contains(host) && host.contains(".")) {
                        return host;
                    }
                }
            } catch (Exception ignored) {}
        }
        String rawName = company != null && company.getName() != null ? company.getName() : "company";
        String normalized = java.text.Normalizer.normalize(rawName, java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replace('đ', 'd').replace('Đ', 'D')
                .toLowerCase()
                .replaceAll("[^a-z0-9]+", "");
        if (normalized.isEmpty()) normalized = "company";
        if (normalized.length() > 24) normalized = normalized.substring(0, 24);
        return normalized + ".vn";
    }

    @Transactional
    public Map<String, Object> createInterviewerAccount(
            User employer,
            String fullName,
            String emailOrPrefix,
            String phone,
            String password,
            List<Long> interviewIds,
            boolean enforceInterviewSelection
    ) {
        Company company = resolveEmployerCompany(employer);
        String domain = resolveCompanyEmailDomain(company, employer);

        String cleanName = fullName != null ? fullName.trim() : "";
        if (cleanName.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập họ và tên nhân viên phỏng vấn");
        }

        String rawInput = emailOrPrefix != null ? emailOrPrefix.trim().toLowerCase() : "";
        if (rawInput.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập tên email công ty cho nhân viên");
        }
        String fullEmail;
        if (rawInput.contains("@")) {
            String suppliedDomain = rawInput.substring(rawInput.indexOf('@') + 1).trim();
            if (!domain.equalsIgnoreCase(suppliedDomain)) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Email nhân viên phải sử dụng đúng tên miền công ty: @" + domain
                );
            }
            fullEmail = rawInput;
        } else {
            String cleanPrefix = rawInput.replaceAll("[^a-z0-9._-]", "");
            if (cleanPrefix.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tên tiền tố email không hợp lệ (chỉ dùng chữ cái không dấu, số, dấu chấm, gạch ngang)");
            }
            fullEmail = cleanPrefix + "@" + domain;
        }

        if (!authService.isValidEmail(fullEmail)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Địa chỉ email công ty không hợp lệ: " + fullEmail);
        }
        if (userRepository.existsByEmail(fullEmail)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Email " + fullEmail + " đã tồn tại trong hệ thống. Vui lòng chọn tên email khác."
            );
        }

        String cleanPhone = authService.normalizeAndValidatePhone(phone);
        if (password == null || password.length() < 6) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu phải có ít nhất 6 ký tự");
        }

        // Xác thực các cuộc phỏng vấn đang có hiện tại được chọn
        List<Interview> selectedInterviews = new ArrayList<>();
        if (interviewRepository != null) {
            List<Interview> activeCompanyInterviews = getActiveCompanyInterviews(company);
            List<Long> distinctIds = interviewIds == null ? List.of() : interviewIds.stream().filter(Objects::nonNull).distinct().toList();
            if (enforceInterviewSelection && !activeCompanyInterviews.isEmpty() && distinctIds.isEmpty()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Vui lòng chọn ít nhất 1 cuộc phỏng vấn đang có hiện tại để phân công cho nhân viên."
                );
            }
            for (Long ivId : distinctIds) {
                Interview iv = interviewRepository.findById(ivId)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cuộc phỏng vấn #" + ivId + " không tồn tại"));
                if (!iv.getCompany().getId().equals(company.getId())) {
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Không thể phân công nhân viên vào cuộc phỏng vấn của doanh nghiệp khác");
                }
                if (CLOSED_INTERVIEW_STATUSES.contains(String.valueOf(iv.getStatus()).toUpperCase())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cuộc phỏng vấn #" + ivId + " đã đóng, không thể phân công");
                }
                selectedInterviews.add(iv);
            }
        }

        String baseUsername = fullEmail.substring(0, fullEmail.indexOf('@')).replaceAll("[^a-zA-Z0-9._-]", "");
        if (baseUsername.isBlank()) baseUsername = "interviewer";
        String username = baseUsername;
        int suffix = 1;
        while (userRepository.existsByUsername(username)) {
            username = baseUsername + suffix++;
        }

        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        User newUser = userRepository.save(User.builder()
                .username(username)
                .password(passwordEncoder.encode(password))
                .role(Role.INTERVIEWER)
                .fullName(cleanName)
                .displayName(cleanName)
                .email(fullEmail)
                .phone(cleanPhone)
                .companyName(company.getName())
                .enabled(true)
                .createdAt(now)
                .build());

        CompanyMember member = companyMemberRepository.save(CompanyMember.builder()
                .company(company)
                .user(newUser)
                .role("INTERVIEWER")
                .status("ACTIVE")
                .invitedBy(employer)
                .joinedAt(now)
                .updatedAt(now)
                .build());

        int assignedCount = 0;
        for (Interview iv : selectedInterviews) {
            if (!interviewAssignmentRepository.existsByInterviewIdAndInterviewerId(iv.getId(), newUser.getId())) {
                interviewAssignmentRepository.save(InterviewAssignment.builder()
                        .interview(iv)
                        .interviewer(newUser)
                        .assignmentStatus("PENDING")
                        .assignedAt(now)
                        .build());
                if (auditLogRepository != null) {
                    auditLogRepository.save(InterviewAuditLog.builder()
                            .interview(iv)
                            .actor(employer)
                            .actorName(employer.getDisplayName() != null ? employer.getDisplayName() : employer.getFullName())
                            .action("INTERVIEWER_CREATED_AND_ASSIGNED")
                            .newValue("Tạo tài khoản " + fullEmail + " và phân công phỏng vấn.")
                            .createdAt(now)
                            .build());
                }
                String candidateName = iv.getApplication() != null && iv.getApplication().getApplicantName() != null
                        ? iv.getApplication().getApplicantName()
                        : (iv.getCandidate() != null ? iv.getCandidate().getFullName() : "Ứng viên");
                String jobTitle = iv.getJob() != null ? iv.getJob().getTitle() : "";
                String whenText = iv.getStartTime().format(TIME_FMT) + "-" + iv.getEndTime().format(TIME_FMT)
                        + " ngày " + iv.getInterviewDate().format(DATE_VN_FMT);
                sendNotificationIfNotDuplicate(
                        newUser,
                        "Chào mừng " + cleanName + "! Bạn được phân công phỏng vấn ứng viên "
                                + candidateName + " (" + jobTitle + ") vào " + whenText
                                + ". Vui lòng xác nhận tham gia tại Kênh Người Phỏng Vấn."
                );
                notifyCandidateOfInterviewer(iv, newUser, company.getName(), jobTitle, whenText);
                assignedCount++;
            }
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("success", true);
        result.put("message", assignedCount > 0
                ? "Đã tạo tài khoản " + fullEmail + " và phân công " + assignedCount + " cuộc phỏng vấn!"
                : "Đã tạo tài khoản Người phỏng vấn " + fullEmail + " thành công!");
        result.put("email", fullEmail);
        result.put("username", username);
        result.put("fullName", cleanName);
        result.put("companyEmailDomain", domain);
        result.put("assignedCount", assignedCount);
        result.put("member", mapMember(member, company.getId()));
        return result;
    }

    @Transactional
    public Map<String, Object> assignMemberToInterviews(User employer, Long memberId, List<Long> interviewIds) {
        Company company = resolveEmployerCompany(employer);
        CompanyMember member = companyMemberRepository.findById(memberId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy nhân viên"));
        if (!member.getCompany().getId().equals(company.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền điều phối nhân viên của doanh nghiệp khác");
        }
        if (!"ACTIVE".equalsIgnoreCase(member.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ có thể phân công lịch cho nhân viên đang hoạt động (ACTIVE)");
        }
        List<Long> distinctIds = interviewIds == null ? List.of() : interviewIds.stream().filter(Objects::nonNull).distinct().toList();
        if (distinctIds.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng chọn ít nhất 1 cuộc phỏng vấn đang có hiện tại");
        }

        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        int assignedCount = 0;
        int skippedCount = 0;
        List<String> assignedSummary = new ArrayList<>();

        for (Long ivId : distinctIds) {
            Interview iv = interviewRepository.findById(ivId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cuộc phỏng vấn #" + ivId + " không tồn tại"));
            if (!iv.getCompany().getId().equals(company.getId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Không thể phân công vào cuộc phỏng vấn của doanh nghiệp khác");
            }
            if (CLOSED_INTERVIEW_STATUSES.contains(String.valueOf(iv.getStatus()).toUpperCase())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cuộc phỏng vấn #" + ivId + " đã đóng, không thể phân công thêm");
            }

            if (interviewAssignmentRepository.existsByInterviewIdAndInterviewerId(iv.getId(), member.getUser().getId())) {
                skippedCount++;
                continue;
            }

            interviewAssignmentRepository.save(InterviewAssignment.builder()
                    .interview(iv)
                    .interviewer(member.getUser())
                    .assignmentStatus("PENDING")
                    .assignedAt(now)
                    .build());

            String candidateName = iv.getApplication() != null && iv.getApplication().getApplicantName() != null
                    ? iv.getApplication().getApplicantName()
                    : (iv.getCandidate() != null ? iv.getCandidate().getFullName() : "Ứng viên");
            String jobTitle = iv.getJob() != null ? iv.getJob().getTitle() : "";
            String whenText = iv.getStartTime().format(TIME_FMT) + "-" + iv.getEndTime().format(TIME_FMT)
                    + " ngày " + iv.getInterviewDate().format(DATE_VN_FMT);

            if (auditLogRepository != null) {
                auditLogRepository.save(InterviewAuditLog.builder()
                        .interview(iv)
                        .actor(employer)
                        .actorName(employer.getDisplayName() != null ? employer.getDisplayName() : employer.getFullName())
                        .action("INTERVIEWER_ASSIGNED")
                        .newValue("Điều phối thêm Người phỏng vấn: " + (member.getUser().getFullName() != null ? member.getUser().getFullName() : member.getUser().getEmail()))
                        .createdAt(now)
                        .build());
            }

            sendNotificationIfNotDuplicate(
                    member.getUser(),
                    "Bạn được điều phối phỏng vấn ứng viên " + candidateName + " (" + jobTitle + ") vào " + whenText
                            + ". Vui lòng mở Kênh Người Phỏng Vấn để xác nhận."
            );
            notifyCandidateOfInterviewer(iv, member.getUser(), company.getName(), jobTitle, whenText);
            assignedCount++;
            assignedSummary.add("#" + iv.getId() + " " + candidateName);
        }

        return Map.of(
                "success", true,
                "assignedCount", assignedCount,
                "skippedCount", skippedCount,
                "message", assignedCount > 0
                        ? "Đã phân công " + assignedCount + " cuộc phỏng vấn (" + String.join(", ", assignedSummary) + ")"
                        : "Nhân viên này đã được phân công vào các cuộc phỏng vấn đã chọn.",
                "member", mapMember(member, company.getId())
        );
    }

    @Transactional
    public Map<String, Object> resendInvitation(User employer, Long invitationId, String frontendOrigin) {
        Company company = resolveEmployerCompany(employer);
        EmployeeInvitation invitation = employeeInvitationRepository.findById(invitationId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy lời mời"));
        if (!invitation.getCompany().getId().equals(company.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền thao tác lời mời của doanh nghiệp khác");
        }
        if ("ACCEPTED".equals(invitation.getStatus()) || "REVOKED".equals(invitation.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể gửi lại lời mời đã được chấp nhận hoặc đã thu hồi");
        }

        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        String rawToken = generateSecureToken();
        invitation.setInvitationTokenHash(sha256Hex(rawToken));
        invitation.setStatus("PENDING");
        invitation.setExpiresAt(now.plusDays(INVITATION_EXPIRY_DAYS));
        EmployeeInvitation saved = employeeInvitationRepository.save(invitation);

        String inviteLink = buildInviteLink(frontendOrigin, rawToken);
        EmailService.EmailDeliveryResult emailResult = sendInvitationEmail(saved, inviteLink);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("success", true);
        result.put("message", emailResult.sent()
                ? "Đã gửi lại email lời mời tới " + saved.getEmail()
                : "Đã gia hạn lời mời và tạo liên kết mới. Bạn có thể sao chép liên kết để gửi nhân viên.");
        result.put("invitation", mapInvitation(saved, now));
        result.put("inviteLink", inviteLink);
        result.put("emailSent", emailResult.sent());
        return result;
    }

    @Transactional
    public Map<String, Object> revokeInvitation(User employer, Long invitationId) {
        Company company = resolveEmployerCompany(employer);
        EmployeeInvitation invitation = employeeInvitationRepository.findById(invitationId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy lời mời"));
        if (!invitation.getCompany().getId().equals(company.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền thu hồi lời mời của doanh nghiệp khác");
        }
        if (!"PENDING".equals(invitation.getStatus()) && !"EXPIRED".equals(invitation.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ có thể thu hồi lời mời đang chờ xác nhận");
        }
        invitation.setStatus("REVOKED");
        employeeInvitationRepository.save(invitation);
        return Map.of("success", true, "message", "Đã thu hồi lời mời thành công");
    }

    @Transactional
    public Map<String, Object> updateMemberStatus(User employer, Long memberId, String newStatus) {
        Company company = resolveEmployerCompany(employer);
        CompanyMember member = companyMemberRepository.findById(memberId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy thành viên doanh nghiệp"));
        if (!member.getCompany().getId().equals(company.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền quản lý nhân viên của doanh nghiệp khác");
        }
        String normalized = newStatus != null ? newStatus.trim().toUpperCase() : "";
        if (!"ACTIVE".equals(normalized) && !"DISABLED".equals(normalized) && !"REVOKED".equals(normalized)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Trạng thái thành viên không hợp lệ (ACTIVE / DISABLED / REVOKED)");
        }
        member.setStatus(normalized);
        CompanyMember saved = companyMemberRepository.save(member);

        String notice = switch (normalized) {
            case "ACTIVE" -> "Quyền Người phỏng vấn (INTERVIEWER) của bạn tại \"" + company.getName() + "\" đã được kích hoạt lại.";
            case "DISABLED" -> "Quyền Người phỏng vấn (INTERVIEWER) của bạn tại \"" + company.getName() + "\" đã bị tạm vô hiệu hóa bởi Nhà tuyển dụng.";
            default -> "Quyền Người phỏng vấn (INTERVIEWER) của bạn tại \"" + company.getName() + "\" đã bị thu hồi.";
        };
        sendNotificationIfNotDuplicate(saved.getUser(), notice);

        return Map.of(
                "success", true,
                "message", "Đã cập nhật trạng thái nhân viên thành " + normalized,
                "member", mapMember(saved, company.getId())
        );
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getMemberAssignments(User employer, Long memberId) {
        Company company = resolveEmployerCompany(employer);
        CompanyMember member = companyMemberRepository.findById(memberId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy thành viên"));
        if (!member.getCompany().getId().equals(company.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền xem lịch sử của doanh nghiệp khác");
        }
        List<InterviewAssignment> assignments = interviewAssignmentRepository
                .findByInterviewerIdAndInterview_Company_IdOrderByAssignedAtDesc(member.getUser().getId(), company.getId());
        List<Map<String, Object>> rows = new ArrayList<>();
        for (InterviewAssignment a : assignments) {
            Interview iv = a.getInterview();
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("assignmentId", a.getId());
            item.put("interviewId", iv.getId());
            item.put("candidateName", iv.getApplication() != null && iv.getApplication().getApplicantName() != null
                    ? iv.getApplication().getApplicantName()
                    : (iv.getCandidate() != null ? iv.getCandidate().getFullName() : "Ứng viên"));
            item.put("jobTitle", iv.getJob() != null ? iv.getJob().getTitle() : "");
            item.put("interviewDate", iv.getInterviewDate());
            item.put("startTime", iv.getStartTime());
            item.put("endTime", iv.getEndTime());
            item.put("interviewType", iv.getInterviewType());
            item.put("interviewStatus", iv.getStatus());
            item.put("assignmentStatus", a.getAssignmentStatus());
            item.put("declineReason", a.getDeclineReason());
            item.put("assignedAt", a.getAssignedAt());
            item.put("responseAt", a.getResponseAt());
            rows.add(item);
        }
        return rows;
    }

    @Transactional
    public Map<String, Object> verifyInvitation(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thiếu mã xác thực lời mời");
        }
        EmployeeInvitation invitation = employeeInvitationRepository.findByInvitationTokenHash(sha256Hex(rawToken.trim()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Liên kết lời mời không hợp lệ hoặc không tồn tại"));

        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        if ("PENDING".equals(invitation.getStatus()) && invitation.getExpiresAt() != null && now.isAfter(invitation.getExpiresAt())) {
            invitation.setStatus("EXPIRED");
            employeeInvitationRepository.save(invitation);
        }

        boolean valid = "PENDING".equals(invitation.getStatus());
        Optional<User> existingUser = userRepository.findByEmail(invitation.getEmail());

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("valid", valid);
        res.put("status", invitation.getStatus());
        res.put("companyId", invitation.getCompany().getId());
        res.put("companyName", invitation.getCompany().getName());
        res.put("companyLocation", invitation.getCompany().getLocation());
        res.put("role", invitation.getRole());
        res.put("email", invitation.getEmail());
        res.put("maskedEmail", maskEmail(invitation.getEmail()));
        res.put("inviteeFullName", invitation.getFullName());
        res.put("invitedByName", invitation.getInvitedBy() != null
                ? (invitation.getInvitedBy().getDisplayName() != null ? invitation.getInvitedBy().getDisplayName() : invitation.getInvitedBy().getFullName())
                : invitation.getCompany().getName());
        res.put("message", invitation.getMessage());
        res.put("expiresAt", invitation.getExpiresAt());
        res.put("accountExists", existingUser.isPresent());
        res.put("existingAccountRole", existingUser.map(u -> u.getRole().name()).orElse(null));
        res.put("assignedInterviews", resolveInvitationInterviews(invitation));
        return res;
    }

    @Transactional
    public Map<String, Object> acceptInvitation(
            String rawToken,
            String fullName,
            String phone,
            String password,
            User authenticatedUser
    ) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thiếu mã xác thực lời mời");
        }
        EmployeeInvitation invitation = employeeInvitationRepository.findByInvitationTokenHash(sha256Hex(rawToken.trim()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Liên kết lời mời không hợp lệ hoặc không tồn tại"));

        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        if ("PENDING".equals(invitation.getStatus()) && invitation.getExpiresAt() != null && now.isAfter(invitation.getExpiresAt())) {
            invitation.setStatus("EXPIRED");
            employeeInvitationRepository.save(invitation);
        }
        if (!"PENDING".equals(invitation.getStatus())) {
            String reason = switch (invitation.getStatus()) {
                case "ACCEPTED" -> "Lời mời này đã được sử dụng trước đó";
                case "EXPIRED" -> "Lời mời này đã hết hạn. Vui lòng liên hệ Nhà tuyển dụng để được gửi lại";
                case "REVOKED" -> "Lời mời này đã bị Nhà tuyển dụng thu hồi";
                case "DECLINED" -> "Lời mời này đã bị từ chối trước đó";
                default -> "Lời mời không còn hiệu lực";
            };
            throw new ResponseStatusException(HttpStatus.GONE, reason);
        }

        Optional<User> existingUserOpt = userRepository.findByEmail(invitation.getEmail());
        User memberUser;

        if (existingUserOpt.isPresent()) {
            // Trường hợp nhân viên đã có tài khoản (VD: Candidate) -> phải đăng nhập đúng tài khoản đó mới được xác nhận
            User existingUser = existingUserOpt.get();
            if (authenticatedUser == null) {
                throw new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Email " + maskEmail(invitation.getEmail()) + " đã có tài khoản JobNest. Vui lòng đăng nhập tài khoản đó trước khi xác nhận lời mời."
                );
            }
            if (!existingUser.getId().equals(authenticatedUser.getId())) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Tài khoản bạn đang đăng nhập không khớp với email được mời (" + maskEmail(invitation.getEmail()) + ")."
                );
            }
            if (Boolean.FALSE.equals(existingUser.getEnabled())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tài khoản của bạn đang bị khóa");
            }
            if (existingUser.getRole() == Role.ADMIN) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tài khoản Quản trị viên không thể nhận lời mời nhân viên");
            }
            // Giữ nguyên role gốc (VD: CANDIDATE) để không làm mất quyền Ứng viên hiện tại!
            memberUser = existingUser;
        } else {
            // Trường hợp nhân viên chưa có tài khoản -> tạo mới với Role.INTERVIEWER
            String cleanName = (fullName != null && !fullName.isBlank())
                    ? fullName.trim()
                    : (invitation.getFullName() != null ? invitation.getFullName().trim() : "");
            if (cleanName.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập họ và tên của bạn");
            }
            String cleanPhone = authService.normalizeAndValidatePhone(phone);
            if (password == null || password.length() < 6) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu phải có ít nhất 6 ký tự");
            }

            String baseUsername = invitation.getEmail().contains("@")
                    ? invitation.getEmail().substring(0, invitation.getEmail().indexOf('@')).replaceAll("[^a-zA-Z0-9._-]", "")
                    : "interviewer";
            if (baseUsername.isBlank()) baseUsername = "interviewer";
            String username = baseUsername;
            int suffix = 1;
            while (userRepository.existsByUsername(username)) {
                username = baseUsername + suffix++;
            }

            memberUser = userRepository.save(User.builder()
                    .username(username)
                    .password(passwordEncoder.encode(password))
                    .role(Role.INTERVIEWER)
                    .fullName(cleanName)
                    .displayName(cleanName)
                    .email(invitation.getEmail())
                    .phone(cleanPhone)
                    .companyName(invitation.getCompany().getName())
                    .enabled(true)
                    .createdAt(now)
                    .build());
        }

        // Tạo hoặc kích hoạt lại bản ghi company_members (không tạo trùng)
        CompanyMember member = companyMemberRepository
                .findByCompanyIdAndUserId(invitation.getCompany().getId(), memberUser.getId())
                .orElseGet(() -> CompanyMember.builder()
                        .company(invitation.getCompany())
                        .user(memberUser)
                        .role(invitation.getRole())
                        .invitedBy(invitation.getInvitedBy())
                        .joinedAt(now)
                        .build());
        member.setRole(invitation.getRole());
        member.setStatus("ACTIVE");
        member.setUpdatedAt(now);
        companyMemberRepository.save(member);

        invitation.setStatus("ACCEPTED");
        invitation.setAcceptedAt(now);
        employeeInvitationRepository.save(invitation);

        // Tự động phân công vào các cuộc phỏng vấn hiện tại mà NTD đã chọn khi gửi lời mời
        int autoAssignedCount = 0;
        if (interviewRepository != null && invitation.getAssignedInterviewIds() != null && !invitation.getAssignedInterviewIds().isBlank()) {
            for (Long ivId : parseInterviewIdCsv(invitation.getAssignedInterviewIds())) {
                Interview iv = interviewRepository.findById(ivId).orElse(null);
                if (iv == null || !iv.getCompany().getId().equals(invitation.getCompany().getId())) continue;
                if (CLOSED_INTERVIEW_STATUSES.contains(String.valueOf(iv.getStatus()).toUpperCase())) continue;
                if (!interviewAssignmentRepository.existsByInterviewIdAndInterviewerId(iv.getId(), memberUser.getId())) {
                    interviewAssignmentRepository.save(InterviewAssignment.builder()
                            .interview(iv)
                            .interviewer(memberUser)
                            .assignmentStatus("PENDING")
                            .assignedAt(now)
                            .build());
                    if (auditLogRepository != null) {
                        auditLogRepository.save(InterviewAuditLog.builder()
                                .interview(iv)
                                .actor(memberUser)
                                .actorName(memberUser.getFullName() != null ? memberUser.getFullName() : memberUser.getUsername())
                                .action("INTERVIEWER_ASSIGNED_ON_ACCEPT")
                                .newValue("Nhân viên chấp nhận lời mời và nhận phân công phỏng vấn.")
                                .createdAt(now)
                                .build());
                    }
                    String ivJobTitle = iv.getJob() != null ? iv.getJob().getTitle() : "";
                    String ivWhenText = iv.getStartTime().format(TIME_FMT) + "-" + iv.getEndTime().format(TIME_FMT)
                            + " ngày " + iv.getInterviewDate().format(DATE_VN_FMT);
                    notifyCandidateOfInterviewer(iv, memberUser, invitation.getCompany().getName(), ivJobTitle, ivWhenText);
                    autoAssignedCount++;
                }
            }
        }

        // Thông báo cho Employer đã gửi lời mời
        String memberName = memberUser.getFullName() != null && !memberUser.getFullName().isBlank()
                ? memberUser.getFullName()
                : memberUser.getEmail();
        sendNotificationIfNotDuplicate(
                invitation.getInvitedBy(),
                "Nhân viên " + memberName + " (" + invitation.getEmail() + ") đã chấp nhận lời mời tham gia doanh nghiệp \""
                        + invitation.getCompany().getName() + "\" với vai trò Người phỏng vấn (INTERVIEWER)"
                        + (autoAssignedCount > 0 ? " và đã được gán vào " + autoAssignedCount + " cuộc phỏng vấn đã chọn." : ".")
        );

        String jwt = jwtService.generateToken(memberUser);
        AuthResponse authResponse = AuthResponse.builder()
                .token(jwt)
                .user(authService.mapToDto(memberUser))
                .build();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("success", true);
        result.put("message", "Chúc mừng! Bạn đã gia nhập \"" + invitation.getCompany().getName() + "\" với vai trò Người phỏng vấn.");
        result.put("auth", authResponse);
        result.put("token", jwt);
        result.put("user", authResponse.getUser());
        return result;
    }

    @Transactional
    public Map<String, Object> declineInvitation(String rawToken, String reason) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thiếu mã xác thực lời mời");
        }
        EmployeeInvitation invitation = employeeInvitationRepository.findByInvitationTokenHash(sha256Hex(rawToken.trim()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Liên kết lời mời không hợp lệ"));

        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        if ("PENDING".equals(invitation.getStatus()) && invitation.getExpiresAt() != null && now.isAfter(invitation.getExpiresAt())) {
            invitation.setStatus("EXPIRED");
            employeeInvitationRepository.save(invitation);
        }
        if (!"PENDING".equals(invitation.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Lời mời này không còn ở trạng thái chờ xác nhận");
        }

        invitation.setStatus("DECLINED");
        employeeInvitationRepository.save(invitation);

        String reasonText = (reason != null && !reason.isBlank()) ? " Lý do: " + reason.trim() : "";
        sendNotificationIfNotDuplicate(
                invitation.getInvitedBy(),
                "Nhân viên " + (invitation.getFullName() != null ? invitation.getFullName() + " (" + invitation.getEmail() + ")" : invitation.getEmail())
                        + " đã từ chối lời mời tham gia doanh nghiệp \"" + invitation.getCompany().getName() + "\"." + reasonText
        );

        return Map.of("success", true, "message", "Bạn đã từ chối lời mời tham gia doanh nghiệp.");
    }

    public String generateSecureToken() {
        byte[] bytes = new byte[32];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    public String sha256Hex(String raw) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(raw.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(digest.length * 2);
            for (byte b : digest) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    private String buildInviteLink(String frontendOrigin, String rawToken) {
        String base = (frontendOrigin != null && !frontendOrigin.isBlank()
                && (frontendOrigin.startsWith("http://") || frontendOrigin.startsWith("https://")))
                ? frontendOrigin.replaceAll("/+$", "")
                : "http://localhost:3000";
        return base + "/accept-invitation?token=" + rawToken;
    }

    private EmailService.EmailDeliveryResult sendInvitationEmail(EmployeeInvitation invitation, String inviteLink) {
        String companyName = invitation.getCompany().getName();
        String inviteeName = invitation.getFullName() != null && !invitation.getFullName().isBlank()
                ? invitation.getFullName()
                : "bạn";
        String customMsgHtml = (invitation.getMessage() != null && !invitation.getMessage().isBlank())
                ? "<div style=\"background:#fff7ed;border-left:4px solid #ea580c;padding:12px 16px;margin:18px 0;text-align:left;color:#334155;font-size:14px;\"><strong>Lời nhắn từ Nhà tuyển dụng:</strong><br/>"
                + escapeHtml(invitation.getMessage()) + "</div>"
                : "";

        String html = """
            <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 580px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
              <div style="background: #0f172a; padding: 26px; text-align: center;">
                <h1 style="color: #ea580c; font-size: 26px; margin: 0; font-weight: 800;">Job<span style="color: #ffffff;">Nest</span></h1>
                <p style="color: #94a3b8; font-size: 13px; margin: 6px 0 0;">Hệ thống Quản lý Phỏng vấn &amp; Tuyển dụng Doanh nghiệp</p>
              </div>
              <div style="padding: 28px;">
                <h2 style="color: #0f172a; font-size: 20px; margin-top: 0;">Lời mời tham gia vai trò Người phỏng vấn</h2>
                <p style="color: #334155; font-size: 14.5px; line-height: 1.65;">
                  Xin chào <strong>%s</strong>,<br/>
                  Doanh nghiệp <strong>%s</strong> mời bạn tham gia hệ thống JobNest với vai trò <strong>Người phỏng vấn (INTERVIEWER)</strong> để xem lịch, hồ sơ ứng viên và gửi đánh giá phỏng vấn.
                </p>
                %s
                <div style="text-align: center; margin: 26px 0;">
                  <a href="%s" style="display: inline-block; background: #ea580c; color: #ffffff; text-decoration: none; font-weight: 700; padding: 13px 28px; border-radius: 10px; font-size: 15px;">
                    Xác nhận lời mời &amp; Tham gia ngay
                  </a>
                </div>
                <p style="color: #64748b; font-size: 12.5px; line-height: 1.5;">
                  Liên kết xác thực chỉ dùng một lần và có hiệu lực trong vòng <strong>7 ngày</strong>.<br/>
                  Nếu nút bấm không hoạt động, hãy sao chép đường dẫn sau vào trình duyệt:<br/>
                  <span style="word-break: break-all; color: #0f172a;">%s</span>
                </p>
              </div>
            </div>
            """.formatted(
                escapeHtml(inviteeName),
                escapeHtml(companyName),
                customMsgHtml,
                inviteLink,
                escapeHtml(inviteLink)
        );
        return emailService.sendHtmlEmail(
                invitation.getEmail(),
                "[JobNest] Lời mời tham gia Người phỏng vấn tại " + companyName,
                html
        );
    }

    private void notifyCandidateOfInterviewer(Interview iv, User interviewer, String companyName, String jobTitle, String whenText) {
        if (iv == null || iv.getCandidate() == null || interviewer == null) return;
        String ivName = interviewer.getFullName() != null && !interviewer.getFullName().isBlank()
                ? interviewer.getFullName().trim()
                : interviewer.getUsername();
        String ivEmail = interviewer.getEmail() != null && !interviewer.getEmail().isBlank()
                ? " (" + interviewer.getEmail().trim() + ")"
                : "";
        String content = "Thông báo lịch phỏng vấn vị trí \"" + jobTitle + "\" tại " + companyName
                + " vào " + whenText + ": Người phỏng vấn của bạn là " + ivName + ivEmail + ".";
        sendNotificationIfNotDuplicate(iv.getCandidate(), content);
        String candEmail = (iv.getApplication() != null && iv.getApplication().getApplicantEmail() != null && !iv.getApplication().getApplicantEmail().isBlank())
                ? iv.getApplication().getApplicantEmail()
                : iv.getCandidate().getEmail();
        if (candEmail != null && candEmail.contains("@")) {
            String html = "<div style=\"font-family:Segoe UI,Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;\">"
                    + "<div style=\"background:#0f172a;padding:20px;text-align:center;\"><h2 style=\"color:#ea580c;margin:0;\">Job<span style=\"color:#fff;\">Nest</span></h2></div>"
                    + "<div style=\"padding:24px;color:#1e293b;font-size:14.5px;line-height:1.65;\">" + escapeHtml(content) + "</div></div>";
            emailService.sendHtmlEmail(candEmail, "[JobNest] Thông tin Người phỏng vấn - " + jobTitle, html);
        }
    }

    private void sendNotificationIfNotDuplicate(User recipient, String content) {
        if (recipient == null || content == null || content.isBlank()) return;
        LocalDateTime tenSecondsAgo = LocalDateTime.now(VN_ZONE).minusSeconds(10);
        if (!notificationRepository.existsByUserIdAndContentAndCreatedAtAfter(recipient.getId(), content, tenSecondsAgo)) {
            notificationRepository.save(Notification.builder()
                    .user(recipient)
                    .content(content)
                    .isRead(false)
                    .build());
        }
    }

    private List<Interview> getActiveCompanyInterviews(Company company) {
        if (interviewRepository == null) return List.of();
        return interviewRepository.findByCompanyIdOrderByInterviewDateDescStartTimeDesc(company.getId())
                .stream()
                .filter(iv -> !CLOSED_INTERVIEW_STATUSES.contains(String.valueOf(iv.getStatus()).toUpperCase()))
                .sorted(Comparator.comparing(Interview::getInterviewDate).thenComparing(Interview::getStartTime))
                .toList();
    }

    private List<Long> parseInterviewIdCsv(String csv) {
        if (csv == null || csv.isBlank()) return List.of();
        List<Long> ids = new ArrayList<>();
        for (String part : csv.split(",")) {
            try {
                String trimmed = part.trim();
                if (!trimmed.isEmpty()) ids.add(Long.parseLong(trimmed));
            } catch (NumberFormatException ignored) {}
        }
        return ids;
    }

    private List<Map<String, Object>> resolveInvitationInterviews(EmployeeInvitation inv) {
        if (interviewRepository == null || inv.getAssignedInterviewIds() == null || inv.getAssignedInterviewIds().isBlank()) {
            return List.of();
        }
        List<Map<String, Object>> list = new ArrayList<>();
        for (Long ivId : parseInterviewIdCsv(inv.getAssignedInterviewIds())) {
            interviewRepository.findById(ivId).ifPresent(iv -> list.add(mapInterviewOption(iv)));
        }
        return list;
    }

    private Map<String, Object> mapInterviewOption(Interview iv) {
        String candidateName = iv.getApplication() != null && iv.getApplication().getApplicantName() != null
                ? iv.getApplication().getApplicantName()
                : (iv.getCandidate() != null ? iv.getCandidate().getFullName() : "Ứng viên");
        List<String> assignedNames = interviewAssignmentRepository.findByInterviewIdOrderByAssignedAtAsc(iv.getId())
                .stream()
                .map(a -> a.getInterviewer().getFullName() != null ? a.getInterviewer().getFullName() : a.getInterviewer().getUsername())
                .toList();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", iv.getId());
        m.put("candidateName", candidateName);
        m.put("jobTitle", iv.getJob() != null ? iv.getJob().getTitle() : "");
        m.put("roundNumber", iv.getRoundNumber());
        m.put("interviewDate", iv.getInterviewDate());
        m.put("startTime", iv.getStartTime());
        m.put("endTime", iv.getEndTime());
        m.put("interviewType", iv.getInterviewType());
        m.put("status", iv.getStatus());
        m.put("assignedInterviewerNames", assignedNames);
        return m;
    }

    private Map<String, Object> mapMember(CompanyMember m, Long companyId) {
        User u = m.getUser();
        List<InterviewAssignment> assignments = interviewAssignmentRepository
                .findByInterviewerIdAndInterview_Company_IdOrderByAssignedAtDesc(u.getId(), companyId);
        List<Map<String, Object>> activeAssigned = assignments.stream()
                .map(InterviewAssignment::getInterview)
                .filter(iv -> !CLOSED_INTERVIEW_STATUSES.contains(String.valueOf(iv.getStatus()).toUpperCase()))
                .map(this::mapInterviewOption)
                .toList();
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", m.getId());
        map.put("userId", u.getId());
        map.put("username", u.getUsername());
        map.put("fullName", u.getFullName() != null ? u.getFullName() : u.getDisplayName());
        map.put("email", u.getEmail());
        map.put("phone", u.getPhone());
        map.put("avatarUrl", u.getAvatarUrl());
        map.put("accountRole", u.getRole().name());
        map.put("role", m.getRole());
        map.put("status", m.getStatus());
        map.put("joinedAt", m.getJoinedAt());
        map.put("updatedAt", m.getUpdatedAt());
        map.put("assignmentCount", assignments.size());
        map.put("assignedInterviews", activeAssigned);
        return map;
    }

    private Map<String, Object> mapInvitation(EmployeeInvitation inv, LocalDateTime now) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", inv.getId());
        map.put("email", inv.getEmail());
        map.put("fullName", inv.getFullName());
        map.put("role", inv.getRole());
        map.put("message", inv.getMessage());
        map.put("status", inv.getStatus());
        map.put("expired", inv.getExpiresAt() != null && now.isAfter(inv.getExpiresAt()));
        map.put("expiresAt", inv.getExpiresAt());
        map.put("acceptedAt", inv.getAcceptedAt());
        map.put("createdAt", inv.getCreatedAt());
        map.put("invitedByName", inv.getInvitedBy() != null ? inv.getInvitedBy().getDisplayName() : null);
        map.put("assignedInterviews", resolveInvitationInterviews(inv));
        return map;
    }

    private String maskEmail(String email) {
        if (email == null || !email.contains("@")) return email;
        int at = email.indexOf('@');
        if (at <= 2) return email.charAt(0) + "***" + email.substring(at);
        return email.substring(0, 2) + "***" + email.substring(at);
    }

    private String escapeHtml(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;");
    }
}
