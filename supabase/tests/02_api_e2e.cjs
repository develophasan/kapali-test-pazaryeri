const { createClient } = require("@supabase/supabase-js");
const fs = require("fs");
const URL = "https://gjfcdcuswhsnqqotdkic.supabase.co";
const KEY = "sb_publishable_Jrv7u1UM0rovXzfPADjN2w_1wxitNm2";
// Kullanım: NODE_PATH=web/node_modules node supabase/tests/02_api_e2e.cjs <şifre-dosyası> <pdf-çıktı-yolu>
// Önce e2e-*@example.com test kullanıcılarını oluşturun (aynı şifreyle); test bitince silin.
const PW = fs.readFileSync(process.argv[2], "utf8").trim();
let pass = 0, fail = 0;
const ok = (c, m) => { (c ? pass++ : fail++); console.log(`${c ? "✓" : "✗"} ${m}`); };
const expectErr = (r, code, m) => ok(r.error && String(r.error.message).includes(code), `${m} → ${r.error ? r.error.message : "HATA YOK"}`);
async function login(email) {
  const sb = createClient(URL, KEY, { auth: { persistSession: false } });
  const { data, error } = await sb.auth.signInWithPassword({ email, password: PW });
  if (error) throw new Error(email + ": " + error.message);
  return { sb, uid: data.user.id };
}
// 1x1 PNG
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

(async () => {
  const anon = createClient(URL, KEY, { auth: { persistSession: false } });
  const t = await anon.from("package_tiers").select("tier, price_try");
  ok(t.data?.length === 3, `anon fiyatları okuyabilir (${t.data?.map((x) => x.tier + ":" + x.price_try).join(", ")})`);
  const ap = await anon.from("profiles").select("*");
  ok(ap.error || ap.data.length === 0, "anon profilleri okuyamaz");

  const pub = await login("e2e-pub@example.com");
  const admin = await login("e2e-admin@example.com");
  const testers = [];
  for (let i = 1; i <= 13; i++) testers.push(await login(`e2e-t${i}@example.com`));
  ok(true, "15 kullanıcı giriş yaptı");

  // Yayıncı ilan açar
  const c = await pub.sb.rpc("create_campaign", {
    p_app_name: "E2E Demo Uygulama", p_package_name: "com.e2e.demo", p_tier: "starter",
    p_opt_in_web_url: "https://play.google.com/apps/testing/com.e2e.demo",
    p_testing_instructions: "Kayıt ol ve bir not oluştur.", p_micro_questions: ["Ana ekrandaki butonun rengi ne?"], p_currency: "TRY",
  });
  ok(!c.error && c.data.status === "pending_payment" && Number(c.data.price_amount) === 499, `create_campaign → ${c.data?.status} ${c.data?.price_amount} TL`);
  const cid = c.data.id;
  expectErr(await testers[0].sb.rpc("create_campaign", { p_app_name: "X", p_package_name: "com.x.y", p_tier: "starter" }), "publisher_role_required", "tester ilan açamaz");
  expectErr(await pub.sb.rpc("admin_mark_campaign_paid", { p_campaign: cid }), "forbidden", "yayıncı kendi ilanını ödendi yapamaz");
  const paid = await admin.sb.rpc("admin_mark_campaign_paid", { p_campaign: cid, p_reference: "E2E-HAVALE" });
  ok(paid.data?.status === "recruiting", `admin ödemeyi onayladı → ${paid.data?.status}`);

  // Tester'lar: gmail + cihaz + katılım
  for (let i = 0; i < 13; i++) {
    const tt = testers[i];
    const g = await tt.sb.from("profiles").update({ play_store_gmail: `e2e.tester${i + 1}@gmail.com` }).eq("id", tt.uid);
    if (g.error) ok(false, "gmail: " + g.error.message);
    const d = await tt.sb.rpc("register_device", {
      p_device_uuid: `e2e-device-${i + 1}-0000000000`, p_brand: ["Samsung", "Xiaomi", "Google"][i % 3], p_model: `M${i}`,
      p_android_version: String(12 + (i % 3)), p_sdk_int: 31 + (i % 3), p_screen_resolution: "1080x2400", p_cpu_abi: "arm64-v8a",
      p_is_emulator: false, p_is_rooted: i === 5, p_sensor_check_passed: i !== 6,
    });
    if (d.error) { ok(false, "device: " + d.error.message); continue; }
    tt.device = d.data.id;
  }
  const cr = await testers[0].sb.from("profiles").update({ credit_balance: 99 }).eq("id", testers[0].uid);
  ok(!!cr.error, `tester kendi kredisini değiştiremez (${cr.error?.message})`);
  const wl = await testers[0].sb.from("wallets").update({ available: 9999 }).eq("tester_id", testers[0].uid).select();
  ok(!!wl.error || wl.data.length === 0, "tester cüzdanını değiştiremez");
  expectErr(await testers[0].sb.rpc("register_device", {
    p_device_uuid: "e2e-device-2-0000000000", p_brand: "X", p_model: "Y", p_android_version: "14", p_sdk_int: 34,
    p_screen_resolution: "1080x2400", p_cpu_abi: "arm64-v8a", p_is_emulator: false, p_is_rooted: false, p_sensor_check_passed: true,
  }), "device_bound_to_another_account", "başkasının cihazı kaydedilemez");
  expectErr(await testers[0].sb.rpc("register_device", {
    p_device_uuid: "e2e-emu-000000000000", p_brand: "Google", p_model: "sdk_gphone", p_android_version: "14", p_sdk_int: 34,
    p_screen_resolution: "1080x2400", p_cpu_abi: "x86_64", p_is_emulator: true, p_is_rooted: false, p_sensor_check_passed: false,
  }), "emulator_not_allowed", "emülatör reddedilir");

  const open = await testers[0].sb.rpc("list_open_campaigns");
  ok(open.data?.some((o) => o.id === cid), "tester açık ilanı görüyor");
  for (const tt of testers) {
    const j = await tt.sb.rpc("join_campaign", { p_campaign: cid, p_device: tt.device });
    if (j.error) ok(false, "join: " + j.error.message);
  }
  expectErr(await testers[0].sb.rpc("join_campaign", { p_campaign: cid, p_device: testers[0].device }), "already_joined", "ikinci katılım engellenir");
  const others = await testers[0].sb.from("profiles").select("email");
  ok(others.data?.length === 1, "tester yalnızca kendi profilini görür");

  // Yayıncı: liste + başlat
  const em = await pub.sb.rpc("get_campaign_tester_emails", { p_campaign: cid });
  ok(em.data?.length === 13, `Gmail listesi: ${em.data?.length} adres (${em.data?.filter((x) => x.is_buffer).length} yedek)`);
  expectErr(await testers[0].sb.rpc("get_campaign_tester_emails", { p_campaign: cid }), "forbidden", "tester Gmail listesini göremez");
  const st = await pub.sb.rpc("start_campaign", { p_campaign: cid });
  ok(st.data?.status === "active", `start_campaign → ${st.data?.status} ${st.data?.start_date}..${st.data?.end_date}`);

  // Gün 1 check-in'leri
  const asg = await testers[0].sb.from("campaign_assignments").select("id").eq("campaign_id", cid).single();
  const path0 = `${testers[0].uid}/${asg.data.id}/1.png`;
  const up = await testers[0].sb.storage.from("checkin-screenshots").upload(path0, png, { contentType: "image/png", upsert: true });
  ok(!up.error, `ekran görüntüsü yüklendi (${up.error?.message ?? path0.slice(0, 20) + "…"})`);
  const badUp = await testers[1].sb.storage.from("checkin-screenshots").upload(`${testers[0].uid}/x/1.png`, png, { contentType: "image/png" });
  ok(!!badUp.error, "başkasının klasörüne yükleme engellenir");

  const reviews = [
    "Kayıt ekranı hızlı açıldı ama şifre kuralları belirtilmemiş, iki kez hata aldım.",
    "Not oluşturma çok akıcı. Karanlık modda bazı yazılar zor okunuyor, kontrast artırılmalı.",
    "Uygulama ilk açılışta 3 saniye kadar beyaz ekranda kaldı, sonrasında sorunsuz çalıştı.",
  ];
  for (let i = 0; i < 13; i++) {
    const tt = testers[i];
    const a = await tt.sb.from("campaign_assignments").select("id").eq("campaign_id", cid).single();
    const r = await tt.sb.rpc("record_checkin", {
      p_assignment: a.data.id, p_foreground_seconds: i === 12 ? 90 : 200 + i * 40,
      p_screenshot_path: `${tt.uid}/${a.data.id}/1.png`, p_screenshot_phash: require("crypto").randomBytes(8).toString("hex"),
      p_review_text: `${reviews[i % 3]} (cihaz ${i + 1})`, p_micro_question_answer: "Yeşil",
    });
    if (r.error) ok(false, "checkin: " + r.error.message);
    else tt.checkin = r.data;
  }
  ok(testers.filter((x) => x.checkin).length === 13, "13 tester gün 1 check-in yaptı");
  expectErr(await testers[0].sb.rpc("record_checkin", {
    p_assignment: testers[0].checkin.assignment_id, p_foreground_seconds: 300, p_screenshot_path: path0,
    p_screenshot_phash: "0123456789abcdef", p_review_text: "Aynı gün ikinci kez check-in denemesi yapıyorum burada.", p_micro_question_answer: "x",
  }), "already_checked_in_today", "aynı gün ikinci check-in engellenir");

  const w = await testers[0].sb.from("wallets").select("pending, available").eq("tester_id", testers[0].uid).eq("currency", "TRY").single();
  ok(Number(w.data.pending) === 1.25, `cüzdan: kilitli ${w.data.pending} TL, çekilebilir ${w.data.available} TL`);
  const rep = await testers[0].sb.from("tester_reputation").select("trust_score, star_rating, badge_label, current_streak").single();
  ok(rep.data.current_streak === 1, `itibar: ${rep.data.trust_score} (${rep.data.star_rating}★ ${rep.data.badge_label}), seri ${rep.data.current_streak}`);

  // Yayıncı: ısı haritası, tester listesi, ret
  const heat = await pub.sb.rpc("get_campaign_heatmap", { p_campaign: cid });
  ok(heat.data?.length === 13, `ısı haritası: ${heat.data?.length} hücre`);
  const tl = await pub.sb.rpc("get_campaign_testers", { p_campaign: cid });
  ok(tl.data?.[0]?.display_name?.endsWith("."), `maskeli isim: "${tl.data?.[0]?.display_name}"`);
  const rj = await pub.sb.rpc("review_checkin", { p_checkin: testers[1].checkin.id, p_approved: false, p_reason: "Ekran görüntüsü uygulamaya ait değil" });
  ok(rj.data?.is_approved_by_publisher === false, "yayıncı check-in reddetti");
  const w1 = await testers[1].sb.from("wallets").select("pending").eq("tester_id", testers[1].uid).eq("currency", "TRY").single();
  ok(Number(w1.data.pending) === 0, `reddedilen günün hakedişi geri alındı (kilitli ${w1.data.pending})`);
  const sig = await pub.sb.storage.from("checkin-screenshots").createSignedUrl(path0, 60);
  ok(!!sig.data?.signedUrl, "yayıncı tester ekran görüntüsünü görebilir");
  const sig2 = await testers[1].sb.storage.from("checkin-screenshots").createSignedUrl(path0, 60);
  ok(!sig2.data?.signedUrl, "başka tester göremez");

  // Rapor (Edge Function)
  const rp = await pub.sb.functions.invoke("generate-report", { body: { campaign_id: cid } });
  ok(!rp.error && rp.data?.answers_en?.engagement, `rapor üretildi: ${rp.error ? await rp.error.context?.text?.() : rp.data.stats.approved_checkins + " onaylı oturum, " + rp.data.stats.total_foreground_minutes + " dk"}`);
  if (rp.data?.answers_en) {
    console.log("   EN engagement:", rp.data.answers_en.engagement.slice(0, 260) + "…");
    const pdf = await fetch(rp.data.pdf_url);
    const buf = Buffer.from(await pdf.arrayBuffer());
    ok(buf.slice(0, 4).toString() === "%PDF", `PDF indirildi (${buf.length} bayt)`);
    fs.writeFileSync(process.argv[3], buf);
  }
  const rp2 = await testers[0].sb.functions.invoke("generate-report", { body: { campaign_id: cid } });
  ok(!!rp2.error, "tester başkasının raporunu üretemez");

  expectErr(await testers[0].sb.rpc("request_payout", { p_amount: 50, p_currency: "TRY", p_iban_or_account: "TR330006100519786457841326", p_account_holder: "Test" }), "below_minimum", "200 TL altı çekim reddedilir");

  console.log(`\nSONUÇ: ${pass} geçti, ${fail} başarısız. campaign=${cid}`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("HATA:", e); process.exit(2); });
