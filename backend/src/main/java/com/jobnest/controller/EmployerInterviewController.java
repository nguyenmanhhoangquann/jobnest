package com.jobnest.controller;

import com.jobnest.entity.User;
import com.jobnest.service.InterviewManagementService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Collection;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/employer/interviews")
@RequiredArgsConstructor
public class EmployerInterviewController {

    private final InterviewManagementService interviewService;

    @GetMapping("/form-options")
    public ResponseEntity<Map<String, Object>> getFormOptions(@AuthenticationPrincipal User employer) {
        return ResponseEntity.ok(interviewService.getEmployerFormOptions(employer));
    }

    @PostMapping("/check-conflicts")
    public ResponseEntity<Map<String, Object>> checkConflicts(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal User employer
    ) {
        Long applicationId = body.get("applicationId") instanceof Number n ? n.longValue() : null;
        Long excludeId = body.get("excludeInterviewId") instanceof Number n ? n.longValue() : null;
        List<Long> interviewerIds = body.get("interviewerIds") instanceof Collection<?> c
                ? c.stream().filter(Number.class::isInstance).map(o -> ((Number) o).longValue()).toList()
                : List.of();
        return ResponseEntity.ok(interviewService.checkConflicts(
                employer,
                applicationId,
                body.get("interviewDate") != null ? String.valueOf(body.get("interviewDate")) : null,
                body.get("startTime") != null ? String.valueOf(body.get("startTime")) : null,
                body.get("endTime") != null ? String.valueOf(body.get("endTime")) : null,
                interviewerIds,
                excludeId
        ));
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> getEmployerInterviews(
            @RequestParam(required = false) String fromDate,
            @RequestParam(required = false) String toDate,
            @RequestParam(required = false) Long jobId,
            @RequestParam(required = false) Long interviewerId,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @AuthenticationPrincipal User employer
    ) {
        return ResponseEntity.ok(interviewService.getEmployerInterviews(
                employer, fromDate, toDate, jobId, interviewerId, status, keyword, page, size
        ));
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> createInterview(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal User employer
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(interviewService.createInterview(employer, body));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> getInterviewDetail(
            @PathVariable Long id,
            @AuthenticationPrincipal User employer
    ) {
        return ResponseEntity.ok(interviewService.getEmployerInterviewDetail(employer, id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Map<String, Object>> updateInterview(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal User employer
    ) {
        return ResponseEntity.ok(interviewService.updateInterview(employer, id, body));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<Map<String, Object>> updateStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal User employer
    ) {
        return ResponseEntity.ok(interviewService.updateInterviewStatus(
                employer,
                id,
                body != null ? body.get("status") : null,
                body != null ? body.get("reason") : null
        ));
    }

    @PostMapping("/{id}/request-feedback")
    public ResponseEntity<Map<String, Object>> requestFeedback(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal User employer
    ) {
        return ResponseEntity.ok(interviewService.requestMoreFeedback(
                employer, id, body != null ? body.get("message") : null
        ));
    }

    @PostMapping("/{id}/decision")
    public ResponseEntity<Map<String, Object>> makeDecision(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal User employer
    ) {
        return ResponseEntity.ok(interviewService.makeHiringDecision(
                employer,
                id,
                body != null ? body.get("decision") : null,
                body != null ? body.get("reason") : null
        ));
    }
}
