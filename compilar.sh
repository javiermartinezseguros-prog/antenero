#!/usr/bin/env bash
# Compila Antenero para Linux: pruebas, programa, autoprueba y recién ahí el .deb en dist/.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"
PY="${PY:-.venv/bin/python}"
VERSION="$(sed -n 's/^VERSION = "\([0-9.]*\)".*/\1/p' version.py)"
TRABAJO="$(mktemp -d)"
trap 'rm -rf "$TRABAJO"' EXIT
./compilar_motor.sh
"$PY" -m unittest -q
"$PY" -m PyInstaller --noconfirm --log-level WARN --name Antenero --distpath "$TRABAJO/dist" --workpath "$TRABAJO/work" --specpath "$TRABAJO" \
  --add-data "$PWD/web:web" --add-binary "$PWD/bin/nec2c:bin" --add-data "$PWD/nec2c/LICENCIA.txt:." app.py
TMPDIR="$TRABAJO" ANTENERO_DATOS="$TRABAJO/datos" "$TRABAJO/dist/Antenero/Antenero" --autoprueba || { cat "$TRABAJO/antenero_autoprueba.txt" >&2; exit 1; }
RAIZ="$TRABAJO/deb"
mkdir -p "$RAIZ/DEBIAN" "$RAIZ/opt" "$RAIZ/usr/share/applications" "$RAIZ/usr/share/pixmaps"
cp -a "$TRABAJO/dist/Antenero" "$RAIZ/opt/antenero"
cp web/icono.svg "$RAIZ/usr/share/pixmaps/antenero.svg"
cat > "$RAIZ/usr/share/applications/antenero.desktop" <<FIN
[Desktop Entry]
Type=Application
Name=Antenero
Comment=Simulador y calculadora de antenas
Exec=/opt/antenero/Antenero
Icon=antenero
Terminal=false
Categories=HamRadio;Science;
StartupWMClass=Antenero
FIN
cat > "$RAIZ/DEBIAN/control" <<FIN
Package: antenero
Version: $VERSION
Architecture: amd64
Maintainer: Pablo Martinez <noreply@antenero.invalid>
Depends: libc6, ca-certificates
Section: hamradio
Priority: optional
Description: Simulador y calculadora de antenas para radioaficionados
 Desinstalarlo no borra tus antenas (~/.local/share/Antenero).
FIN
chmod -R u=rwX,go=rX "$RAIZ"
mkdir -p dist
dpkg-deb --root-owner-group --build "$RAIZ" "dist/antenero_${VERSION}_amd64.deb" >/dev/null
echo "Listo: dist/antenero_${VERSION}_amd64.deb"
