# Clay Roller Studio

Generador paramétrico de **rodillos y fundas para arcilla** que produce mallas **watertight (manifold)** listas para laminar e imprimir. Toma como base el rodillo modular v12 del proyecto `rodillo_A1` (Bambu Lab A1, 0,4 mm).

![Vista de escritorio](docs/app-desktop.png)

## Qué hace

- **Rodillo base paramétrico**: tambor, nervios de arrastre, bridas, conos y mangos.
- **Mangos simétricos por construcción**: el izquierdo va espejado y unido al tambor; el derecho es la pieza roscada. Ambos comparten perfil exterior, así que no pueden desincronizarse.
- **Rosca paramétrica con tolerancia**: radio, paso, vueltas y **holgura aplicada a la vez al macho y a la hembra**. El núcleo y el ángulo de diente se derivan.
- **Bordes suaves**: un solo parámetro de redondeo curva cantos de funda, brida, cono, pomo y labio del taladro. A 0 quedan aristas vivas.
- **Sin rajas**: las ranuras de arrastre son ciegas (1,5 mm) y nunca atraviesan la pared de la funda; el orificio del mango es un cilindro recto con la rosca mecanizada dentro.
- **Fundas exteriores personalizables** con 5 patrones: diamante, acanaladuras, chevron, puntos y anillos. El tamaño de pastilla se deriva de las repeticiones y la altura; solo eliges textura, repeticiones, filas, inclinación y relieve.
- **Salida lista para imprimir**: piezas orientadas sobre cama de 256 × 256 mm y exportación **3MF de placa** (tres objetos) o **STL por pieza**.
- **Garantía de malla**: el motor es [Manifold](https://github.com/elalish/manifold), que solo devuelve sólidos 2-manifold. La app verifica además que cada arista pertenezca exactamente a dos triángulos y muestra el resultado en vivo.
- **PWA mobile-first**: SPA instalable, con service worker para abrir sin conexión una vez cargada. El cálculo 3D corre en un Web Worker para no bloquear la interfaz.

![Vista móvil](docs/app-mobile.png)

## Arquitectura

```
React 19 + Vite 8 (SPA)
├─ src/lib/geometry.ts   geometría paramétrica sobre manifold-3d (WASM)
├─ src/worker.ts         build en Web Worker; devuelve buffers transferibles
├─ src/components/Viewer three.js + OrbitControls (preview)
├─ src/lib/exporters.ts  STL binario + 3MF (fflate)
└─ public/               manifest, service worker, iconos
```

No hay backend: los parámetros se guardan en `localStorage` y la geometría se genera en el dispositivo. Eso hace la app privada, rápida y utilizable offline. El hosting previsto es AWS Amplify (config ya incluida en `amplify.jsonc`).

### Cómo se garantiza "manifold"

1. Todas las operaciones (unión, corte, intersección, extrusión con torsión) pasan por Manifold.
2. La rosca se genera con **una única extrusión torsionada** por vuelta completa: un perfil radial con diente trapezoidal girado 360° por paso. No hay uniones internas ni costuras.
3. Las pastillas del patrón se recortan contra una cáscara cilíndrica antes de unirlas, evitando caras tangentes.
4. Tras generar cada pieza se cuentan las aristas de borde; el badge **Watertight · manifold** solo aparece si el recuento es 0.

## Modelo de parámetros

Valores por defecto = v12:

| Grupo | Valores |
|---|---|
| Tambor | Ø40 × 74,2 mm, 2 nervios de 3,2 mm |
| Funda | Ø47 / Ø41 × 76 mm, pared 3 mm, ranuras ciegas de 1,5 mm |
| Textura | 12 por vuelta, 7 filas, 38°, relieve 1,4 mm |
| Mangos | cuerpo Ø28 × 40, brida Ø52 × 4, pomo Ø34, cono 45° |
| Rosca | radio 9,8, paso 2,5, 6 vueltas, holgura 0,2 mm |
| Acabado | redondeo 1,5 mm, 128 segmentos |
| Conjunto | 206 mm de largo total |

Solo se exponen las medidas que cambian el resultado: tambor, mango, funda, textura, rosca y acabado. Brida, cono, pomo, nervios, ranuras, taladros y calidad de rosca se derivan con valores seguros. La app calcula en vivo largo total, pared de funda, longitud de rosca y redondeo, y avisa si la pared es demasiado fina o la brida no sobresale.

## Desarrollo

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # tsc + vite build
npm run preview
```

Pruebas de geometría (Node 24+ con type stripping):

```bash
node scripts/test-geometry.ts
node scripts/test-matrix.ts   # todos los patrones × holguras, comprueba 0 aristas abiertas
node scripts/test-export.ts   # valida 3MF y STL
node scripts/test-sweep.ts    # extremos de redondeo, pared y presets
node scripts/render-preview.ts /tmp/vista   # render offline sin WebGL (4 vistas PNG)
```

## Despliegue

### GitHub Pages (activo)

Cada push a `main` compila y publica con GitHub Actions:

**https://clay-roller.185.199.108.153.nip.io/**

> GitHub Pages está publicado con dominio personalizado porque el dominio `*.github.io` de esta cuenta (login con mayúsculas) responde 404 en minúsculas. El CNAME apunta a la IP de GitHub Pages vía nip.io.

El workflow `.github/workflows/deploy.yml` compila, añade el `CNAME` y publica `dist` en la rama `gh-pages`. El manifest y el service worker usan rutas relativas, así que la PWA funciona igual en la raíz o en un subdirectorio.

### AWS Amplify (alternativa)

`amplify.jsonc` ya está configurado (frontend-only, salida `dist`). Requiere una cuenta AWS activada con método de pago:

```bash
aws login
aws amplifygen3 deploy                 # preview
aws amplifygen3 deploy --env production
```

## Límites y siguientes pasos

- La rosca es una aproximación paramétrica de perfil trapezoidal; conviene validar el par de apriete con una impresión de prueba antes de producción.
- El patrón actual trabaja por pastillas/relieves; se pueden añadir texturas procedurales (ruido, ondas, imágenes) sobre la misma cáscara.
- La malla por defecto ronda 143k triángulos (~1,4 MB en 3MF). El selector de calidad permite bajarla o subirla.
- No hay cuentas ni biblioteca de diseños en la nube: cada diseño vive en el navegador y se exporta como archivo.

## Créditos

Diseño original del rodillo: proyecto `rodillo_A1` v12 (base12 / sleeve10 / handle11). Esta app lo convierte en un generador paramétrico reproducible.
