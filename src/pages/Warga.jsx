import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import Map from "../components/Map";

export default function Warga() {
  const [user, setUser] = useState(null);
  const [warga, setWarga] = useState(null);
  const [latLng, setLatLng] = useState(null);
  const [form, setForm] = useState({ nama: "", alamat: "", jenis: "", berat: "" });
  const [data, setData] = useState({ sampah: [], bayar: [], angkut: [] });
  const [loading, setLoading] = useState(false);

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
      supabase.from("pembayaran").select("*").eq("warga_id", wid).order("tanggal", { ascending: false }),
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
      alert(`Gagal ${msg}: ${error.message}\n\nCatatan: Pastikan kebijakan RLS di Supabase sudah benar.`);
    } else {
      alert(`${msg} berhasil dilakukan!`);
      refreshData(warga.id);
    }
  };

  const getBadgeClass = (status) => {
    if (!status) return "badge badge-danger";
    const sLower = status.toLowerCase();
    if (sLower === "sudah" || sLower === "selesai") return "badge badge-success";
    if (sLower === "menunggu" || sLower === "proses") return "badge badge-warning";
    return "badge badge-danger";
  };

  return (
    <div className="theme-warga container">
      {/* Header */}
      <header className="dashboard-header">
        <div className="dashboard-title-group">
          <h2>Dashboard Warga</h2>
          <span className="dashboard-subtitle">Selamat datang di sistem manajemen sampah</span>
        </div>
        <button onClick={logout} className="btn btn-danger">
          Keluar
        </button>
      </header>

      {/* Grid Dashboard */}
      <div className="grid-dashboard">
        {/* Kolom Kiri: Form Input & Peta */}
        <div>
          {/* Card Profil & Lokasi */}
          <div className="card">
            <h3>Profil dan Lokasi</h3>
            
            <div className="form-group">
              <label className="form-label" htmlFor="warga-nama">Nama Lengkap</label>
              <input 
                id="warga-nama"
                className="input-field" 
                placeholder="Nama Lengkap" 
                value={form.nama} 
                onChange={e => setForm({ ...form, nama: e.target.value })} 
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="warga-alamat">Alamat Rumah</label>
              <input 
                id="warga-alamat"
                className="input-field" 
                placeholder="Alamat Lengkap" 
                value={form.alamat} 
                onChange={e => setForm({ ...form, alamat: e.target.value })} 
              />
            </div>

            <div className="form-group">
              <label className="form-label">Tandai Lokasi Rumah Anda di Peta</label>
              <Map setLatLng={setLatLng} selectedMarker={latLng} />
            </div>

            <button 
              className="btn btn-primary btn-block mt-4" 
              onClick={simpanProfil} 
              disabled={loading}
            >
              {loading ? "Menyimpan..." : "Simpan Profil dan Lokasi"}
            </button>
          </div>

          {/* Card Input & Aksi Sampah */}
          <div className="card">
            <h3>Kirim dan Kelola Sampah</h3>
            
            <div className="form-group">
              <label className="form-label" htmlFor="sampah-jenis">Jenis Sampah</label>
              <input 
                id="sampah-jenis"
                className="input-field" 
                placeholder="Organik / Anorganik / Lainnya" 
                value={form.jenis} 
                onChange={e => setForm({ ...form, jenis: e.target.value })} 
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="sampah-berat">Berat Sampah (Kg)</label>
              <input 
                id="sampah-berat"
                className="input-field" 
                type="number" 
                placeholder="0" 
                value={form.berat} 
                onChange={e => setForm({ ...form, berat: e.target.value })} 
              />
            </div>

            <div className="d-flex gap-2 flex-column mt-4">
              <button 
                className="btn btn-success btn-block" 
                onClick={() => action("sampah", { jenis: form.jenis, berat: form.berat, status: "menunggu" }, "Kirim Sampah")}
              >
                Kirim Data Sampah
              </button>
              <button 
                className="btn btn-warning btn-block" 
                onClick={() => action("pengangkutan", { status: "Menunggu" }, "Daftar Pengangkutan")}
              >
                Daftar Pengangkutan
              </button>
              <button 
                className="btn btn-primary btn-block" 
                onClick={() => action("pembayaran", { status: "sudah", tanggal: new Date() }, "Pembayaran")}
              >
                Bayar Iuran
              </button>
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Status & Riwayat */}
        <div>
          <div className="card">
            <h3>Status dan Riwayat</h3>
            <p className="text-muted mb-4">
              *Jika data tidak langsung muncul, silakan periksa kebijakan RLS pada database Supabase Anda.
            </p>

            <div className="mb-5">
              <h4 className="mb-2">Pengangkutan</h4>
              <div className="table-container">
                <table className="table-modern">
                  <thead>
                    <tr>
                      <th>Status</th>
                      <th>Petugas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.angkut.length === 0 ? (
                      <tr>
                        <td colSpan="2" className="table-empty">Belum ada riwayat pengangkutan</td>
                      </tr>
                    ) : (
                      data.angkut.map(a => (
                        <tr key={a.id}>
                          <td>
                            <span className={getBadgeClass(a.status)}>{a.status}</span>
                          </td>
                          <td>{a.transporter_id ? "Petugas Ditugaskan" : "Menunggu Petugas"}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h4 className="mb-2">Pembayaran Iuran</h4>
              <div className="table-container">
                <table className="table-modern">
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.bayar.length === 0 ? (
                      <tr>
                        <td colSpan="2" className="table-empty">Belum ada riwayat pembayaran</td>
                      </tr>
                    ) : (
                      data.bayar.map(b => (
                        <tr key={b.id}>
                          <td>{new Date(b.tanggal).toLocaleDateString("id-ID")}</td>
                          <td>
                            <span className={getBadgeClass(b.status)}>{b.status}</span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}