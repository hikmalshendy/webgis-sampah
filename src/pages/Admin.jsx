import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import Map from "../components/Map";

const s = {
    header: { display:"flex", justifyContent:"space-between", alignItems:"center", padding:10, background:"#1e293b", color:"#fff", borderRadius:8, marginBottom:20 },
    btn: (c ="#2563eb") => ({ background:c, color:"#fff", border:"none", padding:"8px 14px", borderRadius:6, cursor:"pointer", marginRight:5 }),
    tab: (a) => ({ padding:10, marginRight:5, cursor:"pointer", background: a ? "#2563eb" : "#e2e8f0", color: a ? "#fff" : "#333", border:"none", borderRadius:5 }),
    table: { width:"100%", borderCollapse:"collapse", marginTop:10 },
    td: { padding:8, borderBottom:"1px solid #eee" }
};

export default function Admin() {
    const [tab, setTab] = useState("peta");
    const [list, setList] = useState({ warga: [], bayar: [], angkut: [] });
    const [filter, setFilter] = useState("semua");

    const fetchAll = async () => {
        const { data: w } = await supabase.from("warga").select("*, pembayaran(status)");
        const { data: b } = await supabase.from("pembayaran").select("*, warga(nama)");
        const { data: a } = await supabase.from("pengangkutan").select("*, warga(nama), profiles(nama)");
        setList({ warga: w || [], bayar: b || [], angkut: a || [] });
    };

    useEffect(() => {
        const load = async () => {
            await fetchAll();
        };
        load();
    }, []);

    const update = async (table, id, status) => { await supabase.from(table).update({ status }).eq("id", id); fetchAll(); };
    const remove = async (table, id) => { if (confirm("Hapus?")) { await supabase.from(table).delete().eq("id", id); fetchAll(); } };
    const logout = async () => {
      await supabase.auth.signOut();
      window.location.href = "/login";
    };

    const filteredWarga = list.warga.filter(w => {
        if (filter === "semua") return true;
        const isSudah = (w.pembayaran || []).some(p => p.status === "sudah");
        return filter === "sudah" ? isSudah : !isSudah;
    });

    return (
        <div style={{ padding: 20 }}>
            <div style={s.header}><h2>Admin</h2><button onClick={logout} style={s.btn("#dc2626")}>Logout</button></div>

            <div style={{ marginBottom: 15 }}>
                {["peta","warga","pembayaran","pengangkutan"].map(t => <button key={t} onClick={() => setTab(t)} style={s.tab(tab === t)}>{t.toUpperCase()}</button>)}
            </div>

            {tab === "peta" && <div>
                <div style={{marginBottom:10}}>{["semua","sudah","belum"].map(f => <button key={f} onClick={() => setFilter(f)} style={s.tab(filter === f)}>{f}</button>)}</div>
                <Map data={filteredWarga} />
            </div>}

            {tab === "warga" && <table style={s.table}>
                <thead><tr><th>Nama</th><th>Alamat</th><th>Aksi</th></tr></thead>
                <tbody>
                    {list.warga.map(w => <tr key={w.id}><td style={s.td}>{w.nama}</td><td style={s.td}>{w.alamat}</td><td style={s.td}><button onClick={() => remove("warga", w.id)} style={s.btn("#dc2626")}>Hapus</button></td></tr>)}
                </tbody>
            </table>}

            {tab === "pembayaran" && <table style={s.table}>
                <thead><tr><th>Warga</th><th>Status</th><th>Aksi</th></tr></thead>
                <tbody>
                    {list.bayar.map(p => <tr key={p.id}><td style={s.td}>{p.warga?.nama}</td><td style={s.td}>{p.status}</td><td style={s.td}>{p.status === 'sudah' ? <button onClick={() => update('pembayaran', p.id, 'sudah')} style={s.btn('#16a34a')}>Verifikasi</button> : null}<button onClick={() => remove('pembayaran', p.id)} style={s.btn('#dc2626')}>Hapus</button></td></tr>)}
                </tbody>
            </table>}

            {tab === "pengangkutan" && <table style={s.table}>
                <thead><tr><th>Warga</th><th>Driver</th><th>Status</th><th>Aksi</th></tr></thead>
                <tbody>
                    {list.angkut.map(a => <tr key={a.id}><td style={s.td}>{a.warga?.nama || "-"}</td><td style={s.td}>{a.profiles?.nama || "-"}</td><td style={s.td}>{a.status}</td><td style={s.td}>{a.status === 'selesai' ? <button onClick={() => update('pengangkutan', a.id, 'selesai')} style={s.btn('#16a34a')}>Selesai</button> : null}<button onClick={() => remove('pengangkutan', a.id)} style={s.btn('#dc2626')}>Hapus</button></td></tr>)}
                </tbody>
            </table>}
        </div>
    );
}