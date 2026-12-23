package com.jobnest.controller;

import com.jobnest.entity.User;
import com.jobnest.service.InterviewManagementService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/interviewer")
@RequiredArgsConstructor
public class InterviewerController {

    private final InterviewManagementService interviewService;

    @GetMapping("/dashboard")
    public ResponseEntity<Map<String, Object>> getDashboard(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String keyword,
            @AuthenticationPrincipal User interviewer
    ) {
        return ResponseEntity.ok(interviewService.getInterviewerDashboard(interviewer, status, keyword));
    }

    @GetMapping("/interviews/{id}")
    public ResponseEntity<Map<String, Object>> getInterviewDetail(
            @PathVariable Long id,
            @AuthenticationPrincipal User interviewer
    ) {
        return ResponseEntity.ok(interviewService.getInterviewerInterviewDetail(interviewer, id));
    }

    @PatchMapping("/interviews/{id}/respond")
    public ResponseEntity<Map<String, Object>> respondToAssignment(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal User interviewer
    ) {
        return ResponseEntity.ok(interviewService.respondToAssignment(
                interviewer,
                id,
                body != null ? body.get("status") : null,
                body != null ? body.get("declineReason") : null
        ));
    }

    @PostMapping("/interviews/{id}/feedback")
    public ResponseEntity<Map<String, Object>> submitFeedback(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal User interviewer
    ) {
        return ResponseEntity.ok(interviewService.submitOrSaveFeedback(interviewer, id, body));
    }
}
