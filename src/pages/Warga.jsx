import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import Map from "../components/Map";

const s = {
  header: { display:"flex", justifyContent:"space-between", alignItems:"center", padding:10, background:"#1e293b", color:"#fff", borderRadius:8, marginBottom:20 },
  btn: (c ="#2563eb") => ({ background:c, color:"#fff", border:"none", padding:"8px 14px", borderRadius:6, cursor:"pointer", fontWeight:600, width:"100%", marginBottom:10 }),
  input: { width: "100%", padding: 10, marginBottom: 10, borderRadius: 6, border: "1px solid #ccc" }
};

export default function Warga() {
  const [warga, setWarga] = useState(null);
  const [latlng, setLatLng] = useState(null);
  const [form, setForm] = useState({ nama: "", alamat: "", jenis: "", berat: "" });
  const [history, setHistory] = useState({ sampah: [], bayar: [], angkut: [] });

  const refresh = async (id) => {
    const s = await supabase.from("sampah").select("*").eq("warga_id", id);
    const b = await supabase.from("pembayaran").select("*").eq("warga_id", id);
    const a = await supabase.from("pengangkutan").select("*").eq("warga_id", id);
    setHistory({ sampah: s.data || [], bayar: b.data || [], angkut: a.data || [] });
  };

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        supabase.from("warga").select("*").eq("user_id", user.id).maybeSingle().then(({ data }) => {
          if (data) { setWarga(data); setForm(f => ({ ...f, nama: data.nama, alamat: data.alamat })); refresh(data.id); }
        });
      }
    });
  }, []);

const saveProfile = async () => {
  if (!latlng) return alert("Pilih lokasi!");

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    alert("User tidak ditemukan, silakan login ulang!");
    return;
  }

  const payload = {
    user_id: user.id,
    nama: form.nama,
    alamat: form.alamat,
    location: `SRID=4326;POINT(${latlng.lng} ${latlng.lat})`,
  };

  let result;

  if (warga) {
    result = await supabase
      .from("warga")
      .update(payload)
      .eq("id", warga.id)
      .select()
      .single();
  } else {
    result = await supabase
      .from("warga")
      .insert(payload)
      .select()
      .single();
  }

  const { data, error } = result;

  if (error) {
    console.error(error);
    alert(error.message);
    return;
  }

  setWarga(data);
  alert("Profil disimpan!");
  refresh(data.id);
};

  const addData = async (table, payload) => {
    if (!warga) return alert("Simpan profil dulu!");
    await supabase.from(table).insert({ warga_id: warga.id, ...payload });
    alert("Berhasil!"); refresh(warga.id);
  };
  const logout = async () => {
    await supabase.auth.signOut();
    window.location.href = "/login";
  };

  return (
    <div style={{ padding: 20 }}>
      <div style={s.header}><h2>Warga</h2><button onClick={logout} style={{ ...s.btn("#dc2626"), width:"auto", marginBottom:0 }}>Logout</button></div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        <div>
          <h3>Profil & Lokasi</h3>
          <input 
            style={s.input} 
            placeholder="Nama" 
            value={form.nama || ""} // <-- Tambahkan || "" di sini
            onChange={e => setForm({...form, nama: e.target.value})} 
          />
          <input 
            style={s.input} 
            placeholder="Alamat" 
            value={form.alamat || ""} // <-- Tambahkan || "" di sini
            onChange={e => setForm({...form, alamat: e.target.value})} 
          />
          <Map setLatLng={setLatLng} selectedMarker={latlng} />
          <button onClick={saveProfile} style={s.btn(), {marginTop:10}}>Simpan Profil & Lokasi</button>

          <h3>Aksi</h3>
          <input style={s.input} placeholder="Jenis Sampah" onChange={e => setForm({...form, jenis: e.target.value})} />
          <input style={s.input} placeholder="Berat (kg)" type="number" onChange={e => setForm({...form, berat: e.target.value})} />
          <button onClick={() => addData("sampah", { jenis: form.jenis, berat: form.berat })} style={s.btn("#16a34a")}>Kirim Data Sampah</button>
          <button onClick={() => addData("pengangkutan", { status: "Menunggu" })} style={s.btn("#f59e0b")}>🚚 Request Pengangkutan</button>
          <button onClick={() => addData("pembayaran", { status: "sudah", tanggal: new Date() })} style={s.btn("#7c3aed")}>💳 Bayar Iuran</button>
        </div>
        <div>
          <h3>Riwayat</h3>
          <h4>Pengangkutan</h4>
          {history.angkut.map(a => <div key={a.id} style={{padding:5, borderBottom:"1px solid #eee"}}>{a.status} - {a.transporter_id ? "Ada Petugas" : "Menunggu"}</div>)}
          <h4 style={{marginTop:20}}>Pembayaran</h4>
          {history.bayar.map(b => <div key={b.id} style={{padding:5, borderBottom:"1px solid #eee"}}>{new Date(b.tanggal).toLocaleDateString()} - {b.status}</div>)}
        </div>
      </div>
    </div>
  );
}