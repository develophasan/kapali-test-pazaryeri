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

type Role = "publisher" | "tester" | "admin";
const ROLE_LABEL: Record<Role, string> = { publisher: "Yayıncı", tester: "Tester", admin: "Admin" };

/** Üye detayındaki yönetim kutusu: rol, askıya alma ve not. */
export function MemberControls({ userId, role, suspended, isSelf }: { userId: string; role: Role; suspended: boolean; isSelf: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [newRole, setNewRole] = useState<Role>(role);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");

  async function go(fn: () => PromiseLike<{ error: unknown }>, done: string, reset?: () => void) {
    setBusy(true); setErr(null); setOk(null);
    const { error } = await fn();
    setBusy(false);
    if (error) setErr(errorMessage(error));
    else { setOk(done); reset?.(); router.refresh(); }
  }
  const sb = () => createClient();

  return (
    <div className="space-y-4">
      {err && <div className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-[13px] text-danger">{err}</div>}
      {ok && <div className="rounded-md border border-brand/30 bg-brand/10 px-3 py-2 text-[13px] text-brand">{ok}</div>}

      <div className="space-y-1.5">
        <div className="text-xs font-medium text-fg-2">Rol</div>
        <div className="flex gap-2">
          <select value={newRole} onChange={(e) => setNewRole(e.target.value as Role)} disabled={busy || isSelf}
            className="h-8 flex-1 rounded-md border border-line-strong bg-surface-2 px-2 text-[13px] text-fg">
            {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </select>
          <Button size="md" variant="secondary" disabled={busy || isSelf || newRole === role}
            onClick={() => {
              if (newRole === "admin" && !confirm("Bu üyeye tam admin yetkisi verilecek. Emin misin?")) return;
              go(() => sb().rpc("admin_set_role", { p_user: userId, p_role: newRole }), `Rol ${ROLE_LABEL[newRole]} yapıldı.`);
            }}>Kaydet</Button>
        </div>
        {isSelf && <p className="text-[11px] text-muted">Kendi rolünü buradan değiştiremezsin.</p>}
      </div>

      <div className="space-y-1.5 border-t border-line pt-4">
        <div className="text-xs font-medium text-fg-2">Hesap durumu</div>
        {suspended ? (
          <Button variant="secondary" disabled={busy}
            onClick={() => go(() => sb().rpc("admin_set_suspended", { p_user: userId, p_suspended: false }), "Hesap yeniden etkinleştirildi.")}>
            Askıyı kaldır
          </Button>
        ) : (
          <div className="space-y-2">
            <input value={reason} onChange={(e) => setReason(e.target.value)} disabled={busy || isSelf} placeholder="Askıya alma gerekçesi (zorunlu)"
              className="h-8 w-full rounded-md border border-line-strong bg-surface-2 px-3 text-[13px] text-fg outline-none placeholder:text-muted/70 focus:border-brand/60" />
            <Button variant="danger" disabled={busy || isSelf || reason.trim().length < 3}
              onClick={() => go(() => sb().rpc("admin_set_suspended", { p_user: userId, p_suspended: true, p_reason: reason }), "Hesap askıya alındı.", () => setReason(""))}>
              Askıya al
            </Button>
            <p className="text-[11px] text-muted">Askıdaki hesap ilan açamaz, teste katılamaz, check-in ve çekim talebi gönderemez. Mevcut kayıtları silinmez.</p>
          </div>
        )}
      </div>

      <div className="space-y-1.5 border-t border-line pt-4">
        <div className="text-xs font-medium text-fg-2">İç not</div>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} disabled={busy} placeholder="Yalnızca adminler görür"
          className="w-full rounded-md border border-line-strong bg-surface-2 px-3 py-1.5 text-[13px] text-fg outline-none placeholder:text-muted/70 focus:border-brand/60" />
        <Button variant="secondary" size="sm" disabled={busy || note.trim().length < 2}
          onClick={() => go(() => sb().rpc("admin_add_note", { p_user: userId, p_note: note }), "Not eklendi.", () => setNote(""))}>Not ekle</Button>
      </div>
    </div>
  );
}
