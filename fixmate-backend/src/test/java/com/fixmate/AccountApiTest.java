package com.fixmate;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fixmate.config.ApplicationConfig;
import com.fixmate.config.SecurityConfig;
import com.fixmate.controller.AdminController;
import com.fixmate.controller.AuthController;
import com.fixmate.service.AdminService;
import com.fixmate.dto.AuthenticationRequest;
import com.fixmate.dto.RegisterRequest;
import com.fixmate.entity.User;
import com.fixmate.enums.Role;
import com.fixmate.repository.UserRepository;
import com.fixmate.service.AuthService;
import com.fixmate.service.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.NullSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = {AuthController.class, AdminController.class},
        properties = "JWT_SECRET=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")
@Import({SecurityConfig.class, ApplicationConfig.class, AuthService.class, JwtService.class})
class AccountApiTest {
    private static final String AUTH = "/api/v1/auth";
    private static final String EMAIL = "customer@gmail.com";
    private static final String PASSWORD = "Example1!";
    @Autowired MockMvc mvc;
    @Autowired JwtService jwt;
    @Autowired ObjectMapper json;
    @Autowired PasswordEncoder passwords;
    @MockBean UserRepository users;
    @MockBean AdminService admin;
    private User user;

    @BeforeEach
    void setUp() {
        user = User.builder().id(1L).email(EMAIL).role(Role.ROLE_CUSTOMER).build();
    }

    private RegisterRequest registration(Role role) {
        return new RegisterRequest("Alex", "Smith", EMAIL, PASSWORD, "+12345678901", role);
    }

    @ParameterizedTest
    @NullSource
    @EnumSource(value = Role.class, names = "ROLE_ADMIN")
    void rejectsNonPublicRoles(Role role) throws Exception {
        mvc.perform(post(AUTH + "/register").contentType(APPLICATION_JSON)
                        .content(json.writeValueAsBytes(registration(role))))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.success").value(false));
        verifyNoInteractions(users);
    }

    @ParameterizedTest
    @EnumSource(value = Role.class, names = {"ROLE_CUSTOMER", "ROLE_SERVICE_PARTNER"})
    void acceptsPublicRoles(Role role) throws Exception {
        when(users.save(any(User.class))).thenAnswer(invocation -> {
            User saved = invocation.getArgument(0);
            saved.setId(1L);
            return saved;
        });
        mvc.perform(post(AUTH + "/register").contentType(APPLICATION_JSON)
                        .content(json.writeValueAsBytes(registration(role))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.role").value(role.name()))
                .andExpect(jsonPath("$.data.token").isNotEmpty());
    }

    @Test
    void fieldErrorsAreFailures() throws Exception {
        mvc.perform(post(AUTH + "/register").contentType(APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.data.email").exists());
    }

    @Test
    void disabledAccountsCannotLoginOrUseEarlierTokens() throws Exception {
        String token = jwt.generateToken(user);
        user.setActive(false);
        user.setPassword(passwords.encode(PASSWORD));
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        when(users.findById(1L)).thenReturn(Optional.of(user));
        mvc.perform(post(AUTH + "/authenticate").contentType(APPLICATION_JSON)
                        .content(json.writeValueAsBytes(new AuthenticationRequest(EMAIL, PASSWORD))))
                .andExpect(status().isUnauthorized());
        mvc.perform(get(AUTH + "/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void accountRoutesRequireAuthentication() throws Exception {
        mvc.perform(get(AUTH + "/me").header("Authorization", "Bearer invalid"))
                .andExpect(status().isUnauthorized());
        mvc.perform(put(AUTH + "/email")).andExpect(status().isUnauthorized());
        mvc.perform(delete(AUTH + "/account")).andExpect(status().isUnauthorized());
    }

    @Test
    void tokenIsBoundToOriginalAccountAndEmail() throws Exception {
        String header = "Bearer " + jwt.generateToken(user);
        when(users.findById(1L)).thenReturn(Optional.of(user));
        mvc.perform(get(AUTH + "/me").header("Authorization", header))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.email").value(EMAIL));
        user.setEmail("changed@gmail.com");
        mvc.perform(get(AUTH + "/me").header("Authorization", header))
                .andExpect(status().isUnauthorized());
        when(users.findById(1L)).thenReturn(Optional.empty());
        mvc.perform(get(AUTH + "/me").header("Authorization", header))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void unexpectedFailuresAreNotReturnedToClients() throws Exception {
        when(users.findByEmail(EMAIL)).thenThrow(new IllegalStateException("internal detail"));
        mvc.perform(post(AUTH + "/authenticate").contentType(APPLICATION_JSON)
                        .content(json.writeValueAsBytes(new AuthenticationRequest(EMAIL, PASSWORD))))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.message").value("An unexpected error occurred."));
    }

    @Test
    void accountStatusRequiresAdminAndExplicitBoolean() throws Exception {
        when(users.findById(1L)).thenReturn(Optional.of(user));
        String path = "/api/v1/admin/users/2/status";
        mvc.perform(patch(path).header("Authorization", "Bearer " + jwt.generateToken(user))
                        .contentType(APPLICATION_JSON).content("{\"status\":true}"))
                .andExpect(status().isForbidden());
        user.setRole(Role.ROLE_ADMIN);
        mvc.perform(patch(path).header("Authorization", "Bearer " + jwt.generateToken(user))
                        .contentType(APPLICATION_JSON).content("{\"status\":\"invalid\"}"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(admin);
        mvc.perform(patch(path).header("Authorization", "Bearer " + jwt.generateToken(user))
                        .contentType(APPLICATION_JSON).content("{\"status\":\"false\"}"))
                .andExpect(status().isOk());
        verify(admin).toggleUserStatus(user, 2L, false);
    }
}
