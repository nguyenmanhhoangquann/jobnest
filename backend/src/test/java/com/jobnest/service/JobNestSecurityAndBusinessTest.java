package com.jobnest.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.jobnest.controller.AdminController;
import com.jobnest.controller.CompanyController;
import com.jobnest.dto.AuthRequest;
import com.jobnest.dto.ApplicationResponse;
import com.jobnest.dto.AuthResponse;
import com.jobnest.dto.JobCreateRequest;
import com.jobnest.dto.RegisterRequest;
import com.jobnest.entity.*;
import com.jobnest.repository.*;
import com.jobnest.security.JwtService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class JobNestSecurityAndBusinessTest {

    @Mock private UserRepository userRepository;
    @Mock private CompanyRepository companyRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private JwtService jwtService;
    @InjectMocks private AuthService authService;

    @Mock private ApplicationRepository applicationRepository;
    @Mock private JobRepository jobRepository;
    @Mock private NotificationRepository notificationRepository;
    @Mock private ObjectMapper objectMapper;
    @InjectMocks private ApplicationService applicationService;

    @Mock private CategoryRepository categoryRepository;
    @Mock private SavedJobRepository savedJobRepository;
    @InjectMocks private JobService jobService;

    @InjectMocks private NotificationService notificationService;

    @InjectMocks private CompanyController companyController;

    @Test
    @DisplayName("TC01: Đăng ký tài khoản ứng viên hợp lệ trả về JWT")
    void tc01_registerValidCandidate_succeeds() {
        RegisterRequest req = new RegisterRequest();
        req.setUsername("new_candidate");
        req.setEmail("new@gmail.com");
        req.setPassword("123456");
        req.setFullName("Nguyen Van A");
        req.setPhone("0912 345 678");
        req.setRole("CANDIDATE");

        when(userRepository.existsByUsername("new_candidate")).thenReturn(false);
        when(userRepository.existsByEmail("new@gmail.com")).thenReturn(false);
        when(passwordEncoder.encode("123456")).thenReturn("hashed_pw");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(10L);
            return u;
        });
        when(jwtService.generateToken(any(User.class))).thenReturn("mock-jwt-token");

        AuthResponse res = authService.register(req);

        assertNotNull(res);
        assertEquals("mock-jwt-token", res.getToken());
        assertEquals("CANDIDATE", res.getUser().getRole());
        assertEquals("0912345678", res.getUser().getPhone());
    }

    @Test
    @DisplayName("TC02: Đăng ký trùng tên đăng nhập trả về 409 Conflict")
    void tc02_registerDuplicateUsername_throws409() {
        RegisterRequest req = new RegisterRequest();
        req.setUsername("ungvien");
        req.setPassword("123456");

        when(userRepository.existsByUsername("ungvien")).thenReturn(true);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> authService.register(req));
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    @Test
    @DisplayName("TC03: Tự đăng ký role=ADMIN bị chặn với lỗi 403 Forbidden")
    void tc03_registerAsAdmin_throws403() {
        RegisterRequest req = new RegisterRequest();
        req.setUsername("hacker_admin");
        req.setEmail("hacker@gmail.com");
        req.setPassword("123456");
        req.setRole("ADMIN");

        when(userRepository.existsByUsername("hacker_admin")).thenReturn(false);
        when(userRepository.existsByEmail("hacker@gmail.com")).thenReturn(false);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> authService.register(req));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("TC05: Đăng nhập sai mật khẩu trả về 401 Unauthorized")
    void tc05_loginWrongPassword_throws401() {
        User user = User.builder().id(1L).username("ungvien").password("hashed").role(Role.CANDIDATE).enabled(true).build();
        AuthRequest req = new AuthRequest();
        req.setUsername("ungvien");
        req.setPassword("wrong_pass");

        when(userRepository.findByIdentifier("ungvien")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("wrong_pass", "hashed")).thenReturn(false);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> authService.login(req));
        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatusCode());
    }

    @Test
    @DisplayName("TC06: Đăng nhập tài khoản bị khóa trả về 403 Forbidden")
    void tc06_loginLockedAccount_throws403() {
        User user = User.builder().id(2L).username("locked_user").password("hashed").role(Role.CANDIDATE).enabled(false).build();
        AuthRequest req = new AuthRequest();
        req.setUsername("locked_user");
        req.setPassword("123456");

        when(userRepository.findByIdentifier("locked_user")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("123456", "hashed")).thenReturn(true);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> authService.login(req));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }

    @Test
    @DisplayName("TC10: Nộp hồ sơ trùng cùng một vị trí trả về 409 Conflict")
    void tc10_applyDuplicateJob_throws409() {
        User candidate = User.builder().id(5L).username("ungvien").role(Role.CANDIDATE).build();
        Job job = Job.builder().id(95L).title("Senior Java Dev").build();

        when(jobRepository.findById(95L)).thenReturn(Optional.of(job));
        when(applicationRepository.existsByCandidateIdAndJobId(5L, 95L)).thenReturn(true);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> applicationService.applyJob(95L, "Nguyen A", "a@gmail.com", "0900000000", "Cover", null, candidate));
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    @Test
    @DisplayName("TC12: Ứng viên gọi tạo tin tuyển dụng bị chặn 403 Forbidden")
    void tc12_candidateCannotCreateJob_throws403() {
        User candidate = User.builder().id(5L).username("ungvien").role(Role.CANDIDATE).build();
        JobCreateRequest req = new JobCreateRequest();
        req.setTitle("Fake Job");

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> jobService.createJob(req, candidate));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }

    @Test
    @DisplayName("TC13: Chủ tin tuyển dụng chấp nhận hồ sơ (ACCEPTED) và gửi thông báo cho ứng viên")
    void tc13_employerAcceptsOwnApplication_succeedsAndNotifies() {
        User employer = User.builder().id(20L).username("tuyendung").role(Role.EMPLOYER).companyName("FPT").build();
        User candidate = User.builder().id(5L).username("ungvien").role(Role.CANDIDATE).build();
        Company company = Company.builder().id(1L).name("FPT").build();
        Job job = Job.builder().id(95L).title("Java Dev").employer(employer).company(company).build();
        Application app = Application.builder().id(100L).job(job).candidate(candidate).status("PENDING").build();

        when(applicationRepository.findById(100L)).thenReturn(Optional.of(app));

        applicationService.updateStatus(100L, "ACCEPTED", employer);

        assertEquals("ACCEPTED", app.getStatus());
        verify(applicationRepository).save(app);
        verify(notificationRepository).save(any(Notification.class));
    }

    @Test
    @DisplayName("TC14: Nhà tuyển dụng công ty khác sửa trạng thái hồ sơ bị chặn với lỗi 403 Forbidden")
    void tc14_otherEmployerUpdatesStatus_throws403() {
        User ownerEmployer = User.builder().id(20L).username("tuyendung").role(Role.EMPLOYER).companyName("FPT").build();
        User otherEmployer = User.builder().id(99L).username("hr_other").role(Role.EMPLOYER).companyName("Other Corp").build();
        Company company = Company.builder().id(1L).name("FPT").build();
        Job job = Job.builder().id(95L).title("Java Dev").employer(ownerEmployer).company(company).build();
        Application app = Application.builder().id(100L).job(job).status("PENDING").build();

        when(applicationRepository.findById(100L)).thenReturn(Optional.of(app));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> applicationService.updateStatus(100L, "ACCEPTED", otherEmployer));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        verify(applicationRepository, never()).save(any());
    }

    @Test
    @DisplayName("Thông báo mời phỏng vấn: NTD gửi thành công và lưu DB cho ứng viên")
    void employerCanSendInterviewNotification() {
        User employer = User.builder().id(20L).username("tuyendung").role(Role.EMPLOYER).build();
        User candidate = User.builder().id(5L).username("ungvien").role(Role.CANDIDATE).build();

        when(userRepository.findById(5L)).thenReturn(Optional.of(candidate));
        when(applicationRepository.existsByCandidateIdAndJob_Employer_Id(5L, 20L)).thenReturn(true);
        when(notificationRepository.save(any(Notification.class))).thenAnswer(inv -> {
            Notification n = inv.getArgument(0);
            n.setId(500L);
            return n;
        });

        NotificationService.NotificationDto dto = notificationService.createNotification(5L, "Mời phỏng vấn 09:30", employer);
        assertEquals(500L, dto.getId());
        assertEquals("Mời phỏng vấn 09:30", dto.getContent());
    }

    @Test
    @DisplayName("BUG-C02: Nộp CV vào tin chưa duyệt (PENDING) bị chặn với lỗi 400 Bad Request")
    void bugC02_applyToPendingJob_throws400() {
        User candidate = User.builder().id(5L).username("ungvien").role(Role.CANDIDATE).build();
        Job pendingJob = Job.builder().id(96L).title("Pending Job").status("PENDING").build();

        when(jobRepository.findById(96L)).thenReturn(Optional.of(pendingJob));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> applicationService.applyJob(96L, "Nguyen A", "a@gmail.com", "0900000000", "Cover", null, candidate));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    @DisplayName("BUG-C02: Nộp CV vào tin đã hết hạn deadline bị chặn với lỗi 400 Bad Request")
    void bugC02_applyToExpiredJob_throws400() {
        User candidate = User.builder().id(5L).username("ungvien").role(Role.CANDIDATE).build();
        Job expiredJob = Job.builder().id(97L).title("Expired Job").status("ACTIVE").deadline("2020-01-01").build();

        when(jobRepository.findById(97L)).thenReturn(Optional.of(expiredJob));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> applicationService.applyJob(97L, "Nguyen A", "a@gmail.com", "0900000000", "Cover", null, candidate));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    @DisplayName("BUG-C02: Nhà tuyển dụng không được nộp hồ sơ ứng tuyển (403 Forbidden)")
    void bugC02_employerCannotApply_throws403() {
        User employer = User.builder().id(20L).username("tuyendung").role(Role.EMPLOYER).build();

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> applicationService.applyJob(95L, "HR", "hr@fpt.com", "0900000000", "", null, employer));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }

    @Test
    @DisplayName("BUG-C02: Khách không thể xem chi tiết tin PENDING (404 Not Found)")
    void bugC02_guestCannotViewPendingJob_throws404() {
        Job pendingJob = Job.builder().id(96L).title("Pending Job").status("PENDING").build();
        when(jobRepository.findById(96L)).thenReturn(Optional.of(pendingJob));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> jobService.getJobDetail(96L, null));
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    @Test
    @DisplayName("BUG-H02: NTD chỉnh sửa nội dung tin ACTIVE tự động chuyển về PENDING chờ duyệt lại")
    void bugH02_employerEditActiveJob_resetsToPending() {
        User employer = User.builder().id(20L).username("tuyendung").role(Role.EMPLOYER).companyName("FPT").build();
        Company company = Company.builder().id(1L).name("FPT").build();
        Job activeJob = Job.builder().id(10L).title("Old Title").status("ACTIVE").employer(employer).company(company).build();
        JobCreateRequest req = new JobCreateRequest();
        req.setTitle("New Edited Title");

        when(jobRepository.findById(10L)).thenReturn(Optional.of(activeJob));
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> inv.getArgument(0));

        var updated = jobService.updateJob(10L, req, employer);
        assertEquals("PENDING", updated.getStatus());
        assertEquals("New Edited Title", updated.getTitle());
    }

    @Test
    @DisplayName("BUG-H05: Chặn trạng thái hồ sơ không hợp lệ và chặn đổi ngược REJECTED về PENDING")
    void bugH05_invalidStatusTransition_throws400() {
        User employer = User.builder().id(20L).username("tuyendung").role(Role.EMPLOYER).companyName("FPT").build();
        User candidate = User.builder().id(5L).username("ungvien").role(Role.CANDIDATE).build();
        Company company = Company.builder().id(1L).name("FPT").build();
        Job job = Job.builder().id(95L).title("Java Dev").employer(employer).company(company).build();
        Application rejectedApp = Application.builder().id(101L).job(job).candidate(candidate).status("REJECTED").build();

        when(applicationRepository.findById(101L)).thenReturn(Optional.of(rejectedApp));

        ResponseStatusException exInvalid = assertThrows(ResponseStatusException.class,
                () -> applicationService.updateStatus(101L, "UNKNOWN_STATUS", employer));
        assertEquals(HttpStatus.BAD_REQUEST, exInvalid.getStatusCode());

        ResponseStatusException exRevert = assertThrows(ResponseStatusException.class,
                () -> applicationService.updateStatus(101L, "PENDING", employer));
        assertEquals(HttpStatus.BAD_REQUEST, exRevert.getStatusCode());
    }

    @Test
    @DisplayName("BUG-C04: Đăng nhập Google thiếu accessToken/idToken bị chặn 401 Unauthorized")
    void bugC04_googleLoginWithoutToken_throws401() {
        java.util.Map<String, String> forgedPayload = java.util.Map.of("email", "victim@gmail.com");

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> authService.loginGoogle(forgedPayload));
        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatusCode());
    }

    @Test
    @DisplayName("BUG-H05: Chuyển trạng thái hồ sơ sang INTERVIEW thành công và thông báo cho ứng viên")
    void bugH05_employerMovesApplicationToInterview_succeeds() {
        User employer = User.builder().id(20L).username("tuyendung").role(Role.EMPLOYER).companyName("FPT").build();
        User candidate = User.builder().id(5L).username("ungvien").role(Role.CANDIDATE).build();
        Company company = Company.builder().id(1L).name("FPT").build();
        Job job = Job.builder().id(95L).title("Java Dev").employer(employer).company(company).build();
        Application app = Application.builder().id(102L).job(job).candidate(candidate).status("PENDING").build();

        when(applicationRepository.findById(102L)).thenReturn(Optional.of(app));

        applicationService.updateStatus(102L, "INTERVIEW", employer);

        assertEquals("INTERVIEW", app.getStatus());
        verify(notificationRepository).save(any(Notification.class));
    }

    @Test
    @DisplayName("E2E-FIX: Nhà tuyển dụng thuộc doanh nghiệp đang SUSPENDED không được đăng tin mới (403 Forbidden)")
    void suspendedCompanyEmployerCannotCreateJob_throws403() {
        User employer = User.builder().id(21L).username("hr_susp").role(Role.EMPLOYER).companyName("Suspended Co").build();
        Company suspended = Company.builder().id(50L).name("Suspended Co").status("SUSPENDED").build();
        JobCreateRequest req = new JobCreateRequest();
        req.setTitle("Backend Dev");

        when(companyRepository.findByName("Suspended Co")).thenReturn(Optional.of(suspended));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> jobService.createJob(req, employer));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        verify(jobRepository, never()).save(any());
    }

    @Test
    @DisplayName("E2E-FIX: Đổi tên công ty tự động đồng bộ User.companyName để NTD giữ quyền sở hữu cho các lần sửa tiếp theo")
    void companyRenameSyncsLinkedEmployerCompanyName() {
        Company existing = Company.builder().id(60L).name("Old Corp").status("VERIFIED").build();
        User employer = User.builder().id(22L).username("hr_old").role(Role.EMPLOYER)
                .companyName("Old Corp").displayName("Old Corp").build();

        when(companyRepository.findById(60L)).thenReturn(Optional.of(existing));
        when(companyRepository.findByName("New Corp")).thenReturn(Optional.empty());
        when(companyRepository.save(any(Company.class))).thenAnswer(inv -> inv.getArgument(0));
        when(userRepository.findByCompanyNameIgnoreCase("Old Corp")).thenReturn(java.util.List.of(employer));
        when(jobRepository.findByCompanyId(60L)).thenReturn(java.util.List.of());

        java.util.Map<String, Object> payload = java.util.Map.of("name", "New Corp");
        var resp1 = companyController.updateCompanyProfile(60L, payload, employer);

        assertEquals(HttpStatus.OK, resp1.getStatusCode());
        assertEquals("New Corp", employer.getCompanyName());
        assertEquals("New Corp", employer.getDisplayName());
        verify(userRepository).saveAll(any());

        // Lần cập nhật thứ 2 với user đã được đồng bộ tên mới phải thành công (200 OK, không còn 403)
        var resp2 = companyController.updateCompanyProfile(60L, java.util.Map.of("headline", "Updated"), employer);
        assertEquals(HttpStatus.OK, resp2.getStatusCode());
    }

    @Test
    @DisplayName("E2E-FIX: Chi tiết doanh nghiệp công khai loại bỏ các tin tuyển dụng đã hết hạn deadline")
    void companyDetailExcludesExpiredJobs() {
        Company comp = Company.builder().id(61L).name("Active Corp").status("VERIFIED").verified(true).build();
        Job validJob = Job.builder().id(1L).title("Valid Job").status("ACTIVE").deadline("2099-12-31").company(comp).build();
        Job expiredJob = Job.builder().id(2L).title("Expired Job").status("ACTIVE").deadline("2020-01-01").company(comp).build();
        Job pendingJob = Job.builder().id(3L).title("Pending Job").status("PENDING").deadline("2099-12-31").company(comp).build();

        when(companyRepository.findById(61L)).thenReturn(Optional.of(comp));
        when(jobRepository.findByCompanyId(61L)).thenReturn(java.util.List.of(validJob, expiredJob, pendingJob));

        var resp = companyController.getCompanyDetail(61L, null);
        assertEquals(HttpStatus.OK, resp.getStatusCode());
        assertNotNull(resp.getBody());
        assertEquals(1, resp.getBody().getJobs().size());
        assertEquals(1L, resp.getBody().getJobs().get(0).get("id"));
        assertNull(resp.getBody().getLogo());
    }

    @Test
    @DisplayName("EMP-FIX: Tự đăng ký Nhà tuyển dụng trùng tên công ty có sẵn bị chặn 409 Conflict")
    void employerSelfRegisterExistingCompany_throws409() {
        RegisterRequest req = new RegisterRequest();
        req.setUsername("emp_hijack");
        req.setEmail("hijack@test.vn");
        req.setPassword("123456");
        req.setPhone("0912345678");
        req.setRole("EMPLOYER");
        req.setCompanyName("TẬP ĐOÀN CÔNG NGHỆ FPT");

        when(userRepository.existsByUsername("emp_hijack")).thenReturn(false);
        when(userRepository.existsByEmail("hijack@test.vn")).thenReturn(false);
        when(companyRepository.findByNameIgnoreCase("TẬP ĐOÀN CÔNG NGHỆ FPT"))
                .thenReturn(Optional.of(Company.builder().id(1L).name("TẬP ĐOÀN CÔNG NGHỆ FPT").build()));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> authService.register(req));
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("EMP-FIX: Tự đăng ký Nhà tuyển dụng thiếu tên công ty bị chặn 400 Bad Request")
    void employerSelfRegisterBlankCompany_throws400() {
        RegisterRequest req = new RegisterRequest();
        req.setUsername("emp_nocomp");
        req.setEmail("nocomp@test.vn");
        req.setPassword("123456");
        req.setPhone("0912345678");
        req.setRole("EMPLOYER");
        req.setCompanyName("   ");

        when(userRepository.existsByUsername("emp_nocomp")).thenReturn(false);
        when(userRepository.existsByEmail("nocomp@test.vn")).thenReturn(false);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> authService.register(req));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("EMP-FIX: Chặn NTD lách kiểm duyệt PENDING/REJECTED qua PAUSED, nhưng cho phép toggle ACTIVE <-> PAUSED")
    void employerCannotBypassApprovalViaPaused_throws400() {
        User employer = User.builder().id(20L).username("tuyendung").role(Role.EMPLOYER).companyName("FPT").build();
        Company company = Company.builder().id(1L).name("FPT").build();
        Job pendingJob = Job.builder().id(11L).title("Pending Job").status("PENDING").employer(employer).company(company).build();
        Job rejectedJob = Job.builder().id(12L).title("Rejected Job").status("REJECTED").employer(employer).company(company).build();
        Job activeJob = Job.builder().id(13L).title("Active Job").status("ACTIVE").employer(employer).company(company).build();

        JobCreateRequest pauseReq = new JobCreateRequest();
        pauseReq.setStatus("PAUSED");

        when(jobRepository.findById(11L)).thenReturn(Optional.of(pendingJob));
        ResponseStatusException exPending = assertThrows(ResponseStatusException.class,
                () -> jobService.updateJob(11L, pauseReq, employer));
        assertEquals(HttpStatus.BAD_REQUEST, exPending.getStatusCode());

        when(jobRepository.findById(12L)).thenReturn(Optional.of(rejectedJob));
        ResponseStatusException exRejected = assertThrows(ResponseStatusException.class,
                () -> jobService.updateJob(12L, pauseReq, employer));
        assertEquals(HttpStatus.BAD_REQUEST, exRejected.getStatusCode());

        when(jobRepository.findById(13L)).thenReturn(Optional.of(activeJob));
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> inv.getArgument(0));
        var paused = jobService.updateJob(13L, pauseReq, employer);
        assertEquals("PAUSED", paused.getStatus());

        JobCreateRequest resumeReq = new JobCreateRequest();
        resumeReq.setStatus("ACTIVE");
        var resumed = jobService.updateJob(13L, resumeReq, employer);
        assertEquals("ACTIVE", resumed.getStatus());
    }

    @Test
    @DisplayName("AUTH-RESET-01: Đặt lại mật khẩu hoạt động với cả Email và Tên đăng nhập")
    void resetPasswordByIdentifier_succeedsForEmailAndUsername() {
        User candidate = User.builder()
                .id(50L)
                .username("ungvien_demo")
                .email("ungvien@example.com")
                .role(Role.CANDIDATE)
                .enabled(true)
                .password("old_hash")
                .build();

        when(userRepository.findByIdentifier("ungvien_demo")).thenReturn(Optional.of(candidate));
        when(userRepository.findByIdentifier("ungvien@example.com")).thenReturn(Optional.of(candidate));
        when(passwordEncoder.encode("newPass123")).thenReturn("encoded_new_123");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        User updatedByUsername = authService.resetPasswordByIdentifier("ungvien_demo", "newPass123");
        assertEquals("encoded_new_123", updatedByUsername.getPassword());

        User updatedByEmail = authService.resetPasswordByIdentifier("ungvien@example.com", "newPass123");
        assertEquals("encoded_new_123", updatedByEmail.getPassword());
    }

    @Test
    @DisplayName("AUTH-RESET-02: Chặn đặt lại mật khẩu cho ADMIN (403), tài khoản bị khóa (403) và tài khoản không tồn tại (404)")
    void resolveAccountForPasswordReset_blocksAdminAndLockedAndUnknown() {
        User admin = User.builder().id(1L).username("admin").role(Role.ADMIN).enabled(true).build();
        User locked = User.builder().id(2L).username("locked_user").role(Role.CANDIDATE).enabled(false).build();

        when(userRepository.findByIdentifier("admin")).thenReturn(Optional.of(admin));
        when(userRepository.findByIdentifier("locked_user")).thenReturn(Optional.of(locked));
        when(userRepository.findByIdentifier("missing_user")).thenReturn(Optional.empty());

        ResponseStatusException exAdmin = assertThrows(ResponseStatusException.class,
                () -> authService.resolveAccountForPasswordReset("admin"));
        assertEquals(HttpStatus.FORBIDDEN, exAdmin.getStatusCode());

        ResponseStatusException exLocked = assertThrows(ResponseStatusException.class,
                () -> authService.resolveAccountForPasswordReset("locked_user"));
        assertEquals(HttpStatus.FORBIDDEN, exLocked.getStatusCode());

        ResponseStatusException exMissing = assertThrows(ResponseStatusException.class,
                () -> authService.resolveAccountForPasswordReset("missing_user"));
        assertEquals(HttpStatus.NOT_FOUND, exMissing.getStatusCode());
    }

    @Test
    @DisplayName("AUTH-RESET-03: EmailService OTP dùng một lần, fallback rõ ràng khi chưa có SMTP và khóa sau 5 lần nhập sai")
    void emailServiceVerifyOtp_enforcesOneTimeUseAndMaxAttempts() {
        EmailService service = new EmailService(mock(org.springframework.mail.javamail.JavaMailSender.class));

        EmailService.OtpDeliveryResult res1 = service.generateAndDeliverOtp("user@test.vn", "user@test.vn", "RESET_PASSWORD");
        assertFalse(res1.emailSent());
        assertEquals("DEMO_FALLBACK", res1.channel());
        assertEquals(6, res1.otp().length());

        // Đúng ở lần đầu -> hợp lệ và tự xóa (dùng lại sẽ false)
        assertTrue(service.verifyOtp("USER@test.vn", res1.otp()));
        assertFalse(service.verifyOtp("user@test.vn", res1.otp()));

        // Nhập sai 5 lần -> vô hiệu hóa OTP hiện tại
        EmailService.OtpDeliveryResult res2 = service.generateAndDeliverOtp("brute@test.vn", "brute@test.vn", "RESET_PASSWORD");
        for (int i = 0; i < 5; i++) {
            assertFalse(service.verifyOtp("brute@test.vn", "00000" + i));
        }
        assertFalse(service.verifyOtp("brute@test.vn", res2.otp()));

        // Blank recipient / unconfigured Brevo+Resend keys still fallback safely without throwing
        EmailService.OtpDeliveryResult res3 = service.generateAndDeliverOtp("nouser_email", "   ", "VERIFY");
        assertFalse(res3.emailSent());
        assertEquals("DEMO_FALLBACK", res3.channel());
        assertTrue(service.verifyOtp("nouser_email", res3.otp()));
    }

    @Test
    @DisplayName("AUTH-REG-OTP-01: Đăng ký từ chối email trống hoặc sai định dạng (400 Bad Request)")
    void registerInvalidOrBlankEmail_throws400() {
        RegisterRequest blankEmail = new RegisterRequest();
        blankEmail.setUsername("user_valid_1");
        blankEmail.setEmail("   ");
        blankEmail.setPassword("123456");

        when(userRepository.existsByUsername("user_valid_1")).thenReturn(false);
        ResponseStatusException ex1 = assertThrows(ResponseStatusException.class, () -> authService.register(blankEmail));
        assertEquals(HttpStatus.BAD_REQUEST, ex1.getStatusCode());

        RegisterRequest badFormat = new RegisterRequest();
        badFormat.setUsername("user_valid_2");
        badFormat.setEmail("not-an-email");
        badFormat.setPassword("123456");

        when(userRepository.existsByUsername("user_valid_2")).thenReturn(false);
        ResponseStatusException ex2 = assertThrows(ResponseStatusException.class, () -> authService.register(badFormat));
        assertEquals(HttpStatus.BAD_REQUEST, ex2.getStatusCode());
        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("AUTH-REG-OTP-02: AuthController /register bắt buộc OTP hợp lệ (thiếu hoặc sai trả 400, đúng OTP mới tạo 201)")
    void registerController_requiresValidOtpAndSucceedsWhenOtpMatches() {
        EmailService realEmailService = new EmailService(mock(org.springframework.mail.javamail.JavaMailSender.class));
        com.jobnest.controller.AuthController controller =
                new com.jobnest.controller.AuthController(authService, realEmailService);

        RegisterRequest req = new RegisterRequest();
        req.setUsername("cand_otp_test");
        req.setEmail("cand_otp@gmail.com");
        req.setPassword("123456");
        req.setFullName("Candidate OTP");
        req.setPhone("0987654321");
        req.setRole("CANDIDATE");

        when(userRepository.existsByUsername("cand_otp_test")).thenReturn(false);
        when(userRepository.existsByEmail("cand_otp@gmail.com")).thenReturn(false);

        // 1. Chưa có OTP -> 400
        var missingOtpResp = controller.registerJson(req);
        assertEquals(HttpStatus.BAD_REQUEST, missingOtpResp.getStatusCode());

        // 2. Gửi OTP đăng ký và thử nhập sai OTP -> 400
        var otpResp = controller.sendRegisterOtp(java.util.Map.of(
                "email", "cand_otp@gmail.com",
                "username", "cand_otp_test",
                "role", "CANDIDATE",
                "phone", "0987654321"
        ));
        assertEquals(HttpStatus.OK, otpResp.getStatusCode());
        String issuedOtp = (String) otpResp.getBody().get("demoOtp");
        assertNotNull(issuedOtp);

        req.setOtp("000000");
        var wrongOtpResp = controller.registerJson(req);
        assertEquals(HttpStatus.BAD_REQUEST, wrongOtpResp.getStatusCode());

        // 3. Nhập đúng OTP -> 201 CREATED và trả về JWT token
        when(passwordEncoder.encode("123456")).thenReturn("hashed");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(99L);
            return u;
        });
        when(jwtService.generateToken(any(User.class))).thenReturn("jwt-after-otp");

        req.setOtp(issuedOtp);
        var okResp = controller.registerJson(req);
        assertEquals(HttpStatus.CREATED, okResp.getStatusCode());
        assertEquals("jwt-after-otp", okResp.getBody().get("token"));
    }

    @Test
    @DisplayName("TC30: AI Moderation gắn cờ HIGH (REJECT) đối với tin lừa đảo đòi đặt cọc / việc nhẹ lương cao")
    void tc30_aiModeration_flagsScamDepositJobAsHighRisk() {
        AiService aiService = new AiService(applicationRepository, jobRepository, new ObjectMapper());

        var res = aiService.analyzeJobContent(
                "Việc nhẹ lương cao 50 triệu/tháng - Đóng cọc 500k nhận việc ngay",
                "Tuyển cộng tác viên làm việc online tại nhà 1 tiếng/ngày. Yêu cầu chuyển khoản trước 500k phí đồng phục và phí hồ sơ.",
                "Không yêu cầu kinh nghiệm",
                "Nhận tiền ngay trong ngày",
                "50 - 80 triệu",
                80,
                "none",
                "FULL_TIME",
                "Cộng tác viên"
        );

        assertNotNull(res);
        assertTrue(res.getRiskScore() >= 70, "Expected HIGH risk score >= 70, got " + res.getRiskScore());
        assertEquals("HIGH", res.getRiskLevel());
        assertEquals("REJECT", res.getRecommendation());
        assertFalse(res.getFlags().isEmpty());
        assertFalse(res.getMatchedKeywords().isEmpty());
    }

    @Test
    @DisplayName("TC31: AI Moderation đánh giá LOW (APPROVE) đối với tin tuyển dụng IT chuẩn mực")
    void tc31_aiModeration_marksLegitimateItJobAsLowRisk() {
        AiService aiService = new AiService(applicationRepository, jobRepository, new ObjectMapper());

        var res = aiService.analyzeJobContent(
                "Senior Java Spring Boot Developer",
                "Phát triển hệ thống microservices xử lý đơn hàng và API thanh toán cho doanh nghiệp công nghệ.",
                "Có từ 2 năm kinh nghiệm Java, Spring Boot, MySQL, RESTful API, Docker.",
                "Lương tháng 13, bảo hiểm sức khỏe cao cấp, nghỉ phép 15 ngày/năm.",
                "25 - 35 triệu",
                35,
                "2-5",
                "FULL_TIME",
                "Java, Spring Boot, MySQL"
        );

        assertNotNull(res);
        assertTrue(res.getRiskScore() < 35, "Expected LOW risk score < 35, got " + res.getRiskScore());
        assertEquals("LOW", res.getRiskLevel());
        assertEquals("APPROVE", res.getRecommendation());
    }

    @Test
    @DisplayName("TC32: AI Moderation phát hiện dẫn dụ Telegram/Zalo và phân biệt giới tính (>= 35 điểm)")
    void tc32_aiModeration_flagsOffPlatformAndDiscrimination() {
        AiService aiService = new AiService(applicationRepository, jobRepository, new ObjectMapper());

        var res = aiService.analyzeJobContent(
                "Nhân viên tư vấn trực page - Chỉ tuyển nữ",
                "Công việc trao đổi chi tiết qua ib zalo hoặc telegram, tuyển gấp không phỏng vấn.",
                "Ngoại hình bắt buộc ưa nhìn",
                "Thu nhập thỏa thuận",
                "10 - 15 triệu",
                15,
                "lt1",
                "FULL_TIME",
                "Tư vấn"
        );

        assertNotNull(res);
        assertTrue(res.getRiskScore() >= 35, "Expected MEDIUM/HIGH risk score >= 35, got " + res.getRiskScore());
        assertTrue("MEDIUM".equals(res.getRiskLevel()) || "HIGH".equals(res.getRiskLevel()));
        assertTrue(res.getFlags().size() >= 2);
    }

    @Test
    @DisplayName("TC33: AI Moderation gắn cờ HIGH khi tiêu đề giật tít 'việc nhẹ lương cao 50 triệu' dù mô tả sạch")
    void tc33_aiModeration_flagsClickbaitTitleSalaryMismatchAsHighRisk() {
        AiService aiService = new AiService(applicationRepository, jobRepository, new ObjectMapper());

        var res = aiService.analyzeJobContent(
                "Tuyển Cộng Tác Viên Online việc nhẹ lương cao - Thu Nhập 50 Triệu/Tháng",
                "Tại TẬP ĐOÀN CÔNG NGHỆ FPT, chúng tôi đang tìm kiếm nhân sự tài năng tham gia dự án trọng điểm.",
                "Có kinh nghiệm 1-3 năm Java, Spring Boot, ReactJS",
                "Thu nhập cạnh tranh, thưởng tháng 13",
                "15 - 25 triệu",
                25,
                "1-year",
                "FULL_TIME",
                "Java, Spring Boot"
        );

        assertNotNull(res);
        assertTrue(res.getRiskScore() >= 70, "Expected HIGH risk >= 70 for clickbait title + mismatch, got " + res.getRiskScore());
        assertEquals("HIGH", res.getRiskLevel());
        assertEquals("REJECT", res.getRecommendation());
    }

    @Test
    @DisplayName("TC34: Biểu đồ 7 ngày và 30 ngày đồng bộ dữ liệu múi giờ VN và hiển thị rõ khoảng ngày")
    @SuppressWarnings("unchecked")
    void tc34_adminApplicationTrends_usesDateRangeLabelsAndConsistentCounts() {
        java.time.ZoneId vnZone = java.time.ZoneId.of("Asia/Ho_Chi_Minh");
        java.time.LocalDate today = java.time.LocalDate.now(vnZone);
        java.time.LocalDate threeDaysAgo = today.minusDays(3);
        java.time.format.DateTimeFormatter dayFmt = java.time.format.DateTimeFormatter.ofPattern("dd/MM");

        Application app = Application.builder()
                .id(12L)
                .appliedAt(threeDaysAgo.atTime(16, 16))
                .build();
        when(applicationRepository.findAll()).thenReturn(java.util.List.of(app));

        AdminController controller = new AdminController(
                null, null, null, applicationRepository,
                null, null, null, null, null, null, null
        );
        var res = controller.getApplicationTrends();
        assertEquals(HttpStatus.OK, res.getStatusCode());
        assertNotNull(res.getBody());

        var series = (java.util.Map<String, java.util.List<java.util.Map<String, Object>>>) res.getBody().get("series");
        var last7 = series.get("7 ngày");
        var last30 = series.get("30 ngày");

        assertEquals(7, last7.size());
        long sum7 = last7.stream().mapToLong(p -> ((Number) p.get("applications")).longValue()).sum();
        assertEquals(1L, sum7);
        assertEquals(1L, ((Number) last7.get(3).get("applications")).longValue());
        assertEquals(threeDaysAgo.format(dayFmt), last7.get(3).get("date"));
        assertEquals(0L, ((Number) last7.get(6).get("applications")).longValue());
        assertEquals(today.format(dayFmt), last7.get(6).get("date"));

        assertEquals(6, last30.size());
        long sum30 = last30.stream().mapToLong(p -> ((Number) p.get("applications")).longValue()).sum();
        assertEquals(1L, sum30);

        var latestBucket = last30.get(5);
        assertEquals(1L, ((Number) latestBucket.get("applications")).longValue());
        String bucketDate = String.valueOf(latestBucket.get("date"));
        assertTrue(bucketDate.contains("–"), "30-day bucket label should show date range, got: " + bucketDate);
        assertNotEquals(today.format(dayFmt), bucketDate);
        assertTrue(String.valueOf(latestBucket.get("rangeLabel")).startsWith("Từ "));
    }

    @Test
    @DisplayName("TC35: Admin thêm mới doanh nghiệp lưu và chuẩn hóa thẻ kỹ năng skills/techStack")
    @SuppressWarnings("unchecked")
    void tc35_adminCreateCompany_persistsSkillsAndTechStack() {
        when(companyRepository.findByName("Nova Fintech")).thenReturn(Optional.empty());
        when(companyRepository.save(any(Company.class))).thenAnswer(inv -> {
            Company c = inv.getArgument(0);
            c.setId(999L);
            return c;
        });

        AdminController controller = new AdminController(
                userRepository, null, companyRepository, null,
                null, null, null, null, authService, null, passwordEncoder
        );
        java.util.Map<String, Object> payload = new java.util.LinkedHashMap<>();
        payload.put("name", "Nova Fintech");
        payload.put("industry", "Tài chính - Ngân hàng");
        payload.put("skills", "Tài chính, Thẻ tín dụng, Bán lẻ, CSKH, Tài chính");

        var res = controller.createCompany(payload);
        assertEquals(HttpStatus.CREATED, res.getStatusCode());
        assertNotNull(res.getBody());

        var savedSkills = (java.util.List<String>) res.getBody().get("skills");
        assertEquals(java.util.List.of("Tài chính", "Thẻ tín dụng", "Bán lẻ", "CSKH"), savedSkills);
        assertEquals("Tài chính, Thẻ tín dụng, Bán lẻ, CSKH", res.getBody().get("techStack"));
    }

    @Test
    @DisplayName("TC36: Đăng ký tài khoản bắt buộc số điện thoại đúng 10 chữ số bắt đầu bằng 0 (VD: 0978399177)")
    void tc36_registerCandidateRequiresValidPhone_throws400WhenMissingOrInvalid() {
        RegisterRequest missingPhone = new RegisterRequest();
        missingPhone.setUsername("cand_nophone");
        missingPhone.setEmail("nophone@gmail.com");
        missingPhone.setPassword("123456");
        missingPhone.setFullName("Nguyen No Phone");
        missingPhone.setRole("CANDIDATE");

        when(userRepository.existsByUsername("cand_nophone")).thenReturn(false);
        when(userRepository.existsByEmail("nophone@gmail.com")).thenReturn(false);

        ResponseStatusException exMissing = assertThrows(ResponseStatusException.class,
                () -> authService.register(missingPhone));
        assertEquals(HttpStatus.BAD_REQUEST, exMissing.getStatusCode());

        for (String badPhone : java.util.List.of("09123456", "091234567", "09123456789", "1978399177", "0912abc789")) {
            ResponseStatusException exBad = assertThrows(ResponseStatusException.class,
                    () -> authService.normalizeAndValidatePhone(badPhone));
            assertEquals(HttpStatus.BAD_REQUEST, exBad.getStatusCode());
        }

        assertEquals("0978399177", authService.normalizeAndValidatePhone("0978 399 177"));
        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("TC37: Mời phỏng vấn lưu lịch vào hồ sơ, chuyển INTERVIEW và gửi đúng 1 thông báo chi tiết")
    void tc37_scheduleInterview_persistsScheduleAndSendsSingleNotification() {
        User employer = User.builder().id(20L).username("tuyendung").role(Role.EMPLOYER).companyName("FPT").build();
        User candidate = User.builder().id(5L).username("ungvien").role(Role.CANDIDATE).build();
        Company company = Company.builder().id(1L).name("FPT").build();
        Job job = Job.builder().id(95L).title("Java Dev").employer(employer).company(company).build();
        Application app = Application.builder().id(110L).job(job).candidate(candidate).status("VIEWED").build();

        when(applicationRepository.findById(110L)).thenReturn(Optional.of(app));
        when(applicationRepository.save(any(Application.class))).thenAnswer(inv -> inv.getArgument(0));

        String futureDate = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh")).plusDays(3).toString();
        var res = applicationService.scheduleInterview(110L, futureDate, "09:30", "ONLINE",
                "https://meet.google.com/abc-defg-hij", "Mang theo laptop", employer);

        assertEquals("INTERVIEW", app.getStatus());
        assertEquals(java.time.LocalDate.parse(futureDate).atTime(9, 30), app.getInterviewAt());
        assertEquals("ONLINE", res.getInterviewType());
        assertEquals("https://meet.google.com/abc-defg-hij", res.getInterviewLocation());
        assertEquals("Mang theo laptop", res.getInterviewMessage());

        org.mockito.ArgumentCaptor<Notification> captor = org.mockito.ArgumentCaptor.forClass(Notification.class);
        verify(notificationRepository, times(1)).save(captor.capture());
        String content = captor.getValue().getContent();
        assertTrue(content.contains("Java Dev"));
        assertTrue(content.contains("09:30"));
        assertTrue(content.contains("https://meet.google.com/abc-defg-hij"));
        assertEquals(candidate, captor.getValue().getUser());
    }

    @Test
    @DisplayName("TC38: Mời phỏng vấn bị chặn khi thời gian ở quá khứ, thiếu link/địa chỉ, hồ sơ đã có kết quả hoặc NTD khác công ty")
    void tc38_scheduleInterview_rejectsInvalidInputAndForeignEmployer() {
        User employer = User.builder().id(20L).username("tuyendung").role(Role.EMPLOYER).companyName("FPT").build();
        User other = User.builder().id(99L).username("hr_other").role(Role.EMPLOYER).companyName("Other Corp").build();
        User candidate = User.builder().id(5L).username("ungvien").role(Role.CANDIDATE).build();
        Company company = Company.builder().id(1L).name("FPT").build();
        Job job = Job.builder().id(95L).title("Java Dev").employer(employer).company(company).build();
        Application app = Application.builder().id(111L).job(job).candidate(candidate).status("PENDING").build();
        Application rejected = Application.builder().id(112L).job(job).candidate(candidate).status("REJECTED").build();

        when(applicationRepository.findById(111L)).thenReturn(Optional.of(app));
        when(applicationRepository.findById(112L)).thenReturn(Optional.of(rejected));
        String future = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh")).plusDays(2).toString();

        var exPast = assertThrows(ResponseStatusException.class, () -> applicationService.scheduleInterview(
                111L, "2020-01-01", "09:00", "ONLINE", "https://meet.google.com/x", "", employer));
        assertEquals(HttpStatus.BAD_REQUEST, exPast.getStatusCode());

        var exNoLink = assertThrows(ResponseStatusException.class, () -> applicationService.scheduleInterview(
                111L, future, "09:00", "ONLINE", "meet google", "", employer));
        assertEquals(HttpStatus.BAD_REQUEST, exNoLink.getStatusCode());

        var exNoAddress = assertThrows(ResponseStatusException.class, () -> applicationService.scheduleInterview(
                111L, future, "09:00", "OFFLINE", "  ", "", employer));
        assertEquals(HttpStatus.BAD_REQUEST, exNoAddress.getStatusCode());

        var exRejected = assertThrows(ResponseStatusException.class, () -> applicationService.scheduleInterview(
                112L, future, "09:00", "OFFLINE", "17 Duy Tân, Hà Nội", "", employer));
        assertEquals(HttpStatus.BAD_REQUEST, exRejected.getStatusCode());

        var exForeign = assertThrows(ResponseStatusException.class, () -> applicationService.scheduleInterview(
                111L, future, "09:00", "OFFLINE", "17 Duy Tân, Hà Nội", "", other));
        assertEquals(HttpStatus.FORBIDDEN, exForeign.getStatusCode());

        assertEquals("PENDING", app.getStatus());
        verify(applicationRepository, never()).save(any());
        verify(notificationRepository, never()).save(any());
    }

    @Test
    @DisplayName("TC39: NTD không được gửi thông báo cho người chưa ứng tuyển vào tin của mình (403)")
    void tc39_employerCannotNotifyNonApplicant_throws403() {
        User employer = User.builder().id(20L).username("tuyendung").role(Role.EMPLOYER).companyName("FPT").build();
        User stranger = User.builder().id(77L).username("stranger").role(Role.CANDIDATE).build();

        when(userRepository.findById(77L)).thenReturn(Optional.of(stranger));
        when(applicationRepository.existsByCandidateIdAndJob_Employer_Id(77L, 20L)).thenReturn(false);
        when(applicationRepository.existsByCandidateIdAndJob_Company_NameIgnoreCase(77L, "FPT")).thenReturn(false);

        var ex = assertThrows(ResponseStatusException.class,
                () -> notificationService.createNotification(77L, "Spam", employer));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        verify(notificationRepository, never()).save(any());
    }

    @Test
    @DisplayName("TC40: Ứng viên sửa đơn PENDING, ẩn đơn REJECTED, và NTD xóa hàng loạt hồ sơ theo checkbox")
    void tc40_candidateEditAndBulkDeleteFlows_enforceBusinessRules() {
        User employer = User.builder().id(20L).username("tuyendung").role(Role.EMPLOYER).companyName("FPT").build();
        User candidate = User.builder().id(5L).username("ungvien").role(Role.CANDIDATE).build();
        Company company = Company.builder().id(1L).name("FPT").build();
        Job job = Job.builder().id(95L).title("Java Dev").employer(employer).company(company).build();

        Application pending = Application.builder().id(201L).job(job).candidate(candidate).status("PENDING")
                .applicantName("Old Name").applicantEmail("old@gmail.com").applicantPhone("0912345678").build();
        Application rejected = Application.builder().id(202L).job(job).candidate(candidate).status("REJECTED").build();
        Application interview = Application.builder().id(203L).job(job).candidate(candidate).status("INTERVIEW").build();

        when(applicationRepository.findById(201L)).thenReturn(Optional.of(pending));
        when(applicationRepository.findById(202L)).thenReturn(Optional.of(rejected));
        when(applicationRepository.findById(203L)).thenReturn(Optional.of(interview));
        when(applicationRepository.save(any(Application.class))).thenAnswer(inv -> inv.getArgument(0));

        // 1. Sửa đơn PENDING với SĐT đúng 10 số bắt đầu bằng 0 -> thành công
        ApplicationResponse updated = applicationService.updateMyApplication(
                201L, "Nguyễn Văn A", "new@gmail.com", "0978399177", "Lời nhắn mới", null, candidate);
        assertEquals("Nguyễn Văn A", updated.getCandidate().getFullName());
        assertEquals("0978399177", updated.getCandidate().getPhone());

        // 2. Sửa đơn PENDING với SĐT sai (9 số / không bắt đầu 0) -> 400
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class, () ->
                applicationService.updateMyApplication(201L, null, null, "1978399177", null, null, candidate)
        ).getStatusCode());

        // 3. Sửa đơn REJECTED -> bị chặn 400
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class, () ->
                applicationService.updateMyApplication(202L, "Test", null, null, null, null, candidate)
        ).getStatusCode());

        // 4. Ứng viên xóa hàng loạt: PENDING chuyển vào thùng rác (soft delete), REJECTED ẩn khỏi ứng viên, INTERVIEW bỏ qua
        var candRes = applicationService.bulkDeleteApplications(java.util.List.of(201L, 202L, 203L), candidate);
        assertEquals(1, candRes.get("deletedCount"));
        assertEquals(1, candRes.get("hiddenCount"));
        assertEquals(1, candRes.get("skippedCount"));
        assertTrue(Boolean.TRUE.equals(pending.getIsDeleted()));
        assertTrue(Boolean.TRUE.equals(rejected.getCandidateHidden()));
        verify(applicationRepository, never()).delete(pending);
        verify(applicationRepository, never()).delete(rejected);

        // 5. NTD xóa hàng loạt các hồ sơ thuộc doanh nghiệp mình -> chuyển vào thùng rác (soft delete) cả 2
        var empRes = applicationService.bulkDeleteApplications(java.util.List.of(202L, 203L), employer);
        assertEquals(2, empRes.get("deletedCount"));
        assertEquals(0, empRes.get("skippedCount"));
        assertTrue(Boolean.TRUE.equals(rejected.getIsDeleted()));
        assertTrue(Boolean.TRUE.equals(interview.getIsDeleted()));
        verify(applicationRepository, never()).delete(rejected);
        verify(applicationRepository, never()).delete(interview);
    }
}
