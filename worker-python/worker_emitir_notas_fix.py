"""worker_emitir_notas_fix.py

Objetivo:
- Ler o arquivo Excel (mesma planilha do import) e emitir as notas via API.
- Fluxo correto:
  1) POST /notas  -> cria a nota e retorna um ID
  2) POST /notas/<id>/emitir -> simula a emissão (no backend deste projeto)

Observações:
- Este arquivo é uma versão corrigida e comentada do worker_emitir_notas.py.
- Eu não mexi no arquivo original para você poder comparar.
"""

import os
import requests
import pandas as pd

# Base da URL do backend (API). Se preferir, defina API_BASE no seu ambiente (.env do sistema).
API_BASE = os.getenv("API_BASE", "http://localhost:3333")

# Caminho do Excel a ser processado.
# No README, o padrão do projeto é: worker-python/ImportarExcel.xlsx
EXCEL_PATH = os.getenv("EXCEL_PATH", "ImportarExcel.xlsx")


# -------------------------
# Helpers
# -------------------------

def montar_payload(linha: pd.Series) -> dict:
    """Monta o payload esperado pelo backend a partir de uma linha do Excel."""
    return {
        "cpf_cliente": str(linha.get("CPF Cliente", "")).strip(),
        "cnpj": str(linha.get("CNPJ", "")).strip(),
        "inscricao_estadual": str(linha.get("Inscrição Estadual", "")).strip(),
        "descricao": str(linha.get("Descrição", "")).strip(),
        "quantidade": float(linha.get("quantidade", 0) or 0),
        "valor_unitario": float(linha.get("valor unitario", 0) or 0),
        "valor_total": float(linha.get("valor total", 0) or 0),
        "status": "PENDENTE",
    }


def criar_nota(payload: dict) -> dict:
    """Cria a nota no backend e devolve o JSON de resposta (com id)."""
    r = requests.post(f"{API_BASE}/notas", json=payload, timeout=30)
    r.raise_for_status()
    return r.json()


def emitir_nota(nota_id: int | str) -> dict:
    """Chama o endpoint que emite a nota no backend."""
    r = requests.post(f"{API_BASE}/notas/{nota_id}/emitir", timeout=30)
    r.raise_for_status()
    return r.json()


# -------------------------
# Execução principal
# -------------------------

def main():
    # 1) Lê o Excel
    if not os.path.exists(EXCEL_PATH):
        raise FileNotFoundError(
            f"Excel não encontrado: {EXCEL_PATH}. "
            "Dica: rode o script dentro da pasta worker-python ou ajuste EXCEL_PATH."
        )

    df = pd.read_excel(EXCEL_PATH)

    # 2) Para cada linha, cria e emite a nota
    for _, linha in df.iterrows():
        payload = montar_payload(linha)

        # Cria a nota (o backend devolve um objeto com id)
        nota = criar_nota(payload)
        nota_id = nota.get("id")

        if nota_id is None:
            print("Aviso: backend não retornou id da nota. Resposta:", nota)
            continue

        # Emite a nota criada
        resp = emitir_nota(nota_id)
        print(f"Nota emitida com sucesso! ID={nota_id} ->", resp)


if __name__ == "__main__":
    main()
