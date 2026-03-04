"""
Worker Python (opcional) - Emissao de Notas via API JSON

O que ele faz:
- Faz login na API
- Busca notas PENDENTES
- Chama /notas/:id/emitir
- Faz retry (3 tentativas)
- Salva checkpoint (checkpoint.json)
"""
import pandas as pd
import os 
import time
import json
import os
import requests
from datetime import datetime

API_BASE = "http://localhost:3333"
EMAIL = "demo@demo.com"
SENHA = "demo123"
CHECKPOINT_FILE = "checkpoint.json"


def log(msg: str) -> None:
    print(f"[{datetime.now().strftime('%H:%M:%S')}] {msg}")


def login() -> str:
    r = requests.post(f"{API_BASE}/auth/login", json={"email": EMAIL, "password": SENHA}, timeout=15)
    r.raise_for_status()
    return r.json()["token"]


def headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


def carregar_checkpoint() -> dict:
    if not os.path.exists(CHECKPOINT_FILE):
        return {"ultimo_id": None}
    with open(CHECKPOINT_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


def salvar_checkpoint(data: dict) -> None:
    with open(CHECKPOINT_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)


def buscar_pendentes(token: str):
    r = requests.get(f"{API_BASE}/notas?status=PENDENTE", headers=headers(token), timeout=15)
    r.raise_for_status()
    return r.json()


def emitir_nota(token: str, nota_id: str):
    r = requests.post(f"{API_BASE}/notas/{nota_id}/emitir", headers=headers(token), timeout=20)
    r.raise_for_status()
    return r.json()

def carregar_notas_excel():
    caminho_arquivo = os.path.join(os.path.dirname(__file__), "NotasEmitir.xlsx")
    
    if not os.path.exists(caminho_arquivo):
        log("Arquivo NotasEmitir.xlsx não encontrado.")
        return []
    
    df = pd.read_excel(caminho_arquivo)
    
    notas = []
    for _, row in df.iterrows():
        notas = {
            "Cliente": row["Cliente"],
            "CPF/CNPJ": row["CPF/CNPJ"],
            "CEP": row["CEP"],
            "Endereço": row["Endereço"],
            "Bairro": row["Bairro"],
            "Municipio": row["Municipio"],
            "UF": row["UF"],
            "Inscricao Estadual": row["Inscricao Estadual"],
            "Descrição": row["Descrição"],
            "Quantidade": int(row["Quantidade"]),
            "Valor Unitário": float(row["Valor Unitario"]),
            "Valor Total": float(row["Valor Total"]),
            
        }
        notas.append(notas)
    return notas

def main():
    log("Iniciando worker...")
    token = login()
    log("Login OK")

    checkpoint = carregar_checkpoint()
    log(f"Checkpoint: {checkpoint}")

    pendentes = carregar_notas_excel()
    if not pendentes:
        log("Nenhuma nota pendente. Finalizando.")
        return

    for nota in pendentes:
        nota_id = nota.get("id")
        log(f"Processando nota {nota_id}")

        tentativas = 0
        while tentativas < 3:
            try:
                tentativas += 1
                resp = emitir_nota(token, nota_id)
                protocolo = resp.get("nota", {}).get("protocolo")
                log(f"Emitida. Protocolo: {protocolo}")
                salvar_checkpoint({"ultimo_id": nota_id})
                break
            except requests.RequestException as e:
                log(f"Falha (tentativa {tentativas}/3): {e}")
                time.sleep(2)

        if tentativas >= 3:
            log("Falhou 3 vezes. Indo para a proxima nota.")

    log("Worker finalizado.")


if __name__ == "__main__":
    main()
