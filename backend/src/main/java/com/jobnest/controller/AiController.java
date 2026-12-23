package com.jobnest.controller;

import com.jobnest.dto.AiJdResponse;
import com.jobnest.dto.AiJobModerationResponse;
import com.jobnest.dto.AiReviewResponse;
import com.jobnest.dto.ChatDtos;
import com.jobnest.service.AiService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AiController {

    private final AiService aiService;

    @PostMapping("/ai/review-cv")
    public ResponseEntity<AiReviewResponse> reviewCv(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal com.jobnest.entity.User user
    ) {
        Object appIdObj = body.get("applicationId");
        Long appId = appIdObj != null ? Long.valueOf(appIdObj.toString()) : 1L;
        return ResponseEntity.ok(aiService.reviewCv(appId, user));
    }

    @PostMapping("/ai/moderate-job")
    @PreAuthorize("hasAnyRole('EMPLOYER', 'ADMIN')")
    public ResponseEntity<AiJobModerationResponse> moderateJob(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal com.jobnest.entity.User user
    ) {
        Object jobIdObj = body.get("jobId");
        if (jobIdObj != null && !String.valueOf(jobIdObj).isBlank()) {
            Long jobId = Long.valueOf(String.valueOf(jobIdObj).trim());
            return ResponseEntity.ok(aiService.moderateJobById(jobId, user));
        }
        String title = body.get("title") != null ? String.valueOf(body.get("title")) : "";
        String description = body.get("description") != null ? String.valueOf(body.get("description")) : "";
        String requirements = body.get("requirements") != null ? String.valueOf(body.get("requirements")) : "";
        String benefits = body.get("benefits") != null ? String.valueOf(body.get("benefits")) : "";
        String salaryText = body.get("salaryText") != null ? String.valueOf(body.get("salaryText")) : "";
        Integer salaryMax = null;
        if (body.get("salaryMax") instanceof Number num) {
            salaryMax = num.intValue();
        }
        String experience = body.get("experience") != null ? String.valueOf(body.get("experience")) : "";
        String jobType = body.get("jobType") != null ? String.valueOf(body.get("jobType")) : "";
        String skills = body.get("skills") != null ? String.valueOf(body.get("skills")) : "";
        return ResponseEntity.ok(aiService.analyzeJobContent(
                title, description, requirements, benefits, salaryText, salaryMax, experience, jobType, skills
        ));
    }

    @PostMapping("/ai/generate-jd")
    @PreAuthorize("hasAnyRole('EMPLOYER', 'ADMIN')")
    public ResponseEntity<AiJdResponse> generateJd(@RequestBody Map<String, String> body) {
        String title = body.get("title");
        String keywords = body.get("keywords");
        String companyName = body.get("companyName");
        return ResponseEntity.ok(aiService.generateJd(title, keywords, companyName));
    }

    @PostMapping("/chat")
    public ResponseEntity<ChatDtos.ChatResponse> chat(@RequestBody ChatDtos.ChatRequest request) {
        return ResponseEntity.ok(aiService.chat(request.getMessage(), request.getHistory()));
    }
}
