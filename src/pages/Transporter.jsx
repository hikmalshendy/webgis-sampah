import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import Map from "../components/Map";

const fmt = (n) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(n || 0);

const UPAH_PER_ANGKUT = 35000;

export default function Transporter() {
  const [tab, setTab] = useState("peta");
  const [wargaList, setWargaList] = useState([]);
  const [pengangkutanList, setPengangkutanList] = useState([]);
  const [pendapatanList, setPendapatanList] = useState([]);
  const [myId, setMyId] = useState(null);

  const logout = async () => {
    await supabase.auth.signOut();
    window.location.href = "/";
  };

  const fetchData = async (tid) => {
    const id = tid || myId;
    try {
      // 1. Ambil semua warga untuk peta
      const { data: warga, error: ew } = await supabase
        .from("warga")
        .select("*, pembayaran(status), pengangkutan(status)");
      if (ew) {
        console.error("Warga error:", ew);
      } else {
        setWargaList(warga || []);
      }

      // 2. Ambil tugas pengangkutan milik saya
      const { data: angkut, error: ea } = await supabase
        .from("pengangkutan")
        .select("*, warga(*)")
        .eq("transporter_id", id)
        .order("id", { ascending: false });
      if (ea) {
        console.error("Tugas error:", ea);
      } else {
        setPengangkutanList(angkut || []);
      }

      // 3. Ambil pendapatan courier dari transaksi_keuangan
      const { data: pend, error: ep } = await supabase
        .from("transaksi_keuangan")
        .select("*, warga(nama)")
        .eq("courier_id", id)
        .eq("tipe_pembayaran", "upah")
        .order("id", { ascending: false });
      if (ep) {
        console.error("Pendapatan error:", ep);
      } else {
        setPendapatanList(pend || []);
      }
    } catch (err) {
      console.error("General error:", err);
    }
  };

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        setMyId(user.id);
        fetchData(user.id);
      }
    });
  }, []);

  const updateStatus = async (id, status, wargaId, wargaNama) => {
    const { error } = await supabase.from("pengangkutan").update({ status }).eq("id", id);
    if (error) {
      alert(error.message);
      return;
    }

    // Jika selesai, otomatis catat pendapatan courier
    if (status === "selesai") {
      const { error: eInc } = await supabase.from("transaksi_keuangan").insert({
        courier_id: myId,
        warga_id: wargaId,
        jumlah_bayar: UPAH_PER_ANGKUT,
        status_pembayaran: "pending",
        tipe_pembayaran: "upah",
        keterangan: `Upah pengangkutan sampah warga: ${wargaNama || 'Warga'} (ID #${id})`,
      });
      if (eInc) {
        console.error("Gagal catat pendapatan:", eInc);
      }
    }

    fetchData();
  };

  const bukaRute = (loc) => {
    if (!loc) return alert("Lokasi tidak tersedia");
    let lat, lng;
    if (typeof loc === "string" && /^[0-9A-F]{30,}$/i.test(loc)) {
      try {
        const bytes = new Uint8Array(loc.match(/.{1,2}/g).map(b => parseInt(b, 16)));
        const view = new DataView(bytes.buffer);
        if (loc.startsWith("0101000020E6100000")) {
          lng = view.getFloat64(9, true); lat = view.getFloat64(17, true);
        } else if (loc.startsWith("0101000000")) {
          lng = view.getFloat64(5, true); lat = view.getFloat64(13, true);
        }
      } catch (e) { console.error(e); }
    } else if (typeof loc === "string") {
      const m = loc.match(/POINT\s*\(\s*([^ ]+)\s+([^ )]+)\s*\)/i);
      if (m) { lng = m[1]; lat = m[2]; }
    } else if (loc.coordinates) {
      lng = loc.coordinates[0]; lat = loc.coordinates[1];
    }
    if (lat && lng) {
      window.open(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`, "_blank");
    } else {
      alert("Format lokasi tidak dikenali");
    }
  };

  const getBadgeClass = (status) => {
    if (!status) return "badge badge-danger";
    const sLower = status.toLowerCase();
    if (sLower === "selesai" || sLower === "sudah" || sLower === "dibayar" || sLower === "lunas") return "badge badge-success";
    if (sLower === "proses" || sLower === "menunggu" || sLower === "pending") return "badge badge-warning";
    return "badge badge-danger";
  };

  // Hitung statistik keuangan
  const totalPendapatan = pendapatanList.reduce((s, p) => s + (parseFloat(p.jumlah_bayar) || 0), 0);
  const sudahDibayar    = pendapatanList.filter(p => p.status_pembayaran === "dibayar" || p.status_pembayaran === "lunas").length;
  const pending         = pendapatanList.filter(p => p.status_pembayaran === "pending").length;
  const totalSelesai    = pengangkutanList.filter(p => p.status === "selesai").length;

  return (
    <div className="theme-transporter container">
      <header className="dashboard-header">
        <div className="dashboard-title-group">
          <h2>Dashboard Petugas</h2>
          <span className="dashboard-subtitle">Kelola tugas pengangkutan sampah lapangan</span>
        </div>
        <button onClick={logout} className="btn btn-danger">Keluar</button>
      </header>

      <div className="tabs-container">
        <button className={`tab-btn ${tab === "peta" ? "active" : ""}`} onClick={() => setTab("peta")}>
          🗺️ Peta Lokasi
        </button>
        <button className={`tab-btn ${tab === "warga" ? "active" : ""}`} onClick={() => setTab("warga")}>
          👥 Daftar Warga
        </button>
        <button className={`tab-btn ${tab === "tugas" ? "active" : ""}`} onClick={() => setTab("tugas")}>
          📋 Tugas Saya
        </button>
        <button className={`tab-btn ${tab === "keuangan" ? "active" : ""}`} onClick={() => setTab("keuangan")}>
          💰 Keuangan Saya
        </button>
      </div>

      {/* Tab: Peta */}
      {tab === "peta" && (
        <div className="card">
          <h3 className="mb-4">Peta Lokasi Warga</h3>
          <Map data={wargaList} />
        </div>
      )}

      {/* Tab: Daftar Warga */}
      {tab === "warga" && (
        <div className="card">
          <h3 className="mb-4">Daftar Warga untuk Pengangkutan</h3>
          <div className="table-container">
            <table className="table-modern">
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>Alamat</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {wargaList.length === 0 ? (
                  <tr><td colSpan="3" className="table-empty">Tidak ada data warga tersedia</td></tr>
                ) : (
                  wargaList.map(w => (
                    <tr key={w.id}>
                      <td><strong>{w.nama}</strong></td>
                      <td>{w.alamat || "-"}</td>
                      <td>
                        <div className="d-flex gap-2">
                          <button className="btn btn-success"
                            onClick={() => {
                              supabase.from("pengangkutan")
                                .insert({ warga_id: w.id, transporter_id: myId, status: "proses" })
                                .then(() => fetchData());
                            }}>
                            Ambil Tugas
                          </button>
                          <button className="btn btn-outline" onClick={() => bukaRute(w.location)}>
                            Rute Maps
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Tugas Saya */}
      {tab === "tugas" && (
        <div className="card">
          <h3 className="mb-4">Daftar Tugas Saya</h3>
          <div className="table-container">
            <table className="table-modern">
              <thead>
                <tr>
                  <th>Warga</th>
                  <th>Alamat</th>
                  <th>Status</th>
                  <th>Upah</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {pengangkutanList.length === 0 ? (
                  <tr><td colSpan="5" className="table-empty">Belum ada tugas pengangkutan</td></tr>
                ) : (
                  pengangkutanList.map(p => (
                    <tr key={p.id}>
                      <td><strong>{p.warga?.nama}</strong></td>
                      <td>{p.warga?.alamat || "-"}</td>
                      <td><span className={getBadgeClass(p.status)}>{p.status}</span></td>
                      <td>
                        {p.status === "selesai"
                          ? <span className="amount-text">{fmt(UPAH_PER_ANGKUT)}</span>
                          : <span style={{ color: "var(--text-light)", fontSize: "0.85rem" }}>Selesai dulu</span>
                        }
                      </td>
                      <td>
                        <div className="d-flex gap-2">
                          {p.status === "proses" && (
                            <button className="btn btn-primary"
                              onClick={() => updateStatus(p.id, "selesai", p.warga_id, p.warga?.nama)}>
                              ✅ Selesai
                            </button>
                          )}
                          <button className="btn btn-outline" onClick={() => bukaRute(p.warga?.location)}>
                            Rute
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Keuangan Saya */}
      {tab === "keuangan" && (
        <div>
          {/* Summary Cards */}
          <div className="stat-grid">
            <div className="stat-card stat-card-success">
              <span className="stat-card-icon">💵</span>
              <span className="stat-card-label">Total Pendapatan</span>
              <span className="stat-card-value" style={{ fontSize: "1.1rem" }}>{fmt(totalPendapatan)}</span>
              <span className="stat-card-sub">{pendapatanList.length} entri pengangkutan</span>
            </div>
            <div className="stat-card stat-card-primary">
              <span className="stat-card-icon">🚛</span>
              <span className="stat-card-label">Pengangkutan Selesai</span>
              <span className="stat-card-value">{totalSelesai}</span>
              <span className="stat-card-sub">total tugas selesai</span>
            </div>
            <div className="stat-card stat-card-warning">
              <span className="stat-card-icon">⏳</span>
              <span className="stat-card-label">Pending Pembayaran</span>
              <span className="stat-card-value">{pending}</span>
              <span className="stat-card-sub">{fmt(pending * UPAH_PER_ANGKUT)} belum dibayar</span>
            </div>
          </div>

          {/* Info Tarif */}
          <div className="card">
            <h3>💼 Informasi Tarif</h3>
            <div className="info-row">
              <span className="info-row-label">Upah per Pengangkutan Selesai</span>
              <span className="info-row-value amount-text">{fmt(UPAH_PER_ANGKUT)}</span>
            </div>
            <div className="info-row">
              <span className="info-row-label">Total Pengangkutan Selesai</span>
              <span className="info-row-value">{totalSelesai} pengangkutan</span>
            </div>
            <div className="info-row">
              <span className="info-row-label">Total Pendapatan Kotor</span>
              <span className="info-row-value amount-text">{fmt(totalPendapatan)}</span>
            </div>
            <div className="info-row">
              <span className="info-row-label">Sudah Dibayar Admin</span>
              <span className="info-row-value">{sudahDibayar} transaksi</span>
            </div>
            <div className="info-row">
              <span className="info-row-label">Menunggu Pembayaran</span>
              <span className="info-row-value" style={{ color: "var(--amber-600)" }}>
                {pending} transaksi ({fmt(pending * UPAH_PER_ANGKUT)})
              </span>
            </div>

            {/* Progress Bar */}
            <div className="mt-4">
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", color: "var(--text-light)", marginBottom: "4px" }}>
                <span>Sudah dibayar</span>
                <span>{pendapatanList.length > 0 ? Math.round((sudahDibayar / pendapatanList.length) * 100) : 0}%</span>
              </div>
              <div className="progress-wrap">
                <div className="progress-bar"
                  style={{ width: pendapatanList.length > 0 ? `${(sudahDibayar / pendapatanList.length) * 100}%` : "0%" }} />
              </div>
            </div>
          </div>

          {/* Riwayat Pendapatan */}
          <div className="card">
            <h3>📄 Riwayat Pendapatan</h3>
            <p className="text-muted mb-4">Pendapatan otomatis tercatat saat pengangkutan ditandai Selesai.</p>
            <div className="table-container">
              <table className="table-modern">
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Warga</th>
                    <th>Jumlah</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pendapatanList.length === 0 ? (
                    <tr><td colSpan="4" className="table-empty">
                      Belum ada pendapatan. Selesaikan pengangkutan untuk mulai mencatat pendapatan.
                    </td></tr>
                  ) : (
                    pendapatanList.map(p => (
                      <tr key={p.id}>
                        <td>{p.tanggal ? new Date(p.tanggal).toLocaleDateString("id-ID") : "Baru"}</td>
                        <td>{p.warga?.nama || "-"}</td>
                        <td><span className="amount-text">{fmt(p.jumlah_bayar)}</span></td>
                        <td><span className={getBadgeClass(p.status_pembayaran)}>{p.status_pembayaran}</span></td>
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