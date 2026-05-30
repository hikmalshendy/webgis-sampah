import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import Map from "../components/Map";

export default function Transporter() {
  const [tab, setTab] = useState("peta");
  const [wargaList, setWargaList] = useState([]);
  const [pengangkutanList, setPengangkutanList] = useState([]);
  const [myId, setMyId] = useState(null);

  const logout = async () => {
    await supabase.auth.signOut();
    window.location.href = "/";
  };

  const fetchData = async (tid) => {
    try {
      // 1. Ambil semua warga untuk peta
      const { data: warga, error: ew } = await supabase
        .from("warga")
        .select("*, pembayaran(status), pengangkutan(status)");
      if (ew) {
        console.error("Warga error:", ew);
        alert("Gagal ambil warga: " + ew.message);
      } else {
        setWargaList(warga || []);
      }

      // 2. Ambil tugas pengangkutan milik saya
      const { data: angkut, error: ea } = await supabase
        .from("pengangkutan")
        .select("*, warga(*)")
        .eq("transporter_id", tid || myId)
        .order("id", { ascending: false });
      if (ea) {
        console.error("Tugas error:", ea);
        alert("Gagal ambil tugas: " + ea.message);
      } else {
        setPengangkutanList(angkut || []);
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

  const updateStatus = async (id, status) => {
    const { error } = await supabase.from("pengangkutan").update({ status }).eq("id", id);
    if (error) alert(error.message);
    else fetchData();
  };

  // Fungsi untuk buka rute di Google Maps
  const bukaRute = (loc) => {
    if (!loc) return alert("Lokasi tidak tersedia");
    let lat, lng;

    // Jika formatnya Hex (WKB)
    if (typeof loc === "string" && /^[0-9A-F]{30,}$/i.test(loc)) {
      try {
        const hex = loc;
        const bytes = new Uint8Array(hex.match(/.{1,2}/g).map(b => parseInt(b, 16)));
        const view = new DataView(bytes.buffer);
        // Cek prefix SRID 4326 (0101000020E6100000)
        if (hex.startsWith("0101000020E6100000")) {
          lng = view.getFloat64(9, true);
          lat = view.getFloat64(17, true);
        } else if (hex.startsWith("0101000000")) {
          lng = view.getFloat64(5, true);
          lat = view.getFloat64(13, true);
        }
      } catch (e) {
        console.error(e);
      }
    } 
    // Jika formatnya String (WKT)
    else if (typeof loc === "string") {
      const m = loc.match(/POINT\s*\(\s*([^ ]+)\s+([^ )]+)\s*\)/i);
      if (m) {
        lng = m[1];
        lat = m[2];
      }
    } 
    // Jika formatnya GeoJSON
    else if (loc.coordinates) {
      lng = loc.coordinates[0];
      lat = loc.coordinates[1];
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
    if (sLower === "selesai" || sLower === "sudah") return "badge badge-success";
    if (sLower === "proses" || sLower === "menunggu") return "badge badge-warning";
    return "badge badge-danger";
  };

  return (
    <div className="theme-transporter container">
      {/* Header */}
      <header className="dashboard-header">
        <div className="dashboard-title-group">
          <h2>Dashboard Petugas</h2>
          <span className="dashboard-subtitle">Kelola tugas pengangkutan sampah lapangan</span>
        </div>
        <button onClick={logout} className="btn btn-danger">
          Keluar
        </button>
      </header>

      {/* Tab Navigation */}
      <div className="tabs-container">
        <button 
          className={`tab-btn ${tab === "peta" ? "active" : ""}`} 
          onClick={() => setTab("peta")}
        >
          Peta Lokasi
        </button>
        <button 
          className={`tab-btn ${tab === "warga" ? "active" : ""}`} 
          onClick={() => setTab("warga")}
        >
          Daftar Warga
        </button>
        <button 
          className={`tab-btn ${tab === "tugas" ? "active" : ""}`} 
          onClick={() => setTab("tugas")}
        >
          Tugas Saya
        </button>
      </div>

      {/* Tab Contents */}
      {tab === "peta" && (
        <div className="card">
          <h3 className="mb-4">Peta Lokasi Warga</h3>
          <Map data={wargaList} />
        </div>
      )}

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
                  <tr>
                    <td colSpan="3" className="table-empty">Tidak ada data warga tersedia</td>
                  </tr>
                ) : (
                  wargaList.map(w => (
                    <tr key={w.id}>
                      <td><strong>{w.nama}</strong></td>
                      <td>{w.alamat || "-"}</td>
                      <td>
                        <div className="d-flex gap-2">
                          <button 
                            className="btn btn-success" 
                            onClick={() => {
                              supabase
                                .from("pengangkutan")
                                .insert({ warga_id: w.id, transporter_id: myId, status: "proses" })
                                .then(() => fetchData());
                            }}
                          >
                            Ambil Tugas
                          </button>
                          <button 
                            className="btn btn-outline" 
                            onClick={() => bukaRute(w.location)}
                          >
                            Rute Google Maps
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
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {pengangkutanList.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="table-empty">Belum ada tugas pengangkutan yang diambil</td>
                  </tr>
                ) : (
                  pengangkutanList.map(p => (
                    <tr key={p.id}>
                      <td><strong>{p.warga?.nama}</strong></td>
                      <td>{p.warga?.alamat || "-"}</td>
                      <td>
                        <span className={getBadgeClass(p.status)}>{p.status}</span>
                      </td>
                      <td>
                        <div className="d-flex gap-2">
                          {p.status === "proses" && (
                            <button 
                              className="btn btn-primary" 
                              onClick={() => updateStatus(p.id, "selesai")}
                            >
                              Selesai Pengangkutan
                            </button>
                          )}
                          <button 
                            className="btn btn-outline" 
                            onClick={() => bukaRute(p.warga?.location)}
                          >
                            Rute Peta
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
    </div>
  );
}