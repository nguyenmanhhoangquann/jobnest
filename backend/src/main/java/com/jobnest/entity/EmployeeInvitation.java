package com.jobnest.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.time.ZoneId;

@Entity
@Table(
        name = "employee_invitations",
        indexes = {
                @Index(name = "idx_emp_inv_company_email", columnList = "company_id, email"),
                @Index(name = "idx_emp_inv_status", columnList = "status")
        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class EmployeeInvitation {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(nullable = false, length = 150)
    private String email;

    @Column(length = 150)
    private String fullName;

    @Column(nullable = false, length = 30)
    private String role; // INTERVIEWER

    @Column(columnDefinition = "TEXT")
    private String message;

    @Column(name = "assigned_interview_ids", length = 1000)
    private String assignedInterviewIds; // Comma-separated IDs of existing interviews selected by Employer

    @Column(name = "invitation_token_hash", nullable = false, unique = true, length = 128)
    private String invitationTokenHash;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "invited_by", nullable = false)
    private User invitedBy;

    @Column(nullable = false, length = 30)
    private String status; // PENDING, ACCEPTED, DECLINED, REVOKED, EXPIRED

    @Column(nullable = false)
    private LocalDateTime expiresAt;

    private LocalDateTime acceptedAt;

    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        if (role == null || role.isBlank()) role = "INTERVIEWER";
        if (status == null || status.isBlank()) status = "PENDING";
        if (createdAt == null) createdAt = now;
        if (expiresAt == null) expiresAt = now.plusDays(7);
    }
}
