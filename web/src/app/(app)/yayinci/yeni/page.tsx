import { requireProfile } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui";
import { CampaignWizard } from "./wizard";

export const metadata = { title: "Yeni ilan" };

export default async function NewCampaign() {
  const { supabase, profile } = await requireProfile(["publisher", "tester"]);
  const { data: tiers } = await supabase.from("package_tiers").select("*").order("price_try");
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader eyebrow="Yayıncı" title="Yeni test ilanı" description="Uygulamanı tanımla, doğrulama sorularını ekle ve paketini seç." />
      <CampaignWizard tiers={tiers ?? []} credits={profile.credit_balance} defaultCurrency={profile.preferred_currency} />
    </div>
  );
}
