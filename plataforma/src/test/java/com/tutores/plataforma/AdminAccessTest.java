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
