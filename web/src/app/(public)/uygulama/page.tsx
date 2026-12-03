import { QRCodeSVG } from "qrcode.react";
import { headers } from "next/headers";
import { Download, ShieldCheck, Timer, UserCheck } from "lucide-react";
import { buttonClass } from "@/components/ui";

export const metadata = { title: "Android uygulaması" };

export default async function AppDownload() {
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const apkUrl = `${origin}/downloads/testkampi.apk`;
  return (
    <div className="relative overflow-hidden">
      <div className="bg-grid pointer-events-none absolute inset-0" />
      <div className="relative mx-auto grid max-w-5xl items-center gap-12 px-5 py-20 md:grid-cols-[1fr_auto]">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-brand">Android Companion</div>
          <h1 className="mt-3 text-[34px] font-semibold leading-tight tracking-[-0.02em] text-fg">Günlük check-in&apos;ler<br />tek uygulamadan.</h1>
          <p className="mt-4 max-w-md text-[14px] leading-relaxed text-fg-2">
            Test sürelerin Android&apos;in kendi kullanım istatistiğinden ölçülür; ekran görüntüsü ve yorumunu buradan gönderirsin.
          </p>
          <a href={apkUrl} className={buttonClass("primary") + " mt-7 h-10 px-4 text-[14px]"}><Download size={15} />APK&apos;yı indir</a>
          <span className="ml-3 font-mono text-[11px] text-muted">Android 8.0+ · arm64</span>

          <ol className="mt-10 space-y-px overflow-hidden rounded-lg border border-line bg-line">
            {[
              [ShieldCheck, "Bilinmeyen kaynaklara izin ver", "Kurulum sırasında Android bu izni bir kez sorar."],
              [UserCheck, "Web hesabınla giriş yap", "Cihazın otomatik kaydedilir ve doğrulanır."],
              [Timer, "Kullanım erişimi iznini ver", "Günlük test süren yalnızca test ettiğin uygulama için okunur."],
            ].map(([Icon, t, d], i) => {
              const I = Icon as typeof Timer;
              return (
                <li key={t as string} className="flex gap-3 bg-surface p-4">
                  <span className="font-mono text-[11px] text-muted">0{i + 1}</span>
                  <I size={15} className="mt-0.5 shrink-0 text-fg-2" />
                  <div><div className="text-[13px] text-fg">{t as string}</div><div className="text-[12px] text-muted">{d as string}</div></div>
                </li>
              );
            })}
          </ol>
          <p className="mt-4 text-[12px] text-muted">Emülatörler, root&apos;lu ve x86 cihazlar desteklenmez.</p>
        </div>
        <div className="mx-auto rounded-2xl border border-line-strong bg-surface p-5 text-center shadow-2xl shadow-black/40">
          <div className="rounded-lg bg-white p-3"><QRCodeSVG value={apkUrl} size={184} /></div>
          <div className="mt-4 text-[12px] text-muted">Telefon kamerasıyla okut</div>
        </div>
      </div>
    </div>
  );
}
