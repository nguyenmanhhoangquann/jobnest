package com.jobnest.repository;

import com.jobnest.entity.Application;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ApplicationRepository extends JpaRepository<Application, Long>, JpaSpecificationExecutor<Application> {
    Optional<Application> findByCandidateIdAndJobId(Long candidateId, Long jobId);
    boolean existsByCandidateIdAndJobId(Long candidateId, Long jobId);
    boolean existsByCandidateIdAndJob_Employer_Id(Long candidateId, Long employerId);
    boolean existsByCandidateIdAndJob_Company_NameIgnoreCase(Long candidateId, String companyName);
    Page<Application> findByCandidateIdOrderByAppliedAtDesc(Long candidateId, Pageable pageable);
    List<Application> findByJob_Company_IdOrderByAppliedAtDesc(Long companyId);
    List<Application> findByJob_Employer_IdOrderByAppliedAtDesc(Long employerId);
    void deleteByJobId(Long jobId);
    void deleteByCandidateId(Long candidateId);
}
