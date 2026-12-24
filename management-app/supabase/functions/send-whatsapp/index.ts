// Supabase Edge Function placeholder: send-whatsapp
// -----------------------------------------------------------------------------
// Currently, the Management App sends WhatsApp offers & 3-5 day win-back
// reminders via free instant 1-tap `https://wa.me/<phone>?text=<msg>` links
// and records every dispatch in `public.offer_dispatches`.
//
// When ready to automate bulk background WhatsApp delivery (requires a paid
// Meta WhatsApp Cloud API / Twilio / WATI account):
//   1. Deploy: `supabase functions deploy send-whatsapp`
//   2. Set secrets in Supabase Dashboard -> Edge Functions -> Secrets:
//        WHATSAPP_PHONE_NUMBER_ID=...
//        WHATSAPP_ACCESS_TOKEN=...
//   3. Verify caller is authenticated owner staff via `has_staff_role`.
//   4. POST approved template messages to Graph API:
//        https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages
//   5. Insert/update `public.offer_dispatches` with status 'sent' or 'failed'.

export async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ error: 'Method not allowed. Send a POST request with customer and message details.' }),
      { status: 405, headers: { 'Content-Type': 'application/json' } }
    );
  }

  return new Response(
    JSON.stringify({
      status: 'not_configured',
      message:
        'Automated WhatsApp Business API is not connected yet. Use the instant 1-tap wa.me button in the Management App Offers tab until Meta Cloud API or Twilio secrets are added here.',
    }),
    { status: 501, headers: { 'Content-Type': 'application/json' } }
  );
}
