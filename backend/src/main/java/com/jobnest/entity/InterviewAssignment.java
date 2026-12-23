package com.jobnest.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.time.ZoneId;

@Entity
@Table(
        name = "interview_assignments",
        uniqueConstraints = @UniqueConstraint(name = "uk_interview_interviewer", columnNames = {"interview_id", "interviewer_id"})
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InterviewAssignment {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "interview_id", nullable = false)
    private Interview interview;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "interviewer_id", nullable = false)
    private User interviewer;

    @Column(name = "assignment_status", nullable = false, length = 30)
    private String assignmentStatus; // PENDING, CONFIRMED, DECLINED

    @Column(columnDefinition = "TEXT")
    private String declineReason;

    private LocalDateTime assignedAt;

    private LocalDateTime responseAt;

    @PrePersist
    public void prePersist() {
        if (assignmentStatus == null || assignmentStatus.isBlank()) assignmentStatus = "PENDING";
        if (assignedAt == null) assignedAt = LocalDateTime.now(VN_ZONE);
    }
}
