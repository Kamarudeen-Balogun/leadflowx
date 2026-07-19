// Follow this setup guide to integrate the Deno language server with your editor:
// https://deno.land/manual/getting_started/setup_your_environment
// This enables autocomplete, go to definition, etc.

// ⚠️ DEPRECATED — not used by the current cron setup.
// Scheduling now goes pg_cron -> Next.js /api/cron/* directly (see
// supabase/migrations/058_cron_jobs_authoritative.sql). This function's default
// NEXTJS_API_URL is a dev ngrok tunnel and its auth forwards the service-role
// key, which the route rejects. Left only for reference. Do not schedule it.

// Setup type definitions for built-in Supabase Runtime APIs
/// <reference types="https://esm.sh/@supabase/functions-js@2.110.2" />

console.log("Hello from Send Segment Emails Function!");

// This endpoint is called by Supabase Cron to send personalized emails to different user segments
export default {
  async fetch(req: Request) {
    try {
      // Get environment variables
      const cronSecret = Deno.env.get("CRON_SECRET");
      const nextJsUrl = Deno.env.get("NEXTJS_API_URL") || "https://chip-chaplain-tapeless.ngrok-free.dev/api/cron/send-segment-emails";
      const supabaseUrl = Deno.env.get("PROJECT_URL") || "https://pnqqirbilgrmoqudjpqz.supabase.co";
      const supabaseKey = Deno.env.get("SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

      // Verify the request is from Supabase Cron
      if (cronSecret) {
        const requestSecret = req.headers.get("X-Cron-Secret");
        if (requestSecret !== cronSecret) {
          return Response.json({ success: false, error: "Invalid secret" }, { status: 401 });
        }
      }

      // Parse request body for segment filter
      const body = await req.json();
      const segment = body.segment || "all";

      // Call the Next.js API endpoint
      const response = await fetch(nextJsUrl, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${supabaseKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ segment }),
      });

      const data = await response.json();

      if (!response.ok) {
        console.error("[Cron] Send segment emails failed:", data.error);
        return Response.json({ success: false, error: data.error }, { status: 500 });
      }

      console.log("[Cron] Send segment emails succeeded:", data);
      return Response.json({ success: true, ...data });
    } catch (error: any) {
      console.error("[Cron] Send segment emails failed:", error.message);
      return Response.json({ success: false, error: error.message }, { status: 500 });
    }
  },
};

/* To invoke locally:

  1. Run `supabase start` (see: https://supabase.com/docs/reference/cli/supabase-start)
  2. Make an HTTP request:

  curl -i --location --request POST 'http://127.0.0.1:54321/functions/v1/send-segment-emails' \
    --header 'apiKey: sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH' \
    --data '{"segment":"all"}'

*/