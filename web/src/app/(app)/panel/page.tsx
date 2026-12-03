import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/supabase/server";

export default async function Panel() {
  const { supabase, profile } = await requireProfile();
  // Kayıtta verilen KVKK onayını ilk girişte profile işle.
  if (!profile.kvkk_consent_at) {
    await supabase.from("profiles").update({ kvkk_consent_at: new Date().toISOString() }).eq("id", profile.id);
  }
  redirect(profile.role === "admin" ? "/admin" : profile.role === "publisher" ? "/yayinci" : "/tester");
}
