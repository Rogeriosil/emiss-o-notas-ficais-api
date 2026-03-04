// frontend/src/pages/Dashboard.jsx
import React, { useEffect, useMemo, useState } from "react";
import {api} from "../api";
import "../styles/pro-ui.css";

/**
 * Converte status interno para texto mais amigável
 */
function badge(st) {
  if (!st) return "-";
  const s = String(st).toUpperCase();
  if (s === "PENDENTE") return "PENDENTE";
  if (s === "EMITIDA") return "EMITIDA";
  if (s === "ERRO") return "ERRO";
  return s;
}

/**
 * Normaliza valor (string -> número)
 */
function toNumber(v) {
  if (v === null || v === undefined) return 0;
  const s = String(v).replace(",", ".").trim();
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

export default function Dashboard({ onLogout }) {
  // Dados
  const [clientes, setClientes] = useState([]);
  const [notas, setNotas] = useState([]);

  // Form cliente
  const [nomeCliente, setNomeCliente] = useState("");
  const [emailCliente, setEmailCliente] = useState("");

  // Form nota
  const [clienteId, setClienteId] = useState("");
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("199.90");

  const [cpfCnpj, setCpfCnpj] = useState("");
  const [cep, setCep] = useState("");
  const [endereco, setEndereco] = useState("");
  const [bairro, setBairro] = useState("");
  const [municipio, setMunicipio] = useState("");
  const [uf, setUf] = useState("");
  const [inscricaoEstadual, setInscricaoEstadual] = useState("");
  const [quantidade, setQuantidade] = useState("1");
  const [valorTotal, setValorTotal] = useState("");

  // UI
  const [filtro, setFiltro] = useState("TODOS");
  const [msg, setMsg] = useState("");

  const clienteSelecionado = useMemo(() => {
    return clientes.find((c) => String(c.id) === String(clienteId));
  }, [clientes, clienteId]);

  async function carregar() {
    try {
      setMsg("");

      const [cRes, nRes] = await Promise.all([
        api.get("/clientes"),
        api.get("/notas"),
      ]);

      const c = Array.isArray(cRes.data) ? cRes.data : [];
      const n = Array.isArray(nRes.data) ? nRes.data : [];

      setClientes(c);
      setNotas(n);
    } catch (e) {
      console.error(e);
      setMsg("Erro ao carregar dados. Verifique se o backend está ligado.");
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  async function criarCliente(e) {
    e.preventDefault();

    const nome = nomeCliente.trim();
    const email = emailCliente.trim();

    if (!nome) {
      setMsg("Digite o nome do cliente.");
      return;
    }

    try {
      setMsg("");
      await api.post("/clientes", { nome, email: email || null });
      setNomeCliente("");
      setEmailCliente("");
      await carregar();
      setMsg("Cliente criado com sucesso!");
    } catch (e2) {
      console.error(e2);
      setMsg("Erro ao criar cliente.");
    }
  }

  async function criarNota(e) {
    e.preventDefault();

    if (!clienteId) {
      setMsg("Selecione um cliente.");
      return;
    }

    const desc = descricao.trim();
    const q = Math.max(1, Math.floor(toNumber(quantidade) || 1));
    const vUnit = toNumber(valor);
    let vTotal = toNumber(valorTotal);

    if (!desc) {
      setMsg("Digite a descrição da nota.");
      return;
    }

    if (vUnit <= 0) {
      setMsg("Digite um valor unitário válido (maior que 0).");
      return;
    }

    // Se o usuário não informou o total, calcula automaticamente
    if (!vTotal || vTotal <= 0) {
      vTotal = q * vUnit;
    }

    try {
      setMsg("");
      await api.post("/notas", {
        cliente_id: clienteId,
        cpfCnpj: cpfCnpj.trim(),
        cep: cep.trim(),
        endereco: endereco.trim(),
        bairro: bairro.trim(),
        municipio: municipio.trim(),
        uf: uf.trim(),
        inscricaoEstadual: inscricaoEstadual.trim(),
        descricao: desc,
        quantidade: q,
        valorUnitario: vUnit,
        valorTotal: vTotal,
        status: "PENDENTE",
      });

      // limpa o formulário (mantém o cliente selecionado)
      setDescricao("");
      setCpfCnpj("");
      setCep("");
      setEndereco("");
      setBairro("");
      setMunicipio("");
      setUf("");
      setInscricaoEstadual("");
      setQuantidade("1");
      setValorTotal("");

      await carregar();
      setMsg("Nota criada (PENDENTE).");
    } catch (e2) {
      console.error(e2);
      setMsg("Erro ao criar nota.");
    }
  }

  async function emitir(notaId) {
    try {
      setMsg("");
      // Se seu backend tiver rota /notas/:id/emitir, use ela:
      await api.post(`/notas/${notaId}/emitir`);
      await carregar();
      setMsg("Nota emitida!");
    } catch (e) {
      console.error(e);

      // Fallback: se não existir /emitir no backend, tenta PATCH status
      try {
        await api.patch(`/notas/${notaId}`, { status: "EMITIDA" });
        await carregar();
        setMsg("Nota atualizada para EMITIDA.");
      } catch (e2) {
        console.error(e2);
        setMsg("Erro ao emitir nota. Verifique a rota no backend.");
      }
    }
  }

  const notasFiltradas = useMemo(() => {
    if (filtro === "TODOS") return notas;

    return notas.filter((n) => String(n.status).toUpperCase() === filtro);
  }, [notas, filtro]);

  return (
    <div className="pro-app">
      <div className="pro-shell">
        <div className="pro-topbar">
          <div className="pro-title">
            <h1>Painel - Emissão de Notas</h1>
            <small>Cadastro • Emissão • Tabela estilo Excel</small>
          </div>

          <div className="pro-actions">
            <button className="pro-iconbtn" title="Atualizar" onClick={carregar}>
              ⟳
            </button>

            <button
              className="pro-iconbtn"
              title="Seed"
              onClick={async () => {
                try {
                  await api.post("/dev/seed");
                  await carregar();
                  setMsg("Seed executado.");
                } catch (e) {
                  console.error(e);
                  setMsg("Erro ao rodar seed. Veja se existe /dev/seed no backend.");
                }
              }}
            >
              ⚙
            </button>

            <button className="pro-btn pro-btn-ghost" onClick={onLogout}>
              Sair
            </button>
          </div>
        </div>

        {msg && <div className="pro-msg">{msg}</div>}

        <div className="pro-tablet">
          <div className="pro-grid">
            {/* Criar Cliente */}
            <div className="pro-glass pro-pad">
              <div className="pro-cardtitle">
                <h2>Criar Cliente</h2>
                <p>Cadastro rápido (nome, documento e email)</p>
              </div>

              <form onSubmit={criarCliente}>
                <div className="pro-field">
                  <span className="pro-label">Nome completo</span>
                  <input
                    className="pro-input"
                    placeholder="Ex: João da Silva"
                    value={nomeCliente}
                    onChange={(e) => setNomeCliente(e.target.value)}
                  />
                </div>

                <div className="pro-row">
                  <div className="pro-field">
                    <span className="pro-label">CPF/CNPJ (opcional)</span>
                    <input className="pro-input" placeholder="Somente números" disabled />
                  </div>

                  <div className="pro-field">
                    <span className="pro-label">Email (opcional)</span>
                    <input
                      className="pro-input"
                      placeholder="cliente@email.com"
                      value={emailCliente}
                      onChange={(e) => setEmailCliente(e.target.value)}
                    />
                  </div>
                </div>

                <button
                  className="pro-btn pro-btn-primary"
                  type="submit"
                  style={{ width: "100%", marginTop: 8 }}
                >
                  Salvar Cadastro
                </button>
              </form>
            </div>

            {/* Criar Nota */}
            <div className="pro-glass pro-pad">
              <div className="pro-cardtitle">
                <h2>Criar Nota (Manual)</h2>
                <p>Você também pode continuar usando o Worker (Excel → API)</p>
              </div>

              <form onSubmit={criarNota}>
                <div className="pro-field">
                  <span className="pro-label">Selecione cliente</span>
                  <select
                    className="pro-select"
                    value={clienteId}
                    onChange={(e) => setClienteId(e.target.value)}
                  >
                    <option value="" disabled>
                      Selecione
                    </option>
                    {clientes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pro-row">
                  <div className="pro-field">
                    <span className="pro-label">CPF/CNPJ</span>
                    <input
                      className="pro-input"
                      placeholder="Ex: 00000000000"
                      value={cpfCnpj}
                      onChange={(e) => setCpfCnpj(e.target.value)}
                    />
                  </div>
                  <div className="pro-field">
                    <span className="pro-label">CEP</span>
                    <input
                      className="pro-input"
                      placeholder="Ex: 00000000"
                      value={cep}
                      onChange={(e) => setCep(e.target.value)}
                    />
                  </div>
                </div>

                <div className="pro-field">
                  <span className="pro-label">Endereço</span>
                  <input
                    className="pro-input"
                    placeholder="Rua, número, complemento"
                    value={endereco}
                    onChange={(e) => setEndereco(e.target.value)}
                  />
                </div>

                <div className="pro-row">
                  <div className="pro-field">
                    <span className="pro-label">Bairro</span>
                    <input
                      className="pro-input"
                      placeholder="Ex: Centro"
                      value={bairro}
                      onChange={(e) => setBairro(e.target.value)}
                    />
                  </div>
                  <div className="pro-field">
                    <span className="pro-label">Município</span>
                    <input
                      className="pro-input"
                      placeholder="Ex: Brasília"
                      value={municipio}
                      onChange={(e) => setMunicipio(e.target.value)}
                    />
                  </div>
                </div>

                <div className="pro-row">
                  <div className="pro-field">
                    <span className="pro-label">UF</span>
                    <input
                      className="pro-input"
                      placeholder="Ex: DF"
                      value={uf}
                      onChange={(e) => setUf(e.target.value)}
                    />
                  </div>
                  <div className="pro-field">
                    <span className="pro-label">Inscrição Estadual</span>
                    <input
                      className="pro-input"
                      placeholder="Opcional"
                      value={inscricaoEstadual}
                      onChange={(e) => setInscricaoEstadual(e.target.value)}
                    />
                  </div>
                </div>

                <div className="pro-field">
                  <span className="pro-label">Descrição</span>
                  <input
                    className="pro-input"
                    placeholder="Ex: Nota referente a serviços prestados"
                    value={descricao}
                    onChange={(e) => setDescricao(e.target.value)}
                  />
                </div>

                <div className="pro-row">
                  <div className="pro-field">
                    <span className="pro-label">Quantidade</span>
                    <input className="pro-input" value={quantidade} onChange={(e) => setQuantidade(e.target.value)} />
                  </div>
                  <div className="pro-field">
                    <span className="pro-label">Valor unitário</span>
                    <input
                      className="pro-input"
                      value={valor}
                      onChange={(e) => setValor(e.target.value)}
                    />
                  </div>
                  <div className="pro-field">
                    <span className="pro-label">Valor total (opcional)</span>
                    <input
                      className="pro-input"
                      placeholder="Se vazio, calcula automaticamente"
                      value={valorTotal}
                      onChange={(e) => setValorTotal(e.target.value)}
                    />
                  </div>
                </div>

                <button
                  className="pro-btn pro-btn-primary"
                  type="submit"
                  style={{ width: "100%", marginTop: 8 }}
                >
                  Criar Nota (PENDENTE)
                </button>

                <div className="pro-footerhint">
                  Cliente selecionado: <b>{clienteSelecionado?.nome || "-"}</b>
                </div>
              </form>
            </div>
          </div>

          {/* Tabela */}
          <div className="pro-glass pro-pad pro-tablecard" style={{ marginTop: 14 }}>
            <div className="pro-tablehead">
              <h2>Notas (tabela estilo Excel)</h2>

              <div className="pro-tabletools">
                <span className="pro-label">Status:</span>
                <select
                  className="pro-select"
                  value={filtro}
                  onChange={(e) => setFiltro(e.target.value)}
                >
                  <option value="TODOS">Todos</option>
                  <option value="PENDENTE">Pendente</option>
                  <option value="EMITIDA">Emitida</option>
                  <option value="ERRO">Erro</option>
                </select>

                <button className="pro-btn pro-btn-ghost" type="button" onClick={carregar}>
                  Atualizar
                </button>
              </div>
            </div>

            <div className="pro-tablewrap">
              <table className="pro-table">
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Cliente</th>
                    <th>CPF/CNPJ</th>
                    <th>CEP</th>
                    <th>Endereço</th>
                    <th>Bairro</th>
                    <th>Municipio</th>
                    <th>UF</th>
                    <th>Inscricao Estadual</th>
                    <th>Descrição</th>
                    <th>Quantidade</th>
                    <th>Valor Unitario</th>
                    <th>Valor Total</th>
                    <th>Protocolo</th>
                    <th>Ações</th>
                  </tr>
                </thead>

                <tbody>
                  {notasFiltradas.map((n) => {
                    const cliente = clientes.find((c) => String(c.id) === String(n.cliente_id));

                    const st = String(n.status || "PENDENTE").toUpperCase();
                    const badgeClass = st === "EMITIDA" ? "ok" : st === "ERRO" ? "bad" : "warn";

                    const v = toNumber(n.valor);

                    return (
                      <tr key={n.id}>
                        <td>
                          <span className={`pro-badge ${badgeClass}`}>
                            <span className="pro-dot" />
                            {st}
                          </span>
                        </td>

                        <td>{cliente?.nome || n.cliente || "-"}</td>
                        <td className="pro-muted">{n.cpfCnpj || cliente?.documento || "-"}</td>
                        <td className="pro-muted">{n.cep || "-"}</td>
                        <td className="pro-muted">{n.endereco || "-"}</td>
                        <td className="pro-muted">{n.bairro || "-"}</td>
                        <td className="pro-muted">{n.municipio || "-"}</td>
                        <td className="pro-muted">{n.uf || "-"}</td>
                        <td className="pro-muted">{n.inscricaoEstadual || "-"}</td>

                        <td>{n.descricao}</td>
                        <td>{n.quantidade}</td>
                        <td>R$ {Number(n.valorUnitario).toFixed(2)}</td>
                        <td>R$ {Number(n.valorTotal).toFixed(2)}</td>
                        <td>{n.protocolo || "-"}</td>

                        <td>
                          {st === "PENDENTE" && (
                            <button
                              className="pro-btn pro-btn-primary"
                              onClick={() => emitirNota(n.id)}
                            >
                              Emitir
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}

                  {notasFiltradas.length === 0 && (
                    <tr>
                      <td colSpan="15">
                        <small className="pro-muted">Nenhuma nota.</small>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="pro-footerhint">
              Layout profissional (glass + “tablet frame” + tabela estilo Excel) • Responsivo • Organizado
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}