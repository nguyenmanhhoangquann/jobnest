package com.jobnest.controller;

import com.jobnest.entity.User;
import com.jobnest.service.EmployeeManagementService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/invitations")
@RequiredArgsConstructor
public class InvitationController {

    private final EmployeeManagementService employeeManagementService;

    @GetMapping("/verify")
    public ResponseEntity<Map<String, Object>> verifyInvitation(@RequestParam String token) {
        return ResponseEntity.ok(employeeManagementService.verifyInvitation(token));
    }

    @PostMapping("/accept")
    public ResponseEntity<Map<String, Object>> acceptInvitation(
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal User authenticatedUser
    ) {
        return ResponseEntity.ok(employeeManagementService.acceptInvitation(
                body != null ? body.get("token") : null,
                body != null ? body.get("fullName") : null,
                body != null ? body.get("phone") : null,
                body != null ? body.get("password") : null,
                authenticatedUser
        ));
    }

    @PostMapping("/decline")
    public ResponseEntity<Map<String, Object>> declineInvitation(@RequestBody Map<String, String> body) {
        return ResponseEntity.ok(employeeManagementService.declineInvitation(
                body != null ? body.get("token") : null,
                body != null ? body.get("reason") : null
        ));
    }
}
