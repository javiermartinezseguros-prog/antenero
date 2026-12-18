"""Compila bin/nec2c.exe con zig (Python pasa bien las comillas que PowerShell rompe)."""
import glob
import pathlib
import subprocess
import sys

pathlib.Path("bin").mkdir(exist_ok=True)
subprocess.run([sys.executable, "-m", "ziglang", "cc", "-target", "x86_64-windows-gnu", "-O2", "-w", "-s", "-Inec2c/win",
                '-DPACKAGE_STRING="nec2c 1.3.1"', '-DVERSION="1.3.1"', "-o", "bin/nec2c.exe", *glob.glob("nec2c/*.c"), "-lm"], check=True)
