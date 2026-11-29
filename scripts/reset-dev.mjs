import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. Refusing to reset without them.");
  process.exit(1);
}
if (url.toLowerCase().includes("prod")) {
  console.error("Refusing to reset a URL that contains 'prod'.");
  process.exit(1);
}
if (!process.argv.includes("--yes")) {
  console.error("Re-run with --yes to delete workspace rows in this dev project.");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });
const tables = ["drafts", "handovers", "readiness_checks", "case_events", "model_runs", "audit_log", "cases", "patients", "facilities", "pathways", "invites", "org_limits", "memberships", "organisations"];
for (const table of tables) {
  const { error } = await supabase.from(table).delete().not("created_at", "is", null);
  if (error) {
    console.error(table, error.message);
    process.exit(1);
  }
  console.log("cleared", table);
}
console.log("Dev workspace tables are empty. Auth users were not deleted.");
