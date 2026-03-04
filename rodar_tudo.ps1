\
# rodar_tudo.ps1
# Execute este script no PowerShell, dentro da pasta do projeto (onde está o package.json).
# Ele instala dependências e inicia backend + frontend + worker automaticamente.

# Para permitir scripts no Windows (se der erro de permissão):
# Set-ExecutionPolicy -Scope CurrentUser RemoteSigned

Write-Host "== Emissão de Notas Fiscais: instalando e rodando ==" -ForegroundColor Cyan

# Garante que estamos na pasta do script
Set-Location -Path $PSScriptRoot

# Instala tudo (Node + Python)
npm run install:all

# Inicia tudo (usa concurrently conforme package.json)
npm run dev
