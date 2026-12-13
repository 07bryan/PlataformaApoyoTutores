package com.tutores.plataforma.controller;

import com.tutores.plataforma.model.Usuario;
import com.tutores.plataforma.service.Passwords;
import com.tutores.plataforma.repository.UsuarioRepository;
import com.tutores.plataforma.service.AdminSessions;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "*")
public class AuthController {
    private final UsuarioRepository usuarios;
    private final AdminSessions sessions;

    public AuthController(UsuarioRepository usuarios, AdminSessions sessions) {
        this.usuarios = usuarios;
        this.sessions = sessions;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> datos) {
        String password = datos.get("password");
        Usuario usuario = usuarios.findByCorreo(datos.get("correo")).orElse(null);
        if (usuario == null || password == null || password.isBlank()
                || !Passwords.matches(password, usuario.getPassword())
                || !("ADMIN".equals(usuario.getRol()) || "SUPER_ADMIN".equals(usuario.getRol()))) {
            return ResponseEntity.status(401).body(Map.of("error", "Credenciales de administrador incorrectas"));
        }
        if (!usuario.getPassword().startsWith("pbkdf2$")) {
            usuario.setPassword(Passwords.hash(password));
            usuarios.save(usuario);
        }
        return ResponseEntity.ok(Map.of("nombre", usuario.getNombre(), "rol", usuario.getRol(),
                "token", sessions.create(usuario.getId(), usuario.getRol())));
    }

    @GetMapping("/sesion")
    public Map<String, String> sesion(@RequestAttribute("rol-admin") String rol) {
        return Map.of("rol", rol);
    }

    @PostMapping("/logout")
    public void logout(@RequestHeader("Authorization") String authorization) {
        sessions.revoke(authorization);
    }
}
