package com.jobnest.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.time.ZoneId;

@Entity
@Table(
        name = "trash_audit_logs",
        indexes = {
                @Index(name = "idx_trash_audit_entity", columnList = "entity_type, entity_id"),
                @Index(name = "idx_trash_audit_company", columnList = "company_id, created_at")
        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TrashAuditLog {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "entity_type", nullable = false, length = 40)
    private String entityType; // JOB, APPLICATION, RESUME, COMPANY, USER, REPORT, INTERVIEW, INTERVIEWER

    @Column(name = "entity_id", nullable = false)
    private Long entityId;

    @Column(name = "entity_title", length = 300)
    private String entityTitle;

    @Column(name = "company_id")
    private Long companyId;

    @Column(name = "action", nullable = false, length = 40)
    private String action; // SOFT_DELETE, RESTORE, PERMANENT_DELETE, AUTO_PURGE, CANCEL_INTERVIEW, DEACTIVATE_INTERVIEWER

    @Column(name = "actor_id")
    private Long actorId;

    @Column(name = "actor_name", length = 150)
    private String actorName;

    @Column(name = "actor_role", length = 30)
    private String actorRole;

    @Column(columnDefinition = "TEXT")
    private String reason;

    @Column(columnDefinition = "TEXT")
    private String details;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now(VN_ZONE);
        }
    }
}
