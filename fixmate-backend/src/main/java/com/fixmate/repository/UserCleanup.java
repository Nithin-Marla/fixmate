package com.fixmate.repository;

public interface UserCleanup {
    void deleteUserDependents(Long userId);
}
