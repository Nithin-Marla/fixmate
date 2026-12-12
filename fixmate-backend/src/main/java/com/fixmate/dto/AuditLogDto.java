package com.fixmate.dto;

import com.fixmate.entity.AuditLog;
import com.fixmate.entity.User;

import java.time.LocalDateTime;

public record AuditLogDto(Long id, String action, String entityType, Long entityId,
                          String description, Actor actor, LocalDateTime timestamp) {
    public record Actor(String firstName, String lastName) {}

    public static AuditLogDto from(AuditLog log) {
        User user = log.getActor();
        Actor actor = user == null ? null : new Actor(user.getFirstName(), user.getLastName());
        return new AuditLogDto(log.getId(), log.getAction(), log.getEntityType(), log.getEntityId(),
                log.getDescription(), actor, log.getTimestamp());
    }
}
