# Build script - genere cesoc-server.exe et cesoc-client.exe
# Lancer depuis le dossier cesoc_app : .\build.ps1

Set-Location $PSScriptRoot

Write-Host "==> Activation du venv..."
.\.venv\Scripts\Activate.ps1

Write-Host "==> Installation de PyInstaller..."
pip install pyinstaller --quiet

Write-Host "==> Build du serveur..."
pyinstaller cesoc-server.spec --clean --noconfirm

Write-Host "==> Build du client..."
pyinstaller cesoc-client.spec --clean --noconfirm

Write-Host ""
Write-Host "Build termine. Executables disponibles dans :"
Write-Host "  dist\cesoc-server\cesoc-server.exe"
Write-Host "  dist\cesoc-client\cesoc-client.exe"
