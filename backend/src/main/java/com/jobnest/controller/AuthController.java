package com.jobnest.controller;

import com.jobnest.dto.AuthRequest;
import com.jobnest.dto.AuthResponse;
import com.jobnest.dto.RegisterRequest;
import com.jobnest.service.AuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final com.jobnest.service.EmailService emailService;

    @PostMapping("/send-otp")
    public ResponseEntity<Map<String, Object>> sendOtp(@RequestBody Map<String, String> body) {
        String email = body.get("email");
        if (email == null || email.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Email không được để trống"));
        }
        emailService.generateAndSendOtp(email.trim());
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã gửi mã OTP đến " + email));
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

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@RequestBody AuthRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    @PostMapping("/google")
    public ResponseEntity<AuthResponse> loginGoogle(@RequestBody Map<String, String> body) {
        return ResponseEntity.ok(authService.loginGoogle(body));
    }

    @PostMapping(value = "/register", consumes = "application/json")
    public ResponseEntity<Map<String, Object>> registerJson(@RequestBody RegisterRequest request) {
        AuthResponse response = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "success", true,
                "message", "Đăng ký tài khoản thành công",
                "token", response.getToken(),
                "user", response.getUser()
        ));
    }

    @PostMapping(value = "/register", consumes = {"multipart/form-data", "application/x-www-form-urlencoded"})
    public ResponseEntity<Map<String, Object>> registerForm(@ModelAttribute RegisterRequest request) {
        AuthResponse response = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "success", true,
                "message", "Đăng ký tài khoản thành công",
                "token", response.getToken(),
                "user", response.getUser()
        ));
    }
}
