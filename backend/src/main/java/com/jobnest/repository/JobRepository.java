package com.jobnest.repository;

import com.jobnest.entity.Job;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface JobRepository extends JpaRepository<Job, Long>, JpaSpecificationExecutor<Job> {

    @Query(value = "SELECT j.* FROM jobs j LEFT JOIN companies c ON j.company_id = c.id WHERE (j.status IS NULL OR UPPER(j.status) = 'ACTIVE') AND (c.status IS NULL OR UPPER(c.status) <> 'SUSPENDED') AND (j.deadline IS NULL OR j.deadline NOT LIKE '____-__-__%' OR SUBSTRING(j.deadline, 1, 10) >= DATE_FORMAT(CURRENT_DATE, '%Y-%m-%d')) ORDER BY RAND() LIMIT :limit", nativeQuery = true)
    List<Job> findRandomJobs(@Param("limit") int limit);

    @Query(value = "SELECT j.* FROM jobs j LEFT JOIN companies c ON j.company_id = c.id WHERE (j.status IS NULL OR UPPER(j.status) = 'ACTIVE') AND (c.status IS NULL OR UPPER(c.status) <> 'SUSPENDED') AND (j.deadline IS NULL OR j.deadline NOT LIKE '____-__-__%' OR SUBSTRING(j.deadline, 1, 10) >= DATE_FORMAT(CURRENT_DATE, '%Y-%m-%d')) AND (:type IS NULL OR j.job_type = :type) AND (:area IS NULL OR j.area = :area OR j.region = :area OR j.location LIKE CONCAT('%', :area, '%')) ORDER BY RAND() LIMIT :limit", nativeQuery = true)
    List<Job> findRandomJobsFilter(@Param("type") String type, @Param("area") String area, @Param("limit") int limit);

    List<Job> findByEmployerId(Long employerId);

    List<Job> findByCompanyId(Long companyId);

    long countByCategoryId(Long categoryId);

    interface ActiveJobSummaryProjection {
        Long getId();
        Long getCompanyId();
        String getTitle();
        String getSalaryText();
        String getLocation();
        String getJobType();
        String getExperience();
        String getDeadline();
        String getCategoryName();
    }

    @Query("""
        SELECT j.id AS id,
               j.company.id AS companyId,
               j.title AS title,
               j.salaryText AS salaryText,
               j.location AS location,
               j.jobType AS jobType,
               j.experience AS experience,
               j.deadline AS deadline,
               cat.name AS categoryName
        FROM Job j
        LEFT JOIN j.category cat
        WHERE (j.status IS NULL OR UPPER(j.status) = 'ACTIVE')
          AND j.company IS NOT NULL
          AND (j.company.status IS NULL OR UPPER(j.company.status) <> 'SUSPENDED')
        """)
    List<ActiveJobSummaryProjection> findActiveJobSummaries();
}
