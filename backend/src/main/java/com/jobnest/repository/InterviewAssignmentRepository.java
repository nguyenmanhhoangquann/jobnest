package com.jobnest.repository;

import com.jobnest.entity.InterviewAssignment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface InterviewAssignmentRepository extends JpaRepository<InterviewAssignment, Long> {
    List<InterviewAssignment> findByInterviewIdOrderByAssignedAtAsc(Long interviewId);
    List<InterviewAssignment> findByInterviewerIdOrderByInterview_InterviewDateDescInterview_StartTimeDesc(Long interviewerId);
    Optional<InterviewAssignment> findByInterviewIdAndInterviewerId(Long interviewId, Long interviewerId);
    boolean existsByInterviewIdAndInterviewerId(Long interviewId, Long interviewerId);
    boolean existsByInterview_Application_IdAndInterviewerId(Long applicationId, Long interviewerId);
    long countByInterviewerIdAndInterview_Company_Id(Long interviewerId, Long companyId);
    List<InterviewAssignment> findByInterviewerIdAndInterview_Company_IdOrderByAssignedAtDesc(Long interviewerId, Long companyId);

    @Query("""
        SELECT a FROM InterviewAssignment a
        WHERE a.interviewer.id = :interviewerId
          AND a.assignmentStatus <> 'DECLINED'
          AND a.interview.interviewDate = :date
          AND a.interview.status NOT IN ('CANCELLED', 'NO_SHOW', 'DECLINED')
          AND (:excludeInterviewId IS NULL OR a.interview.id <> :excludeInterviewId)
          AND a.interview.startTime < :endTime
          AND a.interview.endTime > :startTime
        """)
    List<InterviewAssignment> findConflictingInterviewerAssignments(
            @Param("interviewerId") Long interviewerId,
            @Param("date") LocalDate date,
            @Param("startTime") LocalTime startTime,
            @Param("endTime") LocalTime endTime,
            @Param("excludeInterviewId") Long excludeInterviewId
    );
}
