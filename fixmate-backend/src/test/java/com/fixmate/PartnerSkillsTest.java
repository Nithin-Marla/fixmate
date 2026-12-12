package com.fixmate;

import com.fixmate.entity.ServicePartnerProfile;
import com.fixmate.entity.User;
import com.fixmate.enums.Role;
import com.fixmate.repository.ServicePartnerProfileRepository;
import com.fixmate.repository.UserRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

@DataJpaTest(properties = {
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
class PartnerSkillsTest {
    @Autowired JdbcTemplate jdbc;
    @Autowired EntityManager entityManager;
    @Autowired UserRepository users;
    @Autowired ServicePartnerProfileRepository profiles;

    @Test
    void skillsHaveAPrimaryKeyAndKeepTheirOrderAfterEditing() {
        var key = jdbc.queryForList("""
                SELECT column_name FROM information_schema.key_column_usage
                WHERE table_name = 'PARTNER_SKILLS' AND constraint_name IN (
                    SELECT constraint_name FROM information_schema.table_constraints
                    WHERE table_name = 'PARTNER_SKILLS' AND constraint_type = 'PRIMARY KEY'
                ) ORDER BY column_name
                """, String.class);
        assertEquals(List.of("PROFILE_ID", "SKILL_INDEX"), key);

        User user = users.save(User.builder().firstName("Test").lastName("Partner")
                .role(Role.ROLE_SERVICE_PARTNER).email("partner@example.org")
                .password("test-hash").phone("1234567890").build());
        var profile = profiles.saveAndFlush(ServicePartnerProfile.builder().user(user)
                .skills(new ArrayList<>(List.of("Plumbing", "Electrical"))).build());
        entityManager.clear();
        var stored = profiles.findById(profile.getId()).orElseThrow();
        assertEquals(List.of("Plumbing", "Electrical"), stored.getSkills());
        stored.getSkills().remove(0);
        profiles.flush();
        entityManager.clear();
        assertEquals(List.of("Electrical"), profiles.findById(profile.getId()).orElseThrow().getSkills());
    }
}
