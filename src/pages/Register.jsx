import { useState } from "react";
import { supabase } from "../lib/supabase";
import { useNavigate } from "react-router-dom";

export default function Register() {
  const [form, setForm] = useState({
    nama: "",
    email: "",
    password: "",
    role: "warga",
  });

  const navigate = useNavigate();

  const handleRegister = async () => {
    try {
      const email = form.email.trim().toLowerCase();
      const password = form.password.trim();

      if (!email || !password || !form.nama) {
        alert("Lengkapi nama, email, dan password terlebih dahulu.");
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
      });

      if (error) {
        alert(error.message);
        return;
      }

      const userId = data?.user?.id;
      if (!userId) {
        alert("Registrasi berhasil, tetapi tidak dapat menyimpan profil. Silakan login kembali.");
        navigate("/login", { replace: true });
        return;
      }

      const { error: pError } = await supabase
        .from("profiles")
        .insert([
          {
            id: userId,
            name: form.nama,
            role: form.role,
          },
        ]);

      if (pError) {
        alert(pError.message);
        return;
      }

      alert("Registrasi berhasil! Silakan login.");

      navigate("/login", { replace: true });

    } catch (err) {
      console.error(err);
      alert("Terjadi kesalahan saat registrasi.");
    }
  };

  return (
    <div style={{ padding: 40, maxWidth: 400, margin: "auto" }}>
      <h2>Daftar Akun</h2>

      <input
        placeholder="Nama"
        onChange={(e) =>
          setForm({ ...form, nama: e.target.value })
        }
        style={{ width: "100%", marginBottom: 10 }}
      />

      <input
        type="email"
        placeholder="Email"
        onChange={(e) =>
          setForm({ ...form, email: e.target.value })
        }
        style={{ width: "100%", marginBottom: 10 }}
      />

      <input
        type="password"
        placeholder="Password"
        onChange={(e) =>
          setForm({ ...form, password: e.target.value })
        }
        style={{ width: "100%", marginBottom: 10 }}
      />

      <select
        onChange={(e) =>
          setForm({ ...form, role: e.target.value })
        }
        style={{ width: "100%", marginBottom: 20 }}
      >
        <option value="warga">Warga</option>
        <option value="transporter">Transporter</option>
        <option value="admin">Admin</option>
      </select>

      <button
        onClick={handleRegister}
        style={{
          width: "100%",
          padding: 10,
          background: "#2563eb",
          color: "#fff",
          border: "none",
          borderRadius: 5,
        }}
      >
        Daftar
      </button>
    </div>
  );
}