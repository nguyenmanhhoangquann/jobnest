package com.jobnest.service;

import com.jobnest.entity.Report;
import com.jobnest.entity.User;
import com.jobnest.repository.ReportRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ReportService {

    private final ReportRepository reportRepository;

    public List<Report> getReports() {
        return reportRepository.findAllByOrderByIdDesc().stream()
                .filter(r -> !Boolean.TRUE.equals(r.getIsDeleted()))
                .toList();
    }

    @Transactional
    public Report createReport(Report input, User currentUser) {
        if (input == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dữ liệu báo cáo không hợp lệ");
        }
        String targetType = (input.getTargetType() != null && !input.getTargetType().isBlank())
                ? input.getTargetType().trim().toUpperCase()
                : "JOB";
        String reporterName = (currentUser != null && currentUser.getFullName() != null && !currentUser.getFullName().isBlank())
                ? currentUser.getFullName()
                : input.getReporterName();
        String reporterUsername = (currentUser != null && currentUser.getUsername() != null)
                ? currentUser.getUsername()
                : input.getReporterUsername();

        // Chống Mass-Assignment: luôn ép id=null, status=PENDING, adminNote=null
        Report sanitized = Report.builder()
                .id(null)
                .targetType(targetType)
                .targetId(input.getTargetId())
                .targetTitle(input.getTargetTitle())
                .companyName(input.getCompanyName())
                .reporterName(reporterName)
                .reporterUsername(reporterUsername)
                .reasonId(input.getReasonId())
                .reasonLabel(input.getReasonLabel())
                .description(input.getDescription())
                .createdAt(java.time.LocalDateTime.now(ZoneId.of("Asia/Ho_Chi_Minh")).format(DateTimeFormatter.ofPattern("HH:mm · dd/MM/yyyy")))
                .status("PENDING")
                .adminNote(null)
                .build();
        return reportRepository.save(sanitized);
    }

    @Transactional
    public Report updateStatus(Long id, String status, String adminNote) {
        Report report = reportRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy báo cáo"));

        if (status != null && !status.isBlank()) {
            report.setStatus(status);
        }
        if (adminNote != null) {
            report.setAdminNote(adminNote);
        }
        return reportRepository.save(report);
    }
}
