import type { SignInInput, SignUpInput } from '../types/auth.types';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateSignInInput(
    input: SignInInput,
): Record<string, string> {
    const errors: Record<string, string> = {};

    if (!input.email || !input.email.trim()) {
        errors.email = 'Enter your email address.';
    } else if (!EMAIL_REGEX.test(input.email.trim())) {
        errors.email = 'That email address does not look right.';
    }

    if (!input.password) {
        errors.password = 'Enter your password.';
    } else if (input.password.length < 6) {
        errors.password = 'Passwords are at least 6 characters.';
    }

    return errors;
}

export function validateSignUpInput(
    input: SignUpInput,
): Record<string, string> {
    const errors: Record<string, string> = {};

    if (!input.name || !input.name.trim()) {
        errors.name = 'Enter your name.';
    } else if (input.name.trim().length < 2) {
        errors.name = 'Names need at least 2 characters.';
    }

    if (!input.email || !input.email.trim()) {
        errors.email = 'Enter your email address.';
    } else if (!EMAIL_REGEX.test(input.email.trim())) {
        errors.email = 'That email address does not look right.';
    }

    if (!input.password) {
        errors.password = 'Enter your password.';
    } else if (input.password.length < 8) {
        errors.password = 'Use at least 8 characters.';
    }

    if (!input.passwordConfirm) {
        errors.passwordConfirm = 'Confirm your password.';
    } else if (input.password !== input.passwordConfirm) {
        errors.passwordConfirm = 'The passwords do not match.';
    }

    return errors;
}
