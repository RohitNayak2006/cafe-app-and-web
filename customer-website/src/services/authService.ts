import { normalizePhone } from '../lib/phone';
import { requireSupabase, supabase } from '../lib/supabase';
import type {
  CompleteRegistrationResponse,
  CouponRow,
  CustomerRow,
} from '../types/database';
import type { CustomerAccountSnapshot } from '../types/domain';

function getSafeRedirectOrigin(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const origin = window.location.origin;
  if (!origin || origin === 'null') return undefined;
  return origin;
}

export async function sendEmailOtp(
  email: string,
  shouldCreateUser: boolean
): Promise<void> {
  const client = requireSupabase();
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    throw new Error('Please enter a valid email address to receive your OTP code.');
  }

  // Note: Supabase decides link vs numeric code based on its Email Template:
  // using {{ .Token }} in Supabase Auth -> Email Templates sends a numeric OTP code.
  // Passing emailRedirectTo ensures no link ever falls back to localhost:3000.
  const { error } = await client.auth.signInWithOtp({
    email: normalizedEmail,
    options: {
      shouldCreateUser,
      emailRedirectTo: getSafeRedirectOrigin(),
    },
  });

  if (error) {
    throw error;
  }
}

export async function verifyEmailOtp(
  email: string,
  token: string,
  type: 'email' | 'email_change' = 'email'
) {
  const client = requireSupabase();
  const normalizedEmail = email.trim().toLowerCase();
  const cleanToken = token.replace(/\D/g, '');

  if (cleanToken.length < 6 || cleanToken.length > 8) {
    throw new Error(
      'INVALID_OTP: Enter the 6 to 8 digit verification code sent to your email.'
    );
  }

  const { data, error } = await client.auth.verifyOtp({
    email: normalizedEmail,
    token: cleanToken,
    type,
  });

  if (error) {
    throw error;
  }
  return data;
}

export async function requestEmailChange(newEmail: string): Promise<void> {
  const client = requireSupabase();
  const normalizedEmail = newEmail.trim().toLowerCase();
  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    throw new Error('Please enter a valid new email address.');
  }

  const { error } = await client.auth.updateUser({
    email: normalizedEmail,
  });

  if (error) {
    throw error;
  }
}

export async function completeRegistration(
  name: string,
  phone: string,
  email: string,
  whatsappNumber?: string | null
): Promise<CompleteRegistrationResponse> {
  const client = requireSupabase();
  const cleanName = name.trim();
  if (!cleanName) {
    throw new Error('Please enter your full name.');
  }

  const normalizedPhone = normalizePhone(phone);
  if (!normalizedPhone) {
    throw new Error('INVALID_PHONE: Please enter your mobile phone number.');
  }

  const normalizedWhatsapp = whatsappNumber?.trim()
    ? normalizePhone(whatsappNumber)
    : null;

  const { data, error } = await client.rpc('complete_customer_registration', {
    p_name: cleanName,
    p_phone: normalizedPhone,
    p_email: email.trim().toLowerCase(),
    p_whatsapp_number: normalizedWhatsapp,
  });

  if (error) {
    throw error;
  }

  return data as CompleteRegistrationResponse;
}

export interface UpdateProfileParams {
  name?: string;
  email?: string;
  whatsappNumber?: string | null;
  clearWhatsapp?: boolean;
}

export async function updateProfile(
  params: UpdateProfileParams
): Promise<CustomerRow> {
  const client = requireSupabase();

  const normalizedWhatsapp =
    !params.clearWhatsapp && params.whatsappNumber?.trim()
      ? normalizePhone(params.whatsappNumber)
      : null;

  const { data, error } = await client.rpc('update_customer_profile', {
    p_name: params.name !== undefined ? params.name.trim() : null,
    p_email: params.email !== undefined ? params.email.trim().toLowerCase() : null,
    p_whatsapp_number: normalizedWhatsapp,
    p_clear_whatsapp: Boolean(params.clearWhatsapp),
  });

  if (error) {
    throw error;
  }

  return data as CustomerRow;
}

export async function fetchCustomerProfileAndCoupon(): Promise<CustomerAccountSnapshot> {
  if (!supabase) {
    return { customer: null, coupon: null };
  }

  const { data: userResult, error: userError } = await supabase.auth.getUser();
  if (userError || !userResult.user) {
    return { customer: null, coupon: null };
  }

  const { data: customerData, error: customerError } = await supabase
    .from('customers')
    .select('*')
    .eq('user_id', userResult.user.id)
    .maybeSingle();

  if (customerError) {
    throw customerError;
  }

  const customer = (customerData as CustomerRow | null) ?? null;
  if (!customer) {
    return { customer: null, coupon: null };
  }

  const { data: couponData, error: couponError } = await supabase
    .from('coupons')
    .select('*')
    .eq('customer_id', customer.id)
    .maybeSingle();

  if (couponError) {
    throw couponError;
  }

  const coupon = couponData
    ? ({ ...couponData, percent: Number(couponData.percent) } as CouponRow)
    : null;

  return { customer, coupon };
}

export async function signOut(): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw error;
  }
}
