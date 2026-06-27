"use client";

// Password requirements
export const PASSWORD_RULES = {
  minLength: 8,
  maxLength: 128,
  requireUppercase: true,
  requireLowercase: true,
  requireNumber: true,
  requireSpecial: true,
};

const SPECIAL_CHARS = '!@#$%^&*()_+-=[]{}|;:,.<>?';

export function validatePassword(password: string): {
  valid: boolean;
  strength: number; // 0-4
  checks: { label: string; passed: boolean }[];
  error?: string;
} {
  const checks = [
    { label: `At least ${PASSWORD_RULES.minLength} characters`, passed: password.length >= PASSWORD_RULES.minLength },
    { label: 'Contains uppercase letter', passed: /[A-Z]/.test(password) },
    { label: 'Contains lowercase letter', passed: /[a-z]/.test(password) },
    { label: 'Contains a number', passed: /[0-9]/.test(password) },
    { label: 'Contains a special character', passed: new RegExp(`[${SPECIAL_CHARS.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}]`).test(password) },
  ];

  const passedCount = checks.filter(c => c.passed).length;
  const strength = Math.min(passedCount, 4); // 0-4

  if (password.length === 0) {
    return { valid: false, strength: 0, checks, error: undefined };
  }

  if (password.length < PASSWORD_RULES.minLength) {
    return { valid: false, strength, checks, error: `Password must be at least ${PASSWORD_RULES.minLength} characters` };
  }

  if (password.length > PASSWORD_RULES.maxLength) {
    return { valid: false, strength, checks, error: `Password must be at most ${PASSWORD_RULES.maxLength} characters` };
  }

  const allPassed = checks.every(c => c.passed);
  return { valid: allPassed, strength, checks, error: allPassed ? undefined : 'Password does not meet all requirements' };
}

const strengthLabels = ['Too weak', 'Weak', 'Fair', 'Strong', 'Very Strong'];
const strengthColors = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-lime-500', 'bg-green-500'];

export function PasswordStrengthBar({ password }: { password: string }) {
  if (!password) return null;

  const { strength, checks } = validatePassword(password);

  return (
    <div className="space-y-2">
      {/* Strength bar */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <span className="text-text-secondary">Password strength</span>
          <span className={`font-semibold ${
            strength === 0 ? 'text-red-400' :
            strength <= 2 ? 'text-orange-400' :
            strength === 3 ? 'text-lime-400' : 'text-green-400'
          }`}>
            {strengthLabels[strength]}
          </span>
        </div>
        <div className="flex gap-1">
          {[0, 1, 2, 3].map(i => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full transition-colors ${
                i < strength ? strengthColors[strength] : 'bg-surface-container-highest'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Requirements checklist */}
      <ul className="space-y-1">
        {checks.map((check, i) => (
          <li key={i} className={`flex items-center gap-2 text-xs ${check.passed ? 'text-tertiary' : 'text-text-secondary'}`}>
            <span className="material-symbols-outlined text-sm">{check.passed ? 'check_circle' : 'radio_button_unchecked'}</span>
            {check.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
