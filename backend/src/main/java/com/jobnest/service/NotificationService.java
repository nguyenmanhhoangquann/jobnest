package com.jobnest.service;

import com.jobnest.entity.Notification;
import com.jobnest.entity.Role;
import com.jobnest.entity.User;
import com.jobnest.repository.ApplicationRepository;
import com.jobnest.repository.NotificationRepository;
import com.jobnest.repository.UserRepository;
import lombok.Builder;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final ApplicationRepository applicationRepository;

    @Data
    @Builder
    public static class NotificationDto {
        private Long id;
        private String content;
        private Boolean isRead;
        private LocalDateTime createdAt;
    }

    public List<NotificationDto> getNotifications(User user) {
        return notificationRepository.findByUserIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(n -> NotificationDto.builder()
                        .id(n.getId())
                        .content(n.getContent())
                        .isRead(n.getIsRead())
                        .createdAt(n.getCreatedAt())
                        .build())
                .collect(Collectors.toList());
    }

    @Transactional
    public NotificationDto createNotification(Long recipientUserId, String content, User sender) {
        if (sender == null || (sender.getRole() != Role.EMPLOYER && sender.getRole() != Role.ADMIN)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ Nhà tuyển dụng hoặc Quản trị viên mới có quyền gửi thông báo mời phỏng vấn");
        }
        if (recipientUserId == null || content == null || content.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thiếu thông tin người nhận hoặc nội dung thông báo");
        }
        User recipient = userRepository.findById(recipientUserId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy người nhận thông báo"));

        // Nhà tuyển dụng chỉ được gửi thông báo cho ứng viên đã nộp hồ sơ vào tin của mình / công ty mình
        if (sender.getRole() == Role.EMPLOYER) {
            boolean appliedToSender = applicationRepository.existsByCandidateIdAndJob_Employer_Id(recipientUserId, sender.getId())
                    || (sender.getCompanyName() != null && !sender.getCompanyName().isBlank()
                        && applicationRepository.existsByCandidateIdAndJob_Company_NameIgnoreCase(recipientUserId, sender.getCompanyName().trim()));
            if (!appliedToSender) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ được gửi thông báo cho ứng viên đã ứng tuyển vào tin của doanh nghiệp bạn");
            }
        }

        Notification saved = notificationRepository.save(Notification.builder()
                .user(recipient)
                .content(content.trim())
                .isRead(false)
                .build());
        return NotificationDto.builder()
                .id(saved.getId())
                .content(saved.getContent())
                .isRead(saved.getIsRead())
                .createdAt(saved.getCreatedAt())
                .build();
    }

    @Transactional
    public void markAsRead(Long id, User user) {
        Notification notification = notificationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy thông báo"));

        if (!notification.getUser().getId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Không có quyền thao tác trên thông báo này");
        }

        notification.setIsRead(true);
        notificationRepository.save(notification);
    }

    @Transactional
    public void markAllAsRead(User user) {
        if (user == null || user.getId() == null) return;
        List<Notification> list = notificationRepository.findByUserIdOrderByCreatedAtDesc(user.getId());
        list.forEach(n -> n.setIsRead(true));
        notificationRepository.saveAll(list);
    }

    @Transactional
    public void deleteNotification(Long id, User user) {
        Notification notification = notificationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy thông báo"));

        if (!notification.getUser().getId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Không có quyền thao tác trên thông báo này");
        }

        notificationRepository.delete(notification);
    }
}
