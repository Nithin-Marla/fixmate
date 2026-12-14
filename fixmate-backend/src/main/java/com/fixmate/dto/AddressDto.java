package com.fixmate.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class AddressDto {
    private Long id;
    private String buildingName;
    private String street;
    private String city;
    private String state;
    private String zipCode;
    private String country;
    // The client reads/writes "isDefault"; "default" is still accepted so older
    // saved payloads and other tools keep working.
    @JsonProperty("isDefault")
    @JsonAlias("default")
    private boolean isDefault;
    private Double latitude;
    private Double longitude;
}
