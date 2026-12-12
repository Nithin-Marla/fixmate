package com.fixmate.controller;

import com.fixmate.exception.BadRequestException;
import com.fixmate.dto.*;
import com.fixmate.enums.BookingStatus;
import com.fixmate.entity.User;
import com.fixmate.response.ApiResponse;
import com.fixmate.service.BookingService;
import com.fixmate.service.PaymentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/bookings")
@RequiredArgsConstructor
public class BookingController {

    private final BookingService bookingService;
    private final PaymentService paymentService;

    @PostMapping("/emergency")
    public ResponseEntity<ApiResponse<BookingResponseDto>> createEmergencyBooking(
            @AuthenticationPrincipal User customer,
            @RequestBody EmergencyBookingRequestDto request
    ) {
        BookingResponseDto booking = bookingService.createEmergencyBooking(customer, request);
        return ResponseEntity.ok(ApiResponse.success("Emergency Booking created successfully. Partner assigned.", booking));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<BookingResponseDto>> createBooking(
            @AuthenticationPrincipal User customer,
            @RequestBody BookingRequestDto request
    ) {
        BookingResponseDto booking = bookingService.createBooking(customer, request);
        return ResponseEntity.ok(ApiResponse.success("Booking created successfully", booking));
    }

    @GetMapping("/customer")
    public ResponseEntity<ApiResponse<List<BookingResponseDto>>> getCustomerBookings(
            @AuthenticationPrincipal User customer
    ) {
        List<BookingResponseDto> bookings = bookingService.getCustomerBookings(customer);
        return ResponseEntity.ok(ApiResponse.success("Customer bookings fetched successfully", bookings));
    }

    @GetMapping("/partner")
    public ResponseEntity<ApiResponse<List<BookingResponseDto>>> getPartnerBookings(
            @AuthenticationPrincipal User partner
    ) {
        List<BookingResponseDto> bookings = bookingService.getPartnerBookings(partner);
        return ResponseEntity.ok(ApiResponse.success("Partner bookings fetched successfully", bookings));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<ApiResponse<BookingResponseDto>> updateBookingStatus(
            @PathVariable Long id,
            @AuthenticationPrincipal User user,
            @Valid @RequestBody UpdateBookingStatusRequest request
    ) {
        BookingStatus status = request.status();
        BookingResponseDto updatedBooking = bookingService.updateBookingStatus(id, user, status);
        return ResponseEntity.ok(ApiResponse.success("Booking status updated successfully", updatedBooking));
    }
    @PostMapping("/{id}/location")
    public ResponseEntity<ApiResponse<BookingResponseDto>> updateBookingLocation(
            @PathVariable Long id,
            @AuthenticationPrincipal User partner,
            @RequestBody BookingLocationUpdateRequest request
    ) {
        BookingResponseDto updatedBooking = bookingService.updateBookingLocation(id, partner, request);
        return ResponseEntity.ok(ApiResponse.success("Location updated successfully", updatedBooking));
    }

    @PostMapping("/{id}/tracking/stream")
    public ResponseEntity<ApiResponse<java.util.Map<String, String>>> createTrackingStream(
            @PathVariable Long id,
            @AuthenticationPrincipal User user
    ) {
        String ticket = bookingService.createTrackingStream(id, user);
        return ResponseEntity.ok(ApiResponse.success("Live stream opened", java.util.Map.of(
                "streamId", ticket,
                "url", "/bookings/tracking/stream/" + ticket
        )));
    }

    @GetMapping(value = "/tracking/stream/{streamId}", produces = org.springframework.http.MediaType.TEXT_EVENT_STREAM_VALUE)
    public org.springframework.web.servlet.mvc.method.annotation.SseEmitter streamTrackingLocation(@PathVariable String streamId) {
        org.springframework.web.servlet.mvc.method.annotation.SseEmitter emitter = bookingService.getTrackingStream(streamId);
        if (emitter == null) {
            throw new BadRequestException("Live stream not found or expired.");
        }
        return emitter;
    }

    @PostMapping("/{id}/cancel")
    public ResponseEntity<ApiResponse<BookingResponseDto>> cancelBooking(
            @PathVariable Long id,
            @AuthenticationPrincipal User user,
            @RequestBody(required = false) CancelBookingRequest request
    ) {
        BookingResponseDto cancelled = bookingService.cancelBooking(id, user, request);
        return ResponseEntity.ok(ApiResponse.success("Booking cancelled successfully", cancelled));
    }

    @PostMapping("/{id}/reschedule")
    public ResponseEntity<ApiResponse<BookingResponseDto>> rescheduleBooking(
            @PathVariable Long id,
            @AuthenticationPrincipal User user,
            @RequestBody RescheduleBookingRequest request
    ) {
        BookingResponseDto rescheduled = bookingService.rescheduleBooking(id, user, request);
        return ResponseEntity.ok(ApiResponse.success("Booking rescheduled successfully", rescheduled));
    }

    @GetMapping("/{id}/payment")
    public ResponseEntity<ApiResponse<PaymentResponseDto>> getPayment(
            @PathVariable Long id,
            @AuthenticationPrincipal User user
    ) {
        PaymentResponseDto payment = paymentService.getPaymentForBooking(id, user);
        return ResponseEntity.ok(ApiResponse.success("Payment details fetched", payment));
    }

    @PostMapping("/{id}/pay")
    public ResponseEntity<ApiResponse<PaymentResponseDto>> processPayment(
            @PathVariable Long id,
            @AuthenticationPrincipal User user,
            @RequestBody ProcessPaymentRequest request
    ) {
        request.setBookingId(id);
        PaymentResponseDto payment = paymentService.processPayment(user, request);
        return ResponseEntity.ok(ApiResponse.success("Payment processed successfully", payment));
    }
}
