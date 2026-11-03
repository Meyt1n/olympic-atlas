param([int]$Port = 8000)
$ErrorActionPreference = 'Stop'
$projectRoot = $PSScriptRoot
Set-Location -LiteralPath $projectRoot
$pythonExe = Join-Path $projectRoot '.venv\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $pythonExe)) { throw '请先运行 setup.ps1 安装依赖。' }
$missingData = @('atlas.json','deep.json','atlas.duckdb','records.parquet') | Where-Object { -not (Test-Path -LiteralPath (Join-Path 'data\processed' $_)) }
if ($missingData) { & $pythonExe 'scripts\fetch_external.py'; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; & $pythonExe 'scripts\prepare_runtime.py'; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }
if (-not (Test-Path -LiteralPath 'frontend\dist\index.html')) { Push-Location -LiteralPath 'frontend'; try { & npm.cmd run build; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } } finally { Pop-Location } }
Write-Host "百年奥运已准备就绪： http://127.0.0.1:$Port"
& $pythonExe -m uvicorn backend.app:app --host 127.0.0.1 --port $Port
