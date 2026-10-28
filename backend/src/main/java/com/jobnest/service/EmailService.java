package com.jobnest.service;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.Random;
import java.util.concurrent.ConcurrentHashMap;

@Service
@RequiredArgsConstructor
@Slf4j
public class EmailService {

    private final JavaMailSender mailSender;

    @Value("${spring.mail.username:jobnest.notify@gmail.com}")
    private String fromEmail;

    // Bộ nhớ đệm lưu mã OTP tạm thời (Email -> {otp, timestamp})
    private final Map<String, OtpRecord> otpStore = new ConcurrentHashMap<>();

    private record OtpRecord(String otp, long expiryTime) {}

    /**
     * Tạo mã OTP 6 số ngẫu nhiên
     */
    public String generateAndSendOtp(String toEmail) {
        String otp = String.format("%06d", new Random().nextInt(1000000));
        // Hiệu lực trong 5 phút
        otpStore.put(toEmail.toLowerCase().trim(), new OtpRecord(otp, System.currentTimeMillis() + 5 * 60 * 1000));

        try {
            sendOtpEmail(toEmail, otp);
            log.info("Đã gửi mã OTP thành công đến {}", toEmail);
        } catch (Exception e) {
            log.warn("Không thể gửi email qua SMTP (có thể chưa điền App Password). Mã OTP trong log là: {} cho email {}", otp, toEmail);
        }

        return otp;
    }

    /**
     * Kiểm tra tính hợp lệ của mã OTP
     */
    public boolean verifyOtp(String email, String inputOtp) {
        if (email == null || inputOtp == null) return false;
        String key = email.toLowerCase().trim();
        OtpRecord record = otpStore.get(key);

        if (record == null) return false;
        if (System.currentTimeMillis() > record.expiryTime()) {
            otpStore.remove(key);
            return false;
        }

        boolean isValid = record.otp().equals(inputOtp.trim());
        if (isValid) {
            otpStore.remove(key); // Xóa sau khi dùng thành công
        }
        return isValid;
    }

    private void sendOtpEmail(String toEmail, String otp) throws MessagingException {
        MimeMessage message = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

        helper.setFrom(fromEmail);
        helper.setTo(toEmail);
        helper.setSubject("🐴 [JobNest] Mã xác thực OTP đăng nhập của bạn: " + otp);

        String htmlContent = """
            <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 560px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06);">
              <div style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); padding: 32px 28px; text-align: center;">
                <h1 style="color: #ea580c; font-size: 28px; margin: 0; font-weight: 800; letter-spacing: -0.5px;">Job<span style="color: #ffffff;">Nest</span></h1>
                <p style="color: #94a3b8; font-size: 13px; margin-top: 6px; margin-bottom: 0;">Nền Tảng Tuyển Dụng & Việc Làm Công Nghệ</p>
              </div>
              <div style="padding: 32px 28px; text-align: center;">
                <h2 style="color: #0f172a; font-size: 20px; font-weight: 700; margin-top: 0;">Xác thực tài khoản Email</h2>
                <p style="color: #475569; font-size: 14.5px; line-height: 1.6; margin-bottom: 24px;">
                  Bạn đang thực hiện thao tác đăng nhập / đăng ký trên hệ thống JobNest. Vui lòng sử dụng mã OTP gồm 6 chữ số dưới đây:
                </p>
                <div style="display: inline-block; background: #fff7ed; border: 2px dashed #ea580c; border-radius: 12px; padding: 14px 32px; margin-bottom: 24px;">
                  <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #ea580c; font-family: monospace;">%s</span>
                </div>
                <p style="color: #64748b; font-size: 13px; line-height: 1.5; margin-bottom: 0;">
                  ⏰ Mã xác thực có hiệu lực trong vòng <strong>5 phút</strong>.<br/>
                  Nếu bạn không yêu cầu mã này, vui lòng bỏ qua email để đảm bảo an toàn.
                </p>
              </div>
              <div style="background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 16px 28px; text-align: center; color: #94a3b8; font-size: 12px;">
                © 2026 JobNest. All rights reserved.
              </div>
            </div>
            """.formatted(otp);

        helper.setText(htmlContent, true);
        mailSender.send(message);
    }
}
