package com.fixmate.dto;

import com.fixmate.enums.KycStatus;
import jakarta.validation.constraints.NotNull;

public record UpdateKycStatusRequest(@NotNull KycStatus status) {}
