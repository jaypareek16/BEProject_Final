package com.beproject.lawyerRegistration.Lawyer_Registration.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class RateLimitFilter extends OncePerRequestFilter {

    private static final Pattern CHAT_POST = Pattern.compile("^/Lawyers/requests/\\d+/(chat|lawyer-chat)(/.*)?$");
    private static final Pattern VAKALATNAMA_APPROVE = Pattern.compile("^/Lawyers/requests/\\d+/vakalatnama/approve$");
    private static final Pattern RESPOND = Pattern.compile("^/Lawyers/requests/\\d+/respond$");
    private static final Pattern HEARING_UPDATE = Pattern.compile("^/Lawyers/accepted-cases/\\d+/hearing$");

    private final RateLimitService rateLimitService;

    public RateLimitFilter(RateLimitService rateLimitService) {
        this.rateLimitService = rateLimitService;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            filterChain.doFilter(request, response);
            return;
        }

        RateLimitTier tier = resolveTier(request.getMethod(), request.getRequestURI());
        if (tier == null) {
            filterChain.doFilter(request, response);
            return;
        }

        String clientKey = resolveClientKey(request);
        if (!rateLimitService.tryConsume(clientKey, tier)) {
            response.setStatus(429);
            response.setCharacterEncoding(StandardCharsets.UTF_8.name());
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.setHeader("Retry-After", "60");
            response.getWriter().write(
                    "{\"error\":\"Too many requests. Please try again in a minute.\"}");
            return;
        }

        filterChain.doFilter(request, response);
    }

    static RateLimitTier resolveTier(String method, String path) {
        if (!"POST".equalsIgnoreCase(method) || path == null) {
            return null;
        }

        if ("/clientLogin".equals(path)
                || "/clientRegistration".equals(path)
                || "/Lawyers/login".equals(path)
                || "/Lawyers/lawyerRegistrate".equals(path)) {
            return RateLimitTier.AUTH;
        }

        if ("/Lawyers/request".equals(path)
                || CHAT_POST.matcher(path).matches()
                || VAKALATNAMA_APPROVE.matcher(path).matches()
                || RESPOND.matcher(path).matches()
                || HEARING_UPDATE.matcher(path).matches()) {
            return RateLimitTier.WRITE;
        }

        return null;
    }

    static String resolveClientKey(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            return realIp.trim();
        }
        return request.getRemoteAddr();
    }
}
