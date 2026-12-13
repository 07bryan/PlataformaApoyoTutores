package com.tutores.plataforma;

import com.tutores.plataforma.controller.AuthController;
import com.tutores.plataforma.model.Usuario;
import com.tutores.plataforma.repository.UsuarioRepository;
import com.tutores.plataforma.service.AdminSessions;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AdminAccessTest {
    @Test
    void compatibleConConvex() {
        String hash = "pbkdf2$0123456789abcdef0123456789abcdef$4f1b5f7f3504e9d6ad0bd1d0b4d14dad51ebe2582b4264470a0ed4ce95a1cef8";
        assertTrue(com.tutores.plataforma.service.Passwords.matches("Prueba-ñ-123", hash));
        assertFalse(com.tutores.plataforma.service.Passwords.matches("otra", hash));
    }

    @Test
    void soloAdministradoresObtienenSesionRevocable() {
        var repo = mock(UsuarioRepository.class);
        var sessions = new AdminSessions();
        var auth = new AuthController(repo, sessions);
        var usuario = new Usuario();
        usuario.setNombre("Test");
        usuario.setPassword("test");
        usuario.setRol("TUTOR");
        when(repo.findByCorreo("test@example.org")).thenReturn(Optional.of(usuario));
        var datos = Map.of("correo", "test@example.org", "password", "test");
        assertEquals(401, auth.login(datos).getStatusCode().value());
        for (String rol : new String[]{"ADMIN", "SUPER_ADMIN"}) {
            usuario.setRol(rol);
            var request = new MockHttpServletRequest("POST", "/api/recursos/subir");
            request.addHeader("rol-admin", "SUPER_ADMIN");
            assertFalse(sessions.preHandle(request, new MockHttpServletResponse(), null));
            var body = (Map<?, ?>) auth.login(datos).getBody();
            String authorization = "Bearer " + body.get("token");
            request.addHeader("Authorization", authorization);
            assertTrue(sessions.preHandle(request, new MockHttpServletResponse(), null));
            assertEquals(rol, request.getAttribute("rol-admin"));
            auth.logout(authorization);
            assertFalse(sessions.preHandle(request, new MockHttpServletResponse(), null));
        }
    }
}
