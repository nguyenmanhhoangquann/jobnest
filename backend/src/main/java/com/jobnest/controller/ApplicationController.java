package com.jobnest.controller;

import com.jobnest.dto.ApplicationResponse;
import com.jobnest.entity.Application;
import com.jobnest.entity.User;
import com.jobnest.repository.ApplicationRepository;
import com.jobnest.service.ApplicationService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Map;

@RestController
@RequestMapping("/api/applications")
@RequiredArgsConstructor
public class ApplicationController {

    private final ApplicationService applicationService;
    private final ApplicationRepository applicationRepository;

    @Value("${app.upload-dir:./uploads}")
    private String uploadDir;

    @PostMapping(consumes = {"multipart/form-data"})
    public ResponseEntity<Map<String, Object>> applyJob(
            @RequestParam("jobId") Long jobId,
            @RequestParam(value = "fullName", required = false) String fullName,
            @RequestParam(value = "email", required = false) String email,
            @RequestParam(value = "phone", required = false) String phone,
            @RequestParam(value = "coverLetter", required = false) String coverLetter,
            @RequestParam(value = "cvFile", required = false) MultipartFile cvFile,
            @RequestParam(value = "cv", required = false) MultipartFile cvFallback,
            @AuthenticationPrincipal User candidate
    ) {
        MultipartFile file = (cvFile != null && !cvFile.isEmpty()) ? cvFile : cvFallback;
        ApplicationResponse response = applicationService.applyJob(jobId, fullName, email, phone, coverLetter, file, candidate);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "success", true,
                "application", response
        ));
    }

    @GetMapping("/mine")
    public ResponseEntity<Page<ApplicationResponse>> getMyApplications(
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @AuthenticationPrincipal User candidate
    ) {
        int pageIndex = Math.max(0, page > 0 ? page - 1 : 0);
        Pageable pageable = PageRequest.of(pageIndex, size, Sort.by(Sort.Direction.DESC, "appliedAt"));
        return ResponseEntity.ok(applicationService.getMyApplications(status, pageable, candidate));
    }

    @GetMapping("/received")
    public ResponseEntity<Page<ApplicationResponse>> getReceivedApplications(
            @RequestParam(required = false) Long jobId,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @AuthenticationPrincipal User employer
    ) {
        int pageIndex = Math.max(0, page > 0 ? page - 1 : 0);
        Pageable pageable = PageRequest.of(pageIndex, size, Sort.by(Sort.Direction.DESC, "appliedAt"));
        return ResponseEntity.ok(applicationService.getReceivedApplications(jobId, status, keyword, pageable, employer));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<Map<String, Object>> updateStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal User employer
    ) {
        String status = body.get("status");
        applicationService.updateStatus(id, status, employer);
        return ResponseEntity.ok(Map.of("success", true, "message", "Cập nhật trạng thái thành công"));
    }

    @PatchMapping("/{id}/interview")
    public ResponseEntity<Map<String, Object>> scheduleInterview(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal User employer
    ) {
        var updated = applicationService.scheduleInterview(
                id,
                body.get("interviewDate"),
                body.get("interviewTime"),
                body.get("type"),
                body.get("location"),
                body.get("message"),
                employer
        );
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã lưu lịch phỏng vấn và gửi thư mời tới ứng viên",
                "application", updated
        ));
    }

    @PatchMapping("/{id}/note")
    public ResponseEntity<Map<String, Object>> updateNote(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal User employer
    ) {
        String note = body.get("note");
        applicationService.updateNote(id, note, employer);
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã lưu ghi chú nội bộ thành công"));
    }

    @GetMapping("/{id}/cv")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> getApplicationCv(
            @PathVariable Long id,
            @AuthenticationPrincipal User user
    ) {
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        Application app = applicationRepository.findById(id).orElse(null);
        if (app == null) {
            return ResponseEntity.notFound().build();
        }

        boolean isAdmin = user.getRole() == com.jobnest.entity.Role.ADMIN;
        boolean isCandidateOwner = app.getCandidate() != null && app.getCandidate().getId().equals(user.getId());
        boolean isEmployerOwner = app.getJob() != null && app.getJob().getEmployer() != null
                && app.getJob().getEmployer().getId().equals(user.getId());
        boolean isCompanyMatch = user.getCompanyName() != null && !user.getCompanyName().isBlank()
                && app.getJob() != null && app.getJob().getCompany() != null
                && user.getCompanyName().equalsIgnoreCase(app.getJob().getCompany().getName());

        if (!isAdmin && !isCandidateOwner && !isEmployerOwner && !isCompanyMatch) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }

        byte[] data = app.getCvData();
        String fileName = app.getCvFileName() != null ? app.getCvFileName() : ("cv_" + id + ".pdf");
        String contentType = app.getCvContentType() != null ? app.getCvContentType() : MediaType.APPLICATION_PDF_VALUE;

        if ((data == null || data.length == 0) && app.getCvUrl() != null && app.getCvUrl().startsWith("/files/")) {
            try {
                String diskFileName = app.getCvUrl().substring("/files/".length());
                Path filePath = Paths.get(uploadDir).toAbsolutePath().normalize().resolve(diskFileName).normalize();
                if (Files.exists(filePath)) {
                    data = Files.readAllBytes(filePath);
                    fileName = diskFileName;
                }
            } catch (Exception ignored) {}
        }

        if (data == null || data.length == 0) {
            return ResponseEntity.notFound().build();
        }

        MediaType mediaType = MediaType.APPLICATION_PDF;
        try {
            if (fileName.toLowerCase().endsWith(".pdf")) {
                mediaType = MediaType.APPLICATION_PDF;
            } else if (contentType != null && !contentType.isBlank() && !contentType.equalsIgnoreCase("application/octet-stream")) {
                mediaType = MediaType.parseMediaType(contentType);
            }
        } catch (Exception ignored) {
            mediaType = MediaType.APPLICATION_PDF;
        }

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + fileName.replace("\"", "") + "\"")
                .contentType(mediaType)
                .body(data);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, Object>> deleteApplication(
            @PathVariable Long id,
            @AuthenticationPrincipal User user
    ) {
        applicationService.deleteApplication(id, user);
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã gỡ hồ sơ ứng tuyển thành công"));
    }
}
