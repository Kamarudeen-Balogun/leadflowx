/**
 * Input Sanitization Utilities
 * Prevents XSS, SQL injection, and other injection attacks
 */

/**
 * Sanitize string input by removing/escaping dangerous characters
 */
export function sanitizeString(input: string): string {
  if (typeof input !== 'string') return '';
  
  return input
    // Remove null bytes
    .replace(/\0/g, '')
    // Remove control characters except newlines and tabs
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    // Escape HTML entities to prevent XSS
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '"')
    .replace(/'/g, '&#x27;')
    // Remove potential script injection patterns
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .replace(/data:/gi, '')
    .replace(/vbscript:/gi, '')
    // Trim whitespace
    .trim();
}

/**
 * Sanitize email input
 */
export function sanitizeEmail(email: string): string {
  if (typeof email !== 'string') return '';
  
  // Convert to lowercase and trim
  let sanitized = email.toLowerCase().trim();
  
  // Remove any characters that shouldn't be in an email
  // Keep only valid email characters: a-z, 0-9, ., _, -, @
  sanitized = sanitized.replace(/[^a-z0-9._%+-@]/g, '');
  
  // Ensure only one @ symbol
  const atCount = (sanitized.match(/@/g) || []).length;
  if (atCount > 1) {
    // Keep only the first @
    const parts = sanitized.split('@');
    sanitized = parts[0] + '@' + parts.slice(1).join('');
  }
  
  return sanitized;
}

/**
 * Sanitize phone number input
 */
export function sanitizePhone(phone: string): string {
  if (typeof phone !== 'string') return '';
  
  // Keep only digits, +, and common separators
  let sanitized = phone.replace(/[^\d+\-.\s()]/g, '');
  
  // Remove excessive separators
  sanitized = sanitized.replace(/[\-.\s()]{2,}/g, match => match[0]);
  
  return sanitized.trim();
}

/**
 * Sanitize URL input
 */
