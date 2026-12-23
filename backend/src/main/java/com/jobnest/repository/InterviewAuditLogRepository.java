package com.jobnest.repository;

import com.jobnest.entity.InterviewAuditLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface InterviewAuditLogRepository extends JpaRepository<InterviewAuditLog, Long> {
    List<InterviewAuditLog> findByInterviewIdOrderByCreatedAtDesc(Long interviewId);
}
