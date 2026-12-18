# Antenero: simulador y calculadora de antenas

**Desarrolla:** Pablo Martínez. **Ícono:** Yagi blanca sobre verde (`maqueta/antenero.svg`).

**Destino:** uso propio y de colegas radioaficionados, gratis. No se vende.

## Qué entra (primera versión)
1. Diseño guiado: banda, tipo, conductor y altura -> medidas, materiales, dibujo acotado y simulación.
2. Dibujo libre de alambres en 3D, simulado con NEC2.
3. Resultados: ROE, impedancia, carta de Smith, diagramas de radiación, ganancia.
4. Ajuste: cargar .s1p del NanoVNA y decir cuánto cortar o alargar.
5. Calculadoras: dipolo, vertical, bobina de carga, transformador de 1/4 de onda, pérdida en coaxial.

## Qué no entra
Optimizador automático, parches/bocinas (NEC2 no los modela), versión para celular.

## Supuestos (a confirmar)
- Windows y Linux; un solo código.
- Python + pantalla en HTML dentro de ventana propia (igual a la maqueta; sirve para el 3D).
- Motor: nec2c original de Neoklis Kyriazis (dominio público), como programa aparte. No usar variantes GPL.
- Sin internet; unidades métricas.

## Agregado 17/12/2026: catálogo y guía de armado
- Catálogo: dipolo, vertical, ground plane, Yagi, loop, flowerpot (2 m y bibanda), J-pole (cobre 2 m y bibanda en cinta).
- Guía paso a paso con dibujos propios, materiales y ajuste; imprimible.
- Fuentes (acreditar en la app; no copiar textos ni imágenes):
  - Flowerpot: John Bishop VK2ZOI, https://vk2zoi.com/articles/half-wave-flower-pot/ y /dual-band-half-wave-flower-pot/ (instrucciones ampliadas WO7T).
  - J-pole bibanda DBJ-1: Ed Fong WB6IQN, QST marzo 2007 (© ARRL), https://www.k6lcs.com/k6lcs/Docs_files/DBJ-2%20Roll%20up.pdf
  - J-pole cobre: SQ5CBA, https://sq5cba.pl/en/j-pole-antenna-2m-70cm.html
  - Ground plane: https://www.qsl.net/k5hep/gpant.html
- NEC2 no modela bien la bobina, la manga ni el dieléctrico: en flowerpot y J-pole de cinta la simulación se marca como aproximada.

## Agregado 17/12/2026: 3D en toda simulación
Toda simulación (catálogo, antena modificada, diseño guiado y dibujo libre) tiene vista 3D del lóbulo: girar, acercar, elegir banda, superponer el original, escala de colores con dBi. Se recalcula al cambiar medidas.
