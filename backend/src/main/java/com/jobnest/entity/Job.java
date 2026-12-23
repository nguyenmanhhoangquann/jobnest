package com.jobnest.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "jobs")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Job {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 250)
    private String title;

    @Column(length = 100)
    private String salaryText;

    private Integer salaryMin;
    private Integer salaryMax;

    @Column(length = 200)
    private String location;

    @Column(length = 100)
    private String area;

    @Column(length = 100)
    private String region;

    @Column(length = 50)
    private String jobType;

    @Column(length = 50)
    private String experience;

    @Column(length = 50)
    private String position;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "category_id")
    private Category category;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "company_id")
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "employer_id")
    private User employer;

    private Boolean isHot;
    private Boolean isUrgent;
    private Boolean isTop;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(columnDefinition = "TEXT")
    private String requirements;

    @Column(columnDefinition = "TEXT")
    private String benefits;

    @Column(length = 150)
    private String department;

    @Column(length = 300)
    private String address;

    @Column(columnDefinition = "TEXT")
    private String skills;

    private Integer quantity;

    @Column(length = 50)
    private String deadline;

    @Column(length = 30)
    private String status;

    @Column(name = "rejection_reason", columnDefinition = "TEXT")
    private String rejectionReason;

    @Column(name = "ai_risk_score")
    private Integer aiRiskScore;

    @Column(name = "ai_risk_level", length = 20)
    private String aiRiskLevel;

    @Column(name = "ai_flags", columnDefinition = "TEXT")
    private String aiFlags;

    @Column(name = "ai_summary", columnDefinition = "TEXT")
    private String aiSummary;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    // Soft Delete / Trash metadata
    @Column(name = "is_deleted")
    private Boolean isDeleted;
    private LocalDateTime deletedAt;
    private Long deletedById;
    @Column(length = 150)
    private String deletedByName;
    @Column(columnDefinition = "TEXT")
    private String deletedReason;
    private LocalDateTime scheduledPurgeAt;
    @Column(length = 30)
    private String previousStatus;

    @PrePersist
    public void prePersist() {
        LocalDateTime nowVn = LocalDateTime.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh"));
        if (createdAt == null) createdAt = nowVn;
        if (updatedAt == null) updatedAt = nowVn;
        if (isHot == null) isHot = false;
        if (isUrgent == null) isUrgent = false;
        if (isTop == null) isTop = false;
        if (isDeleted == null) isDeleted = false;
    }

    @PreUpdate
    public void preUpdate() {
        updatedAt = LocalDateTime.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh"));
    }
}
