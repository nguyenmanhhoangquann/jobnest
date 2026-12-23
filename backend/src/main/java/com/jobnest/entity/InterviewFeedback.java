package com.jobnest.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.time.ZoneId;

@Entity
@Table(
        name = "interview_feedback",
        uniqueConstraints = @UniqueConstraint(name = "uk_feedback_interview_interviewer", columnNames = {"interview_id", "interviewer_id"})
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InterviewFeedback {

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

    private Integer technicalScore;      // 1-5
    private Integer communicationScore;  // 1-5
    private Integer experienceScore;     // 1-5
    private Integer fitScore;            // 1-5
    private Integer overallScore;        // 1-5

    @Column(columnDefinition = "TEXT")
    private String strengths;

    @Column(columnDefinition = "TEXT")
    private String weaknesses;

    @Column(columnDefinition = "TEXT")
    private String comments;

    @Column(length = 20)
    private String recommendation; // PASS, FAIL, CONSIDER

    @Column(columnDefinition = "TEXT")
    private String additionalNotes;

    @Column(nullable = false, length = 20)
    private String status; // DRAFT, SUBMITTED

    private LocalDateTime submittedAt;

    private LocalDateTime updatedAt;

    @Column(columnDefinition = "TEXT")
    private String editHistoryJson;

    @PrePersist
    public void prePersist() {
        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        if (status == null || status.isBlank()) status = "DRAFT";
        if (updatedAt == null) updatedAt = now;
    }

    @PreUpdate
    public void preUpdate() {
        updatedAt = LocalDateTime.now(VN_ZONE);
    }
}
