package com.jobnest.service;

import com.jobnest.entity.*;
import com.jobnest.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TrashAndSoftDeleteTest {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    @Mock private JobRepository jobRepository;
    @Mock private ApplicationRepository applicationRepository;
    @Mock private CandidateResumeRepository resumeRepository;
    @Mock private CompanyRepository companyRepository;
    @Mock private UserRepository userRepository;
    @Mock private ReportRepository reportRepository;
    @Mock private SavedJobRepository savedJobRepository;
    @Mock private InterviewRepository interviewRepository;
    @Mock private InterviewFeedbackRepository feedbackRepository;
    @Mock private NotificationRepository notificationRepository;
    @Mock private CompanyMemberRepository companyMemberRepository;
    @Mock private TrashAuditLogRepository trashAuditLogRepository;

    private TrashService trashService;
    private Company fptCompany;
    private Company otherCompany;
    private User admin;
    private User fptEmployer;
    private User otherEmployer;
    private User candidate;
    private User interviewer;

    @BeforeEach
    void setUp() {
        trashService = new TrashService(
                jobRepository, applicationRepository, resumeRepository, companyRepository,
                userRepository, reportRepository, savedJobRepository, interviewRepository,
                feedbackRepository, notificationRepository, companyMemberRepository, trashAuditLogRepository
        );
        fptCompany = Company.builder().id(1L).name("FPT").status("ACTIVE").isDeleted(false).build();
        otherCompany = Company.builder().id(2L).name("NovaTech").status("ACTIVE").isDeleted(false).build();
        admin = User.builder().id(1L).username("admin").role(Role.ADMIN).fullName("Admin").build();
        fptEmployer = User.builder().id(10L).username("hr_fpt").role(Role.EMPLOYER).fullName("HR FPT").companyName("FPT").build();
        otherEmployer = User.builder().id(11L).username("hr_nova").role(Role.EMPLOYER).fullName("HR Nova").companyName("NovaTech").build();
        candidate = User.builder().id(20L).username("uv").role(Role.CANDIDATE).fullName("Ứng Viên").build();
        interviewer = User.builder().id(30L).username("iv").role(Role.INTERVIEWER).fullName("Interviewer").companyName("FPT").build();
    }

    @Test
    @DisplayName("TR01: Xóa mềm Job giữ nguyên dữ liệu liên quan, ghi audit log và khôi phục đúng trạng thái (hết hạn -> PAUSED)")
    void tr01_softDeleteAndRestoreJob_handlesExpiredDeadline() {
        Job activeJob = Job.builder().id(101L).title("Java Dev").company(fptCompany).employer(fptEmployer)
                .status("ACTIVE").deadline(LocalDate.now(VN_ZONE).plusDays(10).toString()).isDeleted(false).build();
        Job expiredJob = Job.builder().id(102L).title("Old Dev").company(fptCompany).employer(fptEmployer)
                .status("ACTIVE").deadline("2020-01-01").isDeleted(false).build();

        when(jobRepository.save(any(Job.class))).thenAnswer(i -> i.getArgument(0));
        when(jobRepository.findById(101L)).thenReturn(Optional.of(activeJob));
        when(jobRepository.findById(102L)).thenReturn(Optional.of(expiredJob));

        // Soft delete: không gọi applicationRepository.delete
        trashService.softDeleteJob(activeJob, fptEmployer, "Ngưng tuyển");
        assertTrue(Boolean.TRUE.equals(activeJob.getIsDeleted()));
        assertEquals("ACTIVE", activeJob.getPreviousStatus());
        assertNotNull(activeJob.getScheduledPurgeAt());
        verify(applicationRepository, never()).deleteByJobId(any());
        verify(trashAuditLogRepository, times(1)).save(any(TrashAuditLog.class));

        // Khôi phục tin còn hạn -> ACTIVE
        Map<String, Object> r1 = trashService.restoreItem("JOB", 101L, fptEmployer);
        assertEquals(true, r1.get("success"));
        assertFalse(Boolean.TRUE.equals(activeJob.getIsDeleted()));
        assertEquals("ACTIVE", activeJob.getStatus());

        // Khôi phục tin đã quá hạn -> tự chuyển PAUSED + cảnh báo
        trashService.softDeleteJob(expiredJob, fptEmployer, "Hết hạn");
        Map<String, Object> r2 = trashService.restoreItem("JOB", 102L, fptEmployer);
        assertEquals("PAUSED", expiredJob.getStatus());
        assertFalse(((List<?>) r2.get("warnings")).isEmpty());
    }

    @Test
    @DisplayName("TR02: Chặn xóa vĩnh viễn Job / Application khi còn đánh giá phỏng vấn chính thức (409 CONFLICT)")
    void tr02_permanentDeleteBlockedWhenSubmittedFeedbackExists() {
        Job job = Job.builder().id(201L).title("Senior Java").company(fptCompany).employer(fptEmployer).isDeleted(true).build();
        Application app = Application.builder().id(301L).job(job).candidate(candidate).isDeleted(true).build();
        Interview iv = Interview.builder().id(401L).application(app).company(fptCompany).build();
        InterviewFeedback fb = InterviewFeedback.builder().id(501L).interview(iv).status("SUBMITTED").build();

        when(jobRepository.findById(201L)).thenReturn(Optional.of(job));
        when(applicationRepository.findById(301L)).thenReturn(Optional.of(app));
        when(applicationRepository.findAll()).thenReturn(List.of(app));
        when(interviewRepository.findByApplicationIdOrderByCreatedAtDesc(301L)).thenReturn(List.of(iv));
        when(feedbackRepository.findByInterviewIdAndStatusOrderBySubmittedAtDesc(401L, "SUBMITTED")).thenReturn(List.of(fb));

        assertEquals(HttpStatus.CONFLICT, assertThrows(ResponseStatusException.class,
                () -> trashService.permanentDelete("JOB", 201L, fptEmployer, "Force")).getStatusCode());
        assertEquals(HttpStatus.CONFLICT, assertThrows(ResponseStatusException.class,
                () -> trashService.permanentDelete("APPLICATION", 301L, fptEmployer, "Force")).getStatusCode());
        verify(jobRepository, never()).delete(any(Job.class));
        verify(applicationRepository, never()).delete(any(Application.class));
    }

    @Test
    @DisplayName("TR03: Xóa mềm & khôi phục CV cá nhân tự chuyển và phục hồi cờ mặc định")
    void tr03_softDeleteAndRestoreResume() {
        CandidateResume cv1 = CandidateResume.builder().id(11L).user(candidate).name("CV Java").fileName("java.pdf").isDefault(true).isDeleted(false).build();
        CandidateResume cv2 = CandidateResume.builder().id(12L).user(candidate).name("CV Node").fileName("node.pdf").isDefault(false).isDeleted(false).build();
        when(resumeRepository.save(any(CandidateResume.class))).thenAnswer(i -> i.getArgument(0));
        when(resumeRepository.findByUserIdOrderByIsDefaultDescUpdatedAtDesc(20L)).thenAnswer(i -> List.of(cv1, cv2));
        when(resumeRepository.findById(11L)).thenReturn(Optional.of(cv1));

        trashService.softDeleteResume(cv1, candidate, "Cũ");
        assertTrue(Boolean.TRUE.equals(cv1.getIsDeleted()));
        assertFalse(Boolean.TRUE.equals(cv1.getIsDefault()));
        assertTrue(Boolean.TRUE.equals(cv2.getIsDefault()));

        trashService.restoreItem("RESUME", 11L, candidate);
        assertFalse(Boolean.TRUE.equals(cv1.getIsDeleted()));
    }

    @Test
    @DisplayName("TR04: Phân quyền Thùng rác: Interviewer bị chặn (403), Employer không thấy/xóa dữ liệu doanh nghiệp khác (403)")
    void tr04_trashAccessControlAndCrossCompanyIsolation() {
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> trashService.listTrash(interviewer, null, null, null, null)).getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> trashService.getAuditLogs(candidate)).getStatusCode());

        Job fptDeletedJob = Job.builder().id(601L).title("FPT Secret").company(fptCompany).employer(fptEmployer).isDeleted(true).build();
        when(jobRepository.findById(601L)).thenReturn(Optional.of(fptDeletedJob));
        when(jobRepository.findAll()).thenReturn(List.of(fptDeletedJob));
        when(applicationRepository.findAll()).thenReturn(List.of());

        // Employer NovaTech không thấy job đã xóa của FPT
        Map<String, Object> novaTrash = trashService.listTrash(otherEmployer, "JOB", null, null, null);
        assertEquals(0, ((List<?>) novaTrash.get("items")).size());

        // Employer NovaTech khôi phục hoặc xóa vĩnh viễn job FPT -> 403
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> trashService.restoreItem("JOB", 601L, otherEmployer)).getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> trashService.permanentDelete("JOB", 601L, otherEmployer, "hack")).getStatusCode());
    }

    @Test
    @DisplayName("TR05: Không cho phép xóa vĩnh viễn tài khoản đã gắn dữ liệu tuyển dụng (409) & Scheduler tự động dọn mục quá 30 ngày")
    void tr05_userHardDeleteBlockedAndAutoPurgeExpiredItems() {
        User linkedUser = User.builder().id(70L).username("hr_linked").role(Role.EMPLOYER).email("hr@x.vn").isDeleted(true).enabled(false).build();
        when(userRepository.findById(70L)).thenReturn(Optional.of(linkedUser));
        when(jobRepository.findByEmployerId(70L)).thenReturn(List.of(Job.builder().id(1L).build()));
        assertEquals(HttpStatus.CONFLICT, assertThrows(ResponseStatusException.class,
                () -> trashService.permanentDelete("USER", 70L, admin, "purge")).getStatusCode());
        verify(userRepository, never()).delete(any());

        // Auto-purge: báo cáo quá 30 ngày bị dọn, báo cáo mới xóa 5 ngày được giữ lại
        Report expiredReport = Report.builder().id(801L).targetTitle("Expired").isDeleted(true)
                .scheduledPurgeAt(LocalDateTime.now(VN_ZONE).minusDays(1)).build();
        Report freshReport = Report.builder().id(802L).targetTitle("Fresh").isDeleted(true)
                .scheduledPurgeAt(LocalDateTime.now(VN_ZONE).plusDays(25)).build();
        when(reportRepository.findAll()).thenReturn(List.of(expiredReport, freshReport));
        when(reportRepository.findById(801L)).thenReturn(Optional.of(expiredReport));
        when(resumeRepository.findAll()).thenReturn(List.of());
        when(applicationRepository.findAll()).thenReturn(List.of());
        when(jobRepository.findAll()).thenReturn(List.of());

        int purged = trashService.purgeExpiredTrashItems();
        assertEquals(1, purged);
        verify(reportRepository, times(1)).delete(expiredReport);
        verify(reportRepository, never()).delete(freshReport);
    }

    @Test
    @DisplayName("TR06: Xóa vĩnh viễn hàng loạt (bulk) xóa mục hợp lệ và bỏ qua an toàn mục bị khóa kiểm toán")
    void tr06_bulkPermanentDeleteSkipsProtectedItemsSafely() {
        Report rOk = Report.builder().id(901L).targetTitle("Spam Rpt").isDeleted(true).build();
        User uBlocked = User.builder().id(902L).username("cand").role(Role.CANDIDATE).isDeleted(true).build();
        when(reportRepository.findById(901L)).thenReturn(Optional.of(rOk));
        when(userRepository.findById(902L)).thenReturn(Optional.of(uBlocked));
        when(jobRepository.findByEmployerId(902L)).thenReturn(List.of());
        when(applicationRepository.findAll()).thenReturn(List.of(Application.builder().id(1L).candidate(uBlocked).build()));

        Map<String, Object> res = trashService.bulkPermanentDelete(
                List.of(Map.of("type", "REPORT", "id", 901), Map.of("type", "USER", "id", 902)),
                admin,
                "Dọn dẹp"
        );
        assertEquals(1, res.get("deletedCount"));
        assertEquals(1, res.get("blockedCount"));
        verify(reportRepository, times(1)).delete(rOk);
        verify(userRepository, never()).delete(uBlocked);
    }
}
