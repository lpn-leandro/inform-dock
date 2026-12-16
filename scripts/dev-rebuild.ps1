param(
  [Parameter(Mandatory = $true)][string]$Root,
  [Parameter(Mandatory = $true)][int]$WaitProcessId,
  [Parameter(Mandatory = $true)][string]$Release
)

$ErrorActionPreference = "Continue"
$logDir = Join-Path $env:LOCALAPPDATA "com.panic.informdock\logs"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$log = Join-Path $logDir "dev-build.log"

function Write-Log([string]$Message) {
  "[$(Get-Date -Format o)] $Message" | Out-File -Append -Encoding utf8 $log
}

Write-Log "aguardando o app encerrar (pid $WaitProcessId)"
$deadline = (Get-Date).AddSeconds(20)
while ((Get-Process -Id $WaitProcessId -ErrorAction SilentlyContinue) -and (Get-Date) -lt $deadline) {
  Start-Sleep -Milliseconds 200
}
if (Get-Process -Id $WaitProcessId -ErrorAction SilentlyContinue) {
  Stop-Process -Id $WaitProcessId -Force -ErrorAction SilentlyContinue
}

$code = 1
Push-Location $Root
try {
  Write-Log "recompilando em $Root"
  & npm run tauri build *>> $log
  $code = $LASTEXITCODE
} finally {
  Pop-Location
}
Write-Log "build terminou com código $code"

if ($code -eq 0 -and (Test-Path $Release)) {
  Write-Log "abrindo $Release"
  Start-Process -FilePath $Release
  exit 0
}

Add-Type -AssemblyName System.Windows.Forms
[System.Windows.Forms.MessageBox]::Show(
  "Falha ao recompilar.`n`nLog: $log`n`nO modo de desenvolvimento será reaberto.",
  "InformDock"
) | Out-Null
Start-Process -FilePath "cmd.exe" -ArgumentList "/C", "npm run tauri dev" -WorkingDirectory $Root
exit 1
