/** Urutan data dari benda asli sampai penilaian. Angkanya dari catatan yang sedang ditampilkan. */
export function HowItWorks({ readings, moments }: { readings: number; moments: number }) {
  const steps = [
    { name: "Baca", detail: "macOS memperbarui angka baterainya tiap 60 detik. Lebih sering dari itu tidak menambah informasi." },
    { name: "Catat", detail: `${readings.toLocaleString("id-ID")} catatan. Waktu yang kosong tetap ditulis kosong, tidak dikarang.` },
    { name: "Tebak", detail: "Isi berikutnya = isi sekarang + arus × waktu, dari pemakaian belakangan ini." },
    { name: "Nilai", detail: `Tebakan diputar ulang dari ${moments.toLocaleString("id-ID")} saat di masa lalu, tanpa mengintip yang terjadi sesudahnya.` },
  ];

  return (
    <section>
      <h2 className="text-3xl font-semibold tracking-tight">Dari baterai asli ke kembarannya</h2>
      <div className="relative mt-10 hidden h-px bg-line lg:block" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="travel absolute -top-1 size-2 rounded-full bg-flow" style={{ left: `${i * 25}%`, animationDelay: `${i * -0.8}s` }} />
        ))}
      </div>
      <ol className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step, i) => (
          <li key={step.name}>
            <p className="text-lg font-medium">
              <span className="mr-2 text-soft tabular-nums">{i + 1}</span>
              {step.name}
            </p>
            <p className="mt-2 text-sm text-soft">{step.detail}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
