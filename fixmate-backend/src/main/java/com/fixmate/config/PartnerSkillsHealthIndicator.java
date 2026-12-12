package com.fixmate.config;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.actuate.health.Health;
import org.springframework.boot.actuate.health.HealthIndicator;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component("partnerSkills")
@RequiredArgsConstructor
public class PartnerSkillsHealthIndicator implements HealthIndicator {
    private final JdbcTemplate jdbc;

    @Override
    public Health health() {
        // Hibernate can finish booting after a failed collection-table migration.
        try {
            jdbc.queryForList("SELECT profile_id, skill_index, skill FROM partner_skills WHERE 1 = 0");
            return Health.up().build();
        } catch (org.springframework.dao.DataAccessException ex) {
            return Health.down().build();
        }
    }
}
