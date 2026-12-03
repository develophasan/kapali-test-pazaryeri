import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/supabase/server";
import { AdminNav } from "./nav";

// Tüm /admin sayfaları yalnızca admin rolüne açık. Asıl koruma RLS ve RPC'lerdeki is_admin() kontrolüdür;
// buradaki yönlendirme yalnızca arayüz içindir.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { supabase, profile } = await requireProfile("admin");
  if (profile.role !== "admin") redirect("/panel");

  const [{ count: unpaid }, { count: payouts }, { count: retests }] = await Promise.all([
    supabase.from("test_campaigns").select("id", { count: "exact", head: true }).eq("status", "pending_payment"),
    supabase.from("payout_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("retest_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
  ]);

  return (
    <div className="space-y-6">
      <AdminNav queue={(unpaid ?? 0) + (payouts ?? 0) + (retests ?? 0)} />
      {children}
    </div>
  );
}
