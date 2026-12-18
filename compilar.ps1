# Compila Antenero para Windows: motor, pruebas, programa, autoprueba y recien ahi el instalador en dist\.
# Necesita Python 3.12 con pyinstaller y ziglang, e Inno Setup 6.
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
function Revisar($que) { if ($LASTEXITCODE -ne 0) { Write-Host "ERROR: $que" -ForegroundColor Red; exit 1 } }
$version = (Select-String -Path "version.py" -Pattern '^VERSION = "(\d+\.\d+\.\d+)"').Matches[0].Groups[1].Value
New-Item -ItemType Directory -Force bin, dist | Out-Null
$fuentes = (Get-ChildItem nec2c\*.c).FullName
python -m ziglang cc -target x86_64-windows-gnu -O2 -w -s -Inec2c/win '-DPACKAGE_STRING=\"nec2c 1.3.1\"' '-DVERSION=\"1.3.1\"' -o bin/nec2c.exe $fuentes -lm
Revisar "no compilo el motor NEC2"
python -m unittest -q; Revisar "fallaron las pruebas"
$trabajo = Join-Path $env:TEMP "build_antenero"
python -m PyInstaller --noconfirm --log-level WARN --windowed --name Antenero --icon "$PSScriptRoot\icono.ico" --distpath "$trabajo\dist" --workpath "$trabajo\work" --specpath $trabajo `
  --add-data "$PSScriptRoot\web;web" --add-binary "$PSScriptRoot\bin\nec2c.exe;bin" --add-data "$PSScriptRoot\nec2c\LICENCIA.txt;." app.py
Revisar "fallo PyInstaller"
$env:ANTENERO_DATOS = Join-Path $trabajo "datos"
$p = Start-Process -FilePath "$trabajo\dist\Antenero\Antenero.exe" -ArgumentList "--autoprueba" -Wait -PassThru
$env:ANTENERO_DATOS = $null
$resultado = Get-Content (Join-Path $env:TEMP "antenero_autoprueba.txt") -Raw
Write-Host "Autoprueba: $resultado"
if ($p.ExitCode -ne 0) { exit 1 }
$iscc = "C:\Program Files (x86)\Inno Setup 6\ISCC.exe"
& $iscc "/DVersion=$version" "/DOrigen=$trabajo\dist\Antenero" "/DSalida=$PSScriptRoot\dist" instalador.iss
Revisar "fallo Inno Setup"
