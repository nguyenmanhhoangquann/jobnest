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
public class UserDto {
    private Long id;
    private String username;
    private String role;
    private String fullName;
    private String displayName;
    private String companyName;
    private String avatarUrl;
    private String email;
    private String phone;
    private Boolean enabled;
    private java.time.LocalDateTime createdAt;
    private Boolean isInterviewer;
    private List<InterviewerMembershipDto> memberships;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class InterviewerMembershipDto {
        private Long memberId;
        private Long companyId;
        private String companyName;
        private String role;
        private String status;
    }
}
