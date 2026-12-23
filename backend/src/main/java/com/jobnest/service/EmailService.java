package com.jobnest.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

@Service
@RequiredArgsConstructor
@Slf4j
public class EmailService {

    private static final long OTP_TTL_MS = 5 * 60 * 1000L;
    private static final int MAX_OTP_ATTEMPTS = 5;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();

    private final JavaMailSender mailSender;

    @Value("${spring.mail.username:jobnest.notify@gmail.com}")
    private String fromEmail = "jobnest.notify@gmail.com";

    @Value("${spring.mail.password:}")
    private String mailPassword = "";

    @Value("${app.mail.webhook-url:}")
    private String webhookUrl = "";

    @Value("${app.mail.webhook-secret:}")
    private String webhookSecret = "";

    @Value("${app.mail.brevo-api-key:}")
    private String brevoApiKey = "";

    @Value("${app.mail.brevo-sender-email:}")
    private String brevoSenderEmail = "";

    @Value("${app.mail.brevo-sender-name:JobNest}")
    private String brevoSenderName = "JobNest";

    @Value("${app.mail.resend-api-key:}")
    private String resendApiKey = "";

    @Value("${app.mail.resend-from:JobNest <onboarding@resend.dev>}")
    private String resendFrom = "JobNest <onboarding@resend.dev>";

    @Value("${app.mail.allow-demo-otp-fallback:true}")
    private boolean allowDemoOtpFallback = true;

    // Bộ nhớ đệm lưu mã OTP tạm thời (Key -> {otp, expiryTime, attempts})
    private final Map<String, OtpRecord> otpStore = new ConcurrentHashMap<>();

    private record OtpRecord(String otp, long expiryTime, AtomicInteger attempts) {}

    public record OtpDeliveryResult(String otp, boolean emailSent, String channel, String note) {}

    public boolean isDemoOtpFallbackAllowed() {
        return allowDemoOtpFallback;
    }

    /**
     * Tạo mã OTP 6 số an toàn và gửi qua Resend HTTPS API / SMTP (hoặc trả trạng thái fallback nếu chưa cấu hình).
     */
    public OtpDeliveryResult generateAndDeliverOtp(String otpKey, String toEmail, String purpose) {
        if (otpKey == null || otpKey.isBlank()) {
            throw new IllegalArgumentException("OTP key must not be blank");
        }
        String normalizedKey = otpKey.toLowerCase().trim();
        String otp = String.format("%06d", SECURE_RANDOM.nextInt(1_000_000));
        otpStore.put(normalizedKey, new OtpRecord(otp, System.currentTimeMillis() + OTP_TTL_MS, new AtomicInteger(0)));

        boolean hasRecipientEmail = toEmail != null && !toEmail.isBlank() && toEmail.contains("@");
        String normalizedPurpose = purpose != null ? purpose.trim().toUpperCase() : "VERIFY";
        String subject = switch (normalizedPurpose) {
            case "RESET_PASSWORD" -> "[JobNest] Mã xác thực đặt lại mật khẩu: " + otp;
            case "REGISTER" -> "[JobNest] Mã xác thực đăng ký tài khoản: " + otp;
            default -> "[JobNest] Mã xác thực OTP của bạn: " + otp;
        };
        String htmlContent = buildOtpHtml(otp, normalizedPurpose);

        if (hasRecipientEmail && webhookUrl != null && !webhookUrl.isBlank()) {
            try {
                sendViaWebhook(toEmail.trim(), subject, htmlContent);
                log.info("Đã gửi OTP qua Gmail Webhook tới {}", toEmail);
                return new OtpDeliveryResult(otp, true, "GMAIL_WEBHOOK", "Đã gửi email từ Gmail qua Apps Script");
            } catch (Exception e) {
                log.warn("Gửi OTP qua Gmail Webhook thất bại cho {}: {}", toEmail, e.getMessage());
            }
        }

        if (hasRecipientEmail && brevoApiKey != null && !brevoApiKey.isBlank()) {
            String senderEmail = (brevoSenderEmail != null && !brevoSenderEmail.isBlank())
                    ? brevoSenderEmail.trim()
                    : fromEmail;
            if (senderEmail != null && senderEmail.contains("@")) {
                try {
                    sendViaBrevoApi(senderEmail.trim(), toEmail.trim(), subject, htmlContent);
                    log.info("Đã gửi OTP qua Brevo API tới {}", toEmail);
                    return new OtpDeliveryResult(otp, true, "BREVO_API", "Đã gửi email qua Brevo API");
                } catch (Exception e) {
                    log.warn("Gửi OTP qua Brevo API thất bại cho {}: {}", toEmail, e.getMessage());
                }
            }
        }

        if (hasRecipientEmail && resendApiKey != null && !resendApiKey.isBlank()) {
            try {
                sendViaResendApi(toEmail.trim(), subject, htmlContent);
                log.info("Đã gửi OTP qua Resend API tới {}", toEmail);
                return new OtpDeliveryResult(otp, true, "RESEND_API", "Đã gửi email qua Resend API");
            } catch (Exception e) {
                log.warn("Gửi OTP qua Resend API thất bại cho {}: {}", toEmail, e.getMessage());
            }
        }

        if (hasRecipientEmail && mailPassword != null && !mailPassword.isBlank()) {
            try {
                sendOtpEmail(toEmail.trim(), subject, htmlContent);
                log.info("Đã gửi OTP qua SMTP tới {}", toEmail);
                return new OtpDeliveryResult(otp, true, "SMTP", "Đã gửi email qua SMTP");
            } catch (Exception e) {
                log.warn("Gửi OTP qua SMTP thất bại cho {}: {}", toEmail, e.getMessage());
            }
        }

        log.warn("Chưa gửi được email thật tới {} (chế độ DEMO_FALLBACK). Mã OTP cho key {}: {}",
                hasRecipientEmail ? toEmail : "N/A", normalizedKey, otp);
        return new OtpDeliveryResult(otp, false, "DEMO_FALLBACK",
                "Chưa cấu hình SMTP/Email API hoặc kết nối SMTP bị chặn");
    }

    public record EmailDeliveryResult(boolean sent, String channel, String note) {}

    /**
     * Gửi email HTML tổng quát (lời mời nhân viên, lịch phỏng vấn, thông báo kết quả) qua pipeline email hiện có.
     */
    public EmailDeliveryResult sendHtmlEmail(String toEmail, String subject, String htmlContent) {
        boolean hasRecipientEmail = toEmail != null && toEmail.contains("@");
        if (!hasRecipientEmail) {
            return new EmailDeliveryResult(false, "SKIPPED", "Thiếu địa chỉ email người nhận hợp lệ");
        }
        String target = toEmail.trim();

        if (webhookUrl != null && !webhookUrl.isBlank()) {
            try {
                sendViaWebhook(target, subject, htmlContent);
                log.info("Đã gửi email [{}] qua Gmail Webhook tới {}", subject, target);
                return new EmailDeliveryResult(true, "GMAIL_WEBHOOK", "Đã gửi email qua Gmail Webhook");
            } catch (Exception e) {
                log.warn("Gửi email qua Gmail Webhook thất bại cho {}: {}", target, e.getMessage());
            }
        }

        if (brevoApiKey != null && !brevoApiKey.isBlank()) {
            String senderEmail = (brevoSenderEmail != null && !brevoSenderEmail.isBlank())
                    ? brevoSenderEmail.trim()
                    : fromEmail;
            try {
                sendViaBrevoApi(senderEmail, target, subject, htmlContent);
                log.info("Đã gửi email [{}] qua Brevo API tới {}", subject, target);
                return new EmailDeliveryResult(true, "BREVO_API", "Đã gửi email qua Brevo API");
            } catch (Exception e) {
                log.warn("Gửi email qua Brevo API thất bại cho {}: {}", target, e.getMessage());
            }
        }

        if (resendApiKey != null && !resendApiKey.isBlank()) {
            try {
                sendViaResendApi(target, subject, htmlContent);
                log.info("Đã gửi email [{}] qua Resend API tới {}", subject, target);
                return new EmailDeliveryResult(true, "RESEND_API", "Đã gửi email qua Resend API");
            } catch (Exception e) {
                log.warn("Gửi email qua Resend API thất bại cho {}: {}", target, e.getMessage());
            }
        }

        if (mailPassword != null && !mailPassword.isBlank()) {
            try {
                sendOtpEmail(target, subject, htmlContent);
                log.info("Đã gửi email [{}] qua SMTP tới {}", subject, target);
                return new EmailDeliveryResult(true, "SMTP", "Đã gửi email qua SMTP");
            } catch (Exception e) {
                log.warn("Gửi email qua SMTP thất bại cho {}: {}", target, e.getMessage());
            }
        }

        log.warn("Chưa gửi được email thật [{}] tới {} (chưa cấu hình kênh email).", subject, target);
        return new EmailDeliveryResult(false, "NOT_CONFIGURED", "Chưa cấu hình kênh gửi email thực tế trên máy chủ");
    }

