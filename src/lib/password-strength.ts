/**
 * Password strength validation utilities
 */

export interface PasswordValidationResult {
  valid: boolean;
  error?: string;
  score: number; // 0-5
  checks: {
    length: boolean;
    uppercase: boolean;
    lowercase: boolean;
    number: boolean;
    special: boolean;
  };
}

/**
 * Validate password strength
 * Requirements:
 * - Minimum 8 characters
 * - At least one uppercase letter
 * - At least one lowercase letter
 * - At least one number
 * - At least one special character
 */
export function validatePassword(password: string): PasswordValidationResult {
  const checks = {
    length: password.length >= 8,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[!@#$%^&*(),.?":{}|<>]/.test(password),
  };

  const score = Object.values(checks).filter(Boolean).length;

  const valid = Object.values(checks).every(Boolean);

  let error: string | undefined;
  if (!valid) {
    if (!checks.length) {
      error = 'Password must be at least 8 characters';
    } else if (!checks.uppercase) {
      error = 'Password must contain an uppercase letter';
    } else if (!checks.lowercase) {
      error = 'Password must contain a lowercase letter';
    } else if (!checks.number) {
      error = 'Password must contain a number';
    } else if (!checks.special) {
      error = 'Password must contain a special character (!@#$%^&*(),.?":{}|<>)';
    }
  }

  return {
    valid,
    error,
    score,
    checks,
  };
}

/**
 * Get password strength label
 */
export function getStrengthLabel(score: number): string {
  switch (score) {
    case 0:
    case 1:
      return 'Weak';
    case 2:
      return 'Fair';
    case 3:
      return 'Good';
    case 4:
      return 'Strong';
    case 5:
      return 'Very Strong';
    default:
      return 'Weak';
  }
}

/**
 * Get password strength color
 */
export function getStrengthColor(score: number): string {
  switch (score) {
    case 0:
    case 1:
      return 'bg-red-500';
    case 2:
      return 'bg-orange-500';
    case 3:
      return 'bg-yellow-500';
    case 4:
      return 'bg-green-500';
    case 5:
      return 'bg-emerald-500';
    default:
      return 'bg-red-500';
  }
}