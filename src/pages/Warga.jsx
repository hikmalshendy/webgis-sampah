import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import Map from "../components/Map";

const fmt = (n) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(n || 0);

const PRESET_AMOUNTS = [25000, 50000, 75000, 100000];
const METODE_OPTIONS = ["tunai", "transfer", "qris"];

export default function Warga() {
  const [tab, setTab] = useState("profil");
  const [user, setUser] = useState(null);
  const [warga, setWarga] = useState(null);
  const [latLng, setLatLng] = useState(null);
  const [form, setForm] = useState({ nama: "", alamat: "", jenis: "", berat: "" });
  const [data, setData] = useState({ sampah: [], bayar: [], angkut: [] });
  const [loading, setLoading] = useState(false);

  // Keuangan state
  const [keuForm, setKeuForm] = useState({ jumlah: 50000, metode: "tunai", keterangan: "" });
  const [customJumlah, setCustomJumlah] = useState("");
  const [isCustom, setIsCustom] = useState(false);
  const [keuLoading, setKeuLoading] = useState(false);

  const logout = async () => {
    await supabase.auth.signOut();
    window.location.href = "/";
  };

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUser(user);
        const { data: w } = await supabase
          .from("warga")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle();
        if (w) {
          setWarga(w);
          setForm(prev => ({ ...prev, nama: w.nama, alamat: w.alamat }));
          refreshData(w.id);
        }
      }
    };
    init();
  }, []);

  const refreshData = async (wid) => {
    const [s, b, a] = await Promise.all([
      supabase.from("sampah").select("*").eq("warga_id", wid).order("id", { ascending: false }),
      supabase.from("transaksi_keuangan").select("*").eq("warga_id", wid).eq("tipe_pembayaran", "iuran").order("id", { ascending: false }),
      supabase.from("pengangkutan").select("*").eq("warga_id", wid).order("id", { ascending: false })
    ]);
    setData({ sampah: s.data || [], bayar: b.data || [], angkut: a.data || [] });
  };

  const simpanProfil = async () => {
    if (!latLng) return alert("Pilih lokasi di peta terlebih dahulu!");
    setLoading(true);
    const loc = `POINT(${latLng.lng} ${latLng.lat})`;
    const payload = { user_id: user.id, nama: form.nama, alamat: form.alamat, location: loc };
    const { data: res, error } = warga
      ? await supabase.from("warga").update(payload).eq("id", warga.id).select().single()
      : await supabase.from("warga").insert(payload).select().single();
    if (error) {
      alert("Gagal simpan profil: " + error.message);
    } else {
      setWarga(res);
      alert("Profil dan lokasi berhasil disimpan!");
      refreshData(res.id);
    }
    setLoading(false);
  };

  const action = async (table, payload, msg) => {
    if (!warga) return alert("Simpan profil terlebih dahulu!");
    const { error } = await supabase.from(table).insert({ warga_id: warga.id, ...payload });
    if (error) {
      console.error(error);
      alert(`Gagal ${msg}: ${error.message}`);
    } else {
      alert(`${msg} berhasil dilakukan!`);
      refreshData(warga.id);
    }
  };

  const bayarIuran = async () => {
    if (!warga) return alert("Simpan profil terlebih dahulu!");
    const jumlahFinal = isCustom ? parseFloat(customJumlah) : keuForm.jumlah;
    if (!jumlahFinal || jumlahFinal <= 0) return alert("Masukkan jumlah pembayaran yang valid!");
    setKeuLoading(true);
    const { error } = await supabase.from("transaksi_keuangan").insert({
      warga_id: warga.id,
      status_pembayaran: "menunggu",
      jumlah_bayar: jumlahFinal,
      metode: keuForm.metode,
      keterangan: keuForm.keterangan || null,
      tipe_pembayaran: "iuran"
    });
    setKeuLoading(false);
    if (error) {
      alert("Gagal mencatat pembayaran: " + error.message);
    } else {
      alert("Pembayaran berhasil dicatat! Menunggu verifikasi admin.");
      setKeuForm({ jumlah: 50000, metode: "tunai", keterangan: "" });
      setCustomJumlah("");
      setIsCustom(false);
      refreshData(warga.id);
    }
  };

  const totalBayar = data.bayar.reduce((s, b) => s + (parseFloat(b.jumlah_bayar) || 0), 0);
  const sudahVerif = data.bayar.filter(b => b.status_pembayaran === "sudah" || b.status_pembayaran === "lunas" || b.status_pembayaran === "selesai").length;
  const menunggu   = data.bayar.filter(b => b.status_pembayaran !== "sudah" && b.status_pembayaran !== "lunas" && b.status_pembayaran !== "selesai").length;

  const getBadgeClass = (status) => {
    if (!status) return "badge badge-danger";
    const sLower = status.toLowerCase();
    if (sLower === "sudah" || sLower === "selesai" || sLower === "lunas") return "badge badge-success";
    if (sLower === "menunggu" || sLower === "proses" || sLower === "pending") return "badge badge-warning";
    return "badge badge-danger";
  };

  return (
    <div className="theme-warga container">
      <header className="dashboard-header">
        <div className="dashboard-title-group">
          <h2>Dashboard Warga</h2>
          <span className="dashboard-subtitle">Sistem Manajemen Sampah</span>
        </div>
        <button onClick={logout} className="btn btn-danger">Keluar</button>
      </header>

      <div className="tabs-container">
        <button className={`tab-btn ${tab === "profil" ? "active" : ""}`} onClick={() => setTab("profil")}>📍 Profil &amp; Peta</button>
        <button className={`tab-btn ${tab === "sampah" ? "active" : ""}`} onClick={() => setTab("sampah")}>🗑️ Data Sampah</button>
        <button className={`tab-btn ${tab === "keuangan" ? "active" : ""}`} onClick={() => setTab("keuangan")}>💳 Keuangan</button>
        <button className={`tab-btn ${tab === "riwayat" ? "active" : ""}`} onClick={() => setTab("riwayat")}>📋 Riwayat</button>
      </div>

      {/* TAB: Profil */}
      {tab === "profil" && (
        <div className="card">
          <h3>Profil dan Lokasi</h3>
          <div className="form-group">
            <label className="form-label" htmlFor="warga-nama">Nama Lengkap</label>
            <input id="warga-nama" className="input-field" placeholder="Nama Lengkap"
              value={form.nama} onChange={e => setForm({ ...form, nama: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="warga-alamat">Alamat Rumah</label>
            <input id="warga-alamat" className="input-field" placeholder="Alamat Lengkap"
              value={form.alamat} onChange={e => setForm({ ...form, alamat: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Tandai Lokasi Rumah Anda di Peta</label>
            <Map setLatLng={setLatLng} selectedMarker={latLng} />
          </div>
          <button className="btn btn-primary btn-block mt-4" onClick={simpanProfil} disabled={loading}>
            {loading ? "Menyimpan..." : "Simpan Profil dan Lokasi"}
          </button>
        </div>
      )}

      {/* TAB: Sampah */}
      {tab === "sampah" && (
        <div className="card">
          <h3>Kirim dan Kelola Sampah</h3>
          <div className="form-group">
            <label className="form-label" htmlFor="sampah-jenis">Jenis Sampah</label>
            <input id="sampah-jenis" className="input-field" placeholder="Organik / Anorganik / Lainnya"
              value={form.jenis} onChange={e => setForm({ ...form, jenis: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="sampah-berat">Berat Sampah (Kg)</label>
            <input id="sampah-berat" className="input-field" type="number" placeholder="0"
              value={form.berat} onChange={e => setForm({ ...form, berat: e.target.value })} />
          </div>
          <div className="d-flex gap-2 flex-wrap mt-4">
            <button className="btn btn-success" style={{ flex: 1 }}
              onClick={() => action("sampah", { jenis: form.jenis, berat: form.berat, status: "menunggu" }, "Kirim Sampah")}>
              📦 Kirim Data Sampah
            </button>
            <button className="btn btn-warning" style={{ flex: 1 }}
              onClick={() => action("pengangkutan", { status: "Menunggu" }, "Daftar Pengangkutan")}>
              🚛 Daftar Pengangkutan
            </button>
          </div>
        </div>
      )}

      {/* TAB: Keuangan */}
      {tab === "keuangan" && (
        <div>
          {/* Summary Cards */}
          <div className="stat-grid">
            <div className="stat-card stat-card-primary">
              <span className="stat-card-icon">💰</span>
              <span className="stat-card-label">Total Dibayar</span>
              <span className="stat-card-value" style={{ fontSize: "1.1rem" }}>{fmt(totalBayar)}</span>
              <span className="stat-card-sub">{data.bayar.length} transaksi</span>
            </div>
            <div className="stat-card stat-card-success">
              <span className="stat-card-icon">✅</span>
              <span className="stat-card-label">Terverifikasi</span>
              <span className="stat-card-value">{sudahVerif}</span>
              <span className="stat-card-sub">transaksi lunas</span>
            </div>
            <div className="stat-card stat-card-warning">
              <span className="stat-card-icon">⏳</span>
              <span className="stat-card-label">Pending</span>
              <span className="stat-card-value">{menunggu}</span>
              <span className="stat-card-sub">menunggu verifikasi</span>
            </div>
          </div>

          {/* Form Bayar */}
          <div className="card">
            <h3>💳 Bayar Iuran Sampah</h3>
            <div className="form-group">
              <label className="form-label">Pilih Nominal Pembayaran</label>
              <div className="payment-options">
                {PRESET_AMOUNTS.map(amt => (
                  <button key={amt}
                    className={`payment-opt-btn ${!isCustom && keuForm.jumlah === amt ? "selected" : ""}`}
                    onClick={() => { setIsCustom(false); setKeuForm(f => ({ ...f, jumlah: amt })); }}>
                    {fmt(amt)}
                  </button>
                ))}
                <button className={`payment-opt-btn ${isCustom ? "selected" : ""}`}
                  onClick={() => setIsCustom(true)}>
                  ✏️ Lainnya
                </button>
              </div>
              {isCustom && (
                <input className="input-field mt-2" type="number"
                  placeholder="Masukkan jumlah (Rp)" value={customJumlah}
                  onChange={e => setCustomJumlah(e.target.value)} />
              )}
            </div>

            <div className="form-group">
              <label className="form-label">Metode Pembayaran</label>
              <div className="payment-options">
                {METODE_OPTIONS.map(m => (
                  <button key={m}
                    className={`payment-opt-btn ${keuForm.metode === m ? "selected" : ""}`}
                    onClick={() => setKeuForm(f => ({ ...f, metode: m }))}>
                    {m === "tunai" ? "💵 Tunai" : m === "transfer" ? "🏦 Transfer" : "📱 QRIS"}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="keterangan-input">Keterangan (opsional)</label>
              <input id="keterangan-input" className="input-field"
                placeholder="Contoh: Iuran bulan Juli 2025"
                value={keuForm.keterangan}
                onChange={e => setKeuForm(f => ({ ...f, keterangan: e.target.value }))} />
            </div>

            <hr className="section-divider" />
            <div className="info-row">
              <span className="info-row-label">Jumlah Pembayaran</span>
              <span className="info-row-value amount-text">
                {isCustom ? fmt(parseFloat(customJumlah) || 0) : fmt(keuForm.jumlah)}
              </span>
            </div>
            <div className="info-row">
              <span className="info-row-label">Metode</span>
              <span className="info-row-value" style={{ textTransform: "uppercase" }}>{keuForm.metode}</span>
            </div>

            <button className="btn btn-primary btn-block mt-4" onClick={bayarIuran} disabled={keuLoading}>
              {keuLoading ? "Memproses..." : "💳 Konfirmasi Pembayaran"}
            </button>
          </div>

          {/* Riwayat Transaksi */}
          <div className="card">
            <h3>📄 Riwayat Transaksi</h3>
            <div className="table-container">
              <table className="table-modern">
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Jumlah</th>
                    <th>Metode</th>
                    <th>Keterangan</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.bayar.length === 0 ? (
                    <tr><td colSpan="5" className="table-empty">Belum ada riwayat pembayaran</td></tr>
                  ) : (
                    data.bayar.map(b => (
                      <tr key={b.id}>
                        <td>{b.tanggal ? new Date(b.tanggal).toLocaleDateString("id-ID") : "Baru"}</td>
                        <td><span className="amount-text">{fmt(b.jumlah_bayar)}</span></td>
                        <td style={{ textTransform: "uppercase", fontSize: "0.8rem" }}>{b.metode || "tunai"}</td>
                        <td style={{ color: "var(--text-light)", fontSize: "0.85rem" }}>{b.keterangan || "-"}</td>
                        <td><span className={getBadgeClass(b.status_pembayaran)}>{b.status_pembayaran}</span></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: Riwayat */}
      {tab === "riwayat" && (
        <div className="card">
          <h3>Status dan Riwayat</h3>
          <div className="mb-5">
            <h4 className="mb-2">Pengangkutan</h4>
            <div className="table-container">
              <table className="table-modern">
                <thead>
                  <tr><th>Status</th><th>Petugas</th></tr>
                </thead>
                <tbody>
                  {data.angkut.length === 0 ? (
                    <tr><td colSpan="2" className="table-empty">Belum ada riwayat pengangkutan</td></tr>
                  ) : (
                    data.angkut.map(a => (
                      <tr key={a.id}>
                        <td><span className={getBadgeClass(a.status)}>{a.status}</span></td>
                        <td>{a.transporter_id ? "Petugas Ditugaskan" : "Menunggu Petugas"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          <div>
            <h4 className="mb-2">Sampah Terkirim</h4>
            <div className="table-container">
              <table className="table-modern">
                <thead>
                  <tr><th>Jenis</th><th>Berat (Kg)</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {data.sampah.length === 0 ? (
                    <tr><td colSpan="3" className="table-empty">Belum ada data sampah</td></tr>
                  ) : (
                    data.sampah.map(s => (
                      <tr key={s.id}>
                        <td>{s.jenis}</td>
                        <td>{s.berat}</td>
                        <td><span className={getBadgeClass(s.status)}>{s.status}</span></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}