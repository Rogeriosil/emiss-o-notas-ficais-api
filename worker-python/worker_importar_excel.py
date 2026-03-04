""" 
Worker - Importar Excel (NotasEmitir.xlsx) e criar clientes/notas via API
---------------------------------------------------------------------

✅ O que este worker faz:
1) Faz login na API e pega o token
2) Lê o Excel (NotasEmitir.xlsx)
3) Para cada linha:
   - garante que o cliente existe (cria se não existir)
   - cria a nota com TODOS os campos
   - (opcional) emite a nota chamando /notas/:id/emitir
4) Salva checkpoint (checkpoint.json) para continuar de onde parou

Observação importante:
- Este worker NÃO preenche o formulário do site (isso seria automação com Selenium).
- Ele cria os dados DIRETO na API. A tela vai mostrar automaticamente quando você clicar em Atualizar.
"""

import os
import json
import time
import math
import re
import unicodedata
from typing import Any, Dict

import requests
import pandas as pd

# ====== CONFIG ======
API_BASE = "http://localhost:3333"
# Dica: se o backend estiver em outra porta/URL, altere o API_BASE aqui
# ou coloque API_BASE no seu arquivo .env.

EMAIL = "demo@demo.com"
SENHA = "demo123"

ARQUIVO_EXCEL = "NotasEmitir.xlsx"      # deve ficar na mesma pasta deste script
CHECKPOINT_FILE = "checkpoint.json"     # salva o progresso
# Arquivo usado para salvar o último progresso do worker.
# Assim, se o processo cair no meio, ele pode continuar de onde parou.


EMITIR_AUTOMATICO = False               # True = emite depois de criar a nota
SLEEP_ENTRE_REQUISICOES = 0.2           # pausa pequena para não "martelar" a API


# ====== HELPERS ======

def log(msg: str):
    print(f"[worker] {msg}")


def caminho_arquivo(nome: str) -> str:
    """Monta caminho absoluto baseado na pasta do script (funciona em qualquer PC)."""
    base_dir = os.path.dirname(os.path.abspath(__file__))
    return os.path.join(base_dir, nome)


def carregar_checkpoint():
    """Lê checkpoint.json (última linha processada)."""
    path = caminho_arquivo(CHECKPOINT_FILE)
    if not os.path.exists(path):
        return {"linha": 2}  # linha humana do Excel (1=header, 2=primeira linha de dados)
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


# -------------------------
# CHECKPOINT
# -------------------------
# Salva em disco qual foi a última linha do Excel processada.
# Isso evita reprocessar tudo se você interromper o script.

def salvar_checkpoint(linha_humana: int):
    """Salva a última linha processada (número humano do Excel)."""
    path = caminho_arquivo(CHECKPOINT_FILE)
    with open(path, "w", encoding="utf-8") as f:
        json.dump({"linha": int(linha_humana)}, f, ensure_ascii=False, indent=2)


# -------------------------
# LIMPEZA DE DADOS
# -------------------------
# Normaliza valores vindos do Excel: remove espaços, converte NaN para None
# e garante que tudo vire string quando fizer sentido.

def limpar_texto(valor) -> str:
    """Transforma NaN em string vazia e remove espaços extras."""
    if valor is None:
        return ""
    if isinstance(valor, float) and math.isnan(valor):
        return ""
    return str(valor).strip()


# Normaliza CPF/CNPJ: remove caracteres não numéricos e deixa só dígitos.

def normalizar_documento(doc: str) -> str:
    """Remove tudo que não for número (CPF/CNPJ)."""
    doc = limpar_texto(doc)
    return re.sub(r"\D", "", doc)


# Converte valores numéricos do Excel para float de forma segura.
# Aceita números, strings com vírgula/ponto e trata NaN.

def parse_num(valor) -> float:
    """Converte valores numéricos que podem vir com vírgula/ponto/NaN."""
    if valor is None:
        return 0.0
    if isinstance(valor, float) and math.isnan(valor):
        return 0.0
    if isinstance(valor, (int, float)):
        return float(valor)

    s = str(valor).strip()
    if s == "":
        return 0.0

    s = s.replace(" ", "")

    # se tem vírgula, assume pt-BR: "1.234,56" -> "1234.56"
    if "," in s:
        s = s.replace(".", "")
        s = s.replace(",", ".")

    s = re.sub(r"[^0-9\.\-]", "", s)

    try:
        return float(s)
    except Exception:
        return 0.0


def remover_acentos(s: str) -> str:
    s = limpar_texto(s)
    if not s:
        return ""
    return "".join(
        c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn"
    )


def norm_col(s: str) -> str:
    """Normaliza nome de coluna pra comparação: minúsculo, sem acento, sem espaços duplos."""
    s = remover_acentos(s).lower()
    s = re.sub(r"\s+", " ", s).strip()
    return s


# ====== API ======

def headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def login() -> str:
    """Login correto (backend usa /auth/login)."""
    r = requests.post(
        f"{API_BASE}/auth/login",
        json={"email": EMAIL, "password": SENHA},
        timeout=15,
    )
    r.raise_for_status()
    return r.json()["token"]


def listar_clientes(token: str):
    r = requests.get(f"{API_BASE}/clientes", headers=headers(token), timeout=15)
    r.raise_for_status()
    return r.json()


def criar_cliente(token: str, nome: str, documento: str = "", email: str = ""):
    payload = {
        "nome": nome,
        "documento": documento or None,
        "email": email or None,
    }
    r = requests.post(
        f"{API_BASE}/clientes", headers=headers(token), json=payload, timeout=15
    )
    r.raise_for_status()
    return r.json()


def criar_nota(token: str, nota_payload: dict):
    r = requests.post(
        f"{API_BASE}/notas", headers=headers(token), json=nota_payload, timeout=20
    )
    r.raise_for_status()
    return r.json()


def emitir_nota(token: str, nota_id: str):
    r = requests.post(
        f"{API_BASE}/notas/{nota_id}/emitir", headers=headers(token), timeout=20
    )
    r.raise_for_status()
    return r.json()


# ====== MAPEAMENTO EXCEL -> JSON ======

def montar_payload_nota(row: Dict[str, Any], cliente_id: str) -> Dict[str, Any]:
    """
    Monta payload compatível com o backend (camelCase).

    ⚠️ Importante: o Excel pode vir com cabeçalhos com/sem acento, maiúsculo/minúsculo,
    espaços diferentes etc. Então aqui a gente busca as colunas de forma "tolerante".
    """

    def _norm_key(s: Any) -> str:
        if s is None:
            return ""
        s = str(s).strip().lower()
        # remove acentos
        s = unicodedata.normalize("NFKD", s)
        s = "".join(ch for ch in s if not unicodedata.combining(ch))
        # normaliza separadores
        s = s.replace("/", " ").replace("-", " ")
        s = re.sub(r"\s+", " ", s).strip()
        return s

    # Mapa: chave normalizada -> chave original (primeira ocorrência)
    key_map: Dict[str, str] = {}
    for k in row.keys():
        nk = _norm_key(k)
        if nk and nk not in key_map:
            key_map[nk] = k

    def _get_flex(*candidatas: str) -> Any:
        """
        Procura pela coluna no row aceitando variações:
        - com/sem acento
        - maiúsculo/minúsculo
        - espaços extras
        - com/sem barra (CPF/CNPJ)
        """
        for c in candidatas:
            nk = _norm_key(c)
            orig = key_map.get(nk)
            if orig is not None:
                return row.get(orig)
        return None

    cpf_cnpj = normalizar_documento(_get_flex("CPF/CNPJ", "CPF CNPJ", "cpfCnpj", "cpfcnpj"))
    cep = limpar_texto(_get_flex("CEP", "cep"))
    endereco = limpar_texto(_get_flex("Endereço", "Endereco", "endereco"))
    bairro = limpar_texto(_get_flex("Bairro", "bairro"))
    municipio = limpar_texto(_get_flex("Município", "Municipio", "municipio"))
    uf = limpar_texto(_get_flex("UF", "uf"))
    inscricao_estadual = limpar_texto(_get_flex("Inscrição Estadual", "Inscricao Estadual", "inscricaoEstadual"))
    descricao = limpar_texto(_get_flex("Descrição", "Descricao", "descricao"))

    quantidade = parse_num(_get_flex("Quantidade", "quantidade"))
    valor_unitario = parse_num(_get_flex("Valor Unitario", "Valor Unitário", "valorUnitario", "valor_unitario"))
    valor_total = parse_num(_get_flex("Valor Total", "valorTotal", "valor_total", "Total"))

    # Se o Excel não trouxer o total, calcula
    if valor_total <= 0 and quantidade > 0 and valor_unitario > 0:
        valor_total = quantidade * valor_unitario

    payload: Dict[str, Any] = {
        "cliente_id": cliente_id,
        "cpfCnpj": cpf_cnpj,
        "cep": cep,
        "endereco": endereco,
        "bairro": bairro,
        "municipio": municipio,
        "uf": uf,
        "inscricaoEstadual": inscricao_estadual,
        "descricao": descricao,
        "quantidade": quantidade,
        "valorUnitario": valor_unitario,
        "valorTotal": valor_total,
        "status": "PENDENTE",
    }
    return payload


