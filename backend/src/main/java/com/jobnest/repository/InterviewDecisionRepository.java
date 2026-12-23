package com.jobnest.repository;

import com.jobnest.entity.InterviewDecision;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface InterviewDecisionRepository extends JpaRepository<InterviewDecision, Long> {
    List<InterviewDecision> findByInterviewIdOrderByDecidedAtDesc(Long interviewId);
}
