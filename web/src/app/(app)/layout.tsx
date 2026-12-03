import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Sidebar } from "@/components/shell/sidebar";
import { Topbar } from "@/components/shell/topbar";
import { signOut } from "@/app/actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/giris");
  const { data: profile } = await supabase.from("profiles").select("role, full_name, email, suspended_at, suspended_reason").eq("id", user.id).single();
  if (!profile) redirect("/giris");

  const { data: campaigns } = profile.role !== "tester"
    ? await supabase.from("test_campaigns").select("id, app_name, status").eq("publisher_id", user.id).order("created_at", { ascending: false }).limit(8)
    : { data: [] };
  const titles = Object.fromEntries((campaigns ?? []).map((c) => [c.id, c.app_name]));

  return (
    <div className="min-h-screen">
      <Sidebar role={profile.role} email={profile.email} name={profile.full_name} campaigns={campaigns ?? []} signOut={signOut} />
      <div className="lg:pl-60">
        <Topbar titles={titles} />
        <div className="mx-auto max-w-[1200px] px-4 py-6 lg:px-8 lg:py-8">
          {profile.suspended_at && (
            <div className="mb-6 rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-[13px] text-danger">
              Hesabın askıya alındı{profile.suspended_reason ? `: ${profile.suspended_reason}` : "."} Yeni ilan açamaz, teste katılamaz ve çekim talebi gönderemezsin.
              Mevcut kayıtların korunuyor; itiraz için destek ile iletişime geç.
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
