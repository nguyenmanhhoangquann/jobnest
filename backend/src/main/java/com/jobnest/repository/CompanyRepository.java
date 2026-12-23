package com.jobnest.repository;

import com.jobnest.entity.Company;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CompanyRepository extends JpaRepository<Company, Long> {
    Optional<Company> findByName(String name);
    Optional<Company> findByNameIgnoreCase(String name);

    interface CompanySummaryProjection {
        Long getId();
        String getName();
        String getLocation();
        String getDescription();
        String getWebsite();
        String getIndustry();
        String getSize();
        String getHeadline();
        String getSubHeadline();
        String getWorkModel();
        String getTechStack();
        String getSkills();
        Boolean getVerified();
        String getStatus();
        String getLogoUrl();
        String getCoverUrl();
    }

    @Query("""
        SELECT c.id AS id,
               c.name AS name,
               c.location AS location,
               c.description AS description,
               c.website AS website,
               c.industry AS industry,
               c.size AS size,
               c.headline AS headline,
               c.subHeadline AS subHeadline,
               c.workModel AS workModel,
               c.techStack AS techStack,
               c.skills AS skills,
               c.verified AS verified,
               c.status AS status,
               CASE WHEN c.logoUrl LIKE 'data:image/%'
                    THEN CONCAT('/api/companies/', c.id, '/logo?v=', LENGTH(c.logoUrl))
                    ELSE c.logoUrl END AS logoUrl,
               CASE WHEN c.coverUrl LIKE 'data:image/%'
                    THEN CONCAT('/api/companies/', c.id, '/cover?v=', LENGTH(c.coverUrl))
                    ELSE c.coverUrl END AS coverUrl
        FROM Company c
        WHERE c.isDeleted IS NULL OR c.isDeleted = false
        """)
    List<CompanySummaryProjection> findAllSummaries();

    @Query("SELECT c.logoUrl FROM Company c WHERE c.id = :id")
    Optional<String> findLogoUrlById(@Param("id") Long id);

    @Query("SELECT c.coverUrl FROM Company c WHERE c.id = :id")
    Optional<String> findCoverUrlById(@Param("id") Long id);
}
