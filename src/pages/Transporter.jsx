import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import Map, { parseLocation } from "../components/Map";

const s = {
    header: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: 10, background: "#14532d", color: "#fff", borderRadius: 8, marginBottom: 20 },
    btn: (a = "#16a34a") => ({ background: a, color: "#fff", padding: "8px 10px", borderRadius: 5, cursor: "pointer", marginRight: 5 }),
    tab: (active = false) => ({ padding: 10, marginRight: 5, cursor: "pointer", background: active ? "#16a34a" : "#e2e8f0", color: active ? "#fff" : "#333", border: "none", borderRadius: 5 }),
    table: { width: "100%", borderCollapse: "collapse", marginTop: 10 },
    td: { padding: 8, borderBottom: "1px solid #eee" }
};

export default function Transporter() {
    const [tab, setTab] = useState("peta");
    const [data, setData] = useState({ warga: [], tugas: [] });
    const [myId, setMyId] = useState(null);

    const fetchAll = async (id) => {
        const { data: w } = await supabase.from("warga").select("*");
        const { data: tugas } = await supabase.from("pengangkutan").select("*").eq("transporter_id", id);
        setData({ warga: w || [], tugas: tugas || [] });
    };

    useEffect(() => {
        supabase.auth.getUser().then(({ data: { user } }) => {
            if (user) { setMyId(user.id); fetchAll(user.id); }
        });
    }, []);

    const handleAction = async (id, status) => {
        await supabase.from("pengangkutan").update({ status }).eq("id", id);
        fetchAll(myId);
    };

    const openRoute = (loc) => {
        const p = parseLocation(loc);
        if (p) window.open(`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`, "_blank");
        else alert("Lokasi tidak ada");
    };

    const logout = async () => {
      await supabase.auth.signOut();
      window.location.href = "/login";
    };

    const assign = async (wargaId) => {
        await supabase.from("pengangkutan").insert({ warga_id: wargaId, transporter_id: myId, status: "proses" });
        fetchAll(myId);
    };

    return (
        <div style={{ padding: 20 }}>
            <div style={s.header}><h2>Driver</h2><button onClick={logout} style={s.btn("#dc2626")}>Logout</button></div>

            <div style={{ marginBottom: 15 }}>
                <button onClick={() => setTab("peta")} style={s.tab(tab === "peta")}>peta</button>
                <button onClick={() => setTab("warga")} style={s.tab(tab === "warga")}>warga</button>
                <button onClick={() => setTab("tugas")} style={s.tab(tab === "tugas")}>tugas</button>
            </div>

            {tab === "peta" && <Map data={data.warga} />}

            {tab === "warga" && (
                <table style={s.table}>
                    <thead><tr><th>Nama</th><th>Alamat</th><th>Aksi</th></tr></thead>
                    <tbody>
                        {data.warga.map(w => (
                            <tr key={w.id}>
                                <td style={s.td}>{w.nama}</td>
                                <td style={s.td}>{w.alamat}</td>
                                <td style={s.td}>
                                    <button onClick={() => supabase.from("pengangkutan").insert({ warga_id: w.id, transporter_id: myId, status: "proses" }).then(() => fetchAll(myId))} style={s.btn()}>Ambil</button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}

            {tab === "tugas" && (
                <table style={s.table}>
                    <thead><tr><th>Warga</th><th>Status</th><th>Aksi</th></tr></thead>
                    <tbody>
                        {data.tugas.map(t => (
                            <tr key={t.id}>
                                <td style={s.td}>{t.warga_nama || t.warga_id}</td>
                                <td style={s.td}>{t.status}</td>
                                <td style={s.td}>
                                    <button onClick={() => handleAction(t.id, "proses")} style={s.btn()}>Proses</button>
                                    <button onClick={() => handleAction(t.id, "selesai")} style={s.btn()}>Selesai</button>
                                    <button onClick={() => openRoute(t.location)} style={s.btn("#3b82f6")}>Rute</button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );
}