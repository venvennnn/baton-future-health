// Scheduled Supabase Edge Function. It calls the app cron, which uses the service role on the server.
// TODO(team): confirm onshore hosting (ADHICS) before any real pilot.
Deno.serve(async () => {
  const app = Deno.env.get("APP_URL");
  const secret = Deno.env.get("CRON_SECRET");
  if (!app || !secret) return new Response("APP_URL and CRON_SECRET are required", { status: 503 });
  const response = await fetch(`${app}/api/cron/risk`, { headers: { authorization: `Bearer ${secret}` } });
  return new Response(await response.text(), { status: response.status });
});
