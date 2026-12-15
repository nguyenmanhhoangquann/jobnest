package com.jobnest.service;

import com.jobnest.dto.AuthRequest;
import com.jobnest.dto.AuthResponse;
import com.jobnest.dto.RegisterRequest;
import com.jobnest.dto.UserDto;
import com.jobnest.entity.Company;
import com.jobnest.entity.Role;
import com.jobnest.entity.User;
import com.jobnest.repository.CompanyRepository;
import com.jobnest.repository.UserRepository;
import com.jobnest.security.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final CompanyRepository companyRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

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

        String token = jwtService.generateToken(user);
        return AuthResponse.builder()
                .token(token)
                .user(mapToDto(user))
                .build();
    }

    public AuthResponse register(RegisterRequest request) {
        String uname = request.getUsername() != null ? request.getUsername().trim() : "";
        if (uname.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tên đăng nhập không được để trống");
        }
        if (userRepository.existsByUsername(uname)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tên đăng nhập đã tồn tại trong hệ thống");
        }
        if (request.getEmail() != null && !request.getEmail().trim().isEmpty() && userRepository.existsByEmail(request.getEmail().trim())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email đã được đăng ký trong hệ thống");
        }

        Role role = Role.CANDIDATE;
        if (request.getRole() != null && !request.getRole().isBlank()) {
            String requestedRole = request.getRole().trim().toUpperCase();
            if ("ADMIN".equals(requestedRole)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Không được phép tự đăng ký tài khoản Quản trị viên");
            }
            if ("EMPLOYER".equals(requestedRole)) {
                role = Role.EMPLOYER;
            } else if ("CANDIDATE".equals(requestedRole)) {
                role = Role.CANDIDATE;
            } else {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vai trò đăng ký không hợp lệ");
            }
        }

        User user = User.builder()
                .username(request.getUsername().trim())
                .password(passwordEncoder.encode(request.getPassword()))
                .role(role)
                .email(request.getEmail())
                .phone(request.getPhone())
                .fullName(request.getFullName())
                .companyName(role == Role.EMPLOYER ? request.getCompanyName() : null)
                .displayName(role == Role.EMPLOYER && request.getCompanyName() != null ? request.getCompanyName() : request.getFullName())
                .build();

        User saved = userRepository.save(user);
        if (role == Role.EMPLOYER && saved.getCompanyName() != null && !saved.getCompanyName().isBlank()) {
            String cname = saved.getCompanyName().trim();
            if (companyRepository != null && companyRepository.findByName(cname).isEmpty()) {
                companyRepository.save(Company.builder()
                        .name(cname)
                        .location("Hà Nội")
                        .industry("Công nghệ & Dịch vụ")
                        .verified(false)
                        .status("PENDING")
                        .logoUrl("/images/companies/fpt.svg")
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
        String email = body.get("email");
        if (email == null || email.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email không được để trống");
        }
        email = email.trim();
        String fullName = body.getOrDefault("fullName", body.getOrDefault("name", "Người dùng Google"));
        String avatarUrl = body.get("avatarUrl");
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

    public UserDto mapToDto(User user) {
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
                .build();
    }
}
