import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import Map from "../components/Map";

const fmt = (n) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(n || 0);

export default function Admin() {
  const [tab, setTab] = useState("peta");
  const [wargaList, setWargaList] = useState([]);
  const [pembayaranList, setPembayaranList] = useState([]);
  const [pengangkutanList, setPengangkutanList] = useState([]);
  const [pendapatanList, setPendapatanList] = useState([]);
  const [filterBayar, setFilterBayar] = useState("semua");

  const logout = async () => {
    await supabase.auth.signOut();
    window.location.href = "/";
  };

  const fetchAll = async () => {
    try {
      // 1. Ambil warga
      const { data: w, error: ew } = await supabase
        .from("warga")
        .select("*, pembayaran(status), pengangkutan(status)");
      if (ew) {
        console.error("Warga error:", ew);
      } else {
        setWargaList(w || []);
      }

      // 2. Ambil pembayaran iuran dari transaksi_keuangan
      const { data: b, error: eb } = await supabase
        .from("transaksi_keuangan")
        .select("*, warga(nama)")
        .eq("tipe_pembayaran", "iuran")
        .order("id", { ascending: false });
      if (eb) {
        console.error("Pembayaran error:", eb);
      } else {
        setPembayaranList(b || []);
      }

      // 3. Ambil pengangkutan — pakai view pengangkutan_detail (include nama transporter)
      const { data: a, error: ea } = await supabase
        .from("pengangkutan_detail")
        .select("*")
        .order("id", { ascending: false });
      if (ea) {
        console.warn("View pengangkutan_detail belum ada, fallback ke tabel biasa:", ea.message);
        // Fallback: ambil dari tabel pengangkutan langsung
        const { data: a2, error: ea2 } = await supabase
          .from("pengangkutan")
          .select("*, warga(nama, alamat)")
          .order("id", { ascending: false });
        if (ea2) {
          console.error("Pengangkutan error:", ea2);
        } else {
          setPengangkutanList(a2 || []);
        }
      } else {
        setPengangkutanList(a || []);
      }

      // 4. Ambil pendapatan courier dari transaksi_keuangan
      const { data: p, error: ep } = await supabase
        .from("transaksi_keuangan")
        .select("*, warga(nama), profiles(name)")
        .eq("tipe_pembayaran", "upah")
        .order("id", { ascending: false });
      if (ep) {
        console.error("Pendapatan error:", ep);
      } else {
        setPendapatanList(p || []);
      }
    } catch (err) {
      console.error("General error:", err);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const verifikasi = async (id, status) => {
    const { error } = await supabase
      .from("transaksi_keuangan")
      .update({ status_pembayaran: status })
      .eq("id", id);
    if (error) alert(error.message);
    else fetchAll();
  };

  const bayarCourier = async (id) => {
    const { error } = await supabase
      .from("transaksi_keuangan")
      .update({ status_pembayaran: "dibayar" })
      .eq("id", id);
    if (error) {
      alert("Gagal memperbarui status: " + error.message);
    } else {
      alert("Pembayaran courier berhasil diperbarui!");
      fetchAll();
    }
  };

  const hapusData = async (table, id) => {
    if (!confirm("Apakah Anda yakin ingin menghapus data ini?")) return;
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) alert(error.message);
    else fetchAll();
  };

  // LOGIKA FILTER PETA
  const dataPeta = wargaList.filter(w => {
    if (filterBayar === "semua") return true;
    const isSudah = (w.pembayaran || []).some(p => p.status === "sudah");
    return filterBayar === "sudah" ? isSudah : !isSudah;
  });

  const getBadgeClass = (status) => {
    if (!status) return "badge badge-danger";
    const sLower = status.toLowerCase();
    if (sLower === "sudah" || sLower === "selesai" || sLower === "dibayar" || sLower === "lunas") return "badge badge-success";
    if (sLower === "proses" || sLower === "menunggu" || sLower === "pending") return "badge badge-warning";
    return "badge badge-danger";
  };

  // Kalkulasi Keuangan
  const totalWargaBayar = pembayaranList
    .filter(p => p.status_pembayaran === "sudah" || p.status_pembayaran === "lunas" || p.status_pembayaran === "selesai")
    .reduce((s, p) => s + (parseFloat(p.jumlah_bayar) || 0), 0);

  const totalCourierEarnings = pendapatanList
    .reduce((s, p) => s + (parseFloat(p.jumlah_bayar) || 0), 0);

  const totalCourierPaid = pendapatanList
    .filter(p => p.status_pembayaran === "dibayar" || p.status_pembayaran === "lunas")
    .reduce((s, p) => s + (parseFloat(p.jumlah_bayar) || 0), 0);

  const totalCourierPending = pendapatanList
    .filter(p => p.status_pembayaran === "pending")
    .reduce((s, p) => s + (parseFloat(p.jumlah_bayar) || 0), 0);

  const netBalance = totalWargaBayar - totalCourierEarnings;

  return (
    <div className="theme-admin container">
      {/* Header */}
      <header className="dashboard-header">
        <div className="dashboard-title-group">
          <h2>Dashboard Admin</h2>
          <span className="dashboard-subtitle">Kelola dan pantau seluruh sistem pengangkutan sampah</span>
        </div>
        <button onClick={logout} className="btn btn-danger">
          Keluar
        </button>
      </header>
      
      {/* Tab Navigation */}
      <div className="tabs-container">
        <button className={`tab-btn ${tab === "peta" ? "active" : ""}`} onClick={() => setTab("peta")}>
          🗺️ Peta Pemantauan
        </button>
        <button className={`tab-btn ${tab === "warga" ? "active" : ""}`} onClick={() => setTab("warga")}>
          👥 Data Warga
        </button>
        <button className={`tab-btn ${tab === "pembayaran" ? "active" : ""}`} onClick={() => setTab("pembayaran")}>
          💳 Verifikasi Pembayaran
        </button>
        <button className={`tab-btn ${tab === "pengangkutan" ? "active" : ""}`} onClick={() => setTab("pengangkutan")}>
          🚛 Data Pengangkutan
        </button>
        <button className={`tab-btn ${tab === "keuangan" ? "active" : ""}`} onClick={() => setTab("keuangan")}>
          📊 Laporan Keuangan
        </button>
      </div>

      {/* Tab Contents */}
      {tab === "peta" && (
        <div className="card">
          <div className="d-flex align-center gap-3 mb-4 flex-wrap">
            <span className="form-label mb-0">Filter Status Pembayaran Warga:</span>
            <div className="tabs-container mb-0" style={{ gap: "4px" }}>
              {["semua", "sudah", "belum"].map(f => (
                <button 
                  key={f} 
                  className={`tab-btn ${filterBayar === f ? "active" : ""}`} 
                  onClick={() => setFilterBayar(f)}
                  style={{ padding: "6px 12px", fontSize: "0.8rem" }}
                >
                  {f.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <Map data={dataPeta} />
        </div>
      )}

      {tab === "warga" && (
        <div className="card">
          <h3 className="mb-4">Data Registrasi Warga</h3>
          <div className="table-container">
            <table className="table-modern">
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>Alamat</th>
                  <th>Status Pembayaran</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {wargaList.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="table-empty">Tidak ada data warga tersedia</td>
                  </tr>
                ) : (
                  wargaList.map(w => (
                    <tr key={w.id}>
                      <td><strong>{w.nama}</strong></td>
                      <td>{w.alamat || "-"}</td>
                      <td>
                        <span className={getBadgeClass(w.pembayaran?.[0]?.status)}>
                          {w.pembayaran?.[0]?.status || "belum"}
                        </span>
                      </td>
                      <td>
                        <button 
                          onClick={() => hapusData("warga", w.id)} 
                          className="btn btn-danger btn-outline"
                          style={{ padding: "4px 10px", fontSize: "0.8rem" }}
                        >
                          Hapus Warga
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "pembayaran" && (
        <div className="card">
          <h3 className="mb-4">Daftar Verifikasi Pembayaran Iuran</h3>
          <div className="table-container">
            <table className="table-modern">
              <thead>
                <tr>
                  <th>Warga</th>
                  <th>Tanggal</th>
                  <th>Jumlah</th>
                  <th>Metode</th>
                  <th>Keterangan</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {pembayaranList.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="table-empty">Belum ada transaksi pembayaran masuk</td>
                  </tr>
                ) : (
                  pembayaranList.map(p => (
                    <tr key={p.id}>
                      <td><strong>{p.warga?.nama || "Tidak Dikenal"}</strong></td>
                      <td>{p.tanggal ? new Date(p.tanggal).toLocaleDateString("id-ID") : "Baru"}</td>
                      <td><span className="amount-text">{fmt(p.jumlah_bayar)}</span></td>
                      <td style={{ textTransform: "uppercase", fontSize: "0.8rem" }}>{p.metode || "tunai"}</td>
                      <td style={{ color: "var(--text-light)", fontSize: "0.85rem" }}>{p.keterangan || "-"}</td>
                      <td>
                        <span className={getBadgeClass(p.status_pembayaran)}>{p.status_pembayaran}</span>
                      </td>
                      <td>
                        <div className="d-flex gap-2">
                          {(p.status_pembayaran !== "sudah" && p.status_pembayaran !== "lunas" && p.status_pembayaran !== "selesai") && (
                            <button 
                              onClick={() => verifikasi(p.id, "sudah")} 
                              className="btn btn-success"
                              style={{ padding: "4px 10px", fontSize: "0.8rem" }}
                            >
                              Verifikasi
                            </button>
                          )}
                          <button 
                            onClick={() => hapusData("transaksi_keuangan", p.id)} 
                            className="btn btn-danger btn-outline"
                            style={{ padding: "4px 10px", fontSize: "0.8rem" }}
                          >
                            Hapus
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

      {tab === "pengangkutan" && (
        <div className="card">
          <h3 className="mb-4">Daftar Pengangkutan Sampah</h3>
          <div className="table-container">
            <table className="table-modern">
              <thead>
                <tr>
                  <th>Warga</th>
                  <th>Petugas (Driver)</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {pengangkutanList.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="table-empty">Belum ada pengajuan pengangkutan sampah</td>
                  </tr>
                ) : (
                  pengangkutanList.map(p => (
                    <tr key={p.id}>
                      <td><strong>{p.warga_nama || p.warga?.nama || "Tidak Dikenal"}</strong></td>
                      <td>{p.transporter_nama || (p.transporter_id ? `Petugas (${p.transporter_id.slice(0,8)}…)` : "Belum Ditugaskan")}</td>
                      <td>
                        <span className={getBadgeClass(p.status)}>{p.status}</span>
                      </td>
                      <td>
                        <div className="d-flex gap-2">
                          {p.status !== "selesai" && (
                            <button 
                              onClick={() => verifikasi(p.id, "selesai")} 
                              className="btn btn-success"
                              style={{ padding: "4px 10px", fontSize: "0.8rem" }}
                            >
                              Set Selesai
                            </button>
                          )}
                          <button 
                            onClick={() => hapusData("pengangkutan", p.id)} 
                            className="btn btn-danger btn-outline"
                            style={{ padding: "4px 10px", fontSize: "0.8rem" }}
                          >
                            Hapus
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

      {tab === "keuangan" && (
        <div>
          {/* Net Balance Card */}
          <div className="net-balance-card">
            <div>
              <h4>Saldo Bersih Kas Sampah</h4>
              <span className={`net-balance-amount ${netBalance >= 0 ? "net-balance-positive" : "net-balance-negative"}`}>
                {fmt(netBalance)}
              </span>
            </div>
            <div style={{ textAlign: "right" }}>
              <span style={{ fontSize: "0.8rem", color: "rgba(255,255,255,0.7)" }}>Status Keuangan</span>
              <div style={{ marginTop: "4px" }}>
                <span className="badge badge-success" style={{ textTransform: "uppercase" }}>Sehat</span>
              </div>
            </div>
          </div>

          {/* Stat Cards */}
          <div className="stat-grid">
            <div className="stat-card stat-card-success">
              <span className="stat-card-icon">📈</span>
              <span className="stat-card-label">Total Iuran Warga</span>
              <span className="stat-card-value" style={{ fontSize: "1.2rem" }}>{fmt(totalWargaBayar)}</span>
              <span className="stat-card-sub">dari pembayaran terverifikasi</span>
            </div>
            <div className="stat-card stat-card-danger">
              <span className="stat-card-icon">📉</span>
              <span className="stat-card-label">Total Beban Courier</span>
              <span className="stat-card-value" style={{ fontSize: "1.2rem" }}>{fmt(totalCourierEarnings)}</span>
              <span className="stat-card-sub">upah penjemputan sampah</span>
            </div>
            <div className="stat-card stat-card-warning">
              <span className="stat-card-icon">⏳</span>
              <span className="stat-card-label">Belum Dibayar ke Courier</span>
              <span className="stat-card-value" style={{ fontSize: "1.2rem" }}>{fmt(totalCourierPending)}</span>
              <span className="stat-card-sub">{pendapatanList.filter(p => p.status_pembayaran === "pending").length} tugas pending</span>
            </div>
          </div>

          {/* Rincian Kas */}
          <div className="grid-dashboard">
            {/* Sisi Kiri: Daftar Pengeluaran Kurir */}
            <div className="card">
              <h3>🚛 Pembayaran Upah Courier</h3>
              <p className="text-muted mb-4">Verifikasi dan bayar upah kurir setelah mereka menyelesaikan tugas pengangkutan.</p>
              <div className="table-container">
                <table className="table-modern">
                  <thead>
                    <tr>
                      <th>Kurir</th>
                      <th>Warga</th>
                      <th>Jumlah</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendapatanList.length === 0 ? (
                      <tr><td colSpan="5" className="table-empty">Belum ada data upah courier</td></tr>
                    ) : (
                      pendapatanList.map(p => (
                        <tr key={p.id}>
                          <td><strong>{p.profiles?.name || (p.courier_id ? `Kurir (${p.courier_id.slice(0, 8)})` : "Kurir")}</strong></td>
                          <td>{p.warga?.nama || "-"}</td>
                          <td><span className="amount-text">{fmt(p.jumlah_bayar)}</span></td>
                          <td><span className={getBadgeClass(p.status_pembayaran)}>{p.status_pembayaran}</span></td>
                          <td>
                            {p.status_pembayaran === "pending" && (
                              <button className="btn btn-success" style={{ padding: "4px 8px", fontSize: "0.75rem" }}
                                onClick={() => bayarCourier(p.id)}>
                                💳 Bayar
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Sisi Kanan: Summary dan Ringkasan */}
            <div className="card">
              <h3>📊 Ringkasan Keuangan</h3>
              <div className="info-row">
                <span className="info-row-label">Total Pemasukan (Lunas)</span>
                <span className="info-row-value amount-text">{fmt(totalWargaBayar)}</span>
              </div>
              <div className="info-row">
                <span className="info-row-label">Total Beban Gaji Kurir</span>
                <span className="info-row-value amount-text-red">{fmt(totalCourierEarnings)}</span>
              </div>
              <div className="info-row">
                <span className="info-row-label">Gaji Kurir yang Terbayar</span>
                <span className="info-row-value amount-text-red">{fmt(totalCourierPaid)}</span>
              </div>
              <div className="info-row">
                <span className="info-row-label">Sisa Hutang ke Kurir</span>
                <span className="info-row-value" style={{ color: "var(--amber-600)" }}>{fmt(totalCourierPending)}</span>
              </div>
              <hr className="section-divider" />
              <div className="info-row">
                <span className="info-row-label"><strong>Saldo Bersih Terkini</strong></span>
                <span className={`info-row-value ${netBalance >= 0 ? "amount-text" : "amount-text-red"}`} style={{ fontSize: "1.1rem" }}>
                  {fmt(netBalance)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}