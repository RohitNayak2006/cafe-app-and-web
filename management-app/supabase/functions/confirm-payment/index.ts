// Supabase Edge Function placeholder: confirm-payment
// -----------------------------------------------------------------------------
// Payment gateway integration is intentionally DEFERRED by the project owner.
// When ready to wire Razorpay:
//   1. Deploy this function: `supabase functions deploy confirm-payment`
//   2. Set secrets in Supabase: RAZORPAY_WEBHOOK_SECRET, SUPABASE_SERVICE_ROLE_KEY
//   3. Verify the `x-razorpay-signature` HMAC SHA-256 header against the raw body.
//   4. On verified `payment.captured` event, call the service-role RPC
//      `public.confirm_online_payment(order_id, razorpay_payment_id, method)`.
//
// IMPORTANT: Online `paid` status MUST ONLY ever be set from this verified
// server function — never from the browser client.

export async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({
        error: 'Method not allowed. Send a POST webhook request from your payment provider.',
      }),
      { status: 405, headers: { 'Content-Type': 'application/json' } }
    );
  }

  return new Response(
    JSON.stringify({
      status: 'not_configured',
      message:
        'Live payment gateway webhook is intentionally not wired yet. Orders remain payment_pending until confirmed by staff (cash/card) or until Razorpay webhook verification is enabled here.',
    }),
    { status: 501, headers: { 'Content-Type': 'application/json' } }
  );
}
