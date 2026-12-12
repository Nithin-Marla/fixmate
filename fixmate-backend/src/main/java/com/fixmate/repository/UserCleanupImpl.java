package com.fixmate.repository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

@RequiredArgsConstructor
class UserCleanupImpl implements UserCleanup {
    private final NamedParameterJdbcTemplate jdbc;

    // Run each statement separately in FK order. MySQL disables multi-query execution by default.
    private static final List<String> DELETES = List.of(
            "DELETE FROM audit_logs WHERE actor_id = :id",
            "DELETE FROM favorites WHERE customer_id = :id OR partner_id = :id",
            """
            DELETE FROM payments WHERE booking_id IN (
                SELECT id FROM bookings WHERE customer_id = :id OR partner_id = :id
            )
            """,
            "DELETE FROM reviews WHERE customer_id = :id OR partner_id = :id",
            "DELETE FROM bookings WHERE customer_id = :id OR partner_id = :id",
            "DELETE FROM notifications WHERE user_id = :id",
            "DELETE FROM warranties WHERE customer_id = :id",
            """
            DELETE FROM partner_skills WHERE profile_id IN (
                SELECT id FROM partner_profiles WHERE user_id = :id
            )
            """,
            "DELETE FROM partner_profiles WHERE user_id = :id",
            "DELETE FROM addresses WHERE user_id = :id"
    );

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void deleteUserDependents(Long userId) {
        var params = Map.of("id", userId);
        for (String sql : DELETES) {
            jdbc.update(sql, params);
        }
    }
}
