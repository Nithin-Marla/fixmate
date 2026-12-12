package com.fixmate.controller;

import com.fixmate.dto.AuthenticationRequest;
import com.fixmate.dto.AuthenticationResponse;
import com.fixmate.dto.DeleteAccountRequest;
import com.fixmate.dto.RegisterRequest;
import com.fixmate.dto.UpdateEmailRequest;
import com.fixmate.response.ApiResponse;
import com.fixmate.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService service;

    @PostMapping("/register")
    public ResponseEntity<ApiResponse<AuthenticationResponse>> register(
            @Valid @RequestBody RegisterRequest request
    ) {
        AuthenticationResponse response = service.register(request);
        return ResponseEntity.ok(ApiResponse.success("User registered successfully", response));
    }

    @PostMapping("/authenticate")
    public ResponseEntity<ApiResponse<AuthenticationResponse>> authenticate(
            @RequestBody AuthenticationRequest request
    ) {
        AuthenticationResponse response = service.authenticate(request);
        return ResponseEntity.ok(ApiResponse.success("User authenticated successfully", response));
    }

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<AuthenticationResponse>> getProfile() {
        AuthenticationResponse profile = service.getProfile();
        return ResponseEntity.ok(ApiResponse.success("Profile loaded", profile));
    }

    @PutMapping("/email")
    public ResponseEntity<ApiResponse<AuthenticationResponse>> updateEmail(
            @Valid @RequestBody UpdateEmailRequest request
    ) {
        AuthenticationResponse response = service.updateEmail(request);
        return ResponseEntity.ok(ApiResponse.success("Email updated successfully", response));
    }

    @DeleteMapping("/account")
    public ResponseEntity<ApiResponse<Void>> deleteAccount(
            @RequestBody DeleteAccountRequest request
    ) {
        service.deleteAccount(request);
        return ResponseEntity.ok(ApiResponse.success("Account deleted successfully", null));
    }
}
