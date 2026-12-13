package com.tutores.plataforma.service;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.HandlerInterceptor;

import java.time.Instant;
import java.time.Duration;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class AdminSessions implements HandlerInterceptor {
    private record Session(String userId, String rol, Instant expires) {}
    private final ConcurrentHashMap<String, Session> sessions = new ConcurrentHashMap<>();

    public String create(String userId, String rol) {
        Instant now = Instant.now();
        sessions.values().removeIf(session -> !session.expires().isAfter(now));
        String token = UUID.randomUUID().toString();
        sessions.put("Bearer " + token, new Session(userId, rol, now.plus(Duration.ofHours(8))));
        return token;
    }

    public void revokeUser(String id) {
        sessions.values().removeIf(session -> id.equals(session.userId()));
    }

    public void revoke(String authorization) {
        sessions.remove(authorization);
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if ("OPTIONS".equals(request.getMethod())) return true;
        String header = request.getHeader("Authorization");
        Session session = header == null ? null : sessions.get(header);
        if (session == null || !session.expires().isAfter(Instant.now())) {
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            return false;
        }
        request.setAttribute("usuario-id", session.userId());
        request.setAttribute("rol-admin", session.rol());
        return true;
    }
}
