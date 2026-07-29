// supabase/functions/send-alert/index.ts
// Edge function: send an emergency or missed-medicine alert to a trusted
// contact. Designed so the future Android app (via Capacitor) can send SMS
// automatically. In the browser/web context this function logs the alert
// and returns the prepared SMS/WhatsApp links so the frontend can open them.
//
// POST body:
//   { type: 'missed_dose' | 'sos', contact_phone: string, contact_name: string,
//     message: string, lat?: number, lon?: number }
//
// Response:
//   { ok: true, method: 'logged', links: { sms, whatsapp } }

import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

function normalizePhone(phone: string): string {
  return (phone || "").replace(/\D/g, "");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") {
      return new Response(
        JSON.stringify({ ok: false, error: "Method not allowed" }),
        { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const body = await req.json();
    const type: string = body?.type || "unknown";
    const contactPhone: string = normalizePhone(body?.contact_phone || "");
    const contactName: string = body?.contact_name || "";
    const message: string = body?.message || "";
    const lat: number | undefined = body?.lat;
    const lon: number | undefined = body?.lon;

    if (!contactPhone) {
      return new Response(
        JSON.stringify({ ok: false, error: "No contact phone provided" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Build the links the frontend (or Android app) can use to deliver the
    // message. On Android with Capacitor, a native plugin can intercept these
    // and send the SMS automatically without user interaction.
    const encoded = encodeURIComponent(message);
    const smsLink = `sms:${contactPhone}?body=${encoded}`;
    const whatsappLink = `https://wa.me/${contactPhone}?text=${encoded}`;

    // Log the alert for audit/debugging. In a production deployment this is
    // where an SMS gateway (e.g. Twilio) integration would send the message
    // server-side. The gateway credentials would be stored as edge-function
    // secrets and never exposed to the client.
    console.log(`[send-alert] type=${type} to=${contactName} <${contactPhone}>` +
      (lat != null && lon != null ? ` loc=${lat},${lon}` : ""));
    console.log(`[send-alert] message: ${message.slice(0, 120)}…`);

    return new Response(
      JSON.stringify({
        ok: true,
        method: "logged",
        links: { sms: smsLink, whatsapp: whatsappLink },
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err?.message || "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
