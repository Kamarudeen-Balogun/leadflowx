// ⚠️ DEPRECATED — not used by the current cron setup.
// Scheduling now goes pg_cron -> Next.js /api/cron/* directly (see
// supabase/migrations/058_cron_jobs_authoritative.sql). This function's default
// NEXTJS_API_URL is a dev ngrok tunnel and its auth forwards the service-role
// key, which the route rejects. Left only for reference. Do not schedule it.

// Follow this setup guide to integrate the Deno language server with your editor:
// https://deno.land/manual/getting_started/setup_your_environment
// This enables autocomplete, go to definition, etc.

// Setup type definitions for built-in Supabase Runtime APIs
import "@supabase/functions-js/edge-runtime.d.ts";

console.log("Hello from Check Email Replies Function!");

// This endpoint is called by Supabase Cron every 5 minutes
export default {
  async fetch(req: Request) {
    try {
      // Get environment variables
      const cronSecret = Deno.env.get("CRON_SECRET");
      const nextJsUrl = Deno.env.get("NEXTJS_API_URL") || "https://chip-chaplain-tapeless.ngrok-free.dev/api/cron/check-email-replies";
      const supabaseUrl = Deno.env.get("PROJECT_URL") || "https://pnqqirbilgrmoqudjpqz.supabase.co";
      const supabaseKey = Deno.env.get("SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

      // Verify the request is from Supabase Cron
      if (cronSecret) {
        const requestSecret = req.headers.get("X-Cron-Secret");
        if (requestSecret !== cronSecret) {
          return Response.json({ success: false, error: "Invalid secret" }, { status: 401 });
        }
      }

      // Call the Next.js API endpoint
      const response = await fetch(nextJsUrl, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${supabaseKey}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        console.error("[Cron] Check email replies failed:", data.error);
        return Response.json({ success: false, error: data.error }, { status: 500 });
      }

      console.log("[Cron] Check email replies succeeded:", data);
      return Response.json({ success: true, ...data });
    } catch (error: any) {
      console.error("[Cron] Check email replies failed:", error.message);
      return Response.json({ success: false, error: error.message }, { status: 500 });
    }
  },
};

/* To invoke locally:

  1. Run `supabase start` (see: https://supabase.com/docs/reference/cli/supabase-start)
  2. Make an HTTP request:

  curl -i --location --request POST 'http://127.0.0.1:54321/functions/v1/check-email-replies' \
    --header 'apiKey: sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH' \
    --data '{"name":"Functions"}'

*/