param([string]$DotnetPath = 'dotnet')
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$sourcePath = Join-Path (Get-Location) '.runtime/DCAP.Web-v0.0.9'
$commit = '341ddd7a9b171c89b0411ce63199cb0b41623379'
if (!(Test-Path $sourcePath)) {
  git clone --branch v0.0.9 --depth 1 https://github.com/compellio/DCAP.Web.git $sourcePath
  if ($LASTEXITCODE -ne 0) { throw 'Compellio source download failed.' }
}
$actual = git -C $sourcePath rev-parse HEAD
if ($actual -ne $commit) { throw 'Registry source does not match the verified v0.0.9 release. Inspect it before building.' }
if (git -C $sourcePath status --porcelain) { throw 'Registry source contains local changes. Inspect them before building.' }
& $DotnetPath build (Join-Path $sourcePath 'Compellio.DCAP.Web.csproj') -o .runtime/registry-bin-v0.0.9 --nologo -v quiet
if ($LASTEXITCODE -ne 0) { throw 'Registry build failed.' }
Write-Output 'Official Registry v0.0.9 is ready. Run scripts/start-registry.ps1.'
