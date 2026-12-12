package com.fixmate.service;

import com.fixmate.entity.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.JwtParser;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.security.Key;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.Optional;

@Service
public class JwtService {
    private static final Duration TOKEN_LIFETIME = Duration.ofDays(1);
    private final Key signingKey;
    private final JwtParser parser;

    public JwtService(@Value("${JWT_SECRET}") String secret) {
        signingKey = Keys.hmacShaKeyFor(Decoders.BASE64.decode(secret));
        parser = Jwts.parserBuilder().setSigningKey(signingKey).build();
    }

    public String generateToken(User user) {
        Instant now = Instant.now();
        return Jwts.builder()
                .setSubject(user.getEmail())
                .claim("uid", user.getId())
                .setIssuedAt(Date.from(now))
                .setExpiration(Date.from(now.plus(TOKEN_LIFETIME)))
                .signWith(signingKey, SignatureAlgorithm.HS256)
                .compact();
    }

    // An email can be reassigned after an account change. Require both identifiers.
    public record Identity(Long userId, String email) {}

    public Optional<Identity> verify(String token) {
        try {
            Claims claims = parser.parseClaimsJws(token).getBody();
            Long id = claims.get("uid", Long.class);
            String email = claims.getSubject();
            if (id == null || email == null || email.isBlank() || claims.getExpiration() == null) {
                return Optional.empty();
            }
            return Optional.of(new Identity(id, email));
        } catch (JwtException | IllegalArgumentException ex) {
            return Optional.empty();
        }
    }
}
