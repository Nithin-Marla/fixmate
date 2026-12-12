package com.fixmate.exception;

/** Expected request failures with messages safe to display to clients. */
public class BadRequestException extends RuntimeException {
    public BadRequestException(String message) {
        super(message);
    }
}
