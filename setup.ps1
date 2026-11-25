param([string]$Python = 'python')
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if (-not (Test-Path -LiteralPath '.venv\Scripts\python.exe')) { & $Python -m venv .venv; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }
& '.\.venv\Scripts\python.exe' -m pip install -r requirements.lock.txt
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
& '.\scripts\build_frontend.ps1' -Install
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
& '.\.venv\Scripts\python.exe' 'scripts\prepare_runtime.py'
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Write-Host '安装完成。运行 .\start.ps1 启动。'
