// Bagian kembaran, urut sesuai jalannya data. Ubah `ready` saat bagiannya selesai.
const parts = [
  { name: "Pembaca", job: "Membaca baterai sekali", ready: true },
  { name: "Pencatat", job: "Menyimpan angkanya tiap menit", ready: true },
  { name: "Model", job: "Menebak keadaan berikutnya", ready: false },
  { name: "Tampilan", job: "Membandingkan tebakan dan kenyataan", ready: false },
];

export default function Home() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Laptop Twin</h1>
      <p className="mt-3 opacity-70">
        Kembaran digital baterai laptop ini. Baterainya sudah dicatat, tapi belum tampil di sini.
      </p>
      <ol className="mt-10 divide-y divide-current/15 border-y border-current/15">
        {parts.map((part, index) => (
          <li key={part.name} className="flex items-baseline gap-4 py-4">
            <span className="font-mono text-sm opacity-60">{index + 1}</span>
            <div className="flex-1">
              <h2 className="font-medium">{part.name}</h2>
              <p className="text-sm opacity-70">{part.job}</p>
            </div>
            <span className="text-sm opacity-70">{part.ready ? "Jalan" : "Belum dibuat"}</span>
          </li>
        ))}
      </ol>
    </main>
  );
}
