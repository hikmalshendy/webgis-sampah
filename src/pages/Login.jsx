import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "../lib/supabase";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();

  const login = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPassword = password.trim();

    if (!normalizedEmail || !normalizedPassword) {
      alert("Masukkan email dan password yang valid.");
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password: normalizedPassword,
    });

    if (error) {
      const message = error.message === "Invalid login credentials"
        ? "Email/password salah atau akun belum terdaftar. Pastikan kamu sudah mendaftar dengan email yang sama."
        : error.message;
      alert(message);
    } else {
      navigate("/");
    }
  };

  return (
    <div style={{ textAlign: "center", marginTop: "50px" }}>
      <h2>Login</h2>

      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email"
        autoComplete="email"
        style={{ width: "100%", padding: 8, marginBottom: 10 }}
      /><br/>

      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Password"
        autoComplete="current-password"
        style={{ width: "100%", padding: 8, marginBottom: 10 }}
      /><br/>

      <button onClick={login}>Login</button>

      <p style={{ marginTop: "15px", color: "#999" }}>
        Jika Anda memakai akun dummy, pastikan sudah mendaftar terlebih dahulu.
      </p>
      <p style={{ marginTop: "15px" }}>
        Belum punya akun?{" "}
        <Link to="/register">Daftar di sini</Link>
      </p>
    </div>
  );
}