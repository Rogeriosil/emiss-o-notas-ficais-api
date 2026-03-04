# Emissão de Notas Fiscais (Projeto Completo)

Este projeto tem **3 partes bem separadas**:

- **backend/** (Node + Express + LowDB) → API REST
- **frontend/** (React + Vite) → Tela (painel)
- **worker-python/** (Python) → Importa **NotasEmitir.xlsx** e cria **clientes + notas** na API

> ✅ Importante: o **worker NÃO preenche o formulário do site**. Ele cria os registros **direto na API**. Depois é só clicar em **Atualizar** no painel para ver tudo na tabela.

---

## 1) Requisitos

- Node.js (LTS)
- Python 3.10+ (no Windows, o comando `py` precisa funcionar)

---

## 2) Como instalar

Abra o terminal na pasta **raiz** do projeto (onde está este README) e rode:

```bash
npm run install:all
```

---

## 3) Rodar tudo (Backend + Frontend + Worker)

Na **raiz** do projeto:

```bash
npm run devv
```

O que acontece:

- Backend sobe em: `http://localhost:3333`
- Frontend sobe em: `http://localhost:5173`
- Worker espera o backend ficar pronto, instala dependências Python e importa o Excel.

---

## 4) Rodar separado (se você preferir)

### Backend
```bash
cd backend
npm install
npm run devv
```

### Frontend
```bash
cd frontend
npm install
npm run devv
```

### Worker (importar o Excel)
Coloque o arquivo **NotasEmitir.xlsx** dentro da pasta:

`worker-python/NotasEmitir.xlsx`

Depois rode:

```bash
cd worker-python
py -m pip install -r requirements.txt
py worker_importar_excel.py
```

---

## 5) Login padrão

- Email: `demo@demo.com`
- Senha: `demo123`

---

## 6) Onde ficam os dados

O backend salva tudo em:

`backend/data/db.json`

Se quiser “zerar” os dados, apague clientes/notas desse arquivo (com o backend parado).

---

## 7) Checklist para não dar erro

- Sempre rode o terminal **na pasta certa**:
  - `npm run devv` → **na raiz do projeto**
  - `npm run devv` do backend → dentro de `backend/`
  - `npm run devv` do frontend → dentro de `frontend/`
- O Excel deve estar em: `worker-python/NotasEmitir.xlsx`
- Se a tabela não atualizar sozinha, clique em **Atualizar** no painel.



## 4) Nota manual (editável)

Na tela, você pode criar uma **nota manual** escolhendo um cliente e preenchendo os campos (CPF/CNPJ, endereço, valores etc.). Todos os campos ficam **editáveis** para ajustes.


---

## Atalhos (Windows)

Se você estiver no Windows e quiser rodar tudo com 1 comando:

```powershell
.odar_tudo.ps1
```

> Se o PowerShell bloquear scripts:
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

## Worker de emissão (opcional)

Além do `worker_importar_excel.py`, existe um worker opcional para **emitir** notas:
- `worker-python/worker_emitir_notas_fix.py` (versão corrigida e comentada)

Para rodar dentro da pasta `worker-python`:

```bash
python worker_emitir_notas_fix.py
```
