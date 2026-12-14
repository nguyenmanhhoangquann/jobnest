package com.jobnest.repository;

import com.jobnest.entity.SavedJob;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface SavedJobRepository extends JpaRepository<SavedJob, Long> {
    Optional<SavedJob> findByUserIdAndJobId(Long userId, Long jobId);
    boolean existsByUserIdAndJobId(Long userId, Long jobId);
    void deleteByUserIdAndJobId(Long userId, Long jobId);
    void deleteByJobId(Long jobId);
    void deleteByUserId(Long userId);
    Page<SavedJob> findByUserIdOrderBySavedAtDesc(Long userId, Pageable pageable);
}
