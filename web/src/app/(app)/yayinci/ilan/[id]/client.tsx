"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";
import { errorMessage } from "@/lib/errors";
import { Check, Copy, Download, FileDown, RefreshCw } from "lucide-react";
import { Alert, Button, Card, Textarea } from "@/components/ui";

export function CopyEmails({ emails, appName }: { emails: string[]; appName: string }) {
  const [copied, setCopied] = useState(false);
  const csv = emails.join(",");
  return (
    <>
      <Button variant="secondary" disabled={!emails.length} onClick={async () => {
        await navigator.clipboard.writeText(csv);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}>
        {copied ? <><Check size={14} />Kopyalandı</> : <><Copy size={14} />Gmail listesi ({emails.length})</>}
      </Button>
      <a
        className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] text-fg-2 hover:bg-surface-3 hover:text-fg"
        download={`${appName.replace(/\W+/g, "_")}_testers.csv`}
        href={`data:text/csv;charset=utf-8,${encodeURIComponent("email\n" + emails.join("\n"))}`}
      >
        <Download size={14} />CSV
      </a>
    </>
  );
}

function useRpc() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(fn: () => PromiseLike<{ error: unknown }>) {
    setBusy(true);
    setError(null);
    const { error } = await fn();
    setBusy(false);
    if (error) setError(errorMessage(error));
    else router.refresh();
    return !error;
  }
  return { busy, error, run };
}

export function StartCampaignButton({ campaignId, ready }: { campaignId: string; ready: boolean }) {
  const { busy, error, run } = useRpc();
  return (
    <>
      <Button disabled={!ready || busy} onClick={() => {
        if (confirm("Tester listesini Play Console'a eklediğini onaylıyor musun? 14 günlük sayaç bugün başlayacak.")) {
          run(() => createClient().rpc("start_campaign", { p_campaign: campaignId }));
        }
      }}>
        Listeyi ekledim · testi başlat
      </Button>
      {error && <Alert>{error}</Alert>}
    </>
  );
}

export function ReviewButtons({ checkinId, approved }: { checkinId: string; approved: boolean }) {
  const { busy, error, run } = useRpc();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const call = (ok: boolean, r?: string) => run(() => createClient().rpc("review_checkin", { p_checkin: checkinId, p_approved: ok, p_reason: r }));

  if (!approved) return <Button variant="ghost" size="sm" disabled={busy} onClick={() => call(true)}>Yeniden onayla</Button>;
  return (
    <div className="w-full space-y-1.5">
      {rejecting ? (
        <>
          <input autoFocus className="h-7 w-full rounded-md border border-line-strong bg-surface-2 px-2 text-[12px] text-fg outline-none focus:border-danger/60" placeholder="Ret gerekçesi" value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="flex gap-1.5">
            <Button variant="danger" size="sm" disabled={busy || reason.trim().length < 5} onClick={async () => { if (await call(false, reason)) setRejecting(false); }}>Reddet</Button>
            <Button variant="ghost" size="sm" onClick={() => setRejecting(false)}>Vazgeç</Button>
          </div>
        </>
      ) : (
        <button className="text-[11px] text-muted hover:text-danger" onClick={() => setRejecting(true)}>Reddet…</button>
      )}
      {error && <Alert>{error}</Alert>}
    </div>
  );
}

type Report = Database["public"]["Tables"]["campaign_reports"]["Row"] | null;
type Answers = Record<string, string>;
const QUESTIONS: [string, string, string][] = [
  ["recruitment", "How did you recruit testers?", "Tester'ları nasıl buldunuz?"],
  ["engagement", "Describe the engagement you received from testers", "Tester etkileşimi"],
  ["feedback", "Summary of the feedback and how you collected it", "Geri bildirim özeti"],
  ["changes_made", "What changes did you make based on testing?", "Testten sonra yapılan değişiklikler"],
  ["production_readiness", "Why is your app ready for production?", "Uygulama neden yayına hazır?"],
];

export function ReportPanel({ campaignId, initial, isFinal }: { campaignId: string; initial: Report; isFinal: boolean }) {
  const [report, setReport] = useState<{ answers_en: Answers; answers_tr: Answers; pdf_url?: string | null } | null>(
    initial?.answers_en ? { answers_en: initial.answers_en as Answers, answers_tr: initial.answers_tr as Answers } : null,
  );
  const [lang, setLang] = useState<"en" | "tr">("en");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  async function generate() {
    setBusy(true);
    setError(null);
    const { data, error } = await createClient().functions.invoke("generate-report", { body: { campaign_id: campaignId } });
    setBusy(false);
    if (error) return setError("Rapor oluşturulamadı. Biraz sonra tekrar dene.");
    setReport(data);
  }

  async function openPdf() {
    if (report?.pdf_url) return window.open(report.pdf_url, "_blank");
    const { data } = await createClient().storage.from("campaign-reports").createSignedUrl(`${campaignId}/report.pdf`, 600);
    if (data) window.open(data.signedUrl, "_blank");
  }

  const answers = report ? (lang === "en" ? report.answers_en : report.answers_tr) : null;
  return (
    <Card
      title={isFinal ? "Üretim erişimi raporu" : "Ara rapor"}
      description={isFinal ? "Play Console başvuru formu için taslak cevaplar" : "Test sürüyor · veriler her yenilemede güncellenir"}
      action={
        <>
          {report && <Button variant="secondary" onClick={openPdf}><FileDown size={14} />PDF</Button>}
          <Button disabled={busy} onClick={generate}><RefreshCw size={14} className={busy ? "animate-spin" : ""} />{busy ? "Hazırlanıyor" : report ? "Yenile" : "Raporu oluştur"}</Button>
        </>
      }
    >
      <p className="text-[13px] text-fg-2">
        Cevaplar yalnızca toplanan gerçek verilerden üretilir. <span className="font-mono text-warn">[köşeli parantezli]</span> kısımları kendin doldur ve göndermeden önce gözden geçir.
      </p>
      {error && <div className="mt-3"><Alert>{error}</Alert></div>}
      {answers && (
        <div className="mt-4 space-y-4">
          <div className="inline-flex overflow-hidden rounded-md border border-line-strong">
            {(["en", "tr"] as const).map((l) => (
              <button key={l} onClick={() => setLang(l)} className={`h-7 px-3 text-xs ${lang === l ? "bg-surface-3 text-fg" : "text-muted hover:text-fg"}`}>
                {l === "en" ? "English · forma yapıştır" : "Türkçe"}
              </button>
            ))}
          </div>
          {QUESTIONS.map(([k, en, tr]) => (
            <div key={k} className="overflow-hidden rounded-md border border-line">
              <div className="flex items-center justify-between border-b border-line bg-surface-2 px-3 py-2">
                <span className="text-[12px] font-medium text-fg">{lang === "en" ? en : tr}</span>
                <button className="inline-flex items-center gap-1 text-[11px] text-muted hover:text-brand" onClick={async () => {
                  await navigator.clipboard.writeText(answers[k] ?? "");
                  setCopied(k);
                  setTimeout(() => setCopied(null), 1500);
                }}>
                  {copied === k ? <><Check size={12} />Kopyalandı</> : <><Copy size={12} />Kopyala</>}
                </button>
              </div>
              <p className="whitespace-pre-wrap p-3 text-[13px] leading-relaxed text-fg-2">
                {(answers[k] ?? "").split(/(\[[^\]]+\])/).map((part, i) =>
                  part.startsWith("[") ? <span key={i} className="rounded bg-warn/10 px-0.5 text-warn">{part}</span> : part)}
              </p>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export function RetestForm({ campaignId }: { campaignId: string }) {
  const { busy, error, run } = useRpc();
  const [reason, setReason] = useState("");
  return (
    <Card title="Ücretsiz tekrar test" description="İlan başına bir kez">
      <p className="mb-3 text-[13px] text-fg-2">
        Google üretim erişimini tester etkileşimi yetersiz olduğu için reddettiyse ret mesajını yapıştır.
      </p>
      <Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Google'ın ret mesajı ve açıklaman (en az 20 karakter)" />
      <div className="mt-3 flex items-center gap-3">
        <Button disabled={busy || reason.trim().length < 20} onClick={() => run(() => createClient().rpc("request_retest", { p_campaign: campaignId, p_reason: reason.trim() }))}>
          Talep gönder
        </Button>
        {error && <Alert>{error}</Alert>}
      </div>
    </Card>
  );
}
