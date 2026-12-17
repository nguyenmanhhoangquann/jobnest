package com.jobnest.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AiJobModerationResponse {
    private Long jobId;
    private int riskScore;
    private String riskLevel; // LOW | MEDIUM | HIGH
    private String recommendation; // APPROVE | REVIEW | REJECT
    private List<String> flags;
    private List<String> matchedKeywords;
    private String summary;
    private String engine; // GEMINI_AI_HYBRID | AI_RULE_ENGINE
}