export function sanitizeUrl(url: string): string {
  if (typeof url !== 'string') return '';
  
  let sanitized = url.trim();
  
  // Remove dangerous protocols
  const dangerousProtocols = ['javascript:', 'data:', 'vbscript:', 'file:'];
  for (const protocol of dangerousProtocols) {
    if (sanitized.toLowerCase().startsWith(protocol)) {
      return '';
    }
  }
  
  // Add https if no protocol specified
  if (sanitized && !sanitized.match(/^https?:\/\//i)) {
    sanitized = 'https://' + sanitized;
  }
  
  // Validate URL format
  try {
    new URL(sanitized);
    return sanitized;
  } catch {
    return '';
  }
}

/**
 * Sanitize LinkedIn URL
 */
export function sanitizeLinkedIn(url: string): string {
  if (typeof url !== 'string') return '';
  
  let sanitized = url.trim();
  
  // Remove dangerous protocols
  if (sanitized.toLowerCase().startsWith('javascript:') || 
      sanitized.toLowerCase().startsWith('data:')) {
    return '';
  }
  
  // Add https if no protocol
  if (sanitized && !sanitized.match(/^https?:\/\//i)) {
    sanitized = 'https://' + sanitized;
  }
  
  // Validate it's a LinkedIn URL or at least a valid URL
  try {
    const parsed = new URL(sanitized);
    // Accept any valid URL for flexibility
    return sanitized;
  } catch {
    return '';
  }
}

/**
 * Sanitize a CSS hex color. Accepts #RGB, #RRGGBB, #RRGGBBAA (case-insensitive).
 * Returns a normalized lowercase #rrggbb-style string, or '' if invalid.
 * Rejecting anything non-hex is what keeps user-supplied colors safe to inline
 * into style attributes / CSS without opening a CSS-injection vector.
 */
export function sanitizeHexColor(input: string): string {
  if (typeof input !== 'string') return '';
  const trimmed = input.trim();
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  return '';
}

/**
 * Sanitize numeric input
 */
export function sanitizeNumber(input: string | number): number | null {
  if (typeof input === 'number') {
    return isNaN(input) ? null : input;
  }
  
  if (typeof input !== 'string') return null;
  
  // Remove non-numeric characters except decimal point and minus
  const sanitized = input.replace(/[^\d.-]/g, '');
  
  const num = parseFloat(sanitized);
  return isNaN(num) ? null : num;
}

/**
 * Sanitize integer input
 */
export function sanitizeInteger(input: string | number): number | null {
  const num = sanitizeNumber(input);
  return num !== null ? Math.floor(num) : null;
}

/**
 * Sanitize text area content (allows some formatting)
 */
export function sanitizeTextArea(input: string): string {
  if (typeof input !== 'string') return '';
  
  return input
    // Remove null bytes
    .replace(/\0/g, '')
    // Remove control characters except newlines and tabs
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    // Escape HTML entities
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    // Remove script injection patterns
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .replace(/data:/gi, '')
    // Normalize line breaks
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    // Limit consecutive line breaks
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Sanitize free-text that will be rendered as TEXT (not raw HTML) downstream —
 * e.g. React JSX (auto-escapes), or an HTML/attribute context that escapes at
 * its own layer. Strips control chars, angle brackets, and script/handler
 * injection patterns, but does NOT HTML-entity-escape `&`/quotes, so the
 * consuming layer can escape once without producing literal `&amp;` output.
 * Use this instead of sanitizeString for values that flow into React text.
 */
export function sanitizePlainText(input: string): string {
  if (typeof input !== 'string') return '';

  return input
    .replace(/\0/g, '')
    // Remove control characters except newlines and tabs
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    // Strip tags and event-handler / scheme injection vectors
    .replace(/[<>]/g, '')
    .replace(/javascript:/gi, '')
    .replace(/vbscript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Sanitize name input (person name, company name, etc.)
 */
export function sanitizeName(name: string): string {
  if (typeof name !== 'string') return '';
  
  return name
    // Remove null bytes and control characters
    .replace(/[\x00-\x1F\x7F]/g, '')
    // Remove HTML/script injection patterns
    .replace(/</g, '')
    .replace(/>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    // Keep letters, numbers, spaces, and common name characters
    .replace(/[^\p{L}\p{N}\s\-'.&]/gu, '')
    // Normalize whitespace
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Sanitize job title
 */
export function sanitizeTitle(title: string): string {
  if (typeof title !== 'string') return '';
  
  return title
    .replace(/[\x00-\x1F\x7F]/g, '')
    .replace(/</g, '')
    .replace(/>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    // Allow more characters for titles
    .replace(/[^\p{L}\p{N}\s\-'.&,()/]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Sanitize location
 */
export function sanitizeLocation(location: string): string {
  if (typeof location !== 'string') return '';
  
  return location
    .replace(/[\x00-\x1F\x7F]/g, '')
    .replace(/</g, '')
    .replace(/>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/[^\p{L}\p{N}\s\-',.()]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Sanitize source enum value
 */
export function sanitizeSource(source: string): string {
  const validSources = [
    'WEB_FORM', 'LINKEDIN', 'LINKEDIN_ORGANIC', 'REFERRAL', 'CONFERENCE',
    'COLD_OUTREACH', 'WEBHOOK', 'MAKE_COM', 'API', 'FACEBOOK_ADS',
    'INSTAGRAM_ADS', 'GOOGLE_ADS', 'LINKEDIN_ADS', 'CHAT_WIDGET',
    'EMAIL_INBOUND', 'TWITTER', 'TWITTER_ORGANIC', 'CAMPAIGN', 'OTHER'
  ];
  
  const upper = (source || '').toUpperCase().trim().replace(/\s+/g, '_');
  
  return validSources.includes(upper) ? upper : 'OTHER';
}

/**
 * Sanitize industry
 */
export function sanitizeIndustry(industry: string): string {
  if (typeof industry !== 'string') return '';
  
  return industry
    .replace(/[\x00-\x1F\x7F]/g, '')
    .replace(/</g, '')
    .replace(/>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/[^\p{L}\p{N}\s\-&,]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Sanitize company size
 */
export function sanitizeCompanySize(size: string): string {
  if (typeof size !== 'string') return '';
  
  // Allow formats like "1-10", "100-500", "1000+", "50 to 100"
  return size
    .replace(/[\x00-\x1F\x7F]/g, '')
    .replace(/</g, '')
    .replace(/>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/[^\d\-+\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Sanitize interests/tags
 */
export function sanitizeInterests(interests: string): string {
  if (typeof interests !== 'string') return '';
  
  return interests
    .replace(/[\x00-\x1F\x7F]/g, '')
    .replace(/</g, '')
    .replace(/>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/[^\p{L}\p{N}\s\-&,]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Sanitize notes/comments
 */
export function sanitizeNotes(notes: string): string {
  return sanitizeTextArea(notes);
}

/**
 * Sanitize bio
 */
export function sanitizeBio(bio: string): string {
  return sanitizeTextArea(bio);
}

/**
 * Sanitize ID (UUID or numeric)
 */
export function sanitizeId(id: string): string {
  if (typeof id !== 'string') return '';
  
  // Allow UUIDs and numeric IDs
  const cleaned = id.trim();
  
  // Check if it's a valid UUID
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (uuidRegex.test(cleaned)) {
    return cleaned.toLowerCase();
  }
  
  // Check if it's a valid numeric ID
  if (/^\d+$/.test(cleaned)) {
    return cleaned;
  }
  
  // Check if it's a cuid/cuid2 format
  if (/^[a-z0-9]{20,30}$/i.test(cleaned)) {
    return cleaned;
  }
  
  return '';
}

/**
 * Sanitize object with field type mapping
 */
export function sanitizeObject<T extends Record<string, any>>(
  obj: T,
  schema: Record<keyof T, 'string' | 'email' | 'phone' | 'url' | 'linkedin' | 'name' | 'title' | 'location' | 'industry' | 'companySize' | 'interests' | 'notes' | 'bio' | 'source' | 'number' | 'integer' | 'id'>
): T {
  const result: Record<string, any> = {};
  
  for (const [key, type] of Object.entries(schema)) {
    const value = obj[key];
    
    if (value === undefined || value === null) {
      result[key] = null;
      continue;
    }
    
    switch (type) {
      case 'string':
        result[key] = sanitizeString(String(value));
        break;
      case 'email':
        result[key] = sanitizeEmail(String(value));
        break;
      case 'phone':
        result[key] = sanitizePhone(String(value));
        break;
      case 'url':
        result[key] = sanitizeUrl(String(value));
        break;
      case 'linkedin':
        result[key] = sanitizeLinkedIn(String(value));
        break;
      case 'name':
        result[key] = sanitizeName(String(value));
        break;
      case 'title':
        result[key] = sanitizeTitle(String(value));
        break;
      case 'location':
        result[key] = sanitizeLocation(String(value));
        break;
      case 'industry':
        result[key] = sanitizeIndustry(String(value));
        break;
      case 'companySize':
        result[key] = sanitizeCompanySize(String(value));
        break;
      case 'interests':
        result[key] = sanitizeInterests(String(value));
        break;
      case 'notes':
        result[key] = sanitizeNotes(String(value));
        break;
      case 'bio':
        result[key] = sanitizeBio(String(value));
        break;
      case 'source':
        result[key] = sanitizeSource(String(value));
        break;
      case 'number':
        result[key] = sanitizeNumber(value);
        break;
      case 'integer':
        result[key] = sanitizeInteger(value);
        break;
      case 'id':
        result[key] = sanitizeId(String(value));
        break;
      default:
        result[key] = sanitizeString(String(value));
    }
  }
  
  return result as T;
}

/**
 * Rate limiting helper - check if request should be rate limited
 */
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

export function checkRateLimit(
  key: string,
  maxRequests: number = 100,
  windowMs: number = 60000
): { allowed: boolean; remaining: number; resetTime: number } {
  const now = Date.now();
  const record = rateLimitStore.get(key);
  
  if (!record || now > record.resetTime) {
    // Start new window
    rateLimitStore.set(key, { count: 1, resetTime: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1, resetTime: now + windowMs };
  }
  
  if (record.count >= maxRequests) {
    return { allowed: false, remaining: 0, resetTime: record.resetTime };
  }
  
  record.count++;
  return { allowed: true, remaining: maxRequests - record.count, resetTime: record.resetTime };
}

// Clean up old rate limit entries periodically
setInterval(() => {
  const now = Date.now();
  for (const [key, record] of rateLimitStore.entries()) {
    if (now > record.resetTime) {
      rateLimitStore.delete(key);
    }
  }
}, 60000);