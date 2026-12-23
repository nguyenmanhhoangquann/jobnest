package com.jobnest.service;

import com.jobnest.dto.AuthRequest;
import com.jobnest.dto.AuthResponse;
import com.jobnest.dto.RegisterRequest;
import com.jobnest.dto.UserDto;
import com.jobnest.entity.Company;
import com.jobnest.entity.CompanyMember;
import com.jobnest.entity.Role;
import com.jobnest.entity.User;
import com.jobnest.repository.CompanyMemberRepository;
import com.jobnest.repository.CompanyRepository;
import com.jobnest.repository.UserRepository;
import com.jobnest.security.JwtService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.Collections;
import java.util.List;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final CompanyRepository companyRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final CompanyMemberRepository companyMemberRepository;

    public AuthService(
            UserRepository userRepository,
            CompanyRepository companyRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService
    ) {
        this(userRepository, companyRepository, passwordEncoder, jwtService, null);
    }

    @Autowired
    public AuthService(
            UserRepository userRepository,
            CompanyRepository companyRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            CompanyMemberRepository companyMemberRepository
    ) {
        this.userRepository = userRepository;
        this.companyRepository = companyRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.companyMemberRepository = companyMemberRepository;
    }

    public AuthResponse login(AuthRequest request) {
        String identifier = request.getUsername() != null ? request.getUsername().trim() : "";
        User user = userRepository.findByIdentifier(identifier)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Tên đăng nhập hoặc mật khẩu không chính xác"));

        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Tên đăng nhập hoặc mật khẩu không chính xác");
        }

        if (Boolean.FALSE.equals(user.getEnabled())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tài khoản của bạn đã bị khóa bởi Quản trị viên");
        }

        if (user.getRole() == Role.INTERVIEWER && companyMemberRepository != null) {
            boolean hasActiveInterviewer = companyMemberRepository.existsByUserIdAndRoleAndStatus(
                    user.getId(), "INTERVIEWER", "ACTIVE"
            );
            if (!hasActiveInterviewer) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Tài khoản Người phỏng vấn của bạn hiện đã bị vô hiệu hóa hoặc thu hồi quyền bởi Doanh nghiệp"
                );
            }
        }

        String token = jwtService.generateToken(user);
        return AuthResponse.builder()
                .token(token)
                .user(mapToDto(user))
                .build();
    }

    private static final java.util.regex.Pattern EMAIL_PATTERN =
            java.util.regex.Pattern.compile("^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$");

    private static final java.util.regex.Pattern PHONE_PATTERN =
            java.util.regex.Pattern.compile("^0[0-9]{9}$");

    public boolean isValidEmail(String email) {
        return email != null && EMAIL_PATTERN.matcher(email.trim()).matches();
    }

    public String normalizeAndValidatePhone(String rawPhone) {
        String normalized = rawPhone != null ? rawPhone.replaceAll("[\\s.-]+", "").trim() : "";
        if (normalized.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập số điện thoại");
        }
        if (!PHONE_PATTERN.matcher(normalized).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Số điện thoại phải gồm đúng 10 chữ số và bắt đầu bằng số 0 (VD: 0978399177)");
        }
        return normalized;
    }

    public void validatePreRegisterOtp(String email, String username, String roleStr, String companyName) {
        validatePreRegisterOtp(email, username, roleStr, companyName, null);
    }

    public void validatePreRegisterOtp(String email, String username, String roleStr, String companyName, String phone) {
        String cleanEmail = email != null ? email.trim().toLowerCase() : "";
        if (!isValidEmail(cleanEmail)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập địa chỉ email hợp lệ (VD: ten@gmail.com)");
        }
        if (userRepository.existsByEmail(cleanEmail)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Email này đã được đăng ký tài khoản. Vui lòng đăng nhập hoặc dùng Quên mật khẩu."
            );
        }
        String cleanUsername = username != null ? username.trim() : "";
        if (!cleanUsername.isEmpty() && userRepository.existsByUsername(cleanUsername)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tên đăng nhập đã tồn tại trong hệ thống");
        }
        if (roleStr != null && !roleStr.isBlank()) {
            String requestedRole = roleStr.trim().toUpperCase();
            if ("ADMIN".equals(requestedRole)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Không được phép tự đăng ký tài khoản Quản trị viên");
            }
            if ("INTERVIEWER".equals(requestedRole)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Vai trò Người phỏng vấn (INTERVIEWER) chỉ được cấp qua lời mời chính thức từ Doanh nghiệp");
            }
            if ("EMPLOYER".equals(requestedRole)) {
                String cleanCompany = companyName != null ? companyName.trim() : "";
                if (cleanCompany.isEmpty()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập tên doanh nghiệp khi đăng ký tài khoản Nhà tuyển dụng");
                }
                if (companyRepository != null && (companyRepository.findByNameIgnoreCase(cleanCompany).isPresent()
                        || companyRepository.findByName(cleanCompany).isPresent())) {
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            "Doanh nghiệp \"" + cleanCompany + "\" đã tồn tại trên hệ thống. Vui lòng liên hệ Quản trị viên để được cấp tài khoản nhân sự."
                    );
                }
            }
        }
        normalizeAndValidatePhone(phone);
    }

    public void validateRegistrationInput(RegisterRequest request) {
        String uname = request.getUsername() != null ? request.getUsername().trim() : "";
        if (uname.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tên đăng nhập không được để trống");
        }
        if (userRepository.existsByUsername(uname)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tên đăng nhập đã tồn tại trong hệ thống");
        }

        String cleanEmail = request.getEmail() != null ? request.getEmail().trim().toLowerCase() : "";
        if (!isValidEmail(cleanEmail)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập địa chỉ email hợp lệ để xác thực tài khoản");
        }
        if (userRepository.existsByEmail(cleanEmail)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email đã được đăng ký trong hệ thống");
        }
        if (request.getPassword() == null || request.getPassword().length() < 6) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu phải có ít nhất 6 ký tự");
        }

        Role role = Role.CANDIDATE;
        if (request.getRole() != null && !request.getRole().isBlank()) {
            String requestedRole = request.getRole().trim().toUpperCase();
            if ("ADMIN".equals(requestedRole)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Không được phép tự đăng ký tài khoản Quản trị viên");
            }
            if ("INTERVIEWER".equals(requestedRole)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Vai trò Người phỏng vấn (INTERVIEWER) chỉ được cấp qua lời mời chính thức từ Doanh nghiệp");
            }
            if ("EMPLOYER".equals(requestedRole)) {
                role = Role.EMPLOYER;
            } else if ("CANDIDATE".equals(requestedRole)) {
                role = Role.CANDIDATE;
            } else {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vai trò đăng ký không hợp lệ");
            }
        }

        normalizeAndValidatePhone(request.getPhone());

        if (role == Role.EMPLOYER) {
            String cleanCompanyName = request.getCompanyName() != null ? request.getCompanyName().trim() : "";
            if (cleanCompanyName.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập tên doanh nghiệp khi đăng ký tài khoản Nhà tuyển dụng");
            }
            if (companyRepository != null && (companyRepository.findByNameIgnoreCase(cleanCompanyName).isPresent()
                    || companyRepository.findByName(cleanCompanyName).isPresent())) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Doanh nghiệp \"" + cleanCompanyName + "\" đã tồn tại trên hệ thống. Vui lòng liên hệ Quản trị viên để được cấp tài khoản nhân sự."
                );
            }
        }
    }

    public AuthResponse register(RegisterRequest request) {
        validateRegistrationInput(request);

        String uname = request.getUsername().trim();
        String cleanEmail = request.getEmail().trim().toLowerCase();
        String cleanPhone = normalizeAndValidatePhone(request.getPhone());
        Role role = (request.getRole() != null && "EMPLOYER".equalsIgnoreCase(request.getRole().trim()))
                ? Role.EMPLOYER
                : Role.CANDIDATE;
        String cleanCompanyName = role == Role.EMPLOYER && request.getCompanyName() != null
                ? request.getCompanyName().trim()
                : null;

        User user = User.builder()
                .username(uname)
                .password(passwordEncoder.encode(request.getPassword()))
                .role(role)
                .email(cleanEmail)
                .phone(cleanPhone)
                .fullName(request.getFullName())
                .companyName(role == Role.EMPLOYER ? cleanCompanyName : null)
                .displayName(role == Role.EMPLOYER ? cleanCompanyName : request.getFullName())
                .build();

        User saved = userRepository.save(user);
        if (role == Role.EMPLOYER && cleanCompanyName != null && !cleanCompanyName.isBlank()) {
            if (companyRepository != null && companyRepository.findByNameIgnoreCase(cleanCompanyName).isEmpty()) {
                companyRepository.save(Company.builder()
                        .name(cleanCompanyName)
                        .location("Hà Nội")
                        .industry("Công nghệ & Dịch vụ")
                        .verified(false)
                        .status("PENDING")
                        .build());
            }
        }
        String token = jwtService.generateToken(saved);

        return AuthResponse.builder()
                .token(token)
                .user(mapToDto(saved))
                .build();
    }

    public AuthResponse loginGoogle(java.util.Map<String, String> body) {
        String accessToken = body.get("accessToken");
        String idToken = body.get("idToken");
        if ((accessToken == null || accessToken.isBlank()) && (idToken == null || idToken.isBlank())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Thiếu token xác thực từ Google");
        }

        java.util.Map<String, Object> verifiedProfile = verifyGoogleToken(accessToken, idToken);
        String email = verifiedProfile.get("email") != null ? String.valueOf(verifiedProfile.get("email")).trim() : "";
        if (email.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Không thể xác minh email từ tài khoản Google");
        }

        String fullName = verifiedProfile.get("name") != null && !String.valueOf(verifiedProfile.get("name")).isBlank()
                ? String.valueOf(verifiedProfile.get("name")).trim()
                : email.substring(0, Math.max(1, email.indexOf('@')));
        String avatarUrl = verifiedProfile.get("picture") != null ? String.valueOf(verifiedProfile.get("picture")).trim() : null;
        String roleStr = body.getOrDefault("role", "CANDIDATE").toUpperCase();
        Role role = "EMPLOYER".equals(roleStr) ? Role.EMPLOYER : Role.CANDIDATE;
        String companyName = body.get("companyName");

        User user = userRepository.findByEmail(email).orElse(null);
        if (user != null) {
            if (user.getRole() == Role.ADMIN) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tài khoản Quản trị viên không hỗ trợ đăng nhập qua Google");
            }
            if (Boolean.FALSE.equals(user.getEnabled())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tài khoản của bạn đã bị khóa bởi Quản trị viên");
            }
        } else {
            String baseUsername = email.contains("@") ? email.substring(0, email.indexOf('@')) : email;
            String username = baseUsername;
            int count = 1;
            while (userRepository.existsByUsername(username)) {
                username = baseUsername + count++;
            }
            user = User.builder()
                    .username(username)
                    .password(passwordEncoder.encode(java.util.UUID.randomUUID().toString()))
                    .role(role)
                    .email(email)
                    .fullName(fullName)
                    .displayName(role == Role.EMPLOYER && companyName != null ? companyName : fullName)
                    .companyName(role == Role.EMPLOYER ? companyName : null)
                    .avatarUrl(avatarUrl)
                    .build();
            user = userRepository.save(user);
        }

        String token = jwtService.generateToken(user);
        return AuthResponse.builder()
                .token(token)
                .user(mapToDto(user))
                .build();
    }

    @SuppressWarnings("unchecked")
    protected java.util.Map<String, Object> verifyGoogleToken(String accessToken, String idToken) {
        try {
            java.net.http.HttpClient client = java.net.http.HttpClient.newBuilder()
                    .connectTimeout(java.time.Duration.ofSeconds(10))
                    .build();
            java.net.http.HttpRequest request;
            if (accessToken != null && !accessToken.isBlank()) {
                request = java.net.http.HttpRequest.newBuilder()
                        .uri(java.net.URI.create("https://www.googleapis.com/oauth2/v3/userinfo"))
                        .timeout(java.time.Duration.ofSeconds(10))
                        .header("Authorization", "Bearer " + accessToken.trim())
                        .GET()
                        .build();
            } else {
                String encoded = java.net.URLEncoder.encode(idToken.trim(), java.nio.charset.StandardCharsets.UTF_8);
                request = java.net.http.HttpRequest.newBuilder()
                        .uri(java.net.URI.create("https://oauth2.googleapis.com/tokeninfo?id_token=" + encoded))
                        .timeout(java.time.Duration.ofSeconds(10))
                        .GET()
                        .build();
            }
            java.net.http.HttpResponse<String> resp = client.send(request, java.net.http.HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() != 200 || resp.body() == null || resp.body().isBlank()) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Token xác thực Google không hợp lệ hoặc đã hết hạn");
            }
            com.fasterxml.jackson.databind.ObjectMapper mapper = new com.fasterxml.jackson.databind.ObjectMapper();
            java.util.Map<String, Object> parsed = mapper.readValue(resp.body(), java.util.Map.class);
            Object emailVerified = parsed.get("email_verified");
            if (emailVerified != null && "false".equalsIgnoreCase(String.valueOf(emailVerified))) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Email Google chưa được xác minh");
            }
            return parsed;
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Không thể xác thực tài khoản với máy chủ Google");
        }
    }

    public User resolveAccountForPasswordReset(String identifier) {
        String clean = identifier != null ? identifier.trim() : "";
        if (clean.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập email hoặc tên đăng nhập");
        }
        User user = userRepository.findByIdentifier(clean)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy tài khoản khớp với email hoặc tên đăng nhập này"
                ));
        if (user.getRole() == Role.ADMIN) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Tài khoản Quản trị viên không hỗ trợ đặt lại mật khẩu qua biểu mẫu công khai"
            );
        }
        if (Boolean.FALSE.equals(user.getEnabled())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Tài khoản của bạn đã bị khóa. Vui lòng liên hệ Quản trị viên"
            );
        }
        return user;
    }

    public User resetPasswordByIdentifier(String identifier, String newPassword) {
        if (newPassword == null || newPassword.length() < 6) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu mới phải có ít nhất 6 ký tự");
        }
        User user = resolveAccountForPasswordReset(identifier);
        user.setPassword(passwordEncoder.encode(newPassword));
        return userRepository.save(user);
    }

    public void resetPasswordByEmail(String email, String newPassword) {
        resetPasswordByIdentifier(email, newPassword);
    }

    public boolean existsAccountByEmail(String email) {
        return email != null && !email.isBlank() && userRepository.findByIdentifier(email.trim()).isPresent();
    }

    public UserDto mapToDto(User user) {
        List<UserDto.InterviewerMembershipDto> activeMemberships = Collections.emptyList();
        boolean isInterviewer = false;
        if (companyMemberRepository != null && user.getId() != null) {
            List<CompanyMember> members = companyMemberRepository.findByUserIdAndStatus(user.getId(), "ACTIVE");
            activeMemberships = members.stream()
                    .map(m -> UserDto.InterviewerMembershipDto.builder()
                            .memberId(m.getId())
                            .companyId(m.getCompany() != null ? m.getCompany().getId() : null)
                            .companyName(m.getCompany() != null ? m.getCompany().getName() : null)
                            .role(m.getRole())
                            .status(m.getStatus())
                            .build())
                    .toList();
            isInterviewer = members.stream().anyMatch(m -> "INTERVIEWER".equalsIgnoreCase(m.getRole()));
        } else if (user.getRole() == Role.INTERVIEWER) {
            isInterviewer = true;
        }

        return UserDto.builder()
                .id(user.getId())
                .username(user.getUsername())
                .role(user.getRole().name())
                .fullName(user.getFullName())
                .displayName(user.getDisplayName() != null ? user.getDisplayName() : user.getFullName())
                .companyName(user.getCompanyName())
                .avatarUrl(user.getAvatarUrl())
                .email(user.getEmail())
                .phone(user.getPhone())
                .enabled(user.getEnabled() == null ? Boolean.TRUE : user.getEnabled())
                .createdAt(user.getCreatedAt())
                .isInterviewer(isInterviewer)
                .memberships(activeMemberships)
                .build();
    }
}
