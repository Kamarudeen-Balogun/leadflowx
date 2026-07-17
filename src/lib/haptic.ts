/**
 * Haptic Feedback Utility
 * 
 * Provides haptic feedback for mobile devices using the Vibration API.
 * Falls back gracefully on devices without vibration support.
 */

export type HapticStyle = 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection' | 'impact'

/**
 * Trigger haptic feedback on mobile devices
 * 
 * @param style - The type of haptic feedback
 * @param enabled - Whether haptic feedback is enabled (default: true)
 */
export function haptic(style: HapticStyle = 'light', enabled: boolean = true): void {
  if (!enabled || typeof navigator === 'undefined' || !navigator.vibrate) {
    return
  }

  // Vibration patterns in milliseconds
  const patterns: Record<HapticStyle, number | number[]> = {
    light: 10,
    medium: 20,
    heavy: 30,
    success: [10, 30, 10],
    warning: [20, 50, 20],
    error: [30, 50, 30, 50, 30],
    selection: 5,
    impact: 15,
  }

  const pattern = patterns[style]
  
  try {
    navigator.vibrate(pattern)
  } catch (error) {
    // Silently fail if vibration is not supported
    console.debug('Haptic feedback not supported:', error)
  }
}

/**
 * Haptic feedback for button press
 */
export function hapticPress(): void {
  haptic('light')
}

/**
 * Haptic feedback for successful action
 */
export function hapticSuccess(): void {
  haptic('success')
}

/**
 * Haptic feedback for error/warning
 */
export function hapticError(): void {
  haptic('error')
}

/**
 * Haptic feedback for selection change
 */
export function hapticSelection(): void {
  haptic('selection')
}

/**
 * Haptic feedback for swipe gesture
 */
export function hapticSwipe(): void {
  haptic('medium')
}

/**
 * Haptic feedback for card movement
 */
export function hapticImpact(): void {
  haptic('impact')
}

/**
 * Check if haptic feedback is available
 */
export function isHapticAvailable(): boolean {
  return typeof navigator !== 'undefined' && 'vibrate' in navigator
}

/**
 * Create a haptic feedback handler with enable/disable control
 */
export function createHapticHandler(enabled: boolean = true) {
  return {
    press: () => haptic('light', enabled),
    success: () => haptic('success', enabled),
    error: () => haptic('error', enabled),
    selection: () => haptic('selection', enabled),
    swipe: () => haptic('medium', enabled),
    impact: () => haptic('impact', enabled),
  }
}

export default haptic