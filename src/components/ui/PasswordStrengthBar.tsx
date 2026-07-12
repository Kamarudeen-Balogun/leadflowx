"use client";

import { validatePassword, getStrengthLabel, getStrengthColor } from '@/lib/password-strength';

export interface PasswordStrengthBarProps {
  password: string;
  className?: string;
}

export function PasswordStrengthBar({ password, className = '' }: PasswordStrengthBarProps) {
  const { score, checks } = validatePassword(password);

  if (!password) {
    return null;
  }

  const strengthColor = getStrengthColor(score);
  const strengthLabel = getStrengthLabel(score);

  return (
    <div className={`space-y-2 ${className}`}>
      {/* Strength bar */}
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((level) => (
          <div
            key={level}
            className={`h-1 flex-1 rounded-full transition-colors ${
              level <= score ? strengthColor : 'bg-surface-container-high'
            }`}
          />
        ))}
      </div>

      {/* Strength label */}
      <div className="flex justify-between items-center text-xs">
        <span className="text-text-secondary">Strength:</span>
        <span className={`font-medium ${
          score <= 1 ? 'text-red-400' :
          score === 2 ? 'text-orange-400' :
          score === 3 ? 'text-yellow-400' :
          'text-green-400'
        }`}>
          {strengthLabel}
        </span>
      </div>

      {/* Requirements checklist */}
      <div className="grid grid-cols-2 gap-1 text-xs">
        <div className={`flex items-center gap-1 ${checks.length ? 'text-green-400' : 'text-text-secondary'}`}>
          <span className="material-symbols-outlined text-sm">{checks.length ? 'check' : 'close'}</span>
          8+ characters
        </div>
        <div className={`flex items-center gap-1 ${checks.uppercase ? 'text-green-400' : 'text-text-secondary'}`}>
          <span className="material-symbols-outlined text-sm">{checks.uppercase ? 'check' : 'close'}</span>
          Uppercase
        </div>
        <div className={`flex items-center gap-1 ${checks.lowercase ? 'text-green-400' : 'text-text-secondary'}`}>
          <span className="material-symbols-outlined text-sm">{checks.lowercase ? 'check' : 'close'}</span>
          Lowercase
        </div>
        <div className={`flex items-center gap-1 ${checks.number ? 'text-green-400' : 'text-text-secondary'}`}>
          <span className="material-symbols-outlined text-sm">{checks.number ? 'check' : 'close'}</span>
          Number
        </div>
        <div className={`flex items-center gap-1 ${checks.special ? 'text-green-400' : 'text-text-secondary'}`}>
          <span className="material-symbols-outlined text-sm">{checks.special ? 'check' : 'close'}</span>
          Special char
        </div>
      </div>
    </div>
  );
}