"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/errors";
import { Button } from "@/components/ui";

function useRun() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function run(fn: () => PromiseLike<{ error: unknown }>) {
    setBusy(true);
    const { error } = await fn();
    setBusy(false);
    if (error) alert(errorMessage(error));
    else router.refresh();
  }
  return { busy, run };
}

export function MarkPaidButton({ campaignId }: { campaignId: string }) {
  const { busy, run } = useRun();
  return (
    <Button size="sm" disabled={busy} onClick={() => {
      const ref = prompt("Havale/EFT referansı (isteğe bağlı):") ?? "";
      run(() => createClient().rpc("admin_mark_campaign_paid", { p_campaign: campaignId, p_reference: ref }));
    }}>Ödendi işaretle</Button>
  );
}

export function PayoutButtons({ payoutId }: { payoutId: string }) {
  const { busy, run } = useRun();
  return (
    <div className="flex justify-end gap-1.5">
      <Button size="sm" disabled={busy} onClick={() => run(() => createClient().rpc("process_payout", { p_payout: payoutId, p_paid: true }))}>Ödendi</Button>
      <Button size="sm" variant="ghost" disabled={busy} onClick={() => {
        const r = prompt("Ret gerekçesi:");
        if (r) run(() => createClient().rpc("process_payout", { p_payout: payoutId, p_paid: false, p_reason: r }));
      }}>Reddet</Button>
    </div>
  );
}

export function RetestButtons({ requestId }: { requestId: string }) {
  const { busy, run } = useRun();
  return (
    <div className="flex justify-end gap-1.5">
      <Button size="sm" disabled={busy} onClick={() => run(() => createClient().rpc("decide_retest", { p_request: requestId, p_approve: true }))}>Onayla</Button>
      <Button size="sm" variant="ghost" disabled={busy} onClick={() => {
        const n = prompt("Not:") ?? undefined;
        run(() => createClient().rpc("decide_retest", { p_request: requestId, p_approve: false, p_note: n }));
      }}>Reddet</Button>
    </div>
  );
}
