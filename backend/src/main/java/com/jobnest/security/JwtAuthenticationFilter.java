package com.jobnest.security;

import com.jobnest.entity.Role;
import com.jobnest.entity.User;
import com.jobnest.repository.CompanyMemberRepository;
import com.jobnest.repository.UserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final CompanyMemberRepository companyMemberRepository;

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {
        final String authHeader = request.getHeader("Authorization");
        final String jwt;
        final String username;

        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        jwt = authHeader.substring(7);
        try {
            username = jwtService.extractUsername(jwt);
            if (username != null && SecurityContextHolder.getContext().getAuthentication() == null) {
                User user = userRepository.findByUsername(username).orElse(null);
                if (user != null && !Boolean.FALSE.equals(user.getEnabled()) && jwtService.isTokenValid(jwt, user.getUsername())) {
                    boolean hasActiveInterviewerMembership = companyMemberRepository
                            .existsByUserIdAndRoleAndStatus(user.getId(), "INTERVIEWER", "ACTIVE");

                    // Nếu là tài khoản INTERVIEWER thuần nhưng toàn bộ tư cách thành viên đã bị vô hiệu hóa / thu hồi
                    if (user.getRole() == Role.INTERVIEWER && !hasActiveInterviewerMembership) {
                        filterChain.doFilter(request, response);
                        return;
                    }

                    List<SimpleGrantedAuthority> authorities = new ArrayList<>();
                    authorities.add(new SimpleGrantedAuthority("ROLE_" + user.getRole().name()));
                    if (hasActiveInterviewerMembership && user.getRole() != Role.INTERVIEWER) {
                        authorities.add(new SimpleGrantedAuthority("ROLE_INTERVIEWER"));
                    }

                    UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                            user,
                            null,
                            authorities
                    );
                    authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(authToken);
                }
            }
        } catch (Exception e) {
            // Invalid token, do not set authentication
        }

        filterChain.doFilter(request, response);
    }
}
