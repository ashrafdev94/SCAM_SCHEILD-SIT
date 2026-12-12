$ErrorActionPreference = "Stop"
$src = "C:\Users\ashra\.config\freebuff-desktop\local-projects\32d1f367-ba3b-4f2e-8127-43da5869ee30"
$stage = Join-Path $env:TEMP "scamshield-export"
$dest = Join-Path $stage "ScamShield-AI"
$zip = Join-Path $src "ScamShield-AI.zip"

if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item -ItemType Directory -Path $dest | Out-Null

robocopy $src $dest /E /XD node_modules .next .venv __pycache__ .pytest_cache .freebuff out /XF *.log *.db *.db-shm *.db-wal ScamShield-AI.zip /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy failed with $LASTEXITCODE" }

if (Test-Path $zip) { Remove-Item $zip -Force }
Compress-Archive -Path $dest -DestinationPath $zip -CompressionLevel Optimal
$size = (Get-Item $zip).Length
Write-Output "ZIP_BYTES=$size"
Remove-Item $stage -Recurse -Force
