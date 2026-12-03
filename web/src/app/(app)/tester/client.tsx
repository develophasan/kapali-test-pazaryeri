"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/errors";
import { money, type Currency } from "@/lib/format";
import { Alert, Button, Input } from "@/components/ui";

function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  async function run(fn: () => PromiseLike<{ error: unknown }>, success?: string) {
    setBusy(true); setError(null); setOk(null);
    const { error } = await fn();
    setBusy(false);
    if (error) { setError(errorMessage(error)); return false; }
    if (success) setOk(success);
    router.refresh();
    return true;
  }
  return { busy, error, ok, run };
}

export function GmailForm() {
  const { busy, error, run } = useAction();
  const [gmail, setGmail] = useState("");
  return (
    <form className="flex flex-wrap gap-2" onSubmit={async (e) => {
      e.preventDefault();
      const sb = createClient();
      const { data: { user } } = await sb.auth.getUser();
      run(() => sb.from("profiles").update({ play_store_gmail: gmail.trim().toLowerCase() }).eq("id", user!.id));
    }}>
      <Input type="email" placeholder="ornek@gmail.com" value={gmail} onChange={(e) => setGmail(e.target.value)} required pattern=".+@(gmail|googlemail)\.com" />
      <Button disabled={busy}>Kaydet</Button>
      {error && <Alert>{error}</Alert>}
    </form>
  );
}

export function JoinButton({ campaignId, deviceId, disabledReason }: { campaignId: string; deviceId?: string; disabledReason: string | null }) {
  const { busy, error, run } = useAction();
  return (
    <div className="flex flex-col items-end gap-2">
      <Button size="sm" variant={disabledReason ? "secondary" : "primary"} disabled={busy || !!disabledReason || !deviceId} onClick={() => run(() => createClient().rpc("join_campaign", { p_campaign: campaignId, p_device: deviceId! }))}>
        {busy ? "Katılınıyor" : disabledReason ?? "Katıl"}
      </Button>
      {error && <Alert>{error}</Alert>}
    </div>
  );
}

export function LeaveButton({ assignmentId, started }: { assignmentId: string; started: boolean }) {
  const { busy, run } = useAction();
  return (
    <button
      disabled={busy}
      className="text-[12px] text-muted hover:text-danger"
      onClick={() => {
        const msg = started
          ? "Test başladı. Ayrılırsan biriken hakedişin iptal edilir ve 15 ceza puanı alırsın. Emin misin?"
          : "İlandan ayrılmak istiyor musun? Test başlamadığı için ceza yok.";
        if (confirm(msg)) run(() => createClient().rpc("leave_campaign", { p_assignment: assignmentId }));
      }}
    >
      Ayrıl
    </button>
  );
}

export function PayoutForm({ currency, available }: { currency: Currency; available: number }) {
  const { busy, error, ok, run } = useAction();
  const min = currency === "TRY" ? 200 : 10;
  const [amount, setAmount] = useState("");
  const [iban, setIban] = useState("");
  const [holder, setHolder] = useState("");
  return (
    <form className="space-y-3" onSubmit={(e) => {
      e.preventDefault();
      run(() => createClient().rpc("request_payout", {
        p_amount: Number(amount), p_currency: currency, p_iban_or_account: iban, p_account_holder: holder.trim(),
      }), "Talebin alındı. Ödemeler 3 iş günü içinde yapılır.");
    }}>
      <div className="flex justify-between rounded-md border border-line bg-surface-2 px-3 py-2 text-[12px]"><span className="text-muted">Çekilebilir</span><span className="font-mono text-fg">{money(available, currency)} <span className="text-muted">· min {money(min, currency)}</span></span></div>
      <Input label="Tutar" type="number" min={min} max={available} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
      <Input label={currency === "TRY" ? "IBAN" : "Hesap / PayPal"} value={iban} onChange={(e) => setIban(e.target.value)} placeholder={currency === "TRY" ? "TR00 0000 0000 0000 0000 0000 00" : ""} required />
      <Input label="Hesap sahibi" value={holder} onChange={(e) => setHolder(e.target.value)} required />
      <Button disabled={busy || available < min}>Çekim talebi oluştur</Button>
      {error && <Alert>{error}</Alert>}
      {ok && <Alert tone="green">{ok}</Alert>}
    </form>
  );
}
