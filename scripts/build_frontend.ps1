param([switch]$Install)
$ErrorActionPreference = 'Stop'
$frontendPath = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../frontend')).ProviderPath

function Get-TextHash([string]$Text) {
    $stream = [IO.MemoryStream]::new([Text.Encoding]::UTF8.GetBytes($Text))
    try { (Get-FileHash -Algorithm SHA256 -InputStream $stream).Hash }
    finally { $stream.Dispose() }
}

$lockName = 'OlympicAtlasFrontend-' + (Get-TextHash $frontendPath.ToUpperInvariant())
$buildLock = [Threading.Mutex]::new($false, $lockName)
try {
    try { [void]$buildLock.WaitOne() }
    catch [Threading.AbandonedMutexException] { }
    Push-Location -LiteralPath $frontendPath
    try {
        $packageFiles = Get-FileHash -Algorithm SHA256 -LiteralPath 'package.json','package-lock.json'
        $dependencyHash = Get-TextHash ($packageFiles.Hash -join "`n")
        $dependencyStamp = 'node_modules/.atlas-dependencies.sha256'
        if ($Install -or
            ($false -in (Test-Path -LiteralPath $dependencyStamp,'node_modules/.bin/vite.cmd','node_modules/.bin/vue-tsc.cmd' -PathType Leaf)) -or
            ((Get-Content -LiteralPath $dependencyStamp -Raw).Trim() -ne $dependencyHash)) {
            & npm.cmd ci --no-audit --no-fund
            if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
            Set-Content -LiteralPath $dependencyStamp -Value $dependencyHash -Encoding ascii
        }

        $inputs = @(Get-ChildItem -LiteralPath . -Force -File)
        $inputs += Get-ChildItem -LiteralPath 'src','public' -Force -File -Recurse
        [string[]]$paths = $inputs.FullName
        [Array]::Sort($paths, [StringComparer]::Ordinal)
        $fingerprint = foreach ($path in $paths) {
            $relativePath = $path.Substring($frontendPath.Length + 1)
            $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $path).Hash
            "$relativePath $hash"
        }
        $buildHash = Get-TextHash ($fingerprint -join "`n")
        $buildStamp = 'dist/.atlas-inputs.sha256'
        if ($Install -or
            (-not (Test-Path -LiteralPath 'dist/index.html' -PathType Leaf)) -or
            (-not (Test-Path -LiteralPath $buildStamp -PathType Leaf)) -or
            ((Get-Content -LiteralPath $buildStamp -Raw).Trim() -ne $buildHash)) {
            if (Test-Path -LiteralPath $buildStamp) { Remove-Item -LiteralPath $buildStamp }
            & npm.cmd run build
            if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
            Set-Content -LiteralPath $buildStamp -Value $buildHash -Encoding ascii
        }
    }
    finally {
        Pop-Location
        $buildLock.ReleaseMutex()
    }
}
finally {
    $buildLock.Dispose()
}
exit 0
