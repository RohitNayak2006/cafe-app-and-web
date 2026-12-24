import type { ActionableError } from '../types/domain';

interface RawSupabaseError {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
  status?: number;
}

function extractErrorParts(err: unknown): RawSupabaseError & { text: string } {
  if (!err) {
    return { text: '' };
  }
  if (typeof err === 'string') {
    return { message: err, text: err };
  }
  if (typeof err === 'object') {
    const candidate = err as RawSupabaseError;
    const text = [candidate.code, candidate.message, candidate.details, candidate.hint]
      .filter(Boolean)
      .join(' ');
    return { ...candidate, text };
  }
  return { text: String(err) };
}

export function isActionableError(err: unknown): err is ActionableError {
  return (
    typeof err === 'object' &&
    err !== null &&
    'title' in err &&
    'whatWentWrong' in err &&
    'whatToDoNext' in err
  );
}

export function toActionableError(err: unknown, context?: string): ActionableError {
  if (isActionableError(err)) {
    return err;
  }

  const { code, message, text } = extractErrorParts(err);
  const lower = text.toLowerCase();

  if (lower.includes('supabase_not_configured')) {
    return {
      title: 'Cafe Ordering Not Configured Yet',
      whatWentWrong:
        'This website is missing its Supabase project URL or anonymous key.',
      whatToDoNext:
        'Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file (see .env.example) and reload the page.',
      code: 'SUPABASE_NOT_CONFIGURED',
    };
  }

  if (
    lower.includes('whatsapp_already_used') ||
    lower.includes('customers_whatsapp_number_key') ||
    lower.includes('coupons_whatsapp_number_key')
  ) {
    return {
      title: 'WhatsApp Number Already Used',
      whatWentWrong:
        'This WhatsApp number already claimed a 15% welcome coupon on another account.',
      whatToDoNext:
        'Clear the WhatsApp field to continue without the coupon, or enter a different WhatsApp number.',
      code: 'WHATSAPP_ALREADY_USED',
    };
  }

  if (code === '23505' && lower.includes('customers_email_key')) {
    return {
      title: 'Email Already Registered',
      whatWentWrong: 'This email address is already linked to another customer account.',
      whatToDoNext:
        'Sign in with that email using the Login tab, or enter a different email address.',
      code: 'EMAIL_ALREADY_REGISTERED',
    };
  }

  if (code === '23505' && lower.includes('whatsapp')) {
    return {
      title: 'WhatsApp Number Already Used',
      whatWentWrong:
        'This WhatsApp number already claimed a 15% welcome coupon on another account.',
      whatToDoNext:
        'Clear the WhatsApp field to continue without the coupon, or enter a different WhatsApp number.',
      code: 'WHATSAPP_ALREADY_USED',
    };
  }

  if (
    lower.includes('item_sold_out') ||
    lower.includes('sold out') ||
    lower.includes('not available')
  ) {
    return {
      title: 'Item Just Sold Out',
      whatWentWrong: 'One or more items in your cart just sold out in the kitchen.',
      whatToDoNext:
        'Remove the sold-out item from your cart and choose another freshly prepared dish.',
      code: 'ITEM_SOLD_OUT',
    };
  }

  if (
    lower.includes('invalid_table') ||
    lower.includes('invalid table') ||
    lower.includes('table_not_found')
  ) {
    return {
      title: 'Table Not Recognized',
      whatWentWrong: "We couldn't find that table at this cafe.",
      whatToDoNext:
        'Scan the QR code on your table again or pick a valid table from the QR Directory.',
      code: 'INVALID_TABLE',
    };
  }

  if (lower.includes('invalid_phone') || lower.includes('valid phone')) {
    return {
      title: 'Check Your Phone Number',
      whatWentWrong: 'The phone or WhatsApp number entered is not a valid mobile number.',
      whatToDoNext:
        'Enter a 10-digit mobile number (e.g., 9876543210) or include your country code (e.g., +91 9876543210).',
      code: 'INVALID_PHONE',
    };
  }

  if (
    lower.includes('otp') ||
    lower.includes('token has expired') ||
    lower.includes('invalid token') ||
    lower.includes('email link is invalid') ||
    lower.includes('expired')
  ) {
    return {
      title: 'Verification Code Issue',
      whatWentWrong: "That 6-digit verification code didn't match or has expired.",
      whatToDoNext:
        "Check your inbox for the latest code or tap 'Resend OTP' to get a fresh one.",
      code: 'INVALID_OTP',
    };
  }

  if (
    lower.includes('signups not allowed for otp') ||
    lower.includes('user not found') ||
    lower.includes('no account')
  ) {
    return {
      title: 'Account Not Found',
      whatWentWrong: 'No customer account is registered with that email address yet.',
      whatToDoNext:
        'Switch to the Register tab to create your account with your name and phone number.',
      code: 'ACCOUNT_NOT_FOUND',
    };
  }

  if (
    lower.includes('auth_required') ||
    lower.includes('please sign in') ||
    lower.includes('jwt')
  ) {
    return {
      title: 'Sign In Required',
      whatWentWrong: 'Your verification session is missing or has expired.',
      whatToDoNext: 'Sign in with your email OTP to continue safely.',
      code: 'AUTH_REQUIRED',
    };
  }

  if (lower.includes('email_mismatch')) {
    return {
      title: 'Email Does Not Match Session',
      whatWentWrong: 'The submitted email does not match your verified OTP email.',
      whatToDoNext: 'Use the same email address you verified with OTP, or sign in again.',
      code: 'EMAIL_MISMATCH',
    };
  }

  if (lower.includes('email_not_verified')) {
    return {
      title: 'Email Change Needs Verification',
      whatWentWrong: 'Your new email address has not been verified with a fresh OTP yet.',
      whatToDoNext: 'Complete the 6-digit email verification prompt before saving your profile.',
      code: 'EMAIL_NOT_VERIFIED',
    };
  }

  if (lower.includes('order_already_paid')) {
    return {
      title: 'Order Already Paid',
      whatWentWrong: 'Payment for this order has already been confirmed.',
      whatToDoNext: 'Open your order tracker or Account page to view your paid bill receipt.',
      code: 'ORDER_ALREADY_PAID',
    };
  }

  if (lower.includes('order_cancelled')) {
    return {
      title: 'Order Was Cancelled',
      whatWentWrong: 'This order was cancelled and can no longer be modified.',
      whatToDoNext: 'Return to the menu to place a fresh order, or call a waiter for help.',
      code: 'ORDER_CANCELLED',
    };
  }

  if (code === '42501' || lower.includes('row-level security policy')) {
    return {
      title: 'Action Not Permitted',
      whatWentWrong:
        'Your session does not have permission for this action, or it may have expired.',
      whatToDoNext:
        'Sign in again with your email OTP or refresh the page and try again.',
      code: 'PERMISSION_DENIED',
    };
  }

  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('timeout') ||
    lower.includes('err_internet_disconnected') ||
    lower.includes('load failed')
  ) {
    return {
      title: 'Connection Interrupted',
      whatWentWrong: "We couldn't reach the cafe server right now.",
      whatToDoNext: "Check your mobile signal or Wi-Fi and tap 'Try Again'.",
      code: 'NETWORK_ERROR',
    };
  }

  const safeContext = context ? ` (${context})` : '';
  const cleanMessage =
    message &&
    !lower.includes('sqlstate') &&
    !lower.includes('pgrst') &&
    !lower.includes('constraint') &&
    !lower.includes('row-level security') &&
    !lower.includes('for table') &&
    message.length < 180
      ? message.replace(/^[A-Z_]+:\s*/, '')
      : `Something unexpected happened while completing your request${safeContext}.`;

  return {
    title: 'Unable to Complete Request',
    whatWentWrong: cleanMessage,
    whatToDoNext:
      'Please try again in a moment. If the issue persists, tap Call Waiter so our team can help you at your table.',
    code: code || 'UNKNOWN_ERROR',
  };
}
