package com.jobnest.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.time.ZoneId;

@Entity
@Table(name = "interview_decisions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InterviewDecision {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "interview_id", nullable = false)
    private Interview interview;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "decided_by", nullable = false)
    private User decidedBy;

    @Column(nullable = false, length = 40)
    private String decision; // ACCEPTED, REJECTED, NEXT_ROUND, REQUEST_MORE_FEEDBACK, CONSIDER

    @Column(columnDefinition = "TEXT")
    private String reason;

    private LocalDateTime decidedAt;

    @PrePersist
    public void prePersist() {
        if (decidedAt == null) decidedAt = LocalDateTime.now(VN_ZONE);
    }
}
