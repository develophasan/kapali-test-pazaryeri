import Link from "next/link";
import { requireProfile } from "@/lib/supabase/server";
import { Badge, Card, Empty, PageHeader, Stars, Table, Td, Th, buttonClass } from "@/components/ui";
import { dateTr, money } from "@/lib/format";
import { ROLE, ago } from "../shared";

export const metadata = { title: "Üyeler" };
export const dynamic = "force-dynamic";

type Role = "publisher" | "tester" | "admin";

export default async function Members({ searchParams }: { searchParams: Promise<{ q?: string; rol?: string; durum?: string }> }) {
  const { q = "", rol = "", durum = "" } = await searchParams;
  const { supabase } = await requireProfile("admin");
  const role = (["publisher", "tester", "admin"] as const).includes(rol as Role) ? (rol as Role) : undefined;
  const { data: rows, error } = await supabase.rpc("admin_members", {
    p_search: q.trim() || undefined, p_role: role, p_status: durum || undefined, p_limit: 500,
  });

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Yönetim" title="Üyeler"
        description="Tüm hesaplar: rol, güven puanı, cihaz riski, test geçmişi ve bakiyeler. Bir satıra tıklayarak üyeyi yönet." />

      <form className="flex flex-wrap items-end gap-2" action="/admin/uyeler">
        <input name="q" defaultValue={q} placeholder="Ad, e-posta, Play Gmail veya kullanıcı ID…"
          className="h-8 min-w-64 flex-1 rounded-md border border-line-strong bg-surface-2 px-3 text-[13px] text-fg outline-none placeholder:text-muted/70 focus:border-brand/60" />
        <select name="rol" defaultValue={rol} className="h-8 rounded-md border border-line-strong bg-surface-2 px-2 text-[13px] text-fg">
          <option value="">Tüm roller</option>
          <option value="publisher">Yayıncı</option>
          <option value="tester">Tester</option>
          <option value="admin">Admin</option>
        </select>
        <select name="durum" defaultValue={durum} className="h-8 rounded-md border border-line-strong bg-surface-2 px-2 text-[13px] text-fg">
          <option value="">Tüm durumlar</option>
          <option value="active">Aktif</option>
          <option value="suspended">Askıda</option>
          <option value="risky">Riskli cihazlı</option>
        </select>
        <button className={buttonClass("secondary")}>Filtrele</button>
        {(q || rol || durum) && <Link href="/admin/uyeler" className={buttonClass("ghost")}>Temizle</Link>}
      </form>

      <Card title={`${rows?.length ?? 0} üye`} description={rows?.length === 500 ? "İlk 500 sonuç gösteriliyor; aramayı daralt" : undefined} padded={false}>
        {error ? <div className="p-4"><Empty title="Liste yüklenemedi">{error.message}</Empty></div>
          : !rows?.length ? <div className="p-4"><Empty title="Eşleşen üye yok" /></div> : (
          <Table>
            <thead>
              <tr>
                <Th>Üye</Th><Th>Rol</Th><Th>Güven</Th><Th>Testler</Th><Th>İlan</Th>
                <Th className="text-right">Cüzdan</Th><Th className="text-right">Ödediği</Th><Th>Son check-in</Th><Th>Kayıt</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => {
                const r = ROLE[m.role];
                const wallet = Number(m.try_pending) + Number(m.try_available);
                const walletUsd = Number(m.usd_pending) + Number(m.usd_available);
                return (
                  <tr key={m.id} className="hover:bg-surface-2">
                    <Td>
                      <Link href={`/admin/uyeler/${m.id}`} className="block">
                        <div className="flex items-center gap-1.5 text-fg hover:text-brand">
                          {m.full_name || "—"}
                          {m.suspended_at && <Badge tone="red">askıda</Badge>}
                          {m.risky_device && <Badge tone="amber">riskli cihaz</Badge>}
                        </div>
                        <div className="text-[11px] text-muted">{m.email}{m.country_code ? ` · ${m.country_code}` : ""}</div>
                      </Link>
                    </Td>
                    <Td><Badge tone={r.tone}>{r.label}</Badge></Td>
                    <Td>
                      {m.trust_score != null ? (
                        <div><span className="font-mono tabular-nums text-fg">{Number(m.trust_score).toFixed(0)}</span>{" "}
                          {m.star_rating ? <Stars value={m.star_rating} /> : null}</div>
                      ) : <span className="text-muted">—</span>}
                    </Td>
                    <Td className="font-mono text-[12px] tabular-nums">
                      {m.tests_joined ? (
                        <span title="aktif / tamamlanan / düşen / toplam">
                          <span className="text-info">{m.tests_active}</span> · <span className="text-brand">{m.tests_completed}</span> ·{" "}
                          <span className={m.tests_dropped ? "text-danger" : ""}>{m.tests_dropped}</span>
                          <span className="text-muted"> / {m.tests_joined}</span>
                        </span>
                      ) : <span className="text-muted">—</span>}
                    </Td>
                    <Td className="font-mono text-[12px] tabular-nums">{m.campaigns_published || <span className="text-muted">—</span>}</Td>
                    <Td className="text-right font-mono text-[12px] tabular-nums">
                      {wallet || walletUsd ? (
                        <>{wallet ? <div className="text-fg">{money(wallet, "TRY")}</div> : null}{walletUsd ? <div className="text-fg">{money(walletUsd, "USD")}</div> : null}</>
                      ) : <span className="text-muted">—</span>}
                    </Td>
                    <Td className="text-right font-mono text-[12px] tabular-nums">
                      {Number(m.paid_try) || Number(m.paid_usd) ? (
                        <>{Number(m.paid_try) ? <div className="text-fg">{money(m.paid_try, "TRY")}</div> : null}{Number(m.paid_usd) ? <div className="text-fg">{money(m.paid_usd, "USD")}</div> : null}</>
                      ) : <span className="text-muted">—</span>}
                    </Td>
                    <Td className="text-[12px] text-muted">{m.last_checkin ? dateTr(m.last_checkin) : "—"}</Td>
                    <Td className="text-[12px] text-muted" >{ago(m.created_at)}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}
