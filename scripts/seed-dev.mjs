import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  console.error("Then apply supabase/migrations in the Supabase SQL editor, create the private imports bucket, and sign up in the app.");
  console.error("Load the synthetic cohort with Settings → Load sample data. This script does not invent cases.");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });
const { data, error } = await supabase.from("organisations").select("id, name").is("deleted_at", null);
if (error) {
  console.error(error.message);
  process.exit(1);
}
if (!data || data.length === 0) {
  console.log("No workspaces yet. Sign up, confirm email, and name a workspace. Then use Load sample data.");
  process.exit(0);
}
for (const org of data) console.log(`${org.id}  ${org.name}`);
console.log("Sample cases are loaded from the app so they stay a copy of lib/cases.ts.");