def normalizar_colunas_excel(df: pd.DataFrame) -> pd.DataFrame:
    """Padroniza nomes de colunas do Excel, aceitando variações com/sem acento."""

    # Mapa: como pode vir -> como queremos
    desejadas = {
        "cliente": "Cliente",
        "cpf/cnpj": "CPF/CNPJ",
        "cep": "CEP",
        "endereco": "Endereço",
        "bairro": "Bairro",
        "municipio": "Município",
        "municipio ": "Município",
        "uf": "UF",
        "inscricao estadual": "Inscrição Estadual",
        "inscricao estadual ": "Inscrição Estadual",
        "descricao": "Descrição",
        "descrição": "Descrição",
        "quantidade": "Quantidade",
        "valor unitario": "Valor Unitário",
        "valor unitário": "Valor Unitário",
        "valor total": "Valor Total",
    }

    renomear = {}
    for col in df.columns:
        key = norm_col(col)
        if key in desejadas:
            renomear[col] = desejadas[key]

    df = df.rename(columns=renomear)
    return df


# Garante que o Excel possui as colunas obrigatórias.
# Se faltar alguma, já falha cedo com uma mensagem clara.

def validar_colunas(df: pd.DataFrame):
    colunas_necessarias = [
        "Cliente",
        "CPF/CNPJ",
        "CEP",
        "Endereço",
        "Bairro",
        "Município",
        "UF",
        "Inscrição Estadual",
        "Descrição",
        "Quantidade",
        "Valor Unitário",
        "Valor Total",
    ]

    faltando = [c for c in colunas_necessarias if c not in df.columns]
    if faltando:
        raise ValueError(
            "Seu Excel não tem as colunas esperadas.\n"
            f"Faltando: {faltando}\n"
            f"Colunas encontradas: {list(df.columns)}\n\n"
            "Dica: confira se os títulos do Excel estão iguais ao modelo do projeto."
        )


# ====== MAIN ======

# Ponto de entrada do worker.
# Lê o Excel, processa linha a linha, chama a API e atualiza checkpoint.

def main():
    log("Iniciando worker (Excel -> API)...")

    # 1) Login
    token = login()
    log("Login OK")

    # 2) Carregar Excel
    excel_path = caminho_arquivo(ARQUIVO_EXCEL)
    if not os.path.exists(excel_path):
        raise FileNotFoundError(f"Arquivo não encontrado: {excel_path}")

    df = pd.read_excel(excel_path)
    df = normalizar_colunas_excel(df)
    validar_colunas(df)

    log(f"Excel carregado. Linhas: {len(df)}")

    # 3) Checkpoint
    ck = carregar_checkpoint()
    inicio_humano = int(ck.get("linha", 2))
    if inicio_humano < 2:
        inicio_humano = 2

    inicio_idx = inicio_humano - 2  # humano 2 -> idx 0
    log(f"Checkpoint: começar na linha {inicio_humano}")

    # 4) Cache de clientes
    clientes = listar_clientes(token)
    mapa_doc = {normalizar_documento(c.get("documento")): c for c in clientes if c.get("documento")}
    mapa_nome = {limpar_texto(c.get("nome")).lower(): c for c in clientes if c.get("nome")}

    # 5) Processar
    for idx in range(inicio_idx, len(df)):
        linha_humana = idx + 2
        row = df.iloc[idx].to_dict()

        nome_cliente = limpar_texto(row.get("Cliente"))
        doc_cliente = normalizar_documento(row.get("CPF/CNPJ"))

        if not nome_cliente:
            log(f"Linha {linha_humana}: sem nome do cliente. Pulando...")
            salvar_checkpoint(linha_humana + 1)
            continue

        # 5.1) Garantir cliente
        cliente_obj = None
        if doc_cliente and doc_cliente in mapa_doc:
            cliente_obj = mapa_doc[doc_cliente]
        else:
            cliente_obj = mapa_nome.get(nome_cliente.lower())

        if not cliente_obj:
            log(f"Linha {linha_humana}: criando cliente: {nome_cliente} (doc={doc_cliente or 'sem'})")
            cliente_obj = criar_cliente(token, nome_cliente, documento=doc_cliente, email="")
            if doc_cliente:
                mapa_doc[doc_cliente] = cliente_obj
            mapa_nome[nome_cliente.lower()] = cliente_obj

        cliente_id = cliente_obj["id"]

        # 5.2) Criar nota
        nota_payload = montar_payload_nota(row, cliente_id)

        if not nota_payload["descricao"]:
            log(f"Linha {linha_humana}: sem descrição. Pulando...")
            salvar_checkpoint(linha_humana + 1)
            continue

        log(f"Linha {linha_humana}: criando nota para {nome_cliente} (clienteId={cliente_id})")
        nota = criar_nota(token, nota_payload)

        # 5.3) Emitir (opcional)
        if EMITIR_AUTOMATICO:
            try:
                log(f"Linha {linha_humana}: emitindo nota {nota.get('id')}")
                emitir_nota(token, nota.get("id"))
            except Exception as e:
                log(f"Linha {linha_humana}: ERRO ao emitir: {e}")

        salvar_checkpoint(linha_humana + 1)
        time.sleep(SLEEP_ENTRE_REQUISICOES)

    log("Finalizado! Todas as linhas foram processadas.")


if __name__ == "__main__":
    main()
