package com.jobnest.repository;

import com.jobnest.entity.Interview;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@Repository
public interface InterviewRepository extends JpaRepository<Interview, Long> {
    List<Interview> findByCompanyIdOrderByInterviewDateDescStartTimeDesc(Long companyId);
    List<Interview> findByApplicationIdOrderByCreatedAtDesc(Long applicationId);
    List<Interview> findByCandidateIdOrderByInterviewDateDescStartTimeDesc(Long candidateId);

    @Query("""
        SELECT i FROM Interview i
        WHERE i.candidate.id = :candidateId
          AND i.interviewDate = :date
          AND i.status NOT IN ('CANCELLED', 'NO_SHOW', 'DECLINED')
          AND (:excludeId IS NULL OR i.id <> :excludeId)
          AND i.startTime < :endTime
          AND i.endTime > :startTime
        """)
    List<Interview> findConflictingCandidateInterviews(
            @Param("candidateId") Long candidateId,
            @Param("date") LocalDate date,
            @Param("startTime") LocalTime startTime,
            @Param("endTime") LocalTime endTime,
            @Param("excludeId") Long excludeId
    );
}
