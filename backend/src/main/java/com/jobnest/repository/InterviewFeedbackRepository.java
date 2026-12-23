package com.jobnest.repository;

import com.jobnest.entity.InterviewFeedback;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface InterviewFeedbackRepository extends JpaRepository<InterviewFeedback, Long> {
    List<InterviewFeedback> findByInterviewIdOrderBySubmittedAtDesc(Long interviewId);
    List<InterviewFeedback> findByInterviewIdAndStatusOrderBySubmittedAtDesc(Long interviewId, String status);
    Optional<InterviewFeedback> findByInterviewIdAndInterviewerId(Long interviewId, Long interviewerId);
    List<InterviewFeedback> findByInterview_Company_IdAndStatus(Long companyId, String status);
}
