package com.jobnest.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.jobnest.dto.RegisterRequest;
import com.jobnest.entity.*;
import com.jobnest.repository.*;
import com.jobnest.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class InterviewerAndInterviewManagementTest {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    @Mock private UserRepository userRepository;
    @Mock private CompanyRepository companyRepository;
    @Mock private CompanyMemberRepository companyMemberRepository;
    @Mock private EmployeeInvitationRepository invitationRepository;
    @Mock private InterviewRepository interviewRepository;
    @Mock private InterviewAssignmentRepository assignmentRepository;
    @Mock private InterviewFeedbackRepository feedbackRepository;
    @Mock private InterviewDecisionRepository decisionRepository;
    @Mock private InterviewAuditLogRepository auditLogRepository;
    @Mock private ApplicationRepository applicationRepository;
    @Mock private JobRepository jobRepository;
    @Mock private NotificationRepository notificationRepository;
    @Mock private JwtService jwtService;
    @Mock private EmailService emailService;

    private PasswordEncoder passwordEncoder;
    private AuthService authService;
    private EmployeeManagementService employeeService;
    private InterviewManagementService interviewService;

    private Company fptCompany;
    private Company otherCompany;
    private User fptEmployer;
    private User otherEmployer;
    private User candidate;
    private User interviewer;
    private Job fptJob;
    private Application fptApp;

    @BeforeEach
    void setUp() {
        passwordEncoder = new BCryptPasswordEncoder();
        authService = new AuthService(userRepository, companyRepository, passwordEncoder, jwtService, companyMemberRepository);
        employeeService = new EmployeeManagementService(
                companyRepository,
                companyMemberRepository,
                invitationRepository,
                assignmentRepository,
                userRepository,
                notificationRepository,
                passwordEncoder,
                jwtService,
                authService,
                emailService
        );
        interviewService = new InterviewManagementService(
                interviewRepository,
                assignmentRepository,
                feedbackRepository,
                decisionRepository,
                auditLogRepository,
                companyMemberRepository,
                applicationRepository,
                jobRepository,
                userRepository,
                notificationRepository,
                employeeService,
                emailService,
                new ObjectMapper()
        );

        fptCompany = Company.builder().id(1L).name("FPT Software").location("17 Duy Tân, Hà Nội").build();
        otherCompany = Company.builder().id(2L).name("NovaTech").location("Quận 1, TP.HCM").build();
        fptEmployer = User.builder().id(10L).username("tuyendung").role(Role.EMPLOYER)
                .fullName("HR FPT").displayName("FPT Software").companyName("FPT Software").email("hr@fpt.vn").enabled(true).build();
        otherEmployer = User.builder().id(11L).username("hr_nova").role(Role.EMPLOYER)
                .fullName("HR Nova").displayName("NovaTech").companyName("NovaTech").email("hr@novatech.vn").enabled(true).build();
        candidate = User.builder().id(20L).username("ungvien").role(Role.CANDIDATE)
                .fullName("Nguyễn Ứng Viên").email("uv@gmail.com").phone("0978399177").enabled(true).build();
        interviewer = User.builder().id(30L).username("lead_dev").role(Role.INTERVIEWER)
                .fullName("Trần Minh Đức").email("duc@fpt.vn").phone("0988111222").companyName("FPT Software").enabled(true).build();
        fptJob = Job.builder().id(100L).title("Senior Java Backend").company(fptCompany).employer(fptEmployer).build();
        fptApp = Application.builder().id(200L).job(fptJob).candidate(candidate)
                .applicantName("Nguyễn Ứng Viên").applicantEmail("uv@gmail.com").applicantPhone("0978399177")
                .status("PENDING").build();
    }

    @Test
    @DisplayName("IV01: Chặn tự đăng ký vai trò INTERVIEWER qua form đăng ký công khai (403)")
    void iv01_blockSelfRegistrationAsInterviewer() {
        RegisterRequest req = new RegisterRequest();
        req.setUsername("hack_iv");
        req.setEmail("hack_iv@gmail.com");
        req.setPassword("123456");
        req.setPhone("0978399177");
        req.setRole("INTERVIEWER");

        when(userRepository.existsByUsername("hack_iv")).thenReturn(false);
        when(userRepository.existsByEmail("hack_iv@gmail.com")).thenReturn(false);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> authService.register(req));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("IV02: Mời nhân viên tạo token băm SHA-256 (không lưu mật khẩu), gửi email & chấp nhận tạo tài khoản mới")
    void iv02_inviteAndAcceptNewInterviewerAccount() {
        when(companyRepository.findByNameIgnoreCase("FPT Software")).thenReturn(Optional.of(fptCompany));
        when(userRepository.findByEmail("new_iv@fpt.vn")).thenReturn(Optional.empty());
        when(invitationRepository.findFirstByCompanyIdAndEmailIgnoreCaseAndStatusOrderByCreatedAtDesc(1L, "new_iv@fpt.vn", "PENDING"))
                .thenReturn(Optional.empty());
        when(emailService.sendHtmlEmail(eq("new_iv@fpt.vn"), anyString(), anyString()))
                .thenReturn(new EmailService.EmailDeliveryResult(true, "GMAIL_WEBHOOK", "OK"));

        final EmployeeInvitation[] savedInv = new EmployeeInvitation[1];
        when(invitationRepository.save(any(EmployeeInvitation.class))).thenAnswer(inv -> {
            EmployeeInvitation e = inv.getArgument(0);
            if (e.getId() == null) e.setId(501L);
            savedInv[0] = e;
            return e;
        });

        Map<String, Object> inviteRes = employeeService.inviteEmployee(
                fptEmployer, "Lê Kỹ Thuật", "new_iv@fpt.vn", "INTERVIEWER", "Mời tham gia hội đồng", "http://localhost:3000"
        );
        assertEquals(true, inviteRes.get("success"));
        String inviteLink = String.valueOf(inviteRes.get("inviteLink"));
        assertTrue(inviteLink.contains("/accept-invitation?token="));
        String rawToken = inviteLink.substring(inviteLink.indexOf("token=") + 6);
        assertNotEquals(rawToken, savedInv[0].getInvitationTokenHash());
        assertEquals(64, savedInv[0].getInvitationTokenHash().length()); // SHA-256 hex length

        // Chấp nhận lời mời cho người chưa có tài khoản
        when(invitationRepository.findByInvitationTokenHash(employeeService.sha256Hex(rawToken)))
                .thenReturn(Optional.of(savedInv[0]));
        when(userRepository.existsByUsername(anyString())).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(31L);
            return u;
        });
        when(companyMemberRepository.findByCompanyIdAndUserId(1L, 31L)).thenReturn(Optional.empty());
        when(companyMemberRepository.save(any(CompanyMember.class))).thenAnswer(inv -> inv.getArgument(0));
        when(companyMemberRepository.findByUserIdAndStatus(31L, "ACTIVE")).thenReturn(List.of(
                CompanyMember.builder().id(1L).company(fptCompany).role("INTERVIEWER").status("ACTIVE").build()
        ));
        when(jwtService.generateToken(any(User.class))).thenReturn("jwt-new-iv");

        Map<String, Object> acceptRes = employeeService.acceptInvitation(rawToken, "Lê Kỹ Thuật", "0978399177", "123456", null);
        assertEquals(true, acceptRes.get("success"));
        assertEquals("ACCEPTED", savedInv[0].getStatus());
        assertNotNull(savedInv[0].getAcceptedAt());
        verify(notificationRepository, atLeastOnce()).save(any(Notification.class));

        // Dùng lại token đã sử dụng -> phải bị chặn 410 GONE
        ResponseStatusException reuseEx = assertThrows(ResponseStatusException.class,
                () -> employeeService.acceptInvitation(rawToken, "Lê Kỹ Thuật", "0978399177", "123456", null));
        assertEquals(HttpStatus.GONE, reuseEx.getStatusCode());
    }

    @Test
    @DisplayName("IV03: Tài khoản CANDIDATE chấp nhận lời mời giữ nguyên role CANDIDATE và được cấp thêm quyền INTERVIEWER")
    void iv03_existingCandidateAcceptsInvite_keepsCandidateRoleAndRequiresAuth() {
        String rawToken = employeeService.generateSecureToken();
        EmployeeInvitation inv = EmployeeInvitation.builder()
                .id(502L).company(fptCompany).email("uv@gmail.com").role("INTERVIEWER")
                .invitationTokenHash(employeeService.sha256Hex(rawToken))
                .invitedBy(fptEmployer).status("PENDING")
                .expiresAt(LocalDateTime.now(VN_ZONE).plusDays(3))
                .build();

        when(invitationRepository.findByInvitationTokenHash(inv.getInvitationTokenHash())).thenReturn(Optional.of(inv));
        when(userRepository.findByEmail("uv@gmail.com")).thenReturn(Optional.of(candidate));

        // Chưa đăng nhập -> không tự cấp quyền theo email (401)
        ResponseStatusException unauthEx = assertThrows(ResponseStatusException.class,
                () -> employeeService.acceptInvitation(rawToken, null, null, null, null));
        assertEquals(HttpStatus.UNAUTHORIZED, unauthEx.getStatusCode());

        // Đăng nhập đúng tài khoản Candidate -> liên kết CompanyMember và giữ nguyên Role.CANDIDATE
        when(companyMemberRepository.findByCompanyIdAndUserId(1L, 20L)).thenReturn(Optional.empty());
        when(companyMemberRepository.save(any(CompanyMember.class))).thenAnswer(i -> i.getArgument(0));
        when(invitationRepository.save(any(EmployeeInvitation.class))).thenAnswer(i -> i.getArgument(0));
        when(jwtService.generateToken(candidate)).thenReturn("jwt-dual");
        when(companyMemberRepository.findByUserIdAndStatus(20L, "ACTIVE")).thenReturn(List.of(
                CompanyMember.builder().id(9L).company(fptCompany).user(candidate).role("INTERVIEWER").status("ACTIVE").build()
        ));

        Map<String, Object> res = employeeService.acceptInvitation(rawToken, null, null, null, candidate);
        assertEquals(true, res.get("success"));
        assertEquals(Role.CANDIDATE, candidate.getRole()); // Không làm mất quyền Candidate!
        var dto = (com.jobnest.dto.UserDto) res.get("user");
        assertEquals(Boolean.TRUE, dto.getIsInterviewer());
        assertEquals(1, dto.getMemberships().size());
    }

    @Test
    @DisplayName("IV04: Chặn lời mời đã hết hạn (410 GONE) và chặn đăng nhập khi Interviewer bị vô hiệu hóa (403)")
    void iv04_expiredInvitationAndDisabledInterviewerBlocked() {
        String rawToken = employeeService.generateSecureToken();
        EmployeeInvitation expired = EmployeeInvitation.builder()
                .id(503L).company(fptCompany).email("late@fpt.vn").role("INTERVIEWER")
                .invitationTokenHash(employeeService.sha256Hex(rawToken))
                .invitedBy(fptEmployer).status("PENDING")
                .expiresAt(LocalDateTime.now(VN_ZONE).minusHours(2))
                .build();
        when(invitationRepository.findByInvitationTokenHash(expired.getInvitationTokenHash())).thenReturn(Optional.of(expired));
        when(invitationRepository.save(any(EmployeeInvitation.class))).thenAnswer(i -> i.getArgument(0));

        ResponseStatusException expEx = assertThrows(ResponseStatusException.class,
                () -> employeeService.acceptInvitation(rawToken, "Late User", "0978399177", "123456", null));
        assertEquals(HttpStatus.GONE, expEx.getStatusCode());
        assertEquals("EXPIRED", expired.getStatus());

        // Tài khoản INTERVIEWER bị vô hiệu hóa không thể đăng nhập
        interviewer.setPassword(passwordEncoder.encode("123456"));
        when(userRepository.findByIdentifier("lead_dev")).thenReturn(Optional.of(interviewer));
        when(companyMemberRepository.existsByUserIdAndRoleAndStatus(30L, "INTERVIEWER", "ACTIVE")).thenReturn(false);

        com.jobnest.dto.AuthRequest loginReq = new com.jobnest.dto.AuthRequest();
        loginReq.setUsername("lead_dev");
        loginReq.setPassword("123456");
        ResponseStatusException loginEx = assertThrows(ResponseStatusException.class, () -> authService.login(loginReq));
        assertEquals(HttpStatus.FORBIDDEN, loginEx.getStatusCode());
    }

    @Test
    @DisplayName("IV05: Tạo lịch phỏng vấn kiểm tra giờ, địa chỉ/link, chặn nhân viên DISABLED & phát hiện trùng lịch")
    void iv05_createInterviewValidationsAndConflictDetection() {
        when(companyRepository.findByNameIgnoreCase("FPT Software")).thenReturn(Optional.of(fptCompany));
        when(applicationRepository.findById(200L)).thenReturn(Optional.of(fptApp));

        // 1. Giờ kết thúc <= giờ bắt đầu -> 400
        Map<String, Object> badTime = Map.of(
                "applicationId", 200L, "interviewDate", "2026-12-25",
                "startTime", "10:00", "endTime", "09:30",
                "interviewType", "ONSITE", "address", "17 Duy Tân", "interviewerIds", List.of(30L)
        );
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> interviewService.createInterview(fptEmployer, badTime)).getStatusCode());

        // 2. ONSITE thiếu địa chỉ -> 400
        Map<String, Object> noAddr = Map.of(
                "applicationId", 200L, "interviewDate", "2026-12-25",
                "startTime", "09:00", "endTime", "10:00",
                "interviewType", "ONSITE", "interviewerIds", List.of(30L)
        );
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> interviewService.createInterview(fptEmployer, noAddr)).getStatusCode());

        // 3. Phân công nhân viên đã bị DISABLED -> 400
        CompanyMember disabledMember = CompanyMember.builder().id(1L).company(fptCompany).user(interviewer).role("INTERVIEWER").status("DISABLED").build();
        when(companyMemberRepository.findByCompanyIdAndUserId(1L, 30L)).thenReturn(Optional.of(disabledMember));
        Map<String, Object> withDisabled = Map.of(
                "applicationId", 200L, "interviewDate", "2026-12-25",
                "startTime", "09:00", "endTime", "10:00",
                "interviewType", "ONLINE", "meetingLink", "https://meet.google.com/abc-defg-hij",
                "interviewerIds", List.of(30L)
        );
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> interviewService.createInterview(fptEmployer, withDisabled)).getStatusCode());

        // 4. Người phỏng vấn bị trùng khung giờ -> 409 CONFLICT
        CompanyMember activeMember = CompanyMember.builder().id(1L).company(fptCompany).user(interviewer).role("INTERVIEWER").status("ACTIVE").build();
        when(companyMemberRepository.findByCompanyIdAndUserId(1L, 30L)).thenReturn(Optional.of(activeMember));
        when(interviewRepository.findConflictingCandidateInterviews(anyLong(), any(), any(), any(), any())).thenReturn(List.of());
        Interview existingIv = Interview.builder().id(99L).interviewDate(LocalDate.of(2026, 12, 25))
                .startTime(LocalTime.of(9, 30)).endTime(LocalTime.of(10, 30)).build();
        when(assignmentRepository.findConflictingInterviewerAssignments(eq(30L), any(), any(), any(), isNull()))
                .thenReturn(List.of(InterviewAssignment.builder().interview(existingIv).interviewer(interviewer).build()));

        assertEquals(HttpStatus.CONFLICT, assertThrows(ResponseStatusException.class,
                () -> interviewService.createInterview(fptEmployer, withDisabled)).getStatusCode());
    }

    @Test
    @DisplayName("IV06: Luồng hoàn chỉnh: Interviewer từ chối/xác nhận, lưu DRAFT riêng tư, gửi SUBMITTED, Employer chốt quyết định đồng bộ Application")
    void iv06_fullInterviewLifecycle_draftPrivacyAndEmployerDecisionSync() {
        Interview iv = Interview.builder()
                .id(700L).company(fptCompany).application(fptApp).job(fptJob).candidate(candidate).createdBy(fptEmployer)
                .roundNumber(1).interviewDate(LocalDate.of(2026, 12, 26))
                .startTime(LocalTime.of(14, 0)).endTime(LocalTime.of(15, 0))
                .interviewType("ONSITE").status("PENDING").address("17 Duy Tân, Hà Nội").room("P802")
                .build();
        InterviewAssignment assign = InterviewAssignment.builder()
                .id(800L).interview(iv).interviewer(interviewer).assignmentStatus("PENDING").build();

        when(companyRepository.findByNameIgnoreCase("FPT Software")).thenReturn(Optional.of(fptCompany));
        when(companyRepository.findByNameIgnoreCase("NovaTech")).thenReturn(Optional.of(otherCompany));
        when(interviewRepository.findById(700L)).thenReturn(Optional.of(iv));
        when(assignmentRepository.findByInterviewIdAndInterviewerId(700L, 30L)).thenReturn(Optional.of(assign));
        when(assignmentRepository.findByInterviewIdOrderByAssignedAtAsc(700L)).thenReturn(List.of(assign));
        when(companyMemberRepository.existsByCompanyIdAndUserIdAndRoleAndStatus(1L, 30L, "INTERVIEWER", "ACTIVE")).thenReturn(true);
        when(assignmentRepository.save(any(InterviewAssignment.class))).thenAnswer(i -> i.getArgument(0));
        when(interviewRepository.save(any(Interview.class))).thenAnswer(i -> i.getArgument(0));
        when(auditLogRepository.findByInterviewIdOrderByCreatedAtDesc(700L)).thenReturn(List.of());
        when(decisionRepository.findByInterviewIdOrderByDecidedAtDesc(700L)).thenReturn(List.of());

        // 1. Interviewer từ chối mà thiếu lý do -> 400
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> interviewService.respondToAssignment(interviewer, 700L, "DECLINED", "   ")).getStatusCode());

        // 2. Interviewer xác nhận -> Interview chuyển CONFIRMED
        interviewService.respondToAssignment(interviewer, 700L, "CONFIRMED", null);
        assertEquals("CONFIRMED", assign.getAssignmentStatus());
        assertEquals("CONFIRMED", iv.getStatus());

        // 3. Lưu ghi chú NHÁP (DRAFT) -> Employer chỉ truy vấn SUBMITTED nên KHÔNG thấy DRAFT!
        final InterviewFeedback[] storedFb = new InterviewFeedback[1];
        when(feedbackRepository.findByInterviewIdAndInterviewerId(700L, 30L)).thenAnswer(i -> Optional.ofNullable(storedFb[0]));
        when(feedbackRepository.save(any(InterviewFeedback.class))).thenAnswer(i -> {
            InterviewFeedback f = i.getArgument(0);
            if (f.getId() == null) f.setId(900L);
            storedFb[0] = f;
            return f;
        });
        when(feedbackRepository.findByInterviewIdAndStatusOrderBySubmittedAtDesc(700L, "SUBMITTED"))
                .thenAnswer(i -> storedFb[0] != null && "SUBMITTED".equals(storedFb[0].getStatus()) ? List.of(storedFb[0]) : List.of());

        interviewService.submitOrSaveFeedback(interviewer, 700L, Map.of(
                "status", "DRAFT", "technicalScore", 4, "comments", "Ghi chú cá nhân chưa gửi"
        ));
        assertEquals("DRAFT", storedFb[0].getStatus());
        Map<String, Object> empViewWhileDraft = interviewService.getEmployerInterviewDetail(fptEmployer, 700L);
        assertEquals(0, ((List<?>) empViewWhileDraft.get("submittedFeedbacks")).size());

        // 4. Gửi đánh giá chính thức (SUBMITTED) -> Employer thấy rõ 1 đánh giá và Interview chuyển COMPLETED
        interviewService.submitOrSaveFeedback(interviewer, 700L, Map.of(
                "status", "SUBMITTED",
                "technicalScore", 5, "communicationScore", 4, "experienceScore", 5, "fitScore", 5, "overallScore", 5,
                "strengths", "Spring Boot vững", "weaknesses", "Ít K8s",
                "comments", "Ứng viên xuất sắc, phù hợp vị trí Senior.", "recommendation", "PASS"
        ));
        assertEquals("SUBMITTED", storedFb[0].getStatus());
        assertEquals("COMPLETED", iv.getStatus());
        Map<String, Object> empViewAfterSubmit = interviewService.getEmployerInterviewDetail(fptEmployer, 700L);
        assertEquals(1, ((List<?>) empViewAfterSubmit.get("submittedFeedbacks")).size());

        // 5. Anti-IDOR: Employer doanh nghiệp khác (NovaTech) truy cập lịch FPT -> 403 FORBIDDEN
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> interviewService.getEmployerInterviewDetail(otherEmployer, 700L)).getStatusCode());

        // 6. Anti-IDOR: Interviewer không được phân công truy cập lịch 700 -> 403 FORBIDDEN
        User strangerIv = User.builder().id(99L).username("other_iv").role(Role.INTERVIEWER).build();
        when(assignmentRepository.findByInterviewIdAndInterviewerId(700L, 99L)).thenReturn(Optional.empty());
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> interviewService.getInterviewerInterviewDetail(strangerIv, 700L)).getStatusCode());

        // 7. Employer chốt quyết định ACCEPTED -> đồng bộ Application.status = ACCEPTED và giữ nguyên đánh giá gốc
        when(decisionRepository.save(any(InterviewDecision.class))).thenAnswer(i -> {
            InterviewDecision d = i.getArgument(0);
            d.setId(950L);
            return d;
        });
        when(applicationRepository.save(any(Application.class))).thenAnswer(i -> i.getArgument(0));
        when(emailService.sendHtmlEmail(anyString(), anyString(), anyString()))
                .thenReturn(new EmailService.EmailDeliveryResult(true, "GMAIL_WEBHOOK", "OK"));

        Map<String, Object> decRes = interviewService.makeHiringDecision(fptEmployer, 700L, "ACCEPTED", "Đạt yêu cầu chuyên môn");
        assertEquals("ACCEPTED", decRes.get("applicationStatus"));
        assertEquals("ACCEPTED", fptApp.getStatus());
        assertEquals("SUBMITTED", storedFb[0].getStatus()); // Không làm mất đánh giá gốc!
    }

    @Test
    @DisplayName("IV07: Mời nhân viên phải chọn từ cuộc phỏng vấn đang có hiện tại khi doanh nghiệp có lịch mở & tự động gán khi chấp nhận")
    void iv07_inviteRequiresCurrentInterviewAndAutoAssignsOnAccept() {
        EmployeeManagementService empWithInterviews = new EmployeeManagementService(
                companyRepository,
                companyMemberRepository,
                invitationRepository,
                assignmentRepository,
                userRepository,
                notificationRepository,
                passwordEncoder,
                jwtService,
                authService,
                emailService,
                interviewRepository,
                auditLogRepository
        );
        Interview openIv = Interview.builder()
                .id(777L).company(fptCompany).application(fptApp).job(fptJob).candidate(candidate)
                .roundNumber(1).interviewDate(LocalDate.of(2026, 12, 30))
                .startTime(LocalTime.of(9, 0)).endTime(LocalTime.of(10, 0))
                .interviewType("ONSITE").status("PENDING").build();
        Interview closedIv = Interview.builder()
                .id(778L).company(fptCompany).application(fptApp).job(fptJob).candidate(candidate)
                .status("CANCELLED").build();

        when(companyRepository.findByNameIgnoreCase("FPT Software")).thenReturn(Optional.of(fptCompany));
        when(interviewRepository.findByCompanyIdOrderByInterviewDateDescStartTimeDesc(1L)).thenReturn(List.of(openIv));
        when(interviewRepository.findById(778L)).thenReturn(Optional.of(closedIv));
        when(interviewRepository.findById(777L)).thenReturn(Optional.of(openIv));

        // 1. Có lịch mở nhưng không chọn -> 400
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> empWithInterviews.inviteEmployee(
                        fptEmployer, "New IV", "coord@fpt.vn", "INTERVIEWER", "", "http://localhost:3000", List.of(), true
                )).getStatusCode());

        // 2. Chọn lịch đã hủy -> 400
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> empWithInterviews.inviteEmployee(
                        fptEmployer, "New IV", "coord@fpt.vn", "INTERVIEWER", "", "http://localhost:3000", List.of(778L), true
                )).getStatusCode());

        // 3. Chọn đúng lịch mở #777 -> lưu assignedInterviewIds và tự động tạo InterviewAssignment khi accept
        when(userRepository.findByEmail("coord@fpt.vn")).thenReturn(Optional.empty());
        when(invitationRepository.findFirstByCompanyIdAndEmailIgnoreCaseAndStatusOrderByCreatedAtDesc(1L, "coord@fpt.vn", "PENDING"))
                .thenReturn(Optional.empty());
        when(emailService.sendHtmlEmail(eq("coord@fpt.vn"), anyString(), anyString()))
                .thenReturn(new EmailService.EmailDeliveryResult(false, "NOT_CONFIGURED", "NA"));
        final EmployeeInvitation[] savedInv = new EmployeeInvitation[1];
        when(invitationRepository.save(any(EmployeeInvitation.class))).thenAnswer(inv -> {
            EmployeeInvitation e = inv.getArgument(0);
            if (e.getId() == null) e.setId(601L);
            savedInv[0] = e;
            return e;
        });

        Map<String, Object> invRes = empWithInterviews.inviteEmployee(
                fptEmployer, "New IV", "coord@fpt.vn", "INTERVIEWER", "", "http://localhost:3000", List.of(777L), true
        );
        assertEquals("777", savedInv[0].getAssignedInterviewIds());
        String link = String.valueOf(invRes.get("inviteLink"));
        String rawToken = link.substring(link.indexOf("token=") + 6);

        when(invitationRepository.findByInvitationTokenHash(empWithInterviews.sha256Hex(rawToken)))
                .thenReturn(Optional.of(savedInv[0]));
        when(userRepository.existsByUsername(anyString())).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(55L);
            return u;
        });
        when(companyMemberRepository.findByCompanyIdAndUserId(1L, 55L)).thenReturn(Optional.empty());
        when(companyMemberRepository.save(any(CompanyMember.class))).thenAnswer(inv -> inv.getArgument(0));
        when(assignmentRepository.existsByInterviewIdAndInterviewerId(777L, 55L)).thenReturn(false);
        when(jwtService.generateToken(any(User.class))).thenReturn("jwt-55");

        Map<String, Object> accRes = empWithInterviews.acceptInvitation(rawToken, "New IV", "0978399177", "123456", null);
        assertEquals(true, accRes.get("success"));
        verify(assignmentRepository, times(1)).save(any(InterviewAssignment.class));
    }

    @Test
    @DisplayName("IV08: Tạo trực tiếp tài khoản Interviewer bắt buộc đúng đuôi email công ty, mã hóa BCrypt và gán vào cuộc phỏng vấn hiện tại")
    void iv08_createDirectInterviewerAccount_enforcesCompanyDomainAndAssignsInterview() {
        EmployeeManagementService svc = new EmployeeManagementService(
                companyRepository,
                companyMemberRepository,
                invitationRepository,
                assignmentRepository,
                userRepository,
                notificationRepository,
                passwordEncoder,
                jwtService,
                authService,
                emailService,
                interviewRepository,
                auditLogRepository
        );
        User fptHr = User.builder().id(10L).username("tuyendung").role(Role.EMPLOYER)
                .fullName("HR FPT").displayName("FPT Software").companyName("FPT Software")
                .email("tuyendung@fpt.com.vn").enabled(true).build();
        Interview openIv = Interview.builder()
                .id(888L).company(fptCompany).application(fptApp).job(fptJob).candidate(candidate)
                .roundNumber(1).interviewDate(LocalDate.of(2026, 12, 23))
                .startTime(LocalTime.of(9, 30)).endTime(LocalTime.of(10, 30))
                .interviewType("ONSITE").status("PENDING").build();

        assertEquals("fpt.com.vn", svc.resolveCompanyEmailDomain(fptCompany, fptHr));

        when(companyRepository.findByNameIgnoreCase("FPT Software")).thenReturn(Optional.of(fptCompany));
        // 1. Chặn email đuôi gmail.com (400)
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> svc.createInterviewerAccount(fptHr, "Đức", "duc@gmail.com", "0978399177", "123456", List.of(888L), true)
        ).getStatusCode());

        // 2. Tạo đúng bằng tiền tố -> tự ghép @fpt.com.vn, băm BCrypt, kích hoạt ACTIVE và gán lịch #888
        when(userRepository.existsByEmail("duc.tm@fpt.com.vn")).thenReturn(false);
        when(userRepository.existsByUsername("duc.tm")).thenReturn(false);
        when(interviewRepository.findByCompanyIdOrderByInterviewDateDescStartTimeDesc(1L)).thenReturn(List.of(openIv));
        when(interviewRepository.findById(888L)).thenReturn(Optional.of(openIv));
        final User[] savedUser = new User[1];
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(88L);
            savedUser[0] = u;
            return u;
        });
        when(companyMemberRepository.save(any(CompanyMember.class))).thenAnswer(inv -> inv.getArgument(0));
        when(assignmentRepository.existsByInterviewIdAndInterviewerId(888L, 88L)).thenReturn(false);

        Map<String, Object> res = svc.createInterviewerAccount(
                fptHr, "Trần Minh Đức", "duc.tm", "0978399177", "Secret123", List.of(888L), true
        );
        assertEquals(true, res.get("success"));
        assertEquals("duc.tm@fpt.com.vn", res.get("email"));
        assertEquals(1, res.get("assignedCount"));
        assertEquals(Role.INTERVIEWER, savedUser[0].getRole());
        assertNotEquals("Secret123", savedUser[0].getPassword());
        assertTrue(passwordEncoder.matches("Secret123", savedUser[0].getPassword()));
        verify(assignmentRepository, times(1)).save(any(InterviewAssignment.class));
    }
}
