/**
 * Normalizes a customer phone / WhatsApp number to E.164 format.
 * Matches `public.normalize_phone(raw text)` in `002_customer_website_rpcs.sql` identically.
 */
export function normalizePhone(raw: string | null | undefined): string | null {
  if (!raw || raw.trim() === '') {
    return null;
  }
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 0) {
    throw new Error(
      'INVALID_PHONE: Enter a valid 10-digit mobile number or include a country code.'
    );
  }
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return `+91${digits.slice(1)}`;
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+${digits}`;
  }
  if (digits.length >= 11 && digits.length <= 15) {
    return `+${digits}`;
  }
  throw new Error(
    'INVALID_PHONE: Enter a valid 10-digit mobile number or include a country code.'
  );
}

export function isValidPhoneInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    return normalizePhone(trimmed) !== null;
  } catch {
    return false;
  }
}
