package com.jobnest.repository;

import com.jobnest.entity.CompanyMember;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CompanyMemberRepository extends JpaRepository<CompanyMember, Long> {
    List<CompanyMember> findByCompanyIdOrderByJoinedAtDesc(Long companyId);
    List<CompanyMember> findByCompanyIdAndRoleAndStatus(Long companyId, String role, String status);
    List<CompanyMember> findByUserId(Long userId);
    List<CompanyMember> findByUserIdAndStatus(Long userId, String status);
    Optional<CompanyMember> findByCompanyIdAndUserId(Long companyId, Long userId);
    boolean existsByUserIdAndRoleAndStatus(Long userId, String role, String status);
    boolean existsByCompanyIdAndUserIdAndRoleAndStatus(Long companyId, Long userId, String role, String status);
    boolean existsByCompanyIdAndUserIdAndStatus(Long companyId, Long userId, String status);
}
