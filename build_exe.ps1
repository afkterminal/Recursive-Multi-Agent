param(
    [string]$Python = 'python'
)

$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    & $Python -m venv .venv-build
    if ($LASTEXITCODE -ne 0) { throw 'Could not create build environment. Use standard Windows Python 3.12 or later.' }
    $buildPython = Join-Path $PSScriptRoot '.venv-build\Scripts\python.exe'
    & $buildPython -m pip install 'PyInstaller==6.11.1'
    if ($LASTEXITCODE -ne 0) { throw 'Could not install PyInstaller.' }
    & $buildPython -m PyInstaller --noconfirm RecursiveAgents.spec
    if ($LASTEXITCODE -ne 0) { throw 'Executable build failed.' }
    Write-Host "Created $PSScriptRoot\dist\RecursiveAgents.exe"
}
finally {
    Pop-Location
}
