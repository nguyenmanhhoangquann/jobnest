package com.jobnest.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "companies")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Company {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(columnDefinition = "LONGTEXT")
    private String logoUrl;

    @Column(length = 200)
    private String location;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(length = 255)
    private String website;

    @Column(name = "cover_url", columnDefinition = "LONGTEXT")
    private String coverUrl;

    @Column(length = 255)
    private String industry;

    @Column(length = 100)
    private String size;

    @Column(columnDefinition = "TEXT")
    private String headline;

    @Column(columnDefinition = "TEXT")
    private String subHeadline;

    @Column(columnDefinition = "TEXT")
    private String workModel;

    @Column(columnDefinition = "TEXT")
    private String techStack;

    @Column(columnDefinition = "TEXT")
    private String skills;

    @Column(columnDefinition = "LONGTEXT")
    private String photos;

    private Boolean verified;

    @Column(length = 30)
    private String status;

    // Soft Delete / Trash metadata
    @Column(name = "is_deleted")
    private Boolean isDeleted;
    private java.time.LocalDateTime deletedAt;
    private Long deletedById;
    @Column(length = 150)
    private String deletedByName;
    @Column(columnDefinition = "TEXT")
    private String deletedReason;
    private java.time.LocalDateTime scheduledPurgeAt;
    @Column(length = 30)
    private String previousStatus;
}
