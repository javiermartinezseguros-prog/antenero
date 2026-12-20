# Cambios

Pendiente: en la caja, poder cablear cada componente por separado (hoy se cablea a la placa entera).

## 0.5.0 beta (20/12/2026)
- Ensamblar en la caja: placas propias, palanca, pulsador, perilla, conectores, parlante, pantalla, medidor y batería en una caja 3D, con cables.
- Perforaciones (incluidas las de los tornillos) simuladas paso a paso, plantillas 1:1 por cara y revisión de choques y bordes.

## 0.4.0 (20/12/2026)
- Instrumentos en una ventana que se mueve a donde se quiera y se abre en Mi circuito, la placa, el 3D y el banco: multímetro, osciloscopio, frecuencia, ficha del componente y ROE. Miden el componente que se toque o entre dos puntos.
- Se puede cambiar la frecuencia del equipo (en un oscilador se corrige la bobina sola).
- Armar el equipo sin salir del banco, y empezar uno nuevo desde cero.

## 0.3.0 (20/12/2026)
- Banco de pruebas en 3D (Laboratorio → Mi equipo): la placa con fuente, voltímetro, frecuencímetro, osciloscopio, arranque y medidor de ROE y potencia, con antena a elección.
- Simulación en el tiempo con transistores NPN, MOSFET, zener y cristal: los osciladores oscilan.
- Circuito listo «Oscilador 7 MHz».
- El orden de las patas de cada transistor se respeta en la placa.

## 0.2.0 (19/12/2026)
- Laboratorio: circuitos listos y «Mi circuito» (cajón de componentes, crear componentes propios, prueba con curva), placa con diseño automático o a mano, placa en 3D con bandeja para arrastrar cada pieza a su lugar, armado paso a paso y archivos para fabricar (Gerber, perforaciones y KiCad).
- Laboratorio: bobinas y toroides, osciloscopio, analizador de filtros, medidor de potencia, mi equipo (transmitir y recibir), inventario de componentes y «qué puedo armar».
- Cuaderno de estación con importación y exportación ADIF.
- Fichas de antenas (en Antenas) y «Medir y ajustar» con el archivo .s1p del NanoVNA (en Armar).
- La solapa «Simular y modificar» ahora se llama «Simular».

## 0.1.1 (17/12/2026)
- Señal distintiva LU2EPF junto al nombre en «Acerca de» y en las hojas impresas.

## 0.1.0 (17/12/2026)
- Catálogo de 31 antenas con filtros y buscador.
- Simular y modificar con NEC2 las 31 antenas del catálogo (70 variantes entre bandas y cantidad de elementos). Cada una dice si sus medidas son del autor o calculadas, y no muestra ROE donde el modelo no la puede calcular.
- Radiación en 3D, cortes, curva de ROE y comparación con el diseño original.
- En mi ubicación: mapa satelital o de calles para marcar el lugar, cobertura estimada sobre el relieve real, terreno en 3D con el lóbulo de la antena, perfil y alcance por rumbo (VHF y UHF).
- Calculadora: medidas de la antena para el rango de frecuencias que se pida (22 tipos), con ROE en el rango, ajustadas con NEC2; se pueden ver en 3D, modificar y guardar.
- Mis antenas (guardar, abrir, quitar), ajustes (tema, letra, puntos del barrido) y ayuda.
- Motor nec2c 1.3.1 compilado para Linux y Windows.

- Armar: paso a paso con un dibujo en cada paso, hecho con las medidas de la antena elegida; pasos marcados y notas.
- Imprimir (o guardar como PDF) la simulación en 3D, las medidas, las piezas y el paso a paso, o la cobertura en mi ubicación.
- Dibujo libre: alambres a mano en 3D o en planta, frente y perfil; alimentación, bobinas, suelo; simulación, guardado y traer una antena del catálogo para experimentar.

Pendiente en ese momento: fichas, calculadoras de bobinas, coaxial y adaptadores, medición con NanoVNA, diseño guiado.
