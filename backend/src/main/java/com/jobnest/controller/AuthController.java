package com.jobnest.controller;

import com.jobnest.dto.AuthRequest;
import com.jobnest.dto.AuthResponse;
import com.jobnest.dto.RegisterRequest;
import com.jobnest.entity.User;
import com.jobnest.service.AuthService;
import com.jobnest.service.EmailService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final EmailService emailService;

    @PostMapping("/send-otp")
    public ResponseEntity<Map<String, Object>> sendOtp(@RequestBody Map<String, String> body) {
        String email = body.get("email") != null ? body.get("email").trim() : "";
        if (email.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Email không được để trống"));
        }
        EmailService.OtpDeliveryResult delivery = emailService.generateAndDeliverOtp(email, email, "VERIFY");
        if (delivery.emailSent()) {
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "emailSent", true,
                    "channel", delivery.channel(),
                    "message", "Đã gửi mã OTP đến " + maskEmail(email)
            ));
        }
        if (emailService.isDemoOtpFallbackAllowed()) {
            Map<String, Object> resp = new HashMap<>();
            resp.put("success", true);
            resp.put("emailSent", false);
            resp.put("channel", delivery.channel());
            resp.put("demoOtp", delivery.otp());
            resp.put("message", "Đã tạo mã OTP xác thực cho " + maskEmail(email) + " (chế độ Demo chưa cấu hình SMTP).");
            return ResponseEntity.ok(resp);
        }
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(Map.of("success", false, "message", "Dịch vụ gửi email hiện chưa sẵn sàng."));
    }

    @PostMapping("/verify-otp")
    public ResponseEntity<Map<String, Object>> verifyOtp(@RequestBody Map<String, String> body) {
        String email = body.get("email");
        String otp = body.get("otp");
        boolean valid = emailService.verifyOtp(email, otp);
        if (!valid) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Mã OTP không hợp lệ hoặc đã hết hạn"));
        }
        return ResponseEntity.ok(Map.of("success", true, "message", "Xác thực email thành công"));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<Map<String, Object>> forgotPassword(@RequestBody Map<String, String> body) {
        String identifier = firstNonBlank(body.get("identifier"), body.get("email"));
        User account = authService.resolveAccountForPasswordReset(identifier);
        String otpKey = canonicalOtpKey(account);
        String displayTarget = (account.getEmail() != null && !account.getEmail().isBlank())
                ? maskEmail(account.getEmail())
                : account.getUsername();

        EmailService.OtpDeliveryResult delivery = emailService.generateAndDeliverOtp(
                otpKey, account.getEmail(), "RESET_PASSWORD"
        );

        if (delivery.emailSent()) {
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "emailSent", true,
                    "channel", delivery.channel(),
                    "accountIdentifier", otpKey,
                    "maskedTarget", displayTarget,
                    "message", "Mã xác thực đặt lại mật khẩu (6 số) đã được gửi tới " + displayTarget
                            + ". Vui lòng kiểm tra Hộp thư đến hoặc mục Spam."
            ));
        }

        if (emailService.isDemoOtpFallbackAllowed()) {
            Map<String, Object> resp = new HashMap<>();
            resp.put("success", true);
            resp.put("emailSent", false);
            resp.put("channel", delivery.channel());
            resp.put("accountIdentifier", otpKey);
            resp.put("maskedTarget", displayTarget);
            resp.put("demoOtp", delivery.otp());
            resp.put("message", "Đã tạo mã OTP khôi phục cho tài khoản " + displayTarget
                    + " (chế độ Demo chưa cấu hình SMTP).");
            return ResponseEntity.ok(resp);
        }

        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(Map.of("success", false, "message", "Dịch vụ gửi email hiện chưa sẵn sàng. Vui lòng thử lại sau."));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<Map<String, Object>> resetPassword(@RequestBody Map<String, String> body) {
        String identifier = firstNonBlank(body.get("identifier"), body.get("email"));
        String otp = body.get("otp") != null ? body.get("otp").trim() : "";
        String newPassword = body.get("newPassword");

        if (identifier.isEmpty() || otp.isEmpty()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("success", false, "message", "Vui lòng nhập đầy đủ email / tên đăng nhập và mã OTP"));
        }
        if (newPassword == null || newPassword.length() < 6) {
            return ResponseEntity.badRequest()
                    .body(Map.of("success", false, "message", "Mật khẩu mới phải có ít nhất 6 ký tự"));
        }

        User account = authService.resolveAccountForPasswordReset(identifier);
        String otpKey = canonicalOtpKey(account);
        boolean valid = emailService.verifyOtp(otpKey, otp)
                || (!otpKey.equalsIgnoreCase(identifier) && emailService.verifyOtp(identifier, otp));
        if (!valid) {
            return ResponseEntity.badRequest().body(Map.of(
                    "success", false,
                    "message", "Mã OTP không chính xác hoặc đã hết hạn (tối đa 5 lần nhập sai)."
            ));
        }

        authService.resetPasswordByIdentifier(otpKey, newPassword);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "username", account.getUsername() != null ? account.getUsername() : "",
                "email", account.getEmail() != null ? account.getEmail() : "",
                "message", "Đặt lại mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới ngay bây giờ."
        ));
    }

    private String firstNonBlank(String primary, String fallback) {
        if (primary != null && !primary.trim().isEmpty()) return primary.trim();
        if (fallback != null && !fallback.trim().isEmpty()) return fallback.trim();
        return "";
    }

    private String canonicalOtpKey(User account) {
        if (account.getEmail() != null && !account.getEmail().isBlank()) {
            return account.getEmail().trim();
        }
        return account.getUsername().trim();
    }

    private String maskEmail(String email) {
        String trimmed = email.trim();
        int at = trimmed.indexOf('@');
        if (at <= 1) return trimmed;
        String local = trimmed.substring(0, at);
        String domain = trimmed.substring(at);
        int visible = Math.min(2, local.length());
        return local.substring(0, visible) + "***" + domain;
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@RequestBody AuthRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    @PostMapping("/google")
    public ResponseEntity<AuthResponse> loginGoogle(@RequestBody Map<String, String> body) {
        return ResponseEntity.ok(authService.loginGoogle(body));
    }

    @PostMapping("/send-register-otp")
    public ResponseEntity<Map<String, Object>> sendRegisterOtp(@RequestBody Map<String, String> body) {
        String email = body.get("email") != null ? body.get("email").trim().toLowerCase() : "";
        String username = body.get("username");
        String role = body.get("role");
        String companyName = body.get("companyName");
        String phone = body.get("phone");

        authService.validatePreRegisterOtp(email, username, role, companyName, phone);

        EmailService.OtpDeliveryResult delivery = emailService.generateAndDeliverOtp(
                "REGISTER:" + email, email, "REGISTER"
        );
        String masked = maskEmail(email);

        if (delivery.emailSent()) {
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "emailSent", true,
                    "channel", delivery.channel(),
                    "maskedTarget", masked,
                    "message", "Mã OTP xác thực đăng ký (6 số) đã được gửi tới " + masked
                            + ". Vui lòng kiểm tra Hộp thư đến hoặc mục Spam."
            ));
        }

        if (emailService.isDemoOtpFallbackAllowed()) {
            Map<String, Object> resp = new HashMap<>();
            resp.put("success", true);
            resp.put("emailSent", false);
            resp.put("channel", delivery.channel());
            resp.put("maskedTarget", masked);
            resp.put("demoOtp", delivery.otp());
            resp.put("message", "Đã tạo mã OTP đăng ký cho " + masked + " (chế độ Demo chưa cấu hình gửi mail).");
            return ResponseEntity.ok(resp);
        }

        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of(
                "success", false,
                "message", "Không thể gửi mã OTP tới email lúc này. Vui lòng kiểm tra lại địa chỉ email hoặc thử lại sau."
        ));
    }

    @PostMapping(value = "/register", consumes = "application/json")
    public ResponseEntity<Map<String, Object>> registerJson(@RequestBody RegisterRequest request) {
        return completeRegistration(request);
    }

    @PostMapping(value = "/register", consumes = {"multipart/form-data", "application/x-www-form-urlencoded"})
    public ResponseEntity<Map<String, Object>> registerForm(@ModelAttribute RegisterRequest request) {
        return completeRegistration(request);
    }

    private ResponseEntity<Map<String, Object>> completeRegistration(RegisterRequest request) {
        authService.validateRegistrationInput(request);

        String cleanEmail = request.getEmail().trim().toLowerCase();
        String otp = request.getOtp() != null ? request.getOtp().trim() : "";
        if (otp.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of(
                    "success", false,
                    "message", "Vui lòng nhập mã OTP 6 số đã gửi về email để hoàn tất đăng ký."
            ));
        }

        boolean valid = emailService.verifyOtp("REGISTER:" + cleanEmail, otp)
                || emailService.verifyOtp(cleanEmail, otp);
        if (!valid) {
            return ResponseEntity.badRequest().body(Map.of(
                    "success", false,
                    "message", "Mã OTP xác thực email không chính xác hoặc đã hết hạn (tối đa 5 lần nhập sai)."
            ));
        }

        AuthResponse response = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "success", true,
                "message", "Xác thực email và đăng ký tài khoản thành công!",
                "token", response.getToken(),
                "user", response.getUser()
        ));
    }
}
