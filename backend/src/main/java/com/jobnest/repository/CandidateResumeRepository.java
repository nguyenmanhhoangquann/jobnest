package com.jobnest.repository;

import com.jobnest.entity.CandidateResume;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CandidateResumeRepository extends JpaRepository<CandidateResume, Long> {
    List<CandidateResume> findByUserIdOrderByIsDefaultDescUpdatedAtDesc(Long userId);
    void deleteByUserId(Long userId);
}
