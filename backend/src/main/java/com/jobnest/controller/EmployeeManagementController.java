package com.jobnest.controller;

import com.jobnest.entity.User;
import com.jobnest.service.EmployeeManagementService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/employer/employees")
@RequiredArgsConstructor
public class EmployeeManagementController {

    private final EmployeeManagementService employeeManagementService;

    @GetMapping
    public ResponseEntity<Map<String, Object>> getCompanyEmployees(
            @RequestParam(required = false) String keyword,
            @AuthenticationPrincipal User employer
    ) {
        return ResponseEntity.ok(employeeManagementService.getCompanyEmployees(employer, keyword));
    }

    @PostMapping("/create-account")
    public ResponseEntity<Map<String, Object>> createInterviewerAccount(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal User employer
    ) {
        List<Long> interviewIds = new java.util.ArrayList<>();
        if (body != null && body.get("interviewIds") instanceof java.util.Collection<?> col) {
            for (Object o : col) {
                if (o instanceof Number n) {
                    interviewIds.add(n.longValue());
                } else if (o != null) {
                    try { interviewIds.add(Long.parseLong(String.valueOf(o).trim())); } catch (Exception ignored) {}
                }
            }
        }
        String emailOrPrefix = body != null && body.get("emailPrefix") != null && !String.valueOf(body.get("emailPrefix")).isBlank()
                ? String.valueOf(body.get("emailPrefix"))
                : (body != null && body.get("email") != null ? String.valueOf(body.get("email")) : null);
        Map<String, Object> result = employeeManagementService.createInterviewerAccount(
                employer,
                body != null && body.get("fullName") != null ? String.valueOf(body.get("fullName")) : null,
                emailOrPrefix,
                body != null && body.get("phone") != null ? String.valueOf(body.get("phone")) : null,
                body != null && body.get("password") != null ? String.valueOf(body.get("password")) : null,
                interviewIds,
                false
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }

    @PostMapping("/invite")
    public ResponseEntity<Map<String, Object>> inviteEmployee(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal User employer,
            HttpServletRequest request
    ) {
        String origin = resolveFrontendOrigin(request, body != null && body.get("frontendOrigin") != null ? String.valueOf(body.get("frontendOrigin")) : null);
        List<Long> interviewIds = new java.util.ArrayList<>();
        if (body != null && body.get("interviewIds") instanceof java.util.Collection<?> col) {
            for (Object o : col) {
                if (o instanceof Number n) {
                    interviewIds.add(n.longValue());
                } else if (o != null) {
                    try { interviewIds.add(Long.parseLong(String.valueOf(o).trim())); } catch (Exception ignored) {}
                }
            }
        }
        Map<String, Object> result = employeeManagementService.inviteEmployee(
                employer,
                body != null && body.get("fullName") != null ? String.valueOf(body.get("fullName")) : null,
                body != null && body.get("email") != null ? String.valueOf(body.get("email")) : null,
                body != null && body.get("role") != null ? String.valueOf(body.get("role")) : "INTERVIEWER",
                body != null && body.get("message") != null ? String.valueOf(body.get("message")) : null,
                origin,
                interviewIds,
                false
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }

    @PostMapping("/{memberId}/assign-interviews")
    public ResponseEntity<Map<String, Object>> assignMemberToInterviews(
            @PathVariable Long memberId,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal User employer
    ) {
        List<Long> interviewIds = new java.util.ArrayList<>();
        if (body != null && body.get("interviewIds") instanceof java.util.Collection<?> col) {
            for (Object o : col) {
                if (o instanceof Number n) {
                    interviewIds.add(n.longValue());
                } else if (o != null) {
                    try { interviewIds.add(Long.parseLong(String.valueOf(o).trim())); } catch (Exception ignored) {}
                }
            }
        }
        return ResponseEntity.ok(employeeManagementService.assignMemberToInterviews(employer, memberId, interviewIds));
    }

    @PostMapping("/invitations/{id}/resend")
    public ResponseEntity<Map<String, Object>> resendInvitation(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal User employer,
            HttpServletRequest request
    ) {
        String origin = resolveFrontendOrigin(request, body != null ? body.get("frontendOrigin") : null);
        return ResponseEntity.ok(employeeManagementService.resendInvitation(employer, id, origin));
    }

    @PatchMapping("/invitations/{id}/revoke")
    public ResponseEntity<Map<String, Object>> revokeInvitation(
            @PathVariable Long id,
            @AuthenticationPrincipal User employer
    ) {
        return ResponseEntity.ok(employeeManagementService.revokeInvitation(employer, id));
    }

    @PatchMapping("/{memberId}/status")
    public ResponseEntity<Map<String, Object>> updateMemberStatus(
            @PathVariable Long memberId,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal User employer
    ) {
        String status = body != null ? body.get("status") : null;
        return ResponseEntity.ok(employeeManagementService.updateMemberStatus(employer, memberId, status));
    }

    @DeleteMapping("/{memberId}/revoke-role")
    public ResponseEntity<Map<String, Object>> revokeMemberRole(
            @PathVariable Long memberId,
            @AuthenticationPrincipal User employer
    ) {
        return ResponseEntity.ok(employeeManagementService.updateMemberStatus(employer, memberId, "REVOKED"));
    }

    @GetMapping("/{memberId}/assignments")
    public ResponseEntity<List<Map<String, Object>>> getMemberAssignments(
            @PathVariable Long memberId,
            @AuthenticationPrincipal User employer
    ) {
        return ResponseEntity.ok(employeeManagementService.getMemberAssignments(employer, memberId));
    }

    private String resolveFrontendOrigin(HttpServletRequest request, String explicitOrigin) {
        if (explicitOrigin != null && (explicitOrigin.startsWith("http://") || explicitOrigin.startsWith("https://"))) {
            return explicitOrigin;
        }
        String origin = request.getHeader("Origin");
        if (origin != null && (origin.startsWith("http://") || origin.startsWith("https://"))) {
            return origin;
        }
        return "http://localhost:3000";
    }
}
