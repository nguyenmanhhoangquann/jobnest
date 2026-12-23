package com.jobnest.repository;

import com.jobnest.entity.Notification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface NotificationRepository extends JpaRepository<Notification, Long> {
    List<Notification> findByUserIdOrderByCreatedAtDesc(Long userId);
    boolean existsByUserIdAndContentAndCreatedAtAfter(Long userId, String content, LocalDateTime after);
    void deleteByUserId(Long userId);
}
