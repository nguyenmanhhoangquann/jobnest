package com.jobnest.controller;

import com.jobnest.entity.CandidateResume;
import com.jobnest.entity.Role;
import com.jobnest.entity.User;
import com.jobnest.repository.CandidateResumeRepository;
import com.jobnest.service.TrashService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/resumes")
@RequiredArgsConstructor
public class CandidateResumeController {

    private static final long MAX_CV_BYTES = 5L * 1024 * 1024; // 5MB
    private final CandidateResumeRepository resumeRepository;
    private final TrashService trashService;

    private Map<String, Object> toDto(CandidateResume r) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", r.getId());
        dto.put("name", r.getName());
        dto.put("fileName", r.getFileName());
        dto.put("contentType", r.getContentType());
        dto.put("fileSize", r.getFileSize());
        dto.put("size", formatSize(r.getFileSize()));
        dto.put("fileUrl", "/api/resumes/" + r.getId() + "/file");
        dto.put("isDefault", Boolean.TRUE.equals(r.getIsDefault()));
        dto.put("createdAt", r.getCreatedAt());
        dto.put("updatedAt", r.getUpdatedAt());
        return dto;
    }

    private String formatSize(Long bytes) {
        if (bytes == null || bytes <= 0) return "0 KB";
        if (bytes < 1024 * 1024) {
            return Math.max(1, bytes / 1024) + " KB";
        }
        return String.format(Locale.US, "%.2f MB", bytes / (1024.0 * 1024.0));
    }

    @GetMapping
    public ResponseEntity<List<Map<String, Object>>> listMyResumes(@AuthenticationPrincipal User user) {
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        }
        List<Map<String, Object>> result = resumeRepository
                .findByUserIdOrderByIsDefaultDescUpdatedAtDesc(user.getId())
                .stream()
                .filter(r -> !Boolean.TRUE.equals(r.getIsDeleted()))
                .map(this::toDto)
                .collect(Collectors.toList());
        return ResponseEntity.ok(result);
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Transactional
    public ResponseEntity<Map<String, Object>> uploadResume(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "name", required = false) String name,
            @AuthenticationPrincipal User user
    ) {
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        }
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng chọn tệp CV hợp lệ");
        }
        String origName = file.getOriginalFilename() != null ? file.getOriginalFilename().trim() : "resume.pdf";
        String lower = origName.toLowerCase(Locale.ROOT);
        if (!lower.endsWith(".pdf") && !lower.endsWith(".doc") && !lower.endsWith(".docx")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ chấp nhận tệp định dạng PDF, DOC hoặc DOCX");
        }
        if (file.getSize() > MAX_CV_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dung lượng file CV không được vượt quá 5MB");
        }

        byte[] data;
        try {
            data = file.getBytes();
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể đọc dữ liệu file CV");
        }

        List<CandidateResume> existing = resumeRepository.findByUserIdOrderByIsDefaultDescUpdatedAtDesc(user.getId())
                .stream().filter(r -> !Boolean.TRUE.equals(r.getIsDeleted())).toList();
        String displayName = (name != null && !name.isBlank())
                ? name.trim()
                : origName.replaceFirst("\\.[^.]+$", "");

        CandidateResume saved = resumeRepository.save(CandidateResume.builder()
                .user(user)
                .name(displayName)
                .fileName(origName)
                .contentType(file.getContentType() != null ? file.getContentType() : "application/pdf")
                .fileSize(file.getSize())
                .fileData(data)
                .isDefault(existing.isEmpty())
                .build());

        return ResponseEntity.status(HttpStatus.CREATED).body(toDto(saved));
    }

    @GetMapping("/{id}/file")
    public ResponseEntity<byte[]> downloadResume(
            @PathVariable Long id,
            @AuthenticationPrincipal User user
    ) {
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        }
        CandidateResume resume = resumeRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy hồ sơ CV"));
        if (Boolean.TRUE.equals(resume.getIsDeleted())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "CV đã được chuyển vào Thùng rác");
        }
        boolean isOwner = resume.getUser() != null && resume.getUser().getId().equals(user.getId());
        if (!isOwner && user.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền truy cập file CV này");
        }
        if (resume.getFileData() == null || resume.getFileData().length == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không có dữ liệu tệp CV");
        }
        String safeFile = resume.getFileName().replaceAll("[^a-zA-Z0-9._-]", "_");
        String lowerFile = safeFile.toLowerCase(Locale.ROOT);
        MediaType mediaType = MediaType.APPLICATION_OCTET_STREAM;
        String disposition = "attachment";
        if (lowerFile.endsWith(".pdf")) {
            mediaType = MediaType.APPLICATION_PDF;
            disposition = "inline";
        } else if (lowerFile.endsWith(".docx")) {
            mediaType = MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
        } else if (lowerFile.endsWith(".doc")) {
            mediaType = MediaType.parseMediaType("application/msword");
        }
        return ResponseEntity.ok()
                .contentType(mediaType)
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition + "; filename=\"" + safeFile + "\"")
                .body(resume.getFileData());
    }

    @PatchMapping("/{id}/default")
    @Transactional
    public ResponseEntity<Map<String, Object>> setDefaultResume(
            @PathVariable Long id,
            @AuthenticationPrincipal User user
    ) {
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        }
        CandidateResume target = resumeRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy hồ sơ CV"));
        if (target.getUser() == null || !target.getUser().getId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền chỉnh sửa CV này");
        }
        List<CandidateResume> all = resumeRepository.findByUserIdOrderByIsDefaultDescUpdatedAtDesc(user.getId());
        for (CandidateResume r : all) {
            r.setIsDefault(r.getId().equals(id));
        }
        resumeRepository.saveAll(all);
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã đặt làm CV mặc định"));
    }

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteResume(
            @PathVariable Long id,
            @RequestParam(required = false) String reason,
            @AuthenticationPrincipal User user
    ) {
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        }
        CandidateResume target = resumeRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy hồ sơ CV"));
        if (target.getUser() == null || (!target.getUser().getId().equals(user.getId()) && user.getRole() != Role.ADMIN)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền xóa CV này");
        }
        trashService.softDeleteResume(target, user, reason != null && !reason.isBlank() ? reason : "Ứng viên xóa CV khỏi kho");
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã chuyển CV vào Thùng rác (có thể khôi phục trong 30 ngày)"));
    }
}
