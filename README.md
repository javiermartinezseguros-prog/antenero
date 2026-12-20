# Antenero

Simulador y calculadora de antenas para radioaficionados, con laboratorio de circuitos y placas y cuaderno de estación. Windows y Linux. Gratis.
Desarrolla: Pablo Martínez (LU2EPF). Creado con la ayuda de Claude (Anthropic).

## Versión beta
El Laboratorio, el banco de pruebas y la caja de ensamblado están en prueba: las simulaciones son aproximadas. Comprobá todo midiendo antes de fabricar o transmitir.

## Usar desde el código
    ./compilar_motor.sh      # compila el motor NEC2 (una vez)
    python3 app.py           # abre la app en una ventana de Chrome o Edge

## Internet
Solo «En mi ubicación» usa internet: baja mapas (EOX Sentinel-2 cloudless, CC BY-NC-SA 4.0, uso no comercial; OpenStreetMap) y alturas (Terrain Tiles) de la zona elegida.

## Probar
    python3 -m unittest -q
    .venv/bin/python -m tests.probar_pantalla    # maneja la app en Chrome (necesita playwright)
    .venv/bin/python -m tests.probar_lab         # Laboratorio, Cuaderno, fichas y NanoVNA

## Instaladores
`./compilar.sh` arma el `.deb` y `compilar.ps1` el `.exe`. Al subir una etiqueta `vX.Y.Z`, GitHub arma los dos y los publica en «Releases».
