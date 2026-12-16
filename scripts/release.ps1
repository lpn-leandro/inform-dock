param(
  [string]$Key = (Join-Path $env:USERPROFILE ".tauri\informdock.key")
)

$ErrorActionPreference = "Stop"
if (-not (Test-Path $Key)) {
  throw "Chave de assinatura não encontrada em $Key. Gere com: npm run tauri signer generate -- -w `"$Key`""
}

$env:TAURI_SIGNING_PRIVATE_KEY = (Get-Content -Raw $Key).Trim()
$env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = ""

$root = Split-Path $PSScriptRoot -Parent
Push-Location $root
try {
  npm run tauri build -- --config src-tauri/tauri.updater.conf.json
  exit $LASTEXITCODE
} finally {
  Pop-Location
}
