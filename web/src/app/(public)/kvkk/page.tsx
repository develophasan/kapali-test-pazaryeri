export const metadata = { title: "KVKK Aydınlatma Metni" };

const SECTIONS: [string, React.ReactNode][] = [
  ["İşlenen veriler", (
    <ul key="veriler" className="space-y-2">
      <li><b>Kimlik ve iletişim:</b> ad soyad, e-posta, Play Store Gmail adresi.</li>
      <li><b>Cihaz:</b> marka, model, Android sürümü, ekran çözünürlüğü, işlemci mimarisi, cihaz kimliğinin tek yönlü özeti.</li>
      <li><b>Kullanım:</b> test edilen uygulamanın günlük ön plan kullanım süresi, ekran görüntüleri, yorumlar.</li>
      <li><b>Ödeme:</b> IBAN ve hesap sahibi adı (yalnızca çekim talebinde).</li>
    </ul>
  )],
  ["Amaç", "Testlerin gerçek kullanıcılarla yapıldığının doğrulanması, yayıncıya rapor sunulması ve hakediş ödemeleri."],
  ["Aktarım", "Yayıncıya yalnızca Play Store Gmail adresin (Play Console tester listesi için zorunludur), maskelenmiş adın (ör. \"A*** Y.\"), cihaz modelin, ekran görüntülerin ve yorumların gösterilir."],
  ["Saklama ve haklar", "Veriler kampanya bitiminden itibaren 12 ay saklanır. Erişim, düzeltme ve silme talepleri için bizimle iletişime geçebilirsin."],
];

export default function Kvkk() {
  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-5 py-16 md:grid-cols-[200px_1fr]">
      <aside className="md:sticky md:top-20 md:self-start">
        <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-brand">Yasal</div>
        <nav className="mt-4 space-y-1.5 border-l border-line text-[13px]">
          {SECTIONS.map(([t], i) => (
            <a key={t} href={`#s${i}`} className="-ml-px block border-l border-transparent pl-3 text-muted hover:border-fg-2 hover:text-fg">{t}</a>
          ))}
        </nav>
      </aside>
      <article className="max-w-2xl text-[14px] leading-relaxed text-fg-2 [&_b]:font-medium [&_b]:text-fg">
        <h1 className="text-[28px] font-semibold tracking-tight text-fg">KVKK Aydınlatma Metni</h1>
        <div className="mt-5 rounded-md border border-warn/30 bg-warn/10 px-3 py-2 text-[13px] text-warn">
          Taslak metindir; yayına almadan önce bir hukuk danışmanı tarafından gözden geçirilmelidir.
        </div>
        {SECTIONS.map(([t, body], i) => (
          <section key={t} id={`s${i}`} className="scroll-mt-20 border-b border-line py-8 last:border-0">
            <h2 className="mb-3 text-[16px] font-medium text-fg">{t}</h2>
            {typeof body === "string" ? <p>{body}</p> : body}
          </section>
        ))}
      </article>
    </div>
  );
}
