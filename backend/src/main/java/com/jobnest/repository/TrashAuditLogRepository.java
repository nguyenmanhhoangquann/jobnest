package com.jobnest.repository;

import com.jobnest.entity.TrashAuditLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TrashAuditLogRepository extends JpaRepository<TrashAuditLog, Long> {
    List<TrashAuditLog> findTop200ByOrderByCreatedAtDesc();
    List<TrashAuditLog> findTop200ByCompanyIdOrderByCreatedAtDesc(Long companyId);
    List<TrashAuditLog> findByEntityTypeAndEntityIdOrderByCreatedAtDesc(String entityType, Long entityId);
}
