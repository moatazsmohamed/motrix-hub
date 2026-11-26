import { PageHeader } from "@/components/ui/page-header";
import { getAuthenticatedUser } from "@/lib/auth";
import { saveInventoryRow } from "@/lib/actions/inventory";
import { createClient } from "@/lib/supabase/server";
import { decryptOptional, isVaultConfigured } from "@/lib/vault/crypto";

export const metadata = { title: "Accounts inventory" };
export const dynamic = "force-dynamic";

const TWO_FACTOR = ["unknown", "none", "app", "sms", "email", "passkey", "hardware"] as const;
const RISK = ["unknown", "low", "medium", "high"] as const;

const field = "rounded-lg border border-white/10 bg-black/30 px-2 py-1.5 text-xs text-zinc-100";

export default async function InventoryPage() {
  const { user } = await getAuthenticatedUser();
  const supabase = await createClient();

  const [entriesResult, projectsResult, inventoryResult] = await Promise.all([
    supabase
      .from("vault_entries")
      .select("id, site_name, dashboard_url, username_enc, project_id")
      .eq("owner_id", user.id)
      .order("site_name", { ascending: true }),
    supabase.from("projects").select("id, name").eq("owner_id", user.id),
    supabase.from("account_inventory").select("vault_entry_id, two_factor, last_rotated, risk, note").eq("owner_id", user.id),
  ]);

  const projectNames = new Map((projectsResult.data ?? []).map((project) => [project.id, project.name]));
  const meta = new Map((inventoryResult.data ?? []).map((row) => [row.vault_entry_id, row]));
  const configured = isVaultConfigured();

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      <PageHeader
        eyebrow="Workspace"
        title="Accounts inventory"
        description="Every site in the vault with its 2FA status, last rotation and risk. Metadata only: no passwords or secret values are stored or shown here."
      />
      {inventoryResult.error ? (
        <p className="rounded-xl border border-amber-300/20 bg-amber-300/10 px-4 py-3 text-sm text-amber-200">
          The inventory table is missing. Run supabase/migrations/0008_account_inventory.sql first.
        </p>
      ) : null}
      <div className="overflow-x-auto rounded-2xl border border-white/10">
        <table className="w-full min-w-[960px] text-start text-sm">
          <thead className="bg-white/5 text-xs uppercase tracking-wide text-zinc-400">
            <tr>
              <th className="px-3 py-3 text-start">Site</th>
              <th className="px-3 py-3 text-start">Username / email</th>
              <th className="px-3 py-3 text-start">Project</th>
              <th className="px-3 py-3 text-start">2FA</th>
              <th className="px-3 py-3 text-start">Last rotation</th>
              <th className="px-3 py-3 text-start">Risk</th>
              <th className="px-3 py-3 text-start">Note</th>
              <th className="px-3 py-3" />
            </tr>
          </thead>
          <tbody>
            {(entriesResult.data ?? []).map((entry) => {
              const row = meta.get(entry.id);
              const formId = `inv-${entry.id}`;
              const username = configured ? decryptOptional(entry.username_enc, user.id, "username") : "";
              return (
                <tr key={entry.id} className="border-t border-white/10 align-middle">
                  <td className="px-3 py-2 font-medium text-zinc-100">
                    {entry.dashboard_url ? (
                      <a href={entry.dashboard_url} target="_blank" rel="noreferrer noopener" className="hover:underline">
                        {entry.site_name}
                      </a>
                    ) : (
                      entry.site_name
                    )}
                  </td>
                  <td className="px-3 py-2 text-zinc-300" dir="ltr">{username || "-"}</td>
                  <td className="px-3 py-2 text-zinc-300">{entry.project_id ? (projectNames.get(entry.project_id) ?? "-") : "-"}</td>
                  <td className="px-3 py-2">
                    <input type="hidden" name="vaultEntryId" value={entry.id} form={formId} />
                    <select name="twoFactor" defaultValue={row?.two_factor ?? "unknown"} form={formId} className={field}>
                      {TWO_FACTOR.map((value) => (<option key={value} value={value}>{value}</option>))}
                    </select>
                  </td>
                  <td className="px-3 py-2">
                    <input type="date" name="lastRotated" defaultValue={row?.last_rotated ?? ""} form={formId} className={field} />
                  </td>
                  <td className="px-3 py-2">
                    <select name="risk" defaultValue={row?.risk ?? "unknown"} form={formId} className={field}>
                      {RISK.map((value) => (<option key={value} value={value}>{value}</option>))}
                    </select>
                  </td>
                  <td className="px-3 py-2">
                    <input type="text" name="note" maxLength={500} defaultValue={row?.note ?? ""} form={formId} className={`${field} w-48`} />
                  </td>
                  <td className="px-3 py-2">
                    <form id={formId} action={saveInventoryRow}>
                      <button type="submit" className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-zinc-100 hover:bg-white/10">Save</button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
