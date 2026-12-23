package com.jobnest.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jobnest.entity.*;
import com.jobnest.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class InterviewManagementService {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter DATE_VN_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm");
    private static final Set<String> VALID_INTERVIEW_STATUSES = Set.of(
            "PENDING", "CONFIRMED", "DECLINED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "RESCHEDULED", "NO_SHOW"
    );
    private static final Set<String> VALID_RECOMMENDATIONS = Set.of("PASS", "FAIL", "CONSIDER");
    private static final Set<String> VALID_DECISIONS = Set.of(
            "ACCEPTED", "REJECTED", "NEXT_ROUND", "REQUEST_MORE_FEEDBACK", "CONSIDER"
    );

    private final InterviewRepository interviewRepository;
    private final InterviewAssignmentRepository assignmentRepository;
    private final InterviewFeedbackRepository feedbackRepository;
    private final InterviewDecisionRepository decisionRepository;
    private final InterviewAuditLogRepository auditLogRepository;
    private final CompanyMemberRepository companyMemberRepository;
    private final ApplicationRepository applicationRepository;
    private final JobRepository jobRepository;
    private final UserRepository userRepository;
    private final NotificationRepository notificationRepository;
    private final EmployeeManagementService employeeManagementService;
    private final EmailService emailService;
    private final ObjectMapper objectMapper;

    // ==================== EMPLOYER ENDPOINTS ====================

    @Transactional(readOnly = true)
    public Map<String, Object> getEmployerFormOptions(User employer) {
        Company company = employeeManagementService.resolveEmployerCompany(employer);

        List<Application> companyApps = applicationRepository.findByJob_Company_IdOrderByAppliedAtDesc(company.getId());
        if (companyApps.isEmpty()) {
            companyApps = applicationRepository.findByJob_Employer_IdOrderByAppliedAtDesc(employer.getId());
        }

        List<Map<String, Object>> appOptions = new ArrayList<>();
        for (Application app : companyApps) {
            if (app.getJob() == null || app.getCandidate() == null) continue;
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("applicationId", app.getId());
            item.put("jobId", app.getJob().getId());
            item.put("jobTitle", app.getJob().getTitle());
            item.put("candidateId", app.getCandidate().getId());
            item.put("candidateName", firstNonBlank(app.getApplicantName(), app.getCandidate().getFullName(), app.getCandidate().getUsername()));
            item.put("candidateEmail", firstNonBlank(app.getApplicantEmail(), app.getCandidate().getEmail()));
            item.put("candidatePhone", firstNonBlank(app.getApplicantPhone(), app.getCandidate().getPhone()));
            item.put("applicationStatus", app.getStatus());
            item.put("appliedAt", app.getAppliedAt());
            appOptions.add(item);
        }

        List<CompanyMember> activeInterviewers = companyMemberRepository
                .findByCompanyIdAndRoleAndStatus(company.getId(), "INTERVIEWER", "ACTIVE");
        List<Map<String, Object>> interviewerOptions = activeInterviewers.stream().map(m -> {
            User u = m.getUser();
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("memberId", m.getId());
            row.put("userId", u.getId());
            row.put("fullName", firstNonBlank(u.getFullName(), u.getDisplayName(), u.getUsername()));
            row.put("email", u.getEmail());
            row.put("phone", u.getPhone());
            row.put("avatarUrl", u.getAvatarUrl());
            return row;
        }).toList();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("companyId", company.getId());
        res.put("companyName", company.getName());
        res.put("companyLocation", company.getLocation());
        res.put("applications", appOptions);
        res.put("interviewers", interviewerOptions);
        return res;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> checkConflicts(
            User employer,
            Long applicationId,
            String dateStr,
            String startTimeStr,
            String endTimeStr,
            List<Long> interviewerIds,
            Long excludeInterviewId
    ) {
        Company company = employeeManagementService.resolveEmployerCompany(employer);
        LocalDate date = parseDate(dateStr);
        LocalTime startTime = parseTime(startTimeStr, "giờ bắt đầu");
        LocalTime endTime = parseTime(endTimeStr, "giờ kết thúc");
        if (!endTime.isAfter(startTime)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Giờ kết thúc phải sau giờ bắt đầu");
        }

        List<String> warnings = new ArrayList<>();
        if (applicationId != null) {
            Application app = applicationRepository.findById(applicationId).orElse(null);
            if (app != null && app.getCandidate() != null) {
                List<Interview> candidateConflicts = interviewRepository.findConflictingCandidateInterviews(
                        app.getCandidate().getId(), date, startTime, endTime, excludeInterviewId
                );
                if (!candidateConflicts.isEmpty()) {
                    Interview c = candidateConflicts.get(0);
                    warnings.add("Ứng viên đã có lịch phỏng vấn trùng khung giờ ("
                            + c.getStartTime().format(TIME_FMT) + " - " + c.getEndTime().format(TIME_FMT)
                            + " ngày " + c.getInterviewDate().format(DATE_VN_FMT) + ").");
                }
            }
        }

        if (interviewerIds != null) {
            for (Long uid : interviewerIds) {
                if (uid == null) continue;
                List<InterviewAssignment> conflicts = assignmentRepository.findConflictingInterviewerAssignments(
                        uid, date, startTime, endTime, excludeInterviewId
                );
                if (!conflicts.isEmpty()) {
                    InterviewAssignment c = conflicts.get(0);
                    String ivName = firstNonBlank(c.getInterviewer().getFullName(), c.getInterviewer().getUsername());
                    warnings.add("Người phỏng vấn " + ivName + " bị trùng lịch vào khung giờ "
                            + c.getInterview().getStartTime().format(TIME_FMT) + " - "
                            + c.getInterview().getEndTime().format(TIME_FMT) + ".");
                }
            }
        }

        return Map.of(
                "companyId", company.getId(),
                "hasConflicts", !warnings.isEmpty(),
                "warnings", warnings
        );
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getEmployerInterviews(
            User employer,
            String fromDateStr,
            String toDateStr,
            Long jobId,
            Long interviewerId,
            String status,
            String keyword,
            int page,
            int size
    ) {
        Company company = employeeManagementService.resolveEmployerCompany(employer);
        LocalDate today = LocalDate.now(VN_ZONE);

        List<Interview> all = interviewRepository.findByCompanyIdOrderByInterviewDateDescStartTimeDesc(company.getId());

        // Thống kê tổng quan toàn doanh nghiệp
        long todayCount = 0;
        long upcomingCount = 0;
        long completedCount = 0;
        long awaitingFeedbackCount = 0;
        long cancelledCount = 0;
        long declinedCount = 0;

        Map<Long, List<InterviewAssignment>> assignmentsByInterview = new HashMap<>();
        Map<Long, List<InterviewFeedback>> submittedFeedbacksByInterview = new HashMap<>();
        Map<Long, List<InterviewDecision>> decisionsByInterview = new HashMap<>();

        for (Interview iv : all) {
            List<InterviewAssignment> assigns = assignmentRepository.findByInterviewIdOrderByAssignedAtAsc(iv.getId());
            List<InterviewFeedback> submitted = feedbackRepository.findByInterviewIdAndStatusOrderBySubmittedAtDesc(iv.getId(), "SUBMITTED");
            List<InterviewDecision> decs = decisionRepository.findByInterviewIdOrderByDecidedAtDesc(iv.getId());
            assignmentsByInterview.put(iv.getId(), assigns);
            submittedFeedbacksByInterview.put(iv.getId(), submitted);
            decisionsByInterview.put(iv.getId(), decs);

            String st = iv.getStatus();
            if ("CANCELLED".equals(st)) {
                cancelledCount++;
            } else {
                if ("DECLINED".equals(st)) declinedCount++;
                if ("COMPLETED".equals(st)) completedCount++;
                if (iv.getInterviewDate().isEqual(today)) todayCount++;
                if (iv.getInterviewDate().isAfter(today) && !"COMPLETED".equals(st) && !"NO_SHOW".equals(st)) {
                    upcomingCount++;
                }
                boolean needsFeedback = ("CONFIRMED".equals(st) || "IN_PROGRESS".equals(st) || "COMPLETED".equals(st))
                        && submitted.size() < assigns.stream().filter(a -> !"DECLINED".equals(a.getAssignmentStatus())).count();
                if (needsFeedback) awaitingFeedbackCount++;
            }
        }

        // Tỷ lệ PASS / FAIL / CONSIDER từ các đánh giá chính thức (SUBMITTED)
        List<InterviewFeedback> allSubmitted = feedbackRepository.findByInterview_Company_IdAndStatus(company.getId(), "SUBMITTED");
        long passCount = allSubmitted.stream().filter(f -> "PASS".equalsIgnoreCase(f.getRecommendation())).count();
        long failCount = allSubmitted.stream().filter(f -> "FAIL".equalsIgnoreCase(f.getRecommendation())).count();
        long considerCount = allSubmitted.stream().filter(f -> "CONSIDER".equalsIgnoreCase(f.getRecommendation())).count();
        long totalRec = passCount + failCount + considerCount;

        Map<String, Object> overview = new LinkedHashMap<>();
        overview.put("total", all.size());
        overview.put("today", todayCount);
        overview.put("upcoming", upcomingCount);
        overview.put("completed", completedCount);
        overview.put("awaitingFeedback", awaitingFeedbackCount);
        overview.put("cancelled", cancelledCount);
        overview.put("declined", declinedCount);
        overview.put("totalSubmittedFeedbacks", totalRec);
        overview.put("passCount", passCount);
        overview.put("failCount", failCount);
        overview.put("considerCount", considerCount);
        overview.put("passRate", totalRec > 0 ? Math.round((passCount * 100.0) / totalRec) : 0);
        overview.put("failRate", totalRec > 0 ? Math.round((failCount * 100.0) / totalRec) : 0);
        overview.put("considerRate", totalRec > 0 ? Math.round((considerCount * 100.0) / totalRec) : 0);

        // Bộ lọc
        LocalDate fromDate = (fromDateStr != null && !fromDateStr.isBlank()) ? parseDate(fromDateStr) : null;
        LocalDate toDate = (toDateStr != null && !toDateStr.isBlank()) ? parseDate(toDateStr) : null;
        String statusFilter = (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) ? status.trim().toUpperCase() : null;
        String kw = (keyword != null && !keyword.isBlank()) ? keyword.trim().toLowerCase() : null;

        List<Interview> filtered = new ArrayList<>();
        for (Interview iv : all) {
            if (fromDate != null && iv.getInterviewDate().isBefore(fromDate)) continue;
            if (toDate != null && iv.getInterviewDate().isAfter(toDate)) continue;
            if (jobId != null && (iv.getJob() == null || !iv.getJob().getId().equals(jobId))) continue;
            if (statusFilter != null && !statusFilter.equalsIgnoreCase(iv.getStatus())) continue;
            List<InterviewAssignment> assigns = assignmentsByInterview.getOrDefault(iv.getId(), List.of());
            if (interviewerId != null && assigns.stream().noneMatch(a -> a.getInterviewer().getId().equals(interviewerId))) {
                continue;
            }
            if (kw != null) {
                String cName = firstNonBlank(
                        iv.getApplication() != null ? iv.getApplication().getApplicantName() : null,
                        iv.getCandidate() != null ? iv.getCandidate().getFullName() : null,
                        ""
                ).toLowerCase();
                String cEmail = firstNonBlank(
                        iv.getApplication() != null ? iv.getApplication().getApplicantEmail() : null,
                        iv.getCandidate() != null ? iv.getCandidate().getEmail() : null,
                        ""
                ).toLowerCase();
                String jTitle = iv.getJob() != null && iv.getJob().getTitle() != null ? iv.getJob().getTitle().toLowerCase() : "";
                if (!cName.contains(kw) && !cEmail.contains(kw) && !jTitle.contains(kw)) continue;
            }
            filtered.add(iv);
        }

        int safeSize = Math.max(1, Math.min(size, 100));
        int safePage = Math.max(0, page);
        int fromIdx = Math.min(safePage * safeSize, filtered.size());
        int toIdx = Math.min(fromIdx + safeSize, filtered.size());
        List<Map<String, Object>> pageItems = filtered.subList(fromIdx, toIdx).stream()
                .map(iv -> mapInterviewSummary(
                        iv,
                        assignmentsByInterview.getOrDefault(iv.getId(), List.of()),
                        submittedFeedbacksByInterview.getOrDefault(iv.getId(), List.of()),
                        decisionsByInterview.getOrDefault(iv.getId(), List.of())
                ))
                .toList();

        // Danh sách toàn bộ lịch sau lọc dùng cho Calendar View
        List<Map<String, Object>> calendarItems = filtered.stream()
                .map(iv -> mapInterviewSummary(
                        iv,
                        assignmentsByInterview.getOrDefault(iv.getId(), List.of()),
                        submittedFeedbacksByInterview.getOrDefault(iv.getId(), List.of()),
                        decisionsByInterview.getOrDefault(iv.getId(), List.of())
                ))
                .toList();

        // Filter dropdown options
        List<Map<String, Object>> jobOptions = all.stream()
                .map(Interview::getJob)
                .filter(Objects::nonNull)
                .collect(Collectors.toMap(Job::getId, j -> Map.<String, Object>of("id", j.getId(), "title", j.getTitle()), (a, b) -> a))
                .values().stream().toList();

        List<Map<String, Object>> memberOptions = companyMemberRepository.findByCompanyIdOrderByJoinedAtDesc(company.getId())
                .stream()
                .map(m -> Map.<String, Object>of(
                        "userId", m.getUser().getId(),
                        "fullName", firstNonBlank(m.getUser().getFullName(), m.getUser().getUsername()),
                        "status", m.getStatus()
                ))
                .toList();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("companyId", company.getId());
        res.put("companyName", company.getName());
        res.put("overview", overview);
        res.put("items", pageItems);
        res.put("calendarItems", calendarItems);
        res.put("page", safePage);
        res.put("size", safeSize);
        res.put("totalElements", filtered.size());
        res.put("totalPages", (int) Math.ceil((double) filtered.size() / safeSize));
        res.put("jobOptions", jobOptions);
        res.put("interviewerOptions", memberOptions);
        return res;
    }

    @Transactional
    public Map<String, Object> createInterview(User employer, Map<String, Object> body) {
        Company company = employeeManagementService.resolveEmployerCompany(employer);

        Long applicationId = parseLong(body.get("applicationId"));
        if (applicationId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng chọn hồ sơ ứng viên cần phỏng vấn");
        }
        Application application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy hồ sơ ứng tuyển"));
        verifyApplicationBelongsToCompany(application, company, employer);

        LocalDate interviewDate = parseDate(asString(body.get("interviewDate")));
        LocalTime startTime = parseTime(asString(body.get("startTime")), "giờ bắt đầu");
        LocalTime endTime = parseTime(asString(body.get("endTime")), "giờ kết thúc");
        if (!endTime.isAfter(startTime)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Giờ kết thúc phải sau giờ bắt đầu");
        }

        String interviewType = normalizeInterviewType(asString(body.get("interviewType")));
        LocationAndMeeting loc = validateAndNormalizeLocation(interviewType, body);

        List<Long> interviewerIds = parseLongList(body.get("interviewerIds"));
        if (interviewerIds.isEmpty()) {
            Long singleId = parseLong(body.get("interviewerId"));
            if (singleId != null) interviewerIds = List.of(singleId);
        }
        if (interviewerIds.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng phân công ít nhất 1 Người phỏng vấn");
        }
        List<User> interviewers = resolveAndValidateActiveInterviewers(company, interviewerIds);

        boolean allowConflictOverride = Boolean.TRUE.equals(body.get("allowConflictOverride"));
        List<String> conflicts = detectConflicts(application.getCandidate(), interviewers, interviewDate, startTime, endTime, null);
        if (!conflicts.isEmpty() && !allowConflictOverride) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, String.join(" ", conflicts));
        }

        int existingRounds = interviewRepository.findByApplicationIdOrderByCreatedAtDesc(application.getId()).size();
        Integer requestedRound = parseInt(body.get("roundNumber"));
        int roundNumber = (requestedRound != null && requestedRound > 0) ? requestedRound : (existingRounds + 1);

        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        Interview interview = Interview.builder()
                .company(company)
                .application(application)
                .job(application.getJob())
                .candidate(application.getCandidate())
                .createdBy(employer)
                .roundNumber(roundNumber)
                .interviewDate(interviewDate)
                .startTime(startTime)
                .endTime(endTime)
                .interviewType(interviewType)
                .status("PENDING")
                .address(loc.address())
                .branch(loc.branch())
                .floor(loc.floor())
                .room(loc.room())
                .contactPerson(loc.contactPerson())
                .contactPhone(loc.contactPhone())
                .googleMapsUrl(loc.googleMapsUrl())
                .meetingPlatform(loc.meetingPlatform())
                .meetingLink(loc.meetingLink())
                .notes(loc.notes())
                .createdAt(now)
                .updatedAt(now)
                .build();
        Interview saved = interviewRepository.save(interview);

        List<InterviewAssignment> savedAssignments = new ArrayList<>();
        for (User ivUser : interviewers) {
            InterviewAssignment assignment = assignmentRepository.save(InterviewAssignment.builder()
                    .interview(saved)
                    .interviewer(ivUser)
                    .assignmentStatus("PENDING")
                    .assignedAt(now)
                    .build());
            savedAssignments.add(assignment);
        }

        // Đồng bộ trạng thái sang bảng applications hiện có của JobNest
        syncApplicationWithInterview(application, saved, false);

        // Ghi Audit Log
        String interviewerNames = interviewers.stream()
                .map(u -> firstNonBlank(u.getFullName(), u.getUsername()))
                .collect(Collectors.joining(", "));
        recordAuditLog(
                saved,
                employer,
                "CREATED",
                null,
                "Tạo lịch phỏng vấn Vòng " + roundNumber + " (" + interviewType + ") vào "
                        + startTime.format(TIME_FMT) + "-" + endTime.format(TIME_FMT) + " ngày "
                        + interviewDate.format(DATE_VN_FMT) + ". Phân công: " + interviewerNames
        );

        // Gửi thông báo cho từng Interviewer và Candidate
        String candidateName = firstNonBlank(application.getApplicantName(), application.getCandidate().getFullName(), "Ứng viên");
        String jobTitle = application.getJob().getTitle();
        String whenText = startTime.format(TIME_FMT) + " - " + endTime.format(TIME_FMT) + " ngày " + interviewDate.format(DATE_VN_FMT);
        String whereText = buildLocationSummary(saved);

        for (User ivUser : interviewers) {
            String msg = "Bạn được phân công phỏng vấn ứng viên " + candidateName + " cho vị trí \"" + jobTitle
                    + "\" vào " + whenText + ". " + whereText + ". Vui lòng mở Cổng Phỏng vấn để xác nhận tham gia.";
            sendNotification(ivUser, msg);
            sendSimpleEmail(ivUser.getEmail(), "[JobNest] Phân công lịch phỏng vấn mới - " + candidateName, msg);
        }

        String candMsg = "Chúc mừng! Bạn có lịch phỏng vấn Vòng " + roundNumber + " cho vị trí \"" + jobTitle
                + "\" tại " + company.getName() + " vào " + whenText + ". " + whereText
                + ". Người phỏng vấn: " + interviewerNames
                + (saved.getNotes() != null && !saved.getNotes().isBlank() ? ". Ghi chú: " + saved.getNotes() : "");
        sendNotification(application.getCandidate(), candMsg);
        sendSimpleEmail(
                firstNonBlank(application.getApplicantEmail(), application.getCandidate().getEmail()),
                "[JobNest] Thư mời phỏng vấn vị trí " + jobTitle + " - " + company.getName(),
                candMsg
        );

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("success", true);
        result.put("message", "Đã tạo lịch phỏng vấn và gửi thông báo tới Người phỏng vấn & Ứng viên");
        result.put("warnings", conflicts);
        result.put("interview", mapInterviewDetailForEmployer(saved, savedAssignments, List.of(), List.of(), auditLogRepository.findByInterviewIdOrderByCreatedAtDesc(saved.getId())));
        return result;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getEmployerInterviewDetail(User employer, Long interviewId) {
        Company company = employeeManagementService.resolveEmployerCompany(employer);
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy lịch phỏng vấn"));
        if (!interview.getCompany().getId().equals(company.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền truy cập lịch phỏng vấn của doanh nghiệp khác");
        }
        List<InterviewAssignment> assignments = assignmentRepository.findByInterviewIdOrderByAssignedAtAsc(interviewId);
        // CHỈ trả về các đánh giá chính thức đã gửi (SUBMITTED); ghi chú nháp (DRAFT) của Interviewer luôn riêng tư
        List<InterviewFeedback> submittedFeedbacks = feedbackRepository.findByInterviewIdAndStatusOrderBySubmittedAtDesc(interviewId, "SUBMITTED");
        List<InterviewDecision> decisions = decisionRepository.findByInterviewIdOrderByDecidedAtDesc(interviewId);
        List<InterviewAuditLog> logs = auditLogRepository.findByInterviewIdOrderByCreatedAtDesc(interviewId);
        return mapInterviewDetailForEmployer(interview, assignments, submittedFeedbacks, decisions, logs);
    }

    @Transactional
    public Map<String, Object> updateInterview(User employer, Long interviewId, Map<String, Object> body) {
        Company company = employeeManagementService.resolveEmployerCompany(employer);
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy lịch phỏng vấn"));
        if (!interview.getCompany().getId().equals(company.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền chỉnh sửa lịch phỏng vấn của doanh nghiệp khác");
        }
        if ("CANCELLED".equals(interview.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể chỉnh sửa lịch phỏng vấn đã bị hủy");
        }

        LocalDate newDate = body.containsKey("interviewDate") ? parseDate(asString(body.get("interviewDate"))) : interview.getInterviewDate();
        LocalTime newStart = body.containsKey("startTime") ? parseTime(asString(body.get("startTime")), "giờ bắt đầu") : interview.getStartTime();
        LocalTime newEnd = body.containsKey("endTime") ? parseTime(asString(body.get("endTime")), "giờ kết thúc") : interview.getEndTime();
        if (!newEnd.isAfter(newStart)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Giờ kết thúc phải sau giờ bắt đầu");
        }

        String newType = body.containsKey("interviewType")
                ? normalizeInterviewType(asString(body.get("interviewType")))
                : interview.getInterviewType();
        LocationAndMeeting loc = validateAndNormalizeLocation(newType, mergeLocationDefaults(interview, body));

        List<InterviewAssignment> currentAssignments = assignmentRepository.findByInterviewIdOrderByAssignedAtAsc(interviewId);
        List<Long> requestedInterviewerIds = body.containsKey("interviewerIds")
                ? parseLongList(body.get("interviewerIds"))
                : currentAssignments.stream().map(a -> a.getInterviewer().getId()).toList();
        if (requestedInterviewerIds.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Phải có ít nhất 1 Người phỏng vấn phụ trách");
        }
        List<User> newInterviewers = resolveAndValidateActiveInterviewers(company, requestedInterviewerIds);

        boolean allowConflictOverride = Boolean.TRUE.equals(body.get("allowConflictOverride"));
        List<String> conflicts = detectConflicts(interview.getCandidate(), newInterviewers, newDate, newStart, newEnd, interview.getId());
        if (!conflicts.isEmpty() && !allowConflictOverride) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, String.join(" ", conflicts));
        }

        boolean timeChanged = !newDate.equals(interview.getInterviewDate())
                || !newStart.equals(interview.getStartTime())
                || !newEnd.equals(interview.getEndTime());
        String oldLocationSummary = buildLocationSummary(interview);
        String oldTimeSummary = interview.getStartTime().format(TIME_FMT) + "-" + interview.getEndTime().format(TIME_FMT)
                + " ngày " + interview.getInterviewDate().format(DATE_VN_FMT);

        interview.setInterviewDate(newDate);
        interview.setStartTime(newStart);
        interview.setEndTime(newEnd);
        interview.setInterviewType(newType);
        interview.setAddress(loc.address());
        interview.setBranch(loc.branch());
        interview.setFloor(loc.floor());
        interview.setRoom(loc.room());
        interview.setContactPerson(loc.contactPerson());
        interview.setContactPhone(loc.contactPhone());
        interview.setGoogleMapsUrl(loc.googleMapsUrl());
        interview.setMeetingPlatform(loc.meetingPlatform());
        interview.setMeetingLink(loc.meetingLink());
        interview.setNotes(loc.notes());

        String newLocationSummary = buildLocationSummary(interview);
        boolean locationChanged = !Objects.equals(oldLocationSummary, newLocationSummary);

        Set<Long> oldIds = currentAssignments.stream().map(a -> a.getInterviewer().getId()).collect(Collectors.toSet());
        Set<Long> newIds = newInterviewers.stream().map(User::getId).collect(Collectors.toSet());
        boolean interviewersChanged = !oldIds.equals(newIds);

        LocalDateTime now = LocalDateTime.now(VN_ZONE);

        // Cập nhật bảng phân công interview_assignments
        for (InterviewAssignment existing : currentAssignments) {
            if (!newIds.contains(existing.getInterviewer().getId())) {
                assignmentRepository.delete(existing);
                sendNotification(existing.getInterviewer(),
                        "Bạn đã được gỡ phân công khỏi buổi phỏng vấn ứng viên " + getCandidateName(interview)
                                + " (" + interview.getJob().getTitle() + ") vào " + oldTimeSummary + ".");
            } else if (timeChanged || "DECLINED".equals(existing.getAssignmentStatus())) {
                existing.setAssignmentStatus("PENDING");
                existing.setDeclineReason(null);
                existing.setResponseAt(null);
                assignmentRepository.save(existing);
            }
        }
        for (User ivUser : newInterviewers) {
            if (!oldIds.contains(ivUser.getId())) {
                assignmentRepository.save(InterviewAssignment.builder()
                        .interview(interview)
                        .interviewer(ivUser)
                        .assignmentStatus("PENDING")
                        .assignedAt(now)
                        .build());
            }
        }

        if (timeChanged) {
            interview.setStatus("RESCHEDULED");
        } else if (interviewersChanged && "DECLINED".equals(interview.getStatus())) {
            interview.setStatus("PENDING");
        }
        interview.setUpdatedAt(now);
        Interview saved = interviewRepository.save(interview);

        syncApplicationWithInterview(saved.getApplication(), saved, false);

        String newTimeSummary = newStart.format(TIME_FMT) + "-" + newEnd.format(TIME_FMT) + " ngày " + newDate.format(DATE_VN_FMT);
        List<String> changeTags = new ArrayList<>();
        if (timeChanged) changeTags.add("Thời gian -> " + newTimeSummary);
        if (locationChanged) changeTags.add("Địa điểm/Hình thức -> " + newLocationSummary);
        if (interviewersChanged) {
            changeTags.add("Người phỏng vấn -> " + newInterviewers.stream()
                    .map(u -> firstNonBlank(u.getFullName(), u.getUsername()))
                    .collect(Collectors.joining(", ")));
        }
        if (changeTags.isEmpty()) changeTags.add("Cập nhật ghi chú/thông tin lịch phỏng vấn");

        recordAuditLog(
                saved,
                employer,
                timeChanged ? "RESCHEDULED" : "UPDATED",
                oldTimeSummary + " | " + oldLocationSummary,
                String.join("; ", changeTags)
        );

        // Gửi thông báo cho các Interviewer và Ứng viên
        for (User ivUser : newInterviewers) {
            boolean isNewlyAdded = !oldIds.contains(ivUser.getId());
            String msg = isNewlyAdded
                    ? "Bạn vừa được phân công phỏng vấn ứng viên " + getCandidateName(saved) + " (" + saved.getJob().getTitle()
                    + ") vào " + newTimeSummary + ". " + newLocationSummary + "."
                    : "Lịch phỏng vấn ứng viên " + getCandidateName(saved) + " (" + saved.getJob().getTitle()
                    + ") đã được cập nhật: " + String.join("; ", changeTags) + ".";
            sendNotification(ivUser, msg);
        }

        if (timeChanged || locationChanged || interviewersChanged) {
            String updatedIvNames = newInterviewers.stream()
                    .map(u -> firstNonBlank(u.getFullName(), u.getUsername())
                            + (u.getEmail() != null && !u.getEmail().isBlank() ? " (" + u.getEmail() + ")" : ""))
                    .collect(Collectors.joining(", "));
            String candMsg = "Lịch phỏng vấn vị trí \"" + saved.getJob().getTitle() + "\" tại " + company.getName()
                    + " của bạn đã được cập nhật thành " + newTimeSummary + ". " + newLocationSummary
                    + ". Người phỏng vấn: " + updatedIvNames + ".";
            sendNotification(saved.getCandidate(), candMsg);
            sendSimpleEmail(
                    firstNonBlank(saved.getApplication().getApplicantEmail(), saved.getCandidate().getEmail()),
                    "[JobNest] Cập nhật lịch phỏng vấn - " + saved.getJob().getTitle(),
                    candMsg
            );
        }

        return Map.of(
                "success", true,
                "message", timeChanged ? "Đã dời lịch phỏng vấn và thông báo cho các bên liên quan" : "Đã cập nhật lịch phỏng vấn thành công",
                "interview", getEmployerInterviewDetail(employer, saved.getId())
        );
    }

    @Transactional
    public Map<String, Object> updateInterviewStatus(User employer, Long interviewId, String newStatus, String reason) {
        Company company = employeeManagementService.resolveEmployerCompany(employer);
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy lịch phỏng vấn"));
        if (!interview.getCompany().getId().equals(company.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền thao tác lịch phỏng vấn của doanh nghiệp khác");
        }
        String normalized = newStatus != null ? newStatus.trim().toUpperCase() : "";
        if (!VALID_INTERVIEW_STATUSES.contains(normalized)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Trạng thái phỏng vấn không hợp lệ");
        }

        String oldStatus = interview.getStatus();
        interview.setStatus(normalized);
        if ("CANCELLED".equals(normalized) && reason != null && !reason.isBlank()) {
            interview.setCancelReason(reason.trim());
        }
        interview.setUpdatedAt(LocalDateTime.now(VN_ZONE));
        Interview saved = interviewRepository.save(interview);

        recordAuditLog(
                saved,
                employer,
                "STATUS_CHANGED",
                oldStatus,
                normalized + (reason != null && !reason.isBlank() ? " (Lý do: " + reason.trim() + ")" : "")
        );

        String whenText = saved.getStartTime().format(TIME_FMT) + " ngày " + saved.getInterviewDate().format(DATE_VN_FMT);
        List<InterviewAssignment> assignments = assignmentRepository.findByInterviewIdOrderByAssignedAtAsc(interviewId);

        if ("CANCELLED".equals(normalized)) {
            String reasonSuffix = (reason != null && !reason.isBlank()) ? " Lý do: " + reason.trim() : "";
            for (InterviewAssignment a : assignments) {
                sendNotification(a.getInterviewer(),
                        "Lịch phỏng vấn ứng viên " + getCandidateName(saved) + " (" + saved.getJob().getTitle()
                                + ") lúc " + whenText + " đã bị HỦY." + reasonSuffix);
            }
            String candMsg = "Lịch phỏng vấn vị trí \"" + saved.getJob().getTitle() + "\" tại " + company.getName()
                    + " lúc " + whenText + " đã bị hủy bởi Nhà tuyển dụng." + reasonSuffix;
            sendNotification(saved.getCandidate(), candMsg);
            sendSimpleEmail(
                    firstNonBlank(saved.getApplication().getApplicantEmail(), saved.getCandidate().getEmail()),
                    "[JobNest] Thông báo hủy lịch phỏng vấn - " + saved.getJob().getTitle(),
                    candMsg
            );
        } else if ("COMPLETED".equals(normalized)) {
            for (InterviewAssignment a : assignments) {
                boolean alreadySubmitted = feedbackRepository
                        .findByInterviewIdAndInterviewerId(interviewId, a.getInterviewer().getId())
                        .map(f -> "SUBMITTED".equals(f.getStatus()))
                        .orElse(false);
                if (!alreadySubmitted && !"DECLINED".equals(a.getAssignmentStatus())) {
                    sendNotification(a.getInterviewer(),
                            "Buổi phỏng vấn ứng viên " + getCandidateName(saved) + " (" + saved.getJob().getTitle()
                                    + ") đã đánh dấu hoàn thành. Vui lòng gửi phiếu đánh giá chính thức.");
                }
            }
        }

        return Map.of(
                "success", true,
                "message", "Đã cập nhật trạng thái lịch phỏng vấn thành " + normalized,
                "interview", getEmployerInterviewDetail(employer, saved.getId())
        );
    }

    @Transactional
    public Map<String, Object> requestMoreFeedback(User employer, Long interviewId, String message) {
        Company company = employeeManagementService.resolveEmployerCompany(employer);
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy lịch phỏng vấn"));
        if (!interview.getCompany().getId().equals(company.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền thao tác lịch phỏng vấn của doanh nghiệp khác");
        }
        List<InterviewAssignment> assignments = assignmentRepository.findByInterviewIdOrderByAssignedAtAsc(interviewId);
        int notified = 0;
        String extra = (message != null && !message.isBlank()) ? " Yêu cầu: " + message.trim() : "";
        for (InterviewAssignment a : assignments) {
            if ("DECLINED".equals(a.getAssignmentStatus())) continue;
            sendNotification(a.getInterviewer(),
                    "Nhà tuyển dụng " + company.getName() + " yêu cầu bạn bổ sung/hoàn thiện đánh giá cho buổi phỏng vấn ứng viên "
                            + getCandidateName(interview) + " (" + interview.getJob().getTitle() + ")." + extra);
            notified++;
        }
        recordAuditLog(interview, employer, "FEEDBACK_REQUESTED", null, "Yêu cầu bổ sung đánh giá tới " + notified + " người phỏng vấn." + extra);
        return Map.of("success", true, "message", "Đã gửi nhắc nhở bổ sung đánh giá tới " + notified + " người phỏng vấn");
    }

    @Transactional
    public Map<String, Object> makeHiringDecision(User employer, Long interviewId, String decisionStr, String reason) {
        Company company = employeeManagementService.resolveEmployerCompany(employer);
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy lịch phỏng vấn"));
        if (!interview.getCompany().getId().equals(company.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền ra quyết định cho doanh nghiệp khác");
        }

        String decision = decisionStr != null ? decisionStr.trim().toUpperCase() : "";
        if (!VALID_DECISIONS.contains(decision)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Quyết định tuyển dụng không hợp lệ (ACCEPTED / REJECTED / NEXT_ROUND / REQUEST_MORE_FEEDBACK / CONSIDER)");
        }
        String cleanReason = reason != null ? reason.trim() : "";
        if (cleanReason.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập lý do/nhận xét cho quyết định tuyển dụng");
        }

        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        InterviewDecision savedDecision = decisionRepository.save(InterviewDecision.builder()
                .interview(interview)
                .decidedBy(employer)
                .decision(decision)
                .reason(cleanReason)
                .decidedAt(now)
                .build());

        // Đồng bộ trạng thái với quy trình ứng tuyển hiện tại của JobNest (KHÔNG làm mất lịch sử đánh giá ban đầu)
        Application app = interview.getApplication();
        String oldAppStatus = app.getStatus();
        switch (decision) {
            case "ACCEPTED" -> {
                app.setStatus("ACCEPTED");
                if (!"COMPLETED".equals(interview.getStatus())) interview.setStatus("COMPLETED");
            }
            case "REJECTED" -> {
                app.setStatus("REJECTED");
                if (!"COMPLETED".equals(interview.getStatus())) interview.setStatus("COMPLETED");
            }
            case "NEXT_ROUND", "CONSIDER" -> {
                if (!"ACCEPTED".equals(app.getStatus()) && !"REJECTED".equals(app.getStatus())) {
                    app.setStatus("INTERVIEW");
                }
            }
            case "REQUEST_MORE_FEEDBACK" -> {
                List<InterviewAssignment> assigns = assignmentRepository.findByInterviewIdOrderByAssignedAtAsc(interviewId);
                for (InterviewAssignment a : assigns) {
                    if (!"DECLINED".equals(a.getAssignmentStatus())) {
                        sendNotification(a.getInterviewer(),
                                "Nhà tuyển dụng yêu cầu bổ sung thêm đánh giá cho buổi phỏng vấn ứng viên "
                                        + getCandidateName(interview) + ". Ghi chú: " + cleanReason);
                    }
                }
            }
        }
        applicationRepository.save(app);
        interview.setUpdatedAt(now);
        interviewRepository.save(interview);

        recordAuditLog(
                interview,
                employer,
                "HIRING_DECISION",
                "Application: " + oldAppStatus,
                "Quyết định: " + decision + " | Application: " + app.getStatus() + " | Lý do: " + cleanReason
        );

        // Thông báo kết quả cho Ứng viên
        if (!"REQUEST_MORE_FEEDBACK".equals(decision)) {
            String candNotice = switch (decision) {
                case "ACCEPTED" -> "Chúc mừng! Bạn đã TRÚNG TUYỂN vị trí \"" + interview.getJob().getTitle()
                        + "\" tại " + company.getName() + " sau buổi phỏng vấn. Ghi chú từ Nhà tuyển dụng: " + cleanReason;
                case "REJECTED" -> "Cảm ơn bạn đã tham gia phỏng vấn vị trí \"" + interview.getJob().getTitle()
                        + "\" tại " + company.getName() + ". Rất tiếc hồ sơ của bạn chưa phù hợp ở thời điểm hiện tại. Phản hồi: " + cleanReason;
                case "NEXT_ROUND" -> "Chúc mừng! Bạn đã vượt qua vòng phỏng vấn hiện tại và được mời tham gia VÒNG PHỎNG VẤN TIẾP THEO cho vị trí \""
                        + interview.getJob().getTitle() + "\" tại " + company.getName() + ". Ghi chú: " + cleanReason;
                default -> "Hồ sơ của bạn cho vị trí \"" + interview.getJob().getTitle() + "\" tại " + company.getName()
                        + " đang trong diện CÂN NHẮC sau buổi phỏng vấn. Ghi chú: " + cleanReason;
            };
            sendNotification(interview.getCandidate(), candNotice);
            sendSimpleEmail(
                    firstNonBlank(app.getApplicantEmail(), interview.getCandidate().getEmail()),
                    "[JobNest] Kết quả phỏng vấn vị trí " + interview.getJob().getTitle() + " - " + company.getName(),
                    candNotice
            );
        }

        return Map.of(
                "success", true,
                "message", "Đã lưu quyết định tuyển dụng và đồng bộ trạng thái hồ sơ ứng viên",
                "decision", mapDecision(savedDecision),
                "applicationStatus", app.getStatus(),
                "interview", getEmployerInterviewDetail(employer, interview.getId())
        );
    }

    // ==================== INTERVIEWER ENDPOINTS ====================

    @Transactional(readOnly = true)
    public Map<String, Object> getInterviewerDashboard(User interviewer, String statusFilter, String keyword) {
        if (interviewer == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        }
        Set<Long> activeCompanyIds = companyMemberRepository.findByUserIdAndStatus(interviewer.getId(), "ACTIVE")
                .stream()
                .filter(m -> "INTERVIEWER".equalsIgnoreCase(m.getRole()))
                .map(m -> m.getCompany().getId())
                .collect(Collectors.toSet());

        if (activeCompanyIds.isEmpty() && interviewer.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có tư cách Người phỏng vấn đang hoạt động tại doanh nghiệp nào");
        }

        List<InterviewAssignment> myAssignments = assignmentRepository
                .findByInterviewerIdOrderByInterview_InterviewDateDescInterview_StartTimeDesc(interviewer.getId())
                .stream()
                .filter(a -> interviewer.getRole() == Role.ADMIN || activeCompanyIds.contains(a.getInterview().getCompany().getId()))
                .toList();

        LocalDate today = LocalDate.now(VN_ZONE);
        long todayCount = 0;
        long upcomingCount = 0;
        long pendingConfirmCount = 0;
        long completedCount = 0;
        long cancelledOrRescheduledCount = 0;

        String stFilter = (statusFilter != null && !statusFilter.isBlank() && !"ALL".equalsIgnoreCase(statusFilter))
                ? statusFilter.trim().toUpperCase() : null;
        String kw = (keyword != null && !keyword.isBlank()) ? keyword.trim().toLowerCase() : null;

        List<Map<String, Object>> items = new ArrayList<>();
        for (InterviewAssignment a : myAssignments) {
            Interview iv = a.getInterview();
            String st = iv.getStatus();

            if ("CANCELLED".equals(st) || "RESCHEDULED".equals(st)) {
                cancelledOrRescheduledCount++;
            }
            if (!"CANCELLED".equals(st) && !"NO_SHOW".equals(st)) {
                if (iv.getInterviewDate().isEqual(today)) todayCount++;
                if (iv.getInterviewDate().isAfter(today) && !"COMPLETED".equals(st)) upcomingCount++;
                if ("PENDING".equals(a.getAssignmentStatus()) && !"COMPLETED".equals(st)) pendingConfirmCount++;
                if ("COMPLETED".equals(st)) completedCount++;
            }

            if (stFilter != null) {
                if ("PENDING_CONFIRM".equals(stFilter)) {
                    if (!"PENDING".equals(a.getAssignmentStatus()) || "CANCELLED".equals(st)) continue;
                } else if ("TODAY".equals(stFilter)) {
                    if (!iv.getInterviewDate().isEqual(today) || "CANCELLED".equals(st)) continue;
                } else if ("UPCOMING".equals(stFilter)) {
                    if (!iv.getInterviewDate().isAfter(today) || "CANCELLED".equals(st) || "COMPLETED".equals(st)) continue;
                } else if ("CANCELLED_RESCHEDULED".equals(stFilter)) {
                    if (!"CANCELLED".equals(st) && !"RESCHEDULED".equals(st)) continue;
                } else if (!stFilter.equalsIgnoreCase(st)) {
                    continue;
                }
            }

            String cName = getCandidateName(iv);
            String jTitle = iv.getJob() != null ? iv.getJob().getTitle() : "";
            String compName = iv.getCompany() != null ? iv.getCompany().getName() : "";
            if (kw != null && !cName.toLowerCase().contains(kw) && !jTitle.toLowerCase().contains(kw) && !compName.toLowerCase().contains(kw)) {
                continue;
            }

            Optional<InterviewFeedback> myFb = feedbackRepository.findByInterviewIdAndInterviewerId(iv.getId(), interviewer.getId());
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("interviewId", iv.getId());
            row.put("assignmentId", a.getId());
            row.put("roundNumber", iv.getRoundNumber());
            row.put("candidateId", iv.getCandidate().getId());
            row.put("candidateName", cName);
            row.put("candidateAvatar", iv.getCandidate().getAvatarUrl());
            row.put("jobId", iv.getJob().getId());
            row.put("jobTitle", jTitle);
            row.put("companyId", iv.getCompany().getId());
            row.put("companyName", compName);
            row.put("interviewDate", iv.getInterviewDate());
            row.put("startTime", iv.getStartTime());
            row.put("endTime", iv.getEndTime());
            row.put("interviewType", iv.getInterviewType());
            row.put("status", iv.getStatus());
            row.put("assignmentStatus", a.getAssignmentStatus());
            row.put("declineReason", a.getDeclineReason());
            row.put("address", iv.getAddress());
            row.put("branch", iv.getBranch());
            row.put("room", iv.getRoom());
            row.put("meetingPlatform", iv.getMeetingPlatform());
            row.put("meetingLink", iv.getMeetingLink());
            row.put("myFeedbackStatus", myFb.map(InterviewFeedback::getStatus).orElse(null));
            row.put("myRecommendation", myFb.map(InterviewFeedback::getRecommendation).orElse(null));
            row.put("myOverallScore", myFb.map(InterviewFeedback::getOverallScore).orElse(null));
            items.add(row);
        }

        Map<String, Object> overview = new LinkedHashMap<>();
        overview.put("totalAssigned", myAssignments.size());
        overview.put("today", todayCount);
        overview.put("upcoming", upcomingCount);
        overview.put("pendingConfirmation", pendingConfirmCount);
        overview.put("completed", completedCount);
        overview.put("cancelledOrRescheduled", cancelledOrRescheduledCount);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("overview", overview);
        res.put("interviews", items);
        return res;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getInterviewerInterviewDetail(User interviewer, Long interviewId) {
        InterviewAssignment assignment = requireActiveAssignment(interviewer, interviewId);
        Interview iv = assignment.getInterview();
        Application app = iv.getApplication();
        Optional<InterviewFeedback> myFeedback = feedbackRepository.findByInterviewIdAndInterviewerId(interviewId, interviewer.getId());
        List<InterviewDecision> decisions = decisionRepository.findByInterviewIdOrderByDecidedAtDesc(interviewId);
        boolean lockedByFinalDecision = isFeedbackLocked(decisions);

        Map<String, Object> candidateInfo = new LinkedHashMap<>();
        candidateInfo.put("id", iv.getCandidate().getId());
        candidateInfo.put("fullName", getCandidateName(iv));
        candidateInfo.put("email", firstNonBlank(app.getApplicantEmail(), iv.getCandidate().getEmail()));
        candidateInfo.put("phone", firstNonBlank(app.getApplicantPhone(), iv.getCandidate().getPhone()));
        candidateInfo.put("avatarUrl", iv.getCandidate().getAvatarUrl());
        candidateInfo.put("coverLetter", app.getCoverLetter());
        candidateInfo.put("appliedAt", app.getAppliedAt());
        candidateInfo.put("applicationId", app.getId());
        candidateInfo.put("cvFileName", app.getCvFileName());
        candidateInfo.put("hasCv", (app.getCvData() != null && app.getCvData().length > 0) || (app.getCvUrl() != null && !app.getCvUrl().isBlank()));
        candidateInfo.put("cvApiUrl", "/api/applications/" + app.getId() + "/cv");

        Map<String, Object> jobInfo = new LinkedHashMap<>();
        jobInfo.put("id", iv.getJob().getId());
        jobInfo.put("title", iv.getJob().getTitle());
        jobInfo.put("experience", iv.getJob().getExperience());
        jobInfo.put("area", iv.getJob().getArea());
        jobInfo.put("jobType", iv.getJob().getJobType());
        jobInfo.put("skills", iv.getJob().getSkills());
        jobInfo.put("description", iv.getJob().getDescription());
        jobInfo.put("requirements", iv.getJob().getRequirements());

        Map<String, Object> locationInfo = new LinkedHashMap<>();
        locationInfo.put("companyName", iv.getCompany().getName());
        locationInfo.put("interviewType", iv.getInterviewType());
        locationInfo.put("address", iv.getAddress());
        locationInfo.put("branch", iv.getBranch());
        locationInfo.put("floor", iv.getFloor());
        locationInfo.put("room", iv.getRoom());
        locationInfo.put("contactPerson", iv.getContactPerson());
        locationInfo.put("contactPhone", iv.getContactPhone());
        locationInfo.put("googleMapsUrl", iv.getGoogleMapsUrl());
        locationInfo.put("meetingPlatform", iv.getMeetingPlatform());
        locationInfo.put("meetingLink", iv.getMeetingLink());
        locationInfo.put("notes", iv.getNotes());

        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("id", iv.getId());
        detail.put("roundNumber", iv.getRoundNumber());
        detail.put("interviewDate", iv.getInterviewDate());
        detail.put("startTime", iv.getStartTime());
        detail.put("endTime", iv.getEndTime());
        detail.put("interviewType", iv.getInterviewType());
        detail.put("status", iv.getStatus());
        detail.put("cancelReason", iv.getCancelReason());
        detail.put("assignmentStatus", assignment.getAssignmentStatus());
        detail.put("declineReason", assignment.getDeclineReason());
        detail.put("assignedAt", assignment.getAssignedAt());
        detail.put("responseAt", assignment.getResponseAt());
        detail.put("candidate", candidateInfo);
        detail.put("job", jobInfo);
        detail.put("location", locationInfo);
        detail.put("myFeedback", myFeedback.map(this::mapFeedback).orElse(null));
        detail.put("canEditFeedback", !"CANCELLED".equals(iv.getStatus()) && !"DECLINED".equals(assignment.getAssignmentStatus()) && !lockedByFinalDecision);
        detail.put("feedbackLockedReason", lockedByFinalDecision ? "Nhà tuyển dụng đã chốt kết quả tuyển dụng cuối cùng nên không thể chỉnh sửa đánh giá." : null);
        detail.put("auditLogs", auditLogRepository.findByInterviewIdOrderByCreatedAtDesc(interviewId).stream().map(this::mapAuditLog).toList());
        return detail;
    }

    @Transactional
    public Map<String, Object> respondToAssignment(User interviewer, Long interviewId, String responseStatus, String declineReason) {
        InterviewAssignment assignment = requireActiveAssignment(interviewer, interviewId);
        Interview iv = assignment.getInterview();

        if ("CANCELLED".equals(iv.getStatus()) || "COMPLETED".equals(iv.getStatus()) || "NO_SHOW".equals(iv.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể xác nhận/từ chối lịch phỏng vấn đã kết thúc hoặc đã hủy");
        }

        String action = responseStatus != null ? responseStatus.trim().toUpperCase() : "";
        if (!"CONFIRMED".equals(action) && !"DECLINED".equals(action)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Phản hồi chỉ chấp nhận CONFIRMED hoặc DECLINED");
        }
        String cleanReason = declineReason != null ? declineReason.trim() : "";
        if ("DECLINED".equals(action) && cleanReason.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập lý do khi từ chối lịch phỏng vấn");
        }

        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        String oldAssignStatus = assignment.getAssignmentStatus();
        assignment.setAssignmentStatus(action);
        assignment.setDeclineReason("DECLINED".equals(action) ? cleanReason : null);
        assignment.setResponseAt(now);
        assignmentRepository.save(assignment);

        // Cập nhật trạng thái tổng của lịch phỏng vấn dựa trên phản hồi của toàn bộ Interviewer được phân công
        List<InterviewAssignment> allAssigns = assignmentRepository.findByInterviewIdOrderByAssignedAtAsc(interviewId);
        boolean anyDeclined = allAssigns.stream().anyMatch(a -> "DECLINED".equals(a.getAssignmentStatus()));
        boolean allConfirmed = !allAssigns.isEmpty() && allAssigns.stream().allMatch(a -> "CONFIRMED".equals(a.getAssignmentStatus()));

        if (anyDeclined) {
            iv.setStatus("DECLINED");
        } else if (allConfirmed) {
            iv.setStatus("CONFIRMED");
        } else {
            iv.setStatus("PENDING");
        }
        iv.setUpdatedAt(now);
        interviewRepository.save(iv);

        String ivName = firstNonBlank(interviewer.getFullName(), interviewer.getUsername());
        recordAuditLog(
                iv,
                interviewer,
                "CONFIRMED".equals(action) ? "INTERVIEWER_CONFIRMED" : "INTERVIEWER_DECLINED",
                oldAssignStatus,
                action + ("DECLINED".equals(action) ? " (Lý do: " + cleanReason + ")" : "")
        );

        // Thông báo cho Employer
        String whenText = iv.getStartTime().format(TIME_FMT) + " ngày " + iv.getInterviewDate().format(DATE_VN_FMT);
        if ("CONFIRMED".equals(action)) {
            sendNotification(iv.getCreatedBy(),
                    "Người phỏng vấn " + ivName + " đã XÁC NHẬN tham gia buổi phỏng vấn ứng viên "
                            + getCandidateName(iv) + " (" + iv.getJob().getTitle() + ") lúc " + whenText + ".");
        } else {
            sendNotification(iv.getCreatedBy(),
                    "Người phỏng vấn " + ivName + " đã TỪ CHỐI lịch phỏng vấn ứng viên "
                            + getCandidateName(iv) + " (" + iv.getJob().getTitle() + ") lúc " + whenText
                            + ". Lý do: " + cleanReason + ". Vui lòng phân công người phỏng vấn khác.");
        }

        return Map.of(
                "success", true,
                "message", "CONFIRMED".equals(action)
                        ? "Đã xác nhận tham gia buổi phỏng vấn thành công"
                        : "Đã gửi phản hồi từ chối lịch phỏng vấn tới Nhà tuyển dụng",
                "detail", getInterviewerInterviewDetail(interviewer, interviewId)
        );
    }

    @Transactional
    public Map<String, Object> submitOrSaveFeedback(User interviewer, Long interviewId, Map<String, Object> body) {
        InterviewAssignment assignment = requireActiveAssignment(interviewer, interviewId);
        Interview iv = assignment.getInterview();

        if ("CANCELLED".equals(iv.getStatus()) || "NO_SHOW".equals(iv.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể gửi đánh giá cho buổi phỏng vấn đã hủy hoặc ứng viên vắng mặt");
        }
        if ("DECLINED".equals(assignment.getAssignmentStatus())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn đã từ chối lịch phỏng vấn này nên không thể gửi đánh giá");
        }

        List<InterviewDecision> decisions = decisionRepository.findByInterviewIdOrderByDecidedAtDesc(interviewId);
        if (isFeedbackLocked(decisions)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Nhà tuyển dụng đã chốt quyết định cuối cùng, không thể chỉnh sửa đánh giá");
        }

        String mode = asString(body.get("status"));
        String normalizedMode = (mode != null && "DRAFT".equalsIgnoreCase(mode.trim())) ? "DRAFT" : "SUBMITTED";

        Integer tech = parseScore(body.get("technicalScore"), "Điểm chuyên môn", "SUBMITTED".equals(normalizedMode));
        Integer comm = parseScore(body.get("communicationScore"), "Điểm kỹ năng giao tiếp", "SUBMITTED".equals(normalizedMode));
        Integer exp = parseScore(body.get("experienceScore"), "Điểm kinh nghiệm", "SUBMITTED".equals(normalizedMode));
        Integer fit = parseScore(body.get("fitScore"), "Điểm phù hợp vị trí", "SUBMITTED".equals(normalizedMode));
        Integer overall = parseScore(body.get("overallScore"), "Điểm tổng thể", "SUBMITTED".equals(normalizedMode));

        String strengths = trimOrNull(asString(body.get("strengths")));
        String weaknesses = trimOrNull(asString(body.get("weaknesses")));
        String comments = trimOrNull(asString(body.get("comments")));
        String additionalNotes = trimOrNull(asString(body.get("additionalNotes")));
        String rec = trimOrNull(asString(body.get("recommendation")));
        if (rec != null) {
            rec = rec.toUpperCase();
            if (!VALID_RECOMMENDATIONS.contains(rec)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Đề xuất kết quả phải là PASS, FAIL hoặc CONSIDER");
            }
        }

        if ("SUBMITTED".equals(normalizedMode)) {
            if (comments == null || comments.isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập nhận xét chi tiết trước khi gửi đánh giá chính thức");
            }
            if (rec == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng chọn đề xuất PASS / FAIL / CONSIDER");
            }
        }

        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        Optional<InterviewFeedback> existingOpt = feedbackRepository.findByInterviewIdAndInterviewerId(interviewId, interviewer.getId());
        InterviewFeedback fb = existingOpt.orElseGet(() -> InterviewFeedback.builder()
                .interview(iv)
                .interviewer(interviewer)
                .build());

        // Lưu lịch sử chỉnh sửa nếu đã từng gửi đánh giá trước đó
        boolean isUpdatingSubmitted = existingOpt.isPresent() && "SUBMITTED".equals(fb.getStatus());
        if (isUpdatingSubmitted) {
            List<Map<String, Object>> history = parseJsonList(fb.getEditHistoryJson());
            Map<String, Object> snapshot = new LinkedHashMap<>();
            snapshot.put("editedAt", now.toString());
            snapshot.put("previousOverallScore", fb.getOverallScore());
            snapshot.put("previousRecommendation", fb.getRecommendation());
            snapshot.put("previousComments", fb.getComments());
            history.add(snapshot);
            fb.setEditHistoryJson(writeJsonSafe(history));
        }

        fb.setTechnicalScore(tech);
        fb.setCommunicationScore(comm);
        fb.setExperienceScore(exp);
        fb.setFitScore(fit);
        fb.setOverallScore(overall);
        fb.setStrengths(strengths);
        fb.setWeaknesses(weaknesses);
        fb.setComments(comments);
        fb.setRecommendation(rec);
        fb.setAdditionalNotes(additionalNotes);
        fb.setStatus(normalizedMode);
        fb.setUpdatedAt(now);
        if ("SUBMITTED".equals(normalizedMode)) {
            fb.setSubmittedAt(now);
        }
        InterviewFeedback savedFb = feedbackRepository.save(fb);

        if ("SUBMITTED".equals(normalizedMode)) {
            if (!"COMPLETED".equals(iv.getStatus())) {
                iv.setStatus("COMPLETED");
                iv.setUpdatedAt(now);
                interviewRepository.save(iv);
            }
            String ivName = firstNonBlank(interviewer.getFullName(), interviewer.getUsername());
            recordAuditLog(
                    iv,
                    interviewer,
                    isUpdatingSubmitted ? "FEEDBACK_UPDATED" : "FEEDBACK_SUBMITTED",
                    null,
                    ivName + " gửi đánh giá chính thức: Tổng " + overall + "/5 - Đề xuất " + rec
            );
            sendNotification(iv.getCreatedBy(),
                    "Người phỏng vấn " + ivName + " đã gửi đánh giá chính thức cho ứng viên "
                            + getCandidateName(iv) + " (" + iv.getJob().getTitle() + ") - Điểm tổng: "
                            + overall + "/5, Đề xuất: " + rec + ".");
        }

        return Map.of(
                "success", true,
                "message", "SUBMITTED".equals(normalizedMode)
                        ? "Đã gửi đánh giá chính thức tới Nhà tuyển dụng thành công"
                        : "Đã lưu ghi chú nháp (chỉ mình bạn nhìn thấy)",
                "feedback", mapFeedback(savedFb),
                "detail", getInterviewerInterviewDetail(interviewer, interviewId)
        );
    }

    // ==================== PRIVATE HELPERS ====================

    private InterviewAssignment requireActiveAssignment(User interviewer, Long interviewId) {
        if (interviewer == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        }
        InterviewAssignment assignment = assignmentRepository.findByInterviewIdAndInterviewerId(interviewId, interviewer.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không được phân công vào buổi phỏng vấn này"));
        Long companyId = assignment.getInterview().getCompany().getId();
        boolean activeMember = interviewer.getRole() == Role.ADMIN
                || companyMemberRepository.existsByCompanyIdAndUserIdAndRoleAndStatus(companyId, interviewer.getId(), "INTERVIEWER", "ACTIVE");
        if (!activeMember) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Quyền Người phỏng vấn của bạn tại doanh nghiệp này đã bị tạm khóa hoặc thu hồi");
        }
        return assignment;
    }

    private void verifyApplicationBelongsToCompany(Application app, Company company, User employer) {
        boolean matchCompanyId = app.getJob() != null && app.getJob().getCompany() != null
                && app.getJob().getCompany().getId().equals(company.getId());
        boolean matchEmployer = app.getJob() != null && app.getJob().getEmployer() != null
                && app.getJob().getEmployer().getId().equals(employer.getId());
        if (!matchCompanyId && !matchEmployer && employer.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Hồ sơ ứng tuyển này không thuộc doanh nghiệp của bạn");
        }
    }

    private List<User> resolveAndValidateActiveInterviewers(Company company, List<Long> interviewerIds) {
        List<Long> distinctIds = interviewerIds.stream().filter(Objects::nonNull).distinct().toList();
        List<User> result = new ArrayList<>();
        for (Long uid : distinctIds) {
            CompanyMember member = companyMemberRepository.findByCompanyIdAndUserId(company.getId(), uid)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                            "Nhân viên (ID " + uid + ") không phải là thành viên thuộc doanh nghiệp của bạn"));
            if (!"INTERVIEWER".equalsIgnoreCase(member.getRole())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thành viên được chọn không có vai trò INTERVIEWER");
            }
            if (!"ACTIVE".equalsIgnoreCase(member.getStatus())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Không thể phân công nhân viên " + firstNonBlank(member.getUser().getFullName(), member.getUser().getEmail())
                                + " vì tài khoản đang ở trạng thái " + member.getStatus());
            }
            if (Boolean.FALSE.equals(member.getUser().getEnabled())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể phân công tài khoản đang bị khóa");
            }
            result.add(member.getUser());
        }
        return result;
    }

    private List<String> detectConflicts(
            User candidate,
            List<User> interviewers,
            LocalDate date,
            LocalTime startTime,
            LocalTime endTime,
            Long excludeInterviewId
    ) {
        List<String> warnings = new ArrayList<>();
        if (candidate != null) {
            List<Interview> candConflicts = interviewRepository.findConflictingCandidateInterviews(
                    candidate.getId(), date, startTime, endTime, excludeInterviewId
            );
            if (!candConflicts.isEmpty()) {
                Interview c = candConflicts.get(0);
                warnings.add("Ứng viên đã có lịch phỏng vấn trùng thời gian ("
                        + c.getStartTime().format(TIME_FMT) + "-" + c.getEndTime().format(TIME_FMT)
                        + " ngày " + c.getInterviewDate().format(DATE_VN_FMT) + ").");
            }
        }
        for (User iv : interviewers) {
            List<InterviewAssignment> ivConflicts = assignmentRepository.findConflictingInterviewerAssignments(
                    iv.getId(), date, startTime, endTime, excludeInterviewId
            );
            if (!ivConflicts.isEmpty()) {
                InterviewAssignment c = ivConflicts.get(0);
                warnings.add("Người phỏng vấn " + firstNonBlank(iv.getFullName(), iv.getUsername())
                        + " bị trùng lịch (" + c.getInterview().getStartTime().format(TIME_FMT)
                        + "-" + c.getInterview().getEndTime().format(TIME_FMT) + ").");
            }
        }
        return warnings;
    }

    private record LocationAndMeeting(
            String address,
            String branch,
            String floor,
            String room,
            String contactPerson,
            String contactPhone,
            String googleMapsUrl,
            String meetingPlatform,
            String meetingLink,
            String notes
    ) {}

    private Map<String, Object> mergeLocationDefaults(Interview iv, Map<String, Object> body) {
        Map<String, Object> merged = new HashMap<>();
        merged.put("address", iv.getAddress());
        merged.put("branch", iv.getBranch());
        merged.put("floor", iv.getFloor());
        merged.put("room", iv.getRoom());
        merged.put("contactPerson", iv.getContactPerson());
        merged.put("contactPhone", iv.getContactPhone());
        merged.put("googleMapsUrl", iv.getGoogleMapsUrl());
        merged.put("meetingPlatform", iv.getMeetingPlatform());
        merged.put("meetingLink", iv.getMeetingLink());
        merged.put("notes", iv.getNotes());
        merged.putAll(body);
        return merged;
    }

    private LocationAndMeeting validateAndNormalizeLocation(String interviewType, Map<String, Object> body) {
        String address = trimOrNull(asString(body.get("address")));
        String branch = trimOrNull(asString(body.get("branch")));
        String floor = trimOrNull(asString(body.get("floor")));
        String room = trimOrNull(asString(body.get("room")));
        String contactPerson = trimOrNull(asString(body.get("contactPerson")));
        String contactPhone = trimOrNull(asString(body.get("contactPhone")));
        String googleMapsUrl = trimOrNull(asString(body.get("googleMapsUrl")));
        String meetingPlatform = trimOrNull(asString(body.get("meetingPlatform")));
        String meetingLink = trimOrNull(asString(body.get("meetingLink")));
        String notes = trimOrNull(asString(body.get("notes")));

        if (contactPhone != null) {
            String normalizedPhone = contactPhone.replaceAll("[\\s.-]+", "");
            if (!normalizedPhone.matches("^0[0-9]{9}$")) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Số điện thoại người liên hệ phải gồm đúng 10 chữ số bắt đầu bằng số 0 (VD: 0978399177)");
            }
            contactPhone = normalizedPhone;
        }
        if (googleMapsUrl != null && !googleMapsUrl.startsWith("http://") && !googleMapsUrl.startsWith("https://")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Link Google Maps phải bắt đầu bằng http:// hoặc https://");
        }

        if ("ONSITE".equals(interviewType)) {
            if (address == null || address.isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Phỏng vấn trực tiếp (ONSITE) bắt buộc phải nhập địa chỉ phỏng vấn");
            }
        } else {
            if (meetingLink == null || meetingLink.isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Phỏng vấn trực tuyến (ONLINE) bắt buộc phải có link Google Meet / Zoom");
            }
            if (!meetingLink.startsWith("http://") && !meetingLink.startsWith("https://")) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Link phòng họp trực tuyến phải bắt đầu bằng http:// hoặc https://");
            }
            if (meetingPlatform == null) {
                meetingPlatform = meetingLink.toLowerCase().contains("zoom") ? "ZOOM"
                        : meetingLink.toLowerCase().contains("meet.google") ? "GOOGLE_MEET"
                        : meetingLink.toLowerCase().contains("teams") ? "TEAMS" : "OTHER";
            } else {
                meetingPlatform = meetingPlatform.toUpperCase();
            }
        }

        return new LocationAndMeeting(address, branch, floor, room, contactPerson, contactPhone, googleMapsUrl, meetingPlatform, meetingLink, notes);
    }

    private void syncApplicationWithInterview(Application app, Interview iv, boolean force) {
        if (app == null) return;
        if (force || (!"ACCEPTED".equals(app.getStatus()) && !"REJECTED".equals(app.getStatus()))) {
            app.setStatus("INTERVIEW");
        }
        app.setInterviewAt(LocalDateTime.of(iv.getInterviewDate(), iv.getStartTime()));
        app.setInterviewType("ONLINE".equals(iv.getInterviewType()) ? "ONLINE" : "OFFLINE");
        app.setInterviewLocation("ONLINE".equals(iv.getInterviewType())
                ? iv.getMeetingLink()
                : buildOnsiteAddressText(iv));
        app.setInterviewMessage(iv.getNotes());
        applicationRepository.save(app);
    }

    private boolean isFeedbackLocked(List<InterviewDecision> decisions) {
        if (decisions == null || decisions.isEmpty()) return false;
        String latest = decisions.get(0).getDecision();
        return "ACCEPTED".equals(latest) || "REJECTED".equals(latest);
    }

    private void recordAuditLog(Interview interview, User actor, String action, String oldValue, String newValue) {
        auditLogRepository.save(InterviewAuditLog.builder()
                .interview(interview)
                .actor(actor)
                .actorName(actor != null ? firstNonBlank(actor.getDisplayName(), actor.getFullName(), actor.getUsername()) : "Hệ thống")
                .action(action)
                .oldValue(oldValue)
                .newValue(newValue)
                .createdAt(LocalDateTime.now(VN_ZONE))
                .build());
    }

    private void sendNotification(User recipient, String content) {
        if (recipient == null || content == null || content.isBlank()) return;
        LocalDateTime tenSecAgo = LocalDateTime.now(VN_ZONE).minusSeconds(10);
        if (!notificationRepository.existsByUserIdAndContentAndCreatedAtAfter(recipient.getId(), content, tenSecAgo)) {
            notificationRepository.save(Notification.builder()
                    .user(recipient)
                    .content(content)
                    .isRead(false)
                    .createdAt(LocalDateTime.now(VN_ZONE))
                    .build());
        }
    }

    private void sendSimpleEmail(String toEmail, String subject, String plainMessage) {
        if (toEmail == null || !toEmail.contains("@")) return;
        String html = "<div style=\"font-family:Segoe UI,Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;\">"
                + "<div style=\"background:#0f172a;padding:20px;text-align:center;\"><h2 style=\"color:#ea580c;margin:0;\">Job<span style=\"color:#fff;\">Nest</span></h2></div>"
                + "<div style=\"padding:24px;color:#1e293b;font-size:14.5px;line-height:1.65;\">"
                + plainMessage.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\n", "<br/>")
                + "</div></div>";
        emailService.sendHtmlEmail(toEmail, subject, html);
    }

    private Map<String, Object> mapInterviewSummary(
            Interview iv,
            List<InterviewAssignment> assignments,
            List<InterviewFeedback> submittedFeedbacks,
            List<InterviewDecision> decisions
    ) {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("id", iv.getId());
        row.put("applicationId", iv.getApplication().getId());
        row.put("jobId", iv.getJob().getId());
        row.put("jobTitle", iv.getJob().getTitle());
        row.put("candidateId", iv.getCandidate().getId());
        row.put("candidateName", getCandidateName(iv));
        row.put("candidateEmail", firstNonBlank(iv.getApplication().getApplicantEmail(), iv.getCandidate().getEmail()));
        row.put("candidateAvatar", iv.getCandidate().getAvatarUrl());
        row.put("applicationStatus", iv.getApplication().getStatus());
        row.put("roundNumber", iv.getRoundNumber());
        row.put("interviewDate", iv.getInterviewDate());
        row.put("startTime", iv.getStartTime());
        row.put("endTime", iv.getEndTime());
        row.put("interviewType", iv.getInterviewType());
        row.put("status", iv.getStatus());
        row.put("address", iv.getAddress());
        row.put("branch", iv.getBranch());
        row.put("floor", iv.getFloor());
        row.put("room", iv.getRoom());
        row.put("contactPerson", iv.getContactPerson());
        row.put("contactPhone", iv.getContactPhone());
        row.put("googleMapsUrl", iv.getGoogleMapsUrl());
        row.put("meetingPlatform", iv.getMeetingPlatform());
        row.put("meetingLink", iv.getMeetingLink());
        row.put("notes", iv.getNotes());
        row.put("assignments", assignments.stream().map(this::mapAssignment).toList());
        row.put("submittedFeedbackCount", submittedFeedbacks.size());
        row.put("submittedFeedbacks", submittedFeedbacks.stream().map(this::mapFeedback).toList());
        row.put("latestDecision", decisions.isEmpty() ? null : mapDecision(decisions.get(0)));
        row.put("createdAt", iv.getCreatedAt());
        return row;
    }

    private Map<String, Object> mapInterviewDetailForEmployer(
            Interview iv,
            List<InterviewAssignment> assignments,
            List<InterviewFeedback> submittedFeedbacks,
            List<InterviewDecision> decisions,
            List<InterviewAuditLog> logs
    ) {
        Map<String, Object> detail = mapInterviewSummary(iv, assignments, submittedFeedbacks, decisions);
        detail.put("companyName", iv.getCompany().getName());
        detail.put("cancelReason", iv.getCancelReason());
        detail.put("candidatePhone", firstNonBlank(iv.getApplication().getApplicantPhone(), iv.getCandidate().getPhone()));
        detail.put("cvFileName", iv.getApplication().getCvFileName());
        detail.put("cvApiUrl", "/api/applications/" + iv.getApplication().getId() + "/cv");
        detail.put("hasCv", (iv.getApplication().getCvData() != null && iv.getApplication().getCvData().length > 0)
                || (iv.getApplication().getCvUrl() != null && !iv.getApplication().getCvUrl().isBlank()));
        detail.put("decisions", decisions.stream().map(this::mapDecision).toList());
        detail.put("auditLogs", logs.stream().map(this::mapAuditLog).toList());
        return detail;
    }

    private Map<String, Object> mapAssignment(InterviewAssignment a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", a.getId());
        m.put("interviewerId", a.getInterviewer().getId());
        m.put("interviewerName", firstNonBlank(a.getInterviewer().getFullName(), a.getInterviewer().getDisplayName(), a.getInterviewer().getUsername()));
        m.put("interviewerEmail", a.getInterviewer().getEmail());
        m.put("assignmentStatus", a.getAssignmentStatus());
        m.put("declineReason", a.getDeclineReason());
        m.put("assignedAt", a.getAssignedAt());
        m.put("responseAt", a.getResponseAt());
        return m;
    }

    private Map<String, Object> mapFeedback(InterviewFeedback fb) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", fb.getId());
        m.put("interviewId", fb.getInterview().getId());
        m.put("interviewerId", fb.getInterviewer().getId());
        m.put("interviewerName", firstNonBlank(fb.getInterviewer().getFullName(), fb.getInterviewer().getDisplayName(), fb.getInterviewer().getUsername()));
        m.put("interviewerEmail", fb.getInterviewer().getEmail());
        m.put("technicalScore", fb.getTechnicalScore());
        m.put("communicationScore", fb.getCommunicationScore());
        m.put("experienceScore", fb.getExperienceScore());
        m.put("fitScore", fb.getFitScore());
        m.put("overallScore", fb.getOverallScore());
        m.put("strengths", fb.getStrengths());
        m.put("weaknesses", fb.getWeaknesses());
        m.put("comments", fb.getComments());
        m.put("recommendation", fb.getRecommendation());
        m.put("additionalNotes", fb.getAdditionalNotes());
        m.put("status", fb.getStatus());
        m.put("submittedAt", fb.getSubmittedAt());
        m.put("updatedAt", fb.getUpdatedAt());
        m.put("editHistory", parseJsonList(fb.getEditHistoryJson()));
        return m;
    }

    private Map<String, Object> mapDecision(InterviewDecision d) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", d.getId());
        m.put("decision", d.getDecision());
        m.put("reason", d.getReason());
        m.put("decidedById", d.getDecidedBy() != null ? d.getDecidedBy().getId() : null);
        m.put("decidedByName", d.getDecidedBy() != null ? firstNonBlank(d.getDecidedBy().getDisplayName(), d.getDecidedBy().getFullName(), d.getDecidedBy().getUsername()) : null);
        m.put("decidedAt", d.getDecidedAt());
        return m;
    }

    private Map<String, Object> mapAuditLog(InterviewAuditLog l) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", l.getId());
        m.put("action", l.getAction());
        m.put("actorName", l.getActorName());
        m.put("oldValue", l.getOldValue());
        m.put("newValue", l.getNewValue());
        m.put("createdAt", l.getCreatedAt());
        return m;
    }

    private String getCandidateName(Interview iv) {
        return firstNonBlank(
                iv.getApplication() != null ? iv.getApplication().getApplicantName() : null,
                iv.getCandidate() != null ? iv.getCandidate().getFullName() : null,
                iv.getCandidate() != null ? iv.getCandidate().getUsername() : "Ứng viên"
        );
    }

    private String buildOnsiteAddressText(Interview iv) {
        List<String> parts = new ArrayList<>();
        if (iv.getAddress() != null && !iv.getAddress().isBlank()) parts.add(iv.getAddress());
        if (iv.getBranch() != null && !iv.getBranch().isBlank()) parts.add("Chi nhánh: " + iv.getBranch());
        if (iv.getFloor() != null && !iv.getFloor().isBlank()) parts.add("Tầng: " + iv.getFloor());
        if (iv.getRoom() != null && !iv.getRoom().isBlank()) parts.add("Phòng: " + iv.getRoom());
        return String.join(", ", parts);
    }

    private String buildLocationSummary(Interview iv) {
        if ("ONLINE".equals(iv.getInterviewType())) {
            return "Hình thức: Trực tuyến (" + firstNonBlank(iv.getMeetingPlatform(), "Online") + ") - Link: " + iv.getMeetingLink();
        }
        return "Hình thức: Trực tiếp tại " + buildOnsiteAddressText(iv);
    }

    private String normalizeInterviewType(String raw) {
        String s = raw != null ? raw.trim().toUpperCase() : "";
        if ("OFFLINE".equals(s)) s = "ONSITE";
        if (!"ONSITE".equals(s) && !"ONLINE".equals(s)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Hình thức phỏng vấn phải là ONSITE hoặc ONLINE");
        }
        return s;
    }

    private LocalDate parseDate(String s) {
        if (s == null || s.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng chọn ngày phỏng vấn");
        }
        try {
            return LocalDate.parse(s.trim());
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Định dạng ngày không hợp lệ (YYYY-MM-DD)");
        }
    }

    private LocalTime parseTime(String s, String label) {
        if (s == null || s.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập " + label);
        }
        try {
            String trimmed = s.trim();
            if (trimmed.length() == 5) return LocalTime.parse(trimmed, TIME_FMT);
            return LocalTime.parse(trimmed);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Định dạng " + label + " không hợp lệ (HH:mm)");
        }
    }

    private Integer parseScore(Object raw, String label, boolean required) {
        if (raw == null || String.valueOf(raw).isBlank()) {
            if (required) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng chấm " + label + " (thang điểm 1 - 5)");
            }
            return null;
        }
        Integer val = parseInt(raw);
        if (val == null || val < 1 || val > 5) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + " phải nằm trong thang điểm từ 1 đến 5");
        }
        return val;
    }

    private List<Long> parseLongList(Object raw) {
        if (raw == null) return List.of();
        List<Long> ids = new ArrayList<>();
        if (raw instanceof Collection<?> col) {
            for (Object item : col) {
                Long id = parseLong(item);
                if (id != null) ids.add(id);
            }
        }
        return ids;
    }

    private Long parseLong(Object raw) {
        if (raw == null) return null;
        if (raw instanceof Number n) return n.longValue();
        try {
            String s = String.valueOf(raw).trim();
            return s.isEmpty() ? null : Long.parseLong(s);
        } catch (Exception e) {
            return null;
        }
    }

    private Integer parseInt(Object raw) {
        if (raw == null) return null;
        if (raw instanceof Number n) return n.intValue();
        try {
            String s = String.valueOf(raw).trim();
            return s.isEmpty() ? null : Integer.parseInt(s);
        } catch (Exception e) {
            return null;
        }
    }

    private String asString(Object raw) {
        return raw == null ? null : String.valueOf(raw);
    }

    private String trimOrNull(String s) {
        if (s == null) return null;
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }

    private String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) return v.trim();
        }
        return "";
    }

    private List<Map<String, Object>> parseJsonList(String json) {
        if (json == null || json.isBlank()) return new ArrayList<>();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return new ArrayList<>();
        }
    }

    private String writeJsonSafe(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception e) {
            return "[]";
        }
    }
}
