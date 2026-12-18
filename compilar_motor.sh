#!/usr/bin/env bash
# Compila el motor NEC2 (bin/nec2c) para Linux.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"
mkdir -p bin
gcc -O2 -w -DPACKAGE_STRING='"nec2c 1.3.1"' -DVERSION='"1.3.1"' -o bin/nec2c nec2c/*.c -lm
echo "Listo: bin/nec2c"
if [ -x .venv/bin/python ] && .venv/bin/python -c 'import ziglang' 2>/dev/null; then
  .venv/bin/python -m ziglang cc -target x86_64-windows-gnu -O2 -w -s -Inec2c/win -DPACKAGE_STRING='"nec2c 1.3.1"' -DVERSION='"1.3.1"' -o bin/nec2c.exe nec2c/*.c -lm
  echo "Listo: bin/nec2c.exe (Windows)"
fi
