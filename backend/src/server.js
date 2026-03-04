/**
 * API REST (JSON) - Projeto "Emissão de Notas" (Júnior Forte)
 * ----------------------------------------------------------
 * Tecnologias: Node.js + Express + LowDB (arquivo JSON)
 *
 * Por que LowDB?
 * - É simples e roda em qualquer Windows sem depender de MySQL/SQLite.
 * - Para produção, você pode trocar por MySQL (mas o objetivo aqui é aprender arquitetura).
 */

import express from "express";
import cors from "cors";
import { nanoid } from "nanoid";
import { Low } from "lowdb";
import { JSONFile } from "lowdb/node";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 3333;

// Banco (arquivo JSON)
const dbFile = path.join(__dirname, "..", "data", "db.json");
const adapter = new JSONFile(dbFile);
const db = new Low(adapter, { users: [], clientes: [], notas: [] });

async function initDb() {
  await db.read();
  db.data ||= { users: [], clientes: [], notas: [] };

  // Usuário demo para treino
  if (!db.data.users.some((u) => u.email === "demo@demo.com")) {
    db.data.users.push({
      id: "u_demo",
      name: "Demo",
      email: "demo@demo.com",
      // Em produção: usar hash (bcrypt/argon2). Aqui é só treino.
      password: "demo123",
    });
  }

  await db.write();
}

// Token fake (para aprender fluxo)
function createToken(userId) {
  return Buffer.from(`${userId}:${Date.now()}`).toString("base64");
}

function authMiddleware(req, res, next) {
  const header = req.headers.authorization || "";
  const [type, token] = header.split(" ");

  if (type !== "Bearer" || !token) {
    return res
      .status(401)
      .json({ error: "Não autorizado. Envie Authorization: Bearer <token>" });
  }

  try {
    const decoded = Buffer.from(token, "base64").toString("utf-8");
    const userId = decoded.split(":")[0];
    if (!userId) throw new Error("token inválido");
    req.userId = userId;
    return next();
  } catch {
    return res.status(401).json({ error: "Token inválido" });
  }
}

const app = express();
app.use(cors());
app.use(express.json());
app.get("/health", (req, res) => res.json({ ok: true }));


app.get("/", (req, res) => {
  res.json({ ok: true, message: "API de Notas (Júnior Forte) está no ar" });
});

// LOGIN (mock)
app.post("/auth/login", async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password)
    return res.status(400).json({ error: "Informe email e password." });

  await db.read();
  const user = db.data.users.find(
    (u) => u.email === email && u.password === password
  );
  if (!user) return res.status(401).json({ error: "Credenciais inválidas." });

  return res.json({
    token: createToken(user.id),
    user: { id: user.id, name: user.name, email: user.email },
  });
});

// CLIENTES
app.get("/clientes", authMiddleware, async (req, res) => {
  await db.read();
  res.json(db.data.clientes);
});

app.post("/clientes", authMiddleware, async (req, res) => {
  const { nome, documento, email } = req.body || {};
  if (!nome) return res.status(400).json({ error: "Campo 'nome' é obrigatório." });

  await db.read();
  const novo = {
    id: nanoid(),
    nome,
    documento: documento || null,
    email: email || null,
    created_at: new Date().toISOString(),
  };

  db.data.clientes.push(novo);
  await db.write();
  res.status(201).json(novo);
});

// NOTAS
app.get("/notas", authMiddleware, async (req, res) => {
  const { status } = req.query;
  await db.read();

  const notas = status
    ? db.data.notas.filter((n) => n.status === String(status).toUpperCase())
    : db.data.notas;

  res.json(notas);
});

app.post("/notas", authMiddleware, async (req, res) => {
  // ✅ Estrutura baseada no Excel (padronizada)
  const {
    cliente_id,

    // Campos do Excel
    cliente,
    cpfCnpj,
    cep,
    endereco,
    bairro,
    municipio,
    uf,
    inscricaoEstadual,
    descricao,
    quantidade,
    valorUnitario,
    valorTotal,

    // Status do sistema
    status,
  } = req.body || {};

  // Validações mínimas
  if (!cliente_id) return res.status(400).json({ error: "cliente_id é obrigatório." });
  if (!descricao) return res.status(400).json({ error: "descricao é obrigatória." });

  await db.read();

  const clienteExiste = db.data.clientes.some((c) => c.id === cliente_id);
  if (!clienteExiste) return res.status(404).json({ error: "Cliente não encontrado." });

  // Conversões numéricas
  const qtd = Number(quantidade || 0);
  const unit = Number(valorUnitario || 0);

  // Se não vier valorTotal, calcula
  const total =
    valorTotal !== undefined && valorTotal !== null && valorTotal !== ""
      ? Number(valorTotal)
      : Number((qtd * unit).toFixed(2));

  const nota = {
    id: nanoid(),
    cliente_id: cliente_id || null,

    // Campos do Excel
    cliente: cliente || "",
    cpfCnpj: cpfCnpj || "",
    cep: cep || "",
    endereco: endereco || "",
    bairro: bairro || "",
    municipio: municipio || "",
    uf: uf || "",
    inscricaoEstadual: inscricaoEstadual || "",
    descricao: descricao || "",
    quantidade: qtd,
    valorUnitario: unit,
    valorTotal: total,

    // Sistema
    status: (status || "PENDENTE").toUpperCase(),
    protocolo: null,
    erro: null,

    created_at: new Date().toISOString(),
    emitted_at: null,
  };

  // ✅ salva no banco
  db.data.notas.push(nota);
  await db.write();

  return res.status(201).json(nota);
});

// Emitir nota (simulado)
app.post("/notas/:id/emitir", authMiddleware, async (req, res) => {
  const { id } = req.params;

  await db.read();
  const nota = db.data.notas.find((n) => n.id === id);
  if (!nota) return res.status(404).json({ error: "Nota não encontrada." });

  if (nota.status === "EMITIDA") return res.json({ message: "Nota já emitida.", nota });

  try {
    const protocolo = `NF-${Math.floor(Math.random() * 900000 + 100000)}`;

    nota.status = "EMITIDA";
    nota.protocolo = protocolo;
    nota.erro = null;
    nota.emitted_at = new Date().toISOString();

    await db.write();
    return res.json({ message: "Nota emitida com sucesso", nota });
  } catch {
    nota.status = "ERRO";
    nota.erro = "Falha ao emitir nota (simulado).";
    await db.write();
    return res.status(500).json({ error: "Falha ao emitir nota.", nota });
  }
});

// Seed rápido (sem login)
app.post("/dev/seed", async (req, res) => {
  await db.read();

  const cliente = {
    id: nanoid(),
    nome: "Cliente Exemplo",
    documento: "000.000.000-00",
    email: "cliente@exemplo.com",
    created_at: new Date().toISOString(),
  };
  db.data.clientes.push(cliente);

  // ✅ Nota no formato do Excel
  const nota = {
    id: nanoid(),
    cliente_id: cliente.id,

    cliente: cliente.nome,
    cpfCnpj: cliente.documento,
    cep: "00000-000",
    endereco: "Rua Exemplo, 123",
    bairro: "Centro",
    municipio: "São Paulo",
    uf: "SP",
    inscricaoEstadual: "ISENTO",
    descricao: "Nota referente aos serviços prestados/produtos vendidos",

    quantidade: 1,
    valorUnitario: 199.9,
    valorTotal: 199.9,

    status: "PENDENTE",
    protocolo: null,
    erro: null,

    created_at: new Date().toISOString(),
    emitted_at: null,
  };

  db.data.notas.push(nota);
  await db.write();

  res.json({ cliente, nota });
});

initDb().then(() => {
  app.listen(PORT, () => console.log(`API rodando em http://localhost:${PORT}`));
});
