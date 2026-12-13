package com.tutores.plataforma.controller;

import com.tutores.plataforma.model.Usuario;
import com.tutores.plataforma.repository.UsuarioRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import com.tutores.plataforma.service.IdService;

import com.tutores.plataforma.service.Passwords;
import com.tutores.plataforma.service.AdminSessions;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/usuarios") // Ruta base más lógica para esta tabla

@CrossOrigin(origins = "*", allowedHeaders = "*")
public class UsuarioController {

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private IdService idService;

    @Autowired
    private AdminSessions sessions;

    // 2. Endpoint para listar todos los usuarios
    @GetMapping("/listar")
    public List<Usuario> listarUsuarios(@RequestAttribute("rol-admin") String rol) {
        if (!"SUPER_ADMIN".equals(rol)) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN);
        return usuarioRepository.findAll();
    }

    @PostMapping("/admin/crear")
    public ResponseEntity<?> crearUsuarioPorAdmin(@RequestBody Map<String, String> datos, @RequestAttribute("rol-admin") String rol) {
        if (!"SUPER_ADMIN".equals(rol)) return ResponseEntity.status(403).build();
        String password = datos.get("password");
        if (password == null || password.length() < 12 || password.length() > 1024 ||
            !("ADMIN".equals(datos.get("rol")) || "SUPER_ADMIN".equals(datos.get("rol")))) {
            return ResponseEntity.badRequest().build();
        }
        Usuario nuevoUsuario = new Usuario();
        String nuevoId = idService.generarNuevoId();
        nuevoUsuario.setId(nuevoId);
        nuevoUsuario.setNombre(datos.get("nombre"));
        nuevoUsuario.setCorreo(datos.get("correo").trim().toLowerCase(java.util.Locale.ROOT));
        nuevoUsuario.setPassword(Passwords.hash(password));
        nuevoUsuario.setRol(datos.get("rol"));

        return ResponseEntity.ok(usuarioRepository.save(nuevoUsuario));
    }

    @DeleteMapping("/eliminar/{id}")
    public ResponseEntity<?> eliminarUsuario(
            @PathVariable String id,
            @RequestAttribute("usuario-id") String currentId,
            @RequestAttribute("rol-admin") String rolDelQueCrea) {

        if (id.equals(currentId) || !"SUPER_ADMIN".equals(rolDelQueCrea)) {
            return ResponseEntity.status(403).body("Acceso denegado.");
        }

        if (!usuarioRepository.existsById(id)) {
            return ResponseEntity.status(404).body("Usuario no encontrado.");
        }

        usuarioRepository.deleteById(id);
        sessions.revokeUser(id);
        return ResponseEntity.ok("Usuario eliminado exitosamente.");
    }
}
