param([string]$DotnetPath = '')
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$dotnet = if ($DotnetPath) { $DotnetPath } elseif (Get-Command dotnet -ErrorAction SilentlyContinue) { 'dotnet' } else { 'D:\VeriDegreeRuntime\dotnet\dotnet.exe' }
if ($dotnet -ne 'dotnet' -and !(Test-Path $dotnet)) { throw 'Install .NET 8 or add its executable to PATH.' }
if (!(Test-Path '.runtime/registry-bin-v0.0.9/Compellio.DCAP.Web.dll')) { throw 'Run scripts/setup-registry.ps1 first to build the official Registry.' }
New-Item -ItemType Directory -Force .runtime/registry-data | Out-Null
$env:DCAP__StoragePath = (Resolve-Path .runtime/registry-data).Path + '\'
$env:DCAP__BlockchainUrl = 'http://127.0.0.1:8545'
$env:DCAP__BlockchainId = '31337'
# Public development wallet. Only use with the local development chain.
$env:DCAP__PrivateKey = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80'
$env:DCAP__UriPrefix = 'http://localhost:6060/api/v1/TAR/'
$env:ASPNETCORE_ENVIRONMENT = 'Development'
$env:ASPNETCORE_URLS = 'http://127.0.0.1:6060'
& $dotnet .runtime/registry-bin-v0.0.9/Compellio.DCAP.Web.dll
if ($LASTEXITCODE -ne 0) { throw 'The Registry stopped with an error. Check its output above.' }
