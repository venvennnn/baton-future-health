import { accountsEnabled } from "@/lib/accounts/flag";
import { csvTemplate } from "@/lib/import/csv";

export function GET() {
  if (!accountsEnabled()) return new Response("Not found", { status: 404 });
  return new Response(csvTemplate(), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=baton-import-template.csv",
    },
  });
}
