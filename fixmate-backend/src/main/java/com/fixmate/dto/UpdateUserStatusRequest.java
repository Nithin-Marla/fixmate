package com.fixmate.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record UpdateUserStatusRequest(@NotNull @Pattern(regexp = "(?i)true|false") String status) {}
