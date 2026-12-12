package com.fixmate;

import com.fixmate.entity.User;
import com.fixmate.enums.Role;
import com.fixmate.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.jdbc.core.JdbcTemplate;

import static org.junit.jupiter.api.Assertions.*;

@DataJpaTest(properties = {
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
class UserCleanupTest {
    @Autowired UserRepository users;
    @Autowired JdbcTemplate jdbc;

    @Test
    void cleanupRemovesOnlyTheSelectedAccountsData() {
        User target = createUser("first@gmail.com", "1234567");
        User other = createUser("second@gmail.com", "7654321");
        for (User user : new User[]{target, other}) {
            jdbc.update("INSERT INTO notifications (user_id, message, is_read, created_at) VALUES (?, ?, false, CURRENT_TIMESTAMP)",
                    user.getId(), "Example");
        }

        users.deleteUserDependents(target.getId());
        users.delete(target);
        users.flush();

        assertFalse(users.existsById(target.getId()));
        assertTrue(users.existsById(other.getId()));
        assertEquals(other.getId(), jdbc.queryForObject("SELECT user_id FROM notifications", Long.class));
    }

    private User createUser(String email, String phone) {
        return users.saveAndFlush(User.builder().email(email).phone(phone).role(Role.ROLE_CUSTOMER)
                .firstName("Test").lastName("User").password("test-hash").build());
    }
}
