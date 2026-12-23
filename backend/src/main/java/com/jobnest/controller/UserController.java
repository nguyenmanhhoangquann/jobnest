package com.jobnest.controller;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jobnest.dto.UserDto;
import com.jobnest.entity.User;
import com.jobnest.repository.UserRepository;
import com.jobnest.service.AuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Collections;
import java.util.Map;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserRepository userRepository;
    private final AuthService authService;
    private final PasswordEncoder passwordEncoder;
    private final ObjectMapper objectMapper;

    @GetMapping("/me")
    public ResponseEntity<UserDto> getProfile(@AuthenticationPrincipal User principal) {
        if (principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        }
        User fresh = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản"));
        return ResponseEntity.ok(authService.mapToDto(fresh));
    }

    @PutMapping("/me")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateProfile(
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal User principal
    ) {
        if (principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        }
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản"));

        if (body.containsKey("fullName")) {
            String fullName = body.get("fullName") != null ? body.get("fullName").trim() : "";
            if (fullName.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Họ và tên không được để trống");
            }
            user.setFullName(fullName);
            if (user.getRole() != com.jobnest.entity.Role.EMPLOYER) {
                user.setDisplayName(fullName);
            }
        }

        if (body.containsKey("displayName") && body.get("displayName") != null && !body.get("displayName").isBlank()) {
            user.setDisplayName(body.get("displayName").trim());
        }

        if (body.containsKey("phone")) {
            String rawPhone = body.get("phone") != null ? body.get("phone") : "";
            String phone = rawPhone.replaceAll("[\\s.-]+", "").trim();
            if (!phone.isEmpty() && !phone.matches("^0[0-9]{9}$")) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Số điện thoại phải gồm đúng 10 chữ số và bắt đầu bằng số 0 (VD: 0978399177)");
            }
            user.setPhone(phone.isEmpty() ? null : phone);
        }

        if (body.containsKey("email")) {
            String email = body.get("email") != null ? body.get("email").trim() : "";
            if (!email.isEmpty()) {
                if (!email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Định dạng email không hợp lệ");
                }
                boolean changed = user.getEmail() == null || !email.equalsIgnoreCase(user.getEmail());
                if (changed && userRepository.existsByEmail(email)) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Email này đã được tài khoản khác sử dụng");
                }
                user.setEmail(email);
            }
        }

        if (body.containsKey("avatarUrl")) {
            String avatar = body.get("avatarUrl") != null ? body.get("avatarUrl").trim() : "";
            if (avatar.isEmpty()) {
                user.setAvatarUrl(null);
            } else if (avatar.startsWith("http://") || avatar.startsWith("https://")
                    || avatar.startsWith("/images/") || avatar.startsWith("data:image/")) {
                if (avatar.length() > 500 && !avatar.startsWith("data:image/")) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Đường dẫn ảnh đại diện quá dài");
                }
                if (avatar.startsWith("data:image/")) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng sử dụng đường dẫn ảnh URL hợp lệ");
                }
                user.setAvatarUrl(avatar);
            } else {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Đường dẫn ảnh đại diện không hợp lệ");
            }
        }

        User saved = userRepository.save(user);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Cập nhật thông tin cá nhân thành công",
                "user", authService.mapToDto(saved)
        ));
    }

    @PutMapping("/me/password")
    @Transactional
    public ResponseEntity<Map<String, Object>> changePassword(
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal User principal
    ) {
        if (principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        }
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản"));

        String currentPassword = body.get("currentPassword");
        String newPassword = body.get("newPassword");

        if (currentPassword == null || currentPassword.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập mật khẩu hiện tại");
        }
        if (newPassword == null || newPassword.length() < 6) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu mới phải có ít nhất 6 ký tự");
        }
        if (!passwordEncoder.matches(currentPassword, user.getPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu hiện tại không chính xác");
        }
        if (passwordEncoder.matches(newPassword, user.getPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu mới không được trùng mật khẩu hiện tại");
        }

        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đổi mật khẩu thành công"
        ));
    }

    @GetMapping("/me/preferences")
    public ResponseEntity<Map<String, Object>> getPreferences(@AuthenticationPrincipal User principal) {
        if (principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        }
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản"));
        if (user.getJobPreferencesJson() == null || user.getJobPreferencesJson().isBlank()) {
            return ResponseEntity.ok(Collections.emptyMap());
        }
        try {
            Map<String, Object> parsed = objectMapper.readValue(
                    user.getJobPreferencesJson(),
                    new TypeReference<Map<String, Object>>() {}
            );
            return ResponseEntity.ok(parsed);
        } catch (Exception e) {
            return ResponseEntity.ok(Collections.emptyMap());
        }
    }

    @PutMapping("/me/preferences")
    @Transactional
    public ResponseEntity<Map<String, Object>> savePreferences(
            @RequestBody Map<String, Object> preferences,
            @AuthenticationPrincipal User principal
    ) {
        if (principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        }
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản"));
        try {
            user.setJobPreferencesJson(objectMapper.writeValueAsString(preferences));
            userRepository.save(user);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dữ liệu nguyện vọng không hợp lệ");
        }
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã lưu nguyện vọng nghề nghiệp lên hệ thống",
                "preferences", preferences
        ));
    }
}
