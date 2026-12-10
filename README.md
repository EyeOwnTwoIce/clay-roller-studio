# Clay Roller Studio

Generador paramétrico de **rodillos y fundas para arcilla** que produce mallas **watertight (manifold)** listas para laminar e imprimir. Toma como base el rodillo modular v12 del proyecto `rodillo_A1` (Bambu Lab A1, 0,4 mm).

![Vista de escritorio](docs/app-desktop.png)

## Qué hace

- **Rodillo base paramétrico**: tambor, nervios de arrastre, bridas, conos y mangos.
- **Mangos simétricos por construcción**: el izquierdo va espejado y unido al tambor; el derecho es la pieza roscada. Ambos comparten perfil exterior, así que no pueden desincronizarse.
- **Rosca paramétrica con tolerancia**: paso, vueltas, radio de núcleo y cresta, ángulo de diente y **holgura aplicada a la vez al macho y a la hembra**.
- **Fundas exteriores personalizables** con 5 patrones: diamante, acanaladuras, chevron, puntos y anillos; repeticiones, filas, inclinación, tamaño, altura y desplazamiento.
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
| Tambor | Ø40 × 74,2 mm, 2 nervios de 3,4 × 3 mm |
| Funda | Ø47 / Ø41 × 76 mm, pared 3 mm, ranuras de 4,2 mm |
| Patrón | 12 por vuelta, 7 filas, 38°, pastilla 4 × 11 × 1,4 mm |
| Mangos | pomo Ø34 × 5, cuerpo Ø28 × 40, brida Ø52 × 4, cono 45° |
| Rosca | núcleo Ø17,2, cresta Ø19,6, paso 2,5, 6 vueltas, holgura 0,2 mm |
| Taladros | pasante Ø8,4; avellanado Ø17,8 × 20 |
| Conjunto | 206 mm de largo total |

La app calcula en vivo largo total, pared de funda, longitud de rosca y saliente del nervio, y avisa si la funda es demasiado fina o la ranura no cubre el nervio.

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
```

## Despliegue

### GitHub Pages (activo)

Cada push a `main` compila y publica con GitHub Actions:

**https://clay-roller.185.199.108.153.nip.io/**

> GitHub Pages está publicado con dominio personalizado porque el dominio `*.github.io` de esta cuenta (login con mayúsculas) responde 404 en minúsculas. El CNAME apunta a la IP de GitHub Pages vía nip.io.

El workflow `.github/workflows/deploy.yml` construye con `GITHUB_PAGES=1`, lo que fija `base` a `/clay-roller-studio/`. El manifest y el service worker usan rutas relativas, así que la PWA funciona igual en la raíz o en un subdirectorio.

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
- La malla por defecto ronda 115k triángulos (~1,1 MB en 3MF). El selector de calidad permite bajarla o subirla.
- No hay cuentas ni biblioteca de diseños en la nube: cada diseño vive en el navegador y se exporta como archivo.

## Créditos

Diseño original del rodillo: proyecto `rodillo_A1` v12 (base12 / sleeve10 / handle11). Esta app lo convierte en un generador paramétrico reproducible.