    /**
     * Tương thích ngược cho các caller cũ chỉ cần tạo & gửi OTP theo email.
     */
    public String generateAndSendOtp(String toEmail) {
        return generateAndDeliverOtp(toEmail, toEmail, "VERIFY").otp();
    }

    /**
     * Kiểm tra mã OTP một lần, hết hạn sau 5 phút và tự vô hiệu hóa sau 5 lần nhập sai.
     */
    public boolean verifyOtp(String key, String inputOtp) {
        if (key == null || key.isBlank() || inputOtp == null || inputOtp.isBlank()) {
            return false;
        }
        String normalizedKey = key.toLowerCase().trim();
        OtpRecord record = otpStore.get(normalizedKey);
        if (record == null) {
            return false;
        }
        if (System.currentTimeMillis() > record.expiryTime()) {
            otpStore.remove(normalizedKey);
            return false;
        }

        if (record.otp().equals(inputOtp.trim())) {
            otpStore.remove(normalizedKey);
            return true;
        }

        int failed = record.attempts().incrementAndGet();
        if (failed >= MAX_OTP_ATTEMPTS) {
            otpStore.remove(normalizedKey);
        }
        return false;
    }

    private void sendViaWebhook(String toEmail, String subject, String htmlContent) throws Exception {
        String payload = OBJECT_MAPPER.writeValueAsString(Map.of(
                "secret", webhookSecret != null ? webhookSecret.trim() : "",
                "to", toEmail,
                "subject", subject,
                "html", htmlContent
        ));
        HttpClient client = HttpClient.newBuilder()
                .followRedirects(HttpClient.Redirect.NORMAL)
                .connectTimeout(Duration.ofSeconds(12))
                .build();
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(webhookUrl.trim()))
                .timeout(Duration.ofSeconds(15))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(payload))
                .build();
        HttpResponse<String> resp = client.send(req, HttpResponse.BodyHandlers.ofString());
        String body = resp.body() != null ? resp.body() : "";
        if (resp.statusCode() < 200 || resp.statusCode() >= 300 || body.replace(" ", "").contains("\"ok\":false")) {
            throw new IllegalStateException("Webhook status " + resp.statusCode() + ": " + body);
        }
    }

    private void sendViaBrevoApi(String senderEmail, String toEmail, String subject, String htmlContent) throws Exception {
        String senderName = (brevoSenderName != null && !brevoSenderName.isBlank())
                ? brevoSenderName.trim()
                : "JobNest";
        String payload = OBJECT_MAPPER.writeValueAsString(Map.of(
                "sender", Map.of("name", senderName, "email", senderEmail),
                "to", new Object[]{Map.of("email", toEmail)},
                "subject", subject,
                "htmlContent", htmlContent
        ));
        HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create("https://api.brevo.com/v3/smtp/email"))
                .timeout(Duration.ofSeconds(10))
                .header("api-key", brevoApiKey.trim())
                .header("Content-Type", "application/json")
                .header("Accept", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(payload))
                .build();
        HttpResponse<String> resp = client.send(req, HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
            throw new IllegalStateException("Brevo API status " + resp.statusCode() + ": " + resp.body());
        }
    }

    private void sendViaResendApi(String toEmail, String subject, String htmlContent) throws Exception {
        String fromValue = (resendFrom != null && !resendFrom.isBlank())
                ? resendFrom.trim()
                : "JobNest <onboarding@resend.dev>";
        String payload = OBJECT_MAPPER.writeValueAsString(Map.of(
                "from", fromValue,
                "to", new String[]{toEmail},
                "subject", subject,
                "html", htmlContent
        ));
        HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(8))
                .build();
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create("https://api.resend.com/emails"))
                .timeout(Duration.ofSeconds(8))
                .header("Authorization", "Bearer " + resendApiKey.trim())
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(payload))
                .build();
        HttpResponse<String> resp = client.send(req, HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
            throw new IllegalStateException("Resend API status " + resp.statusCode());
        }
    }

    private void sendOtpEmail(String toEmail, String subject, String htmlContent) throws MessagingException {
        MimeMessage message = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

        helper.setFrom(fromEmail);
        helper.setTo(toEmail);
        helper.setSubject(subject);
        helper.setText(htmlContent, true);
        mailSender.send(message);
    }

    private String buildOtpHtml(String otp, String purpose) {
        String title = switch (purpose) {
            case "RESET_PASSWORD" -> "Khôi phục mật khẩu tài khoản";
            case "REGISTER" -> "Xác thực email đăng ký tài khoản";
            default -> "Xác thực tài khoản Email";
        };
        String intro = switch (purpose) {
            case "RESET_PASSWORD" -> "Bạn vừa yêu cầu đặt lại mật khẩu tài khoản trên hệ thống JobNest. Vui lòng nhập mã OTP 6 chữ số dưới đây để hoàn tất:";
            case "REGISTER" -> "Cảm ơn bạn đã đăng ký tài khoản JobNest. Vui lòng nhập mã OTP 6 chữ số dưới đây để xác minh email và kích hoạt tài khoản:";
            default -> "Bạn đang thực hiện thao tác xác thực email trên hệ thống JobNest. Vui lòng sử dụng mã OTP 6 chữ số dưới đây:";
        };
        return """
            <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 560px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
              <div style="background: #0f172a; padding: 28px; text-align: center;">
                <h1 style="color: #ea580c; font-size: 26px; margin: 0; font-weight: 800;">Job<span style="color: #ffffff;">Nest</span></h1>
                <p style="color: #94a3b8; font-size: 13px; margin: 6px 0 0;">Nền Tảng Tuyển Dụng &amp; Việc Làm Công Nghệ</p>
              </div>
              <div style="padding: 28px; text-align: center;">
                <h2 style="color: #0f172a; font-size: 20px; font-weight: 700; margin-top: 0;">%s</h2>
                <p style="color: #475569; font-size: 14.5px; line-height: 1.6; margin-bottom: 22px;">%s</p>
                <div style="display: inline-block; background: #fff7ed; border: 2px dashed #ea580c; border-radius: 12px; padding: 14px 32px; margin-bottom: 22px;">
                  <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #ea580c; font-family: monospace;">%s</span>
                </div>
                <p style="color: #64748b; font-size: 13px; line-height: 1.5; margin: 0;">
                  Mã xác thực có hiệu lực trong vòng <strong>5 phút</strong> (tối đa 5 lần nhập).<br/>
                  Nếu bạn không yêu cầu mã này, vui lòng bỏ qua email để đảm bảo an toàn.
                </p>
              </div>
              <div style="background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 14px 28px; text-align: center; color: #94a3b8; font-size: 12px;">
                © 2026 JobNest. All rights reserved.
              </div>
            </div>
            """.formatted(title, intro, otp);
    }
}
