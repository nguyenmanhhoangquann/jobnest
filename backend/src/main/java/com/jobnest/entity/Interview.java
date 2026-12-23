package com.jobnest.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;

@Entity
@Table(
        name = "interviews",
        indexes = {
                @Index(name = "idx_interview_company_date", columnList = "company_id, interview_date"),
                @Index(name = "idx_interview_candidate_date", columnList = "candidate_id, interview_date"),
                @Index(name = "idx_interview_application", columnList = "application_id")
        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Interview {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "application_id", nullable = false)
    private Application application;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "job_id", nullable = false)
    private Job job;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "candidate_id", nullable = false)
    private User candidate;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "created_by", nullable = false)
    private User createdBy;

    private Integer roundNumber;

    @Column(name = "interview_date", nullable = false)
    private LocalDate interviewDate;

    @Column(name = "start_time", nullable = false)
    private LocalTime startTime;

    @Column(name = "end_time", nullable = false)
    private LocalTime endTime;

    @Column(name = "interview_type", nullable = false, length = 20)
    private String interviewType; // ONSITE, ONLINE

    @Column(nullable = false, length = 30)
    private String status; // PENDING, CONFIRMED, DECLINED, IN_PROGRESS, COMPLETED, CANCELLED, RESCHEDULED, NO_SHOW

    // Thông tin phỏng vấn trực tiếp (ONSITE)
    @Column(length = 500)
    private String address;

    @Column(length = 200)
    private String branch;

    @Column(length = 80)
    private String floor;

    @Column(length = 120)
    private String room;

    @Column(length = 150)
    private String contactPerson;

    @Column(length = 30)
    private String contactPhone;

    @Column(length = 600)
    private String googleMapsUrl;

    // Thông tin phỏng vấn trực tuyến (ONLINE)
    @Column(length = 50)
    private String meetingPlatform; // GOOGLE_MEET, ZOOM, TEAMS, OTHER

    @Column(length = 600)
    private String meetingLink;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(columnDefinition = "TEXT")
    private String cancelReason;

    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;

    @PrePersist
    public void prePersist() {
        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        if (roundNumber == null || roundNumber < 1) roundNumber = 1;
        if (status == null || status.isBlank()) status = "PENDING";
        if (createdAt == null) createdAt = now;
        if (updatedAt == null) updatedAt = now;
    }

    @PreUpdate
    public void preUpdate() {
        updatedAt = LocalDateTime.now(VN_ZONE);
    }
}
