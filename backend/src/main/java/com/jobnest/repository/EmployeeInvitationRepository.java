package com.jobnest.repository;

import com.jobnest.entity.EmployeeInvitation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface EmployeeInvitationRepository extends JpaRepository<EmployeeInvitation, Long> {
    Optional<EmployeeInvitation> findByInvitationTokenHash(String invitationTokenHash);
    List<EmployeeInvitation> findByCompanyIdOrderByCreatedAtDesc(Long companyId);
    Optional<EmployeeInvitation> findFirstByCompanyIdAndEmailIgnoreCaseAndStatusOrderByCreatedAtDesc(
            Long companyId, String email, String status
    );
    boolean existsByCompanyIdAndEmailIgnoreCaseAndStatus(Long companyId, String email, String status);
}
