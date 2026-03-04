import React, { useEffect, useState } from "react";
import "./styles.css";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";

export default function App() {
  const [logado, setLogado] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    setLogado(!!token);
  }, []);

  function logout() {
    localStorage.removeItem("token");
    setLogado(false);
  }

  return logado ? (
    <Dashboard onLogout={logout} />
  ) : (
    <Login onSuccess={() => setLogado(true)} />
  );
}