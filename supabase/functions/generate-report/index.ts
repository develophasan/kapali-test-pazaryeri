// generate-report — Kampanya test raporu + Google Play üretim erişimi formu için taslak cevaplar.
//
// POST { "campaign_id": "<uuid>" }   Authorization: Bearer <kullanıcı JWT>
// Yalnızca ilanın yayıncısı veya admin çağırabilir (RLS ile kontrol edilir).
// Çıktı: istatistikler, EN/TR taslak cevaplar, PDF (campaign-reports/{campaign_id}/report.pdf) için imzalı URL.
//
// İlke: metinler YALNIZCA toplanan gerçek verilerden üretilir; uydurma rakam veya geri bildirim yoktur.
// Yayıncının kendi bilmesi gereken kısımlar (yaptığı değişiklikler vb.) açıkça "[...]" yer tutucusu olarak bırakılır.

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { PDFDocument, PDFFont, rgb, StandardFonts } from "npm:pdf-lib@1.17.1";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

type Stats = {
  app_name: string;
  package_name: string;
  tier: string;
  status: string;
  is_final: boolean;
  start_date: string | null;
  end_date: string | null;
  duration_days: number;
  required_testers: number;
  testers_enrolled: number;
  testers_completed: number;
  testers_dropped: number;
  testers_still_active: number;
  total_checkins: number;
  approved_checkins: number;
  days_target_met: number;
  total_foreground_minutes: number;
  avg_minutes_per_checkin: number;
  avg_active_testers_per_day: number;
  daily_active: { day: number; testers: number }[];
  unique_devices: number;
  devices: { brand: string; model: string; android_version: string }[];
  android_versions: Record<string, number>;
  brands: Record<string, number>;
  feedback_samples: { tester: string; day: number; text: string }[];
  micro_questions: string[];
  micro_answers_collected: number;
  screenshots_collected: number;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authHeader = req.headers.get("Authorization") ?? "";

  let campaignId: string;
  try {
    campaignId = (await req.json()).campaign_id;
  } catch {
    return json({ error: "invalid_body" }, 400);
  }
  if (!/^[0-9a-f-]{36}$/i.test(campaignId ?? "")) return json({ error: "invalid_campaign_id" }, 400);

  // 1) Yetki: yalnızca ilanın yayıncısı veya admin. (RLS katılımcı tester'lara da ilanı gösterdiği için
  //    "okuyabiliyor mu" kontrolü yetmez; publisher_id açıkça karşılaştırılır.)
  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json({ error: "not_authenticated" }, 401);

  // 2) Veriyi service role ile topla (RLS dışı, ama yalnızca bu kampanya).
  const db = createClient(url, serviceKey);
  const { data: camp } = await db.from("test_campaigns").select("publisher_id").eq("id", campaignId).maybeSingle();
  if (!camp) return json({ error: "campaign_not_found" }, 404);
  if (camp.publisher_id !== user.id) {
    const { data: me } = await db.from("profiles").select("role").eq("id", user.id).single();
    if (me?.role !== "admin") return json({ error: "forbidden" }, 403);
  }
  try {
    const stats = await collectStats(db, campaignId);
    if (stats.total_checkins === 0) return json({ error: "no_data_yet", stats }, 409);

    const answers_en = buildAnswersEn(stats);
    const answers_tr = buildAnswersTr(stats);
    const pdfBytes = await buildPdf(stats, answers_en);

    const pdfPath = `${campaignId}/report.pdf`;
    const up = await db.storage.from("campaign-reports")
      .upload(pdfPath, pdfBytes, { contentType: "application/pdf", upsert: true });
    if (up.error) throw up.error;

    const { error: repErr } = await db.from("campaign_reports").upsert({
      campaign_id: campaignId,
      status: "ready",
      stats,
      answers_en,
      answers_tr,
      pdf_path: pdfPath,
      error: null,
      generated_at: new Date().toISOString(),
    });
    if (repErr) throw repErr;

    const { data: signed } = await db.storage.from("campaign-reports").createSignedUrl(pdfPath, 3600);
    return json({ stats, answers_en, answers_tr, pdf_url: signed?.signedUrl ?? null });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await db.from("campaign_reports").upsert({ campaign_id: campaignId, status: "error", error: message });
    return json({ error: "report_failed", message }, 500);
  }
});

// ---------------------------------------------------------------------------
async function collectStats(db: ReturnType<typeof createClient>, campaignId: string): Promise<Stats> {
  const { data: c, error: cErr } = await db.from("test_campaigns").select("*").eq("id", campaignId).single();
  if (cErr) throw cErr;

  const { data: assignments, error: aErr } = await db
    .from("campaign_assignments")
    .select("id, status, tester_id, profiles(full_name), tester_devices(brand, model, android_version)")
    .eq("campaign_id", campaignId)
    .neq("status", "removed");
  if (aErr) throw aErr;

  const ids = (assignments ?? []).map((a) => a.id);
  const { data: checkins, error: dErr } = ids.length
    ? await db.from("daily_checkins")
      .select("assignment_id, day_number, foreground_seconds, met_target, is_approved_by_publisher, is_duplicate_review, review_text, micro_question_answer, screenshot_path")
      .in("assignment_id", ids)
    : { data: [], error: null };
  if (dErr) throw dErr;

  const list = assignments ?? [];
  const rows = checkins ?? [];
  const nameOf = new Map(list.map((a) => [a.id, maskName((a.profiles as { full_name: string | null } | null)?.full_name ?? null)]));

  const deviceKey = new Set<string>();
  const devices: Stats["devices"] = [];
  const android_versions: Record<string, number> = {};
  const brands: Record<string, number> = {};
  for (const a of list) {
    const d = a.tester_devices as { brand: string; model: string; android_version: string } | null;
    if (!d) continue;
    const k = `${d.brand}|${d.model}|${d.android_version}`;
    if (!deviceKey.has(k)) { deviceKey.add(k); devices.push(d); }
    android_versions[`Android ${d.android_version}`] = (android_versions[`Android ${d.android_version}`] ?? 0) + 1;
    brands[d.brand] = (brands[d.brand] ?? 0) + 1;
  }

  const perDay = new Map<number, Set<string>>();
  for (const r of rows) {
    if (!perDay.has(r.day_number)) perDay.set(r.day_number, new Set());
    perDay.get(r.day_number)!.add(r.assignment_id);
  }
  const daily_active = [...perDay.entries()].sort((a, b) => a[0] - b[0])
    .map(([day, s]) => ({ day, testers: s.size }));

  const approved = rows.filter((r) => r.is_approved_by_publisher);
  const totalSeconds = approved.reduce((s, r) => s + r.foreground_seconds, 0);

  // Geri bildirim örnekleri: onaylı, tekrar olmayan, en uzun yorumlar (farklı tester'lardan)
  const seen = new Set<string>();
  const feedback_samples = approved
    .filter((r) => !r.is_duplicate_review)
    .sort((a, b) => b.review_text.length - a.review_text.length)
    .filter((r) => (seen.has(r.assignment_id) ? false : (seen.add(r.assignment_id), true)))
    .slice(0, 8)
    .map((r) => ({ tester: nameOf.get(r.assignment_id) ?? "Tester", day: r.day_number, text: r.review_text.slice(0, 400) }));

  const count = (s: string) => list.filter((a) => a.status === s).length;

  return {
    app_name: c.app_name,
    package_name: c.package_name,
    tier: c.package_tier,
    status: c.status,
    is_final: ["completed", "failed", "retest_granted"].includes(c.status),
    start_date: c.start_date,
    end_date: c.end_date,
    duration_days: c.duration_days,
    required_testers: c.required_testers,
    testers_enrolled: list.length,
    testers_completed: count("completed"),
    testers_dropped: count("dropped_out"),
    testers_still_active: count("active") + count("enrolled"),
    total_checkins: rows.length,
    approved_checkins: approved.length,
    days_target_met: approved.filter((r) => r.met_target).length,
    total_foreground_minutes: Math.round(totalSeconds / 60),
    avg_minutes_per_checkin: approved.length ? Math.round((totalSeconds / 60 / approved.length) * 10) / 10 : 0,
    avg_active_testers_per_day: daily_active.length
      ? Math.round((daily_active.reduce((s, d) => s + d.testers, 0) / daily_active.length) * 10) / 10
      : 0,
    daily_active,
    unique_devices: devices.length,
    devices,
    android_versions,
    brands,
    feedback_samples,
    micro_questions: (c.micro_questions ?? []) as string[],
    micro_answers_collected: rows.filter((r) => (r.micro_question_answer ?? "").trim().length > 0).length,
    screenshots_collected: rows.filter((r) => r.screenshot_path).length,
  };
}

function maskName(n: string | null): string {
  const t = (n ?? "").trim();
  if (!t) return "Tester";
  const parts = t.split(/\s+/);
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

const top = (m: Record<string, number>, n = 4) =>
  Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} (${v})`).join(", ");

// ---------------------------------------------------------------------------
// Google Play Console "Apply for production" formundaki test sorularına taslaklar.
function buildAnswersEn(s: Stats) {
  return {
    recruitment:
      `We recruited ${s.testers_enrolled} testers through a closed-testing community marketplace where independent ` +
      `Android users volunteer to test apps on their own physical devices. Each tester registered a verified physical ` +
      `device and opted in with their Google Play account. Recruitment was straightforward; the main effort was ` +
      `keeping testers engaged every day for the full period, which we handled with daily tasks and reminders.`,
    engagement:
      `The closed test ran ${s.start_date ?? "[start]"} – ${s.end_date ?? "[end]"} (${s.duration_days} days). ` +
      (s.is_final
        ? `${s.testers_completed} of ${s.testers_enrolled} testers completed the full period`
        : `The test is still running; ${s.testers_still_active} of ${s.testers_enrolled} testers are currently active`) +
      `${s.testers_dropped ? ` (${s.testers_dropped} dropped out)` : ""}. On average ${s.avg_active_testers_per_day} testers ` +
      `used the app each day. We recorded ${s.approved_checkins} daily sessions with a combined ` +
      `${s.total_foreground_minutes} minutes of foreground usage (avg. ${s.avg_minutes_per_checkin} min per session), ` +
      `across ${s.unique_devices} distinct device models (${top(s.brands)}; ${top(s.android_versions)}).`,
    feedback:
      `Testers submitted a written review and an in-app screenshot every day` +
      `${s.micro_questions.length ? `, and answered app-specific verification questions (${s.micro_answers_collected} answers)` : ""}. ` +
      `In total we collected ${s.total_checkins} written feedback entries and ${s.screenshots_collected} screenshots. ` +
      `Main themes: [summarize the 2–3 most common points from the feedback below].`,
    changes_made:
      `[Describe the concrete changes you made based on tester feedback, e.g. fixed crashes, UI adjustments, performance improvements.]`,
    production_readiness:
      `[Explain why the app is ready: e.g. no open critical bugs, stable on Android versions ${Object.keys(s.android_versions).join(", ")}, ` +
      `feedback issues addressed.]`,
  };
}

function buildAnswersTr(s: Stats) {
  return {
    recruitment:
      `${s.testers_enrolled} tester'ı, bağımsız Android kullanıcılarının kendi fiziksel cihazlarında uygulama test ettiği ` +
      `bir kapalı test topluluğu üzerinden bulduk. Her tester doğrulanmış fiziksel cihazını kaydetti ve Google Play hesabıyla ` +
      `teste katıldı. Asıl emek, tester'ların tüm süre boyunca her gün aktif kalmasını sağlamaktı.`,
    engagement:
      `Kapalı test ${s.start_date ?? "[başlangıç]"} – ${s.end_date ?? "[bitiş]"} (${s.duration_days} gün) arasında sürdü. ` +
      (s.is_final
        ? `${s.testers_enrolled} tester'ın ${s.testers_completed}'i tüm süreyi tamamladı`
        : `Test sürüyor; ${s.testers_enrolled} tester'ın ${s.testers_still_active}'i şu an aktif`) +
      `${s.testers_dropped ? ` (${s.testers_dropped} tester ayrıldı)` : ""}. Günde ortalama ${s.avg_active_testers_per_day} tester ` +
      `uygulamayı kullandı. Toplam ${s.approved_checkins} günlük oturumda ${s.total_foreground_minutes} dakika ön plan kullanımı ` +
      `(oturum başına ort. ${s.avg_minutes_per_checkin} dk) kaydedildi; ${s.unique_devices} farklı cihaz modeli kullanıldı.`,
    feedback:
      `Tester'lar her gün yazılı yorum ve uygulama içi ekran görüntüsü gönderdi. Toplam ${s.total_checkins} yorum ve ` +
      `${s.screenshots_collected} ekran görüntüsü toplandı. Ana başlıklar: [aşağıdaki yorumlardan en sık 2–3 konuyu özetleyin].`,
    changes_made: `[Geri bildirimlere göre yaptığınız somut değişiklikleri yazın.]`,
    production_readiness: `[Uygulamanın neden yayına hazır olduğunu açıklayın.]`,
  };
}

