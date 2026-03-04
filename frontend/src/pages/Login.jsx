import React, { useState } from "react";
import "../styles.css";
import { api } from "../api";

function BellIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M12 22a2.5 2.5 0 0 0 2.45-2H9.55A2.5 2.5 0 0 0 12 22Z" stroke="currentColor" strokeWidth="2"/>
      <path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 7h18s-3 0-3-7Z" stroke="currentColor" strokeWidth="2"/>
    </svg>
  );
}

function UserIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M20 21a8 8 0 1 0-16 0" stroke="currentColor" strokeWidth="2"/>
      <path d="M12 13a4 4 0 1 0-4-4 4 4 0 0 0 4 4Z" stroke="currentColor" strokeWidth="2"/>
    </svg>
  );
}

export default function Login({ onSuccess }) {
  const [email, setEmail] = useState("demo@demo.com");
  const [password, setPassword] = useState("demo123");
  const [msg, setMsg] = useState("");

  async function entrar(e) {
    e.preventDefault();
    setMsg("");
    try {
      const { data } = await api.post("/auth/login", { email, password });
      localStorage.setItem("token", data.token);
      onSuccess?.();
    } catch (err) {
      setMsg(err?.response?.data?.error || "Falha no login.");
    }
  }

  return (
    <div className="page">
      <div className="shell">
        <div className="topbar">
          <h1 className="h1">Painel - Emissão de Notas</h1>
          <div className="topActions">
            <button className="iconBtn" title="Notificações"><BellIcon /></button>
            <button className="iconBtn" title="Perfil"><UserIcon /></button>
          </div>
        </div>

        <div className="device">
          <div className="chip one">
            <div className="dot">📄</div>
            <div>
              <strong>Cadastro</strong>
              <small>Material digito</small>
            </div>
          </div>

          <div className="chip two">
            <div className="dot">🗂️</div>
            <div>
              <strong>Cadastro</strong>
              <small>Client ce def coindens</small>
            </div>
          </div>

          <div className="chip three">
            <div className="dot">🧾</div>
            <div>
              <strong>Cadastro</strong>
              <small>Client to sysue'</small>
            </div>
          </div>

          <div className="screen">
            <div className="screenInner">
              <div className="loginWrap">
                <div className="card">
                  <div className="cardHeader">
                    <h2>Login</h2>
                    <p className="smallMuted">
                      Usuário de teste: <strong>demo@demo.com</strong> / <strong>demo123</strong>
                    </p>
                  </div>

                  <div className="cardBody">
                    {msg ? <div className="msg">{msg}</div> : null}

                    <form onSubmit={entrar}>
                      <div className="formGrid">
                        <div className="field rowFull">
                          <label>Email</label>
                          <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
                        </div>

                        <div className="field rowFull">
                          <label>Senha</label>
                          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
                        </div>
                      </div>

                      <button className="btnPrimary" type="submit">Entrar</button>
                    </form>
                  </div>
                </div>

                <div className="smallMuted" style={{ textAlign: "center" }}>
                  Layout “glass” responsivo e profissional (igual ao estilo da imagem).
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}