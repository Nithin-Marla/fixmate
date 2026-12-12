package com.fixmate;

import com.fixmate.dto.ProcessPaymentRequest;
import com.fixmate.entity.Booking;
import com.fixmate.entity.Payment;
import com.fixmate.entity.User;
import com.fixmate.enums.PaymentMethod;
import com.fixmate.enums.Role;
import com.fixmate.repository.BookingRepository;
import com.fixmate.repository.PaymentRepository;
import com.fixmate.service.AuditLogService;
import com.fixmate.service.PaymentService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class PaymentAccessTest {
    private final BookingRepository bookings = mock(BookingRepository.class);
    private final PaymentRepository payments = mock(PaymentRepository.class);
    private final PaymentService service = new PaymentService(payments, bookings, mock(AuditLogService.class));
    private final User customer = User.builder().id(1L).role(Role.ROLE_CUSTOMER).build();
    private final User partner = User.builder().id(2L).role(Role.ROLE_SERVICE_PARTNER).build();
    private final Booking booking = Booking.builder().id(5L).customer(customer).partner(partner).build();

    @BeforeEach
    void setUp() {
        when(bookings.findById(5L)).thenReturn(Optional.of(booking));
    }

    @Test
    void unrelatedUsersCannotReadOrProcessPayments() {
        User other = User.builder().id(3L).role(Role.ROLE_CUSTOMER).build();
        ProcessPaymentRequest request = ProcessPaymentRequest.builder().bookingId(5L).build();
        assertThrows(AccessDeniedException.class, () -> service.getPaymentForBooking(5L, other));
        assertThrows(AccessDeniedException.class, () -> service.processPayment(other, request));
        verifyNoInteractions(payments);
    }

    @Test
    void participantsAndAdminsCanSeePaymentDetails() {
        Payment payment = Payment.builder().id(10L).booking(booking).method(PaymentMethod.CASH).build();
        when(payments.findByBookingId(5L)).thenReturn(Optional.of(payment));
        User admin = User.builder().id(4L).role(Role.ROLE_ADMIN).build();
        for (User user : new User[]{customer, partner, admin}) {
            assertEquals(10L, service.getPaymentForBooking(5L, user).getId());
        }
    }
}
