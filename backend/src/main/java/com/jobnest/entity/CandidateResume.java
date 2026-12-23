package com.jobnest.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "candidate_resumes")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CandidateResume {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(nullable = false, length = 255)
    private String fileName;

    @Column(length = 100)
    private String contentType;

    private Long fileSize;

    @Lob
    @Column(name = "file_data", columnDefinition = "LONGBLOB")
    private byte[] fileData;

    private Boolean isDefault;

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

    @PrePersist
    public void prePersist() {
        LocalDateTime nowVn = LocalDateTime.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh"));
        if (createdAt == null) createdAt = nowVn;
        if (updatedAt == null) updatedAt = nowVn;
        if (isDefault == null) isDefault = false;
        if (isDeleted == null) isDeleted = false;
    }

    @PreUpdate
    public void preUpdate() {
        updatedAt = LocalDateTime.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh"));
    }
}