// ---------------------------------------------------------------------------
// PDF (İngilizce; Google formu İngilizce). Standart font WinAnsi dışı karakterleri basamaz → sadeleştir.
const winAnsi = (t: string) =>
  t.replace(/ğ/g, "g").replace(/Ğ/g, "G").replace(/ş/g, "s").replace(/Ş/g, "S")
    .replace(/ı/g, "i").replace(/İ/g, "I").replace(/[–—]/g, "-").replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "");

async function buildPdf(s: Stats, en: Record<string, string>): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const W = 595, H = 842, M = 50, maxW = W - 2 * M;
  let page = doc.addPage([W, H]);
  let y = H - M;

  const newPageIfNeeded = (need: number) => {
    if (y - need < M) { page = doc.addPage([W, H]); y = H - M; }
  };
  const write = (text: string, size = 10, f: PDFFont = font, color = rgb(0.1, 0.1, 0.1), gap = 4) => {
    for (const para of winAnsi(text).split("\n")) {
      const words = para.split(" ");
      let line = "";
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (f.widthOfTextAtSize(test, size) > maxW && line) {
          newPageIfNeeded(size + gap); page.drawText(line, { x: M, y, size, font: f, color }); y -= size + gap;
          line = w;
        } else line = test;
      }
      newPageIfNeeded(size + gap); page.drawText(line, { x: M, y, size, font: f, color }); y -= size + gap;
    }
  };
  const heading = (t: string) => { y -= 8; write(t, 13, bold, rgb(0.05, 0.25, 0.55), 6); };

  write("Closed Testing Report", 20, bold);
  write(`${s.app_name}  (${s.package_name})`, 12, font, rgb(0.3, 0.3, 0.3));
  write(`Generated ${new Date().toISOString().slice(0, 10)}${s.is_final ? "" : "  -  INTERIM (test still running)"}`, 9, font, rgb(0.45, 0.45, 0.45));

  heading("Summary");
  for (const [k, v] of [
    ["Test period", `${s.start_date ?? "-"} to ${s.end_date ?? "-"} (${s.duration_days} days)`],
    ["Testers enrolled / completed / dropped", `${s.testers_enrolled} / ${s.testers_completed} / ${s.testers_dropped}`],
    ["Google Play requirement", `${s.required_testers} testers opted in for 14 consecutive days`],
    ["Daily sessions (approved)", `${s.approved_checkins}`],
    ["Total foreground usage", `${s.total_foreground_minutes} min (avg ${s.avg_minutes_per_checkin} min / session)`],
    ["Avg. active testers per day", `${s.avg_active_testers_per_day}`],
    ["Distinct devices", `${s.unique_devices}`],
    ["Android versions", top(s.android_versions, 8) || "-"],
  ]) write(`${k}: ${v}`);

  heading("Daily active testers");
  write(s.daily_active.map((d) => `D${d.day}: ${d.testers}`).join("   ") || "-");

  heading("Devices");
  write(s.devices.map((d) => `${d.brand} ${d.model} (Android ${d.android_version})`).join("; ") || "-", 9);

  heading("Draft answers for the Play Console production access form");
  write("Review and edit before submitting. Bracketed parts must be completed by you.", 9, font, rgb(0.6, 0.2, 0.1));
  for (const [k, label] of [
    ["recruitment", "How did you recruit testers?"],
    ["engagement", "Describe the engagement you received from testers"],
    ["feedback", "Summary of the feedback and how you collected it"],
    ["changes_made", "What changes did you make based on testing?"],
    ["production_readiness", "Why is your app ready for production?"],
  ]) { y -= 4; write(label, 10, bold); write(en[k] ?? ""); }

  heading("Tester feedback samples");
  for (const f of s.feedback_samples) { write(`${f.tester} - day ${f.day}`, 9, bold); write(f.text, 9); y -= 2; }

  return await doc.save();
}
