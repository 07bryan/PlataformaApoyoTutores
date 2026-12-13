package com.tutores.plataforma.service;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;

public final class Passwords {
    private static final HexFormat HEX = HexFormat.of();
    private static final SecureRandom RANDOM = new SecureRandom();

    private Passwords() {}

    public static String hash(String password) {
        byte[] salt = new byte[16];
        RANDOM.nextBytes(salt);
        String encoded = HEX.formatHex(salt);
        return "pbkdf2$" + encoded + "$" + HEX.formatHex(derive(password, encoded));
    }

    public static boolean matches(String password, String stored) {
        if (stored == null || password == null || password.length() > 1024) return false;
        // Las cuentas antiguas se actualizan al iniciar sesión.
        if (!stored.startsWith("pbkdf2$")) return stored.equals(password);
        if (!stored.matches("pbkdf2\\$[a-f0-9]{32}\\$[a-f0-9]{64}")) return false;
        return MessageDigest.isEqual(derive(password, stored.substring(7, 39)), HEX.parseHex(stored.substring(40)));
    }

    private static byte[] derive(String password, String salt) {
        var spec = new PBEKeySpec(password.toCharArray(), salt.getBytes(StandardCharsets.UTF_8), 600000, 256);
        try {
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException(ex);
        } finally {
            spec.clearPassword();
        }
    }
}
