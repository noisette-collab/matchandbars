# CLAUDE.md — Match & Bars

Directorio de bares deportivos y peñas (www.matchandbars.com). Web estática desplegada en **Vercel** desde **GitHub** (rama `main`). Cada push a `main` publica en producción.

## Reglas estrictas

### 1. Stack: HTML5 + CSS3 + JavaScript vanilla
- Sin frameworks (React, Vue, Tailwind, etc.), sin bundlers, sin build step.
- **No instalar paquetes npm** ni crear `package.json`, `node_modules` o lockfiles.
- Las librerías externas ya existentes se cargan por CDN con versión fija (Leaflet `1.9.4` desde unpkg, Google Fonts). No añadir nuevas sin pedirlo.
- `vercel.json` contiene `cleanUrls: true` y redirecciones permanentes: `/sportcafes-amsterdam` → `/amsterdam` (la guía se fusionó en la página de ciudad), `/mancity` → `/manchester-city` (página del club) y las plantillas antiguas `*base` / `*patron` → su página real (para que Google no las vea como duplicados). Las URLs públicas no llevan `.html` (p. ej. `/barcelona`), pero los enlaces internos existentes usan `barcelona.html` y ambos funcionan.
- `api/fixtures.js` es una función serverless de Vercel (sin dependencias, usa `fetch` nativo). `api 2/` es una copia antigua: no editarla ni usarla como referencia salvo que se pida.

### 2. Ediciones quirúrgicas
- Cambiar solo las líneas necesarias con ediciones exactas (Edit), nunca reescribir un archivo entero para un cambio pequeño.
- **Nunca truncar archivos** ni dejar marcadores como `// resto del código`, `<!-- ... -->`, `/* sin cambios */` o similares. Todo archivo tocado debe quedar completo y funcional.
- Las páginas de equipo comparten el mismo patrón: cabecera, intro propia y `<section id="mab-places" data-team="…">` que `places.js` rellena desde `data/bars.json` (más `window.mabExtraClubs` para clubes aún no incluidos en los datos).
- Respetar el estilo existente (indentación de 2 espacios, comillas, estilos inline donde ya los hay).

### 3. Rutas y enlaces
- Recursos propios con rutas relativas o absolutas al sitio: `logo.jpg`, `/logo.jpg`, `styles.css`, `data/bars.json`, `images/…`.
- Recursos externos siempre `https://`. **Nunca `http://`** (contenido mixto). Si un sitio externo no admite `https://`, quitar el enlace en lugar de usar `http://`.
- Las rutas `fetch()` son relativas a la raíz (`data/bars.json`, `penyas.json`, `data/fixtures.json`).

### 4. Lógica de colores del mapa (NO modificar)
Leyenda en `index.html` (`#map-legend`) y lógica en `app.js` + script inline de `index.html`:
- **Azul** (`#3388ff`, marcador por defecto de Leaflet): ningún partido seleccionado.
- **Gris** (`grayIcon`): partido seleccionado en `#match-select`, el local no está confirmado.
- **Verde** (`greenIcon`, `#2ecc40`): local confirmado → `venueData.isPena && teams.includes(venueData.team)`.
  - O bien el propio bar lo ha confirmado desde `for-bars.html` → `window.mabBarConfirmed(venueData.id, window.currentMatchKey)` (Supabase `match_confirmations`, solo fichas aprobadas en `bar_profiles`; clave `fecha|local|visitante`). Esquema en `supabase/bar-owners.sql`.
  - O bien el bar lo ha anunciado públicamente (flyer, Instagram) → campo `"confirmedMatches": ["fecha|local|visitante"]` en `data/bars.json`; `app.js` crea `window.mabStaticConfirmed` y `community.js › mabBarConfirmed()` lo consulta.

Piezas implicadas que deben seguir funcionando juntas:
- `app.js › syncMap()` crea los marcadores con `options.venueData` (`isPena`, `team`, `name`, `community`).
- `app.js › render()` ordena primero los confirmados y añade el ✓ verde usando `window.currentMatchTeams`.
- `index.html › recolorMarkersByTeams()`, `normalizeTeamName()`, `greenIcon`, `grayIcon`.
- Los nombres de `team` en `data/bars.json` deben coincidir con los valores normalizados de `normalizeTeamName()` (p. ej. `"Atlético Madrid"`, `"Barcelona"`).

- `resetMarkersToDefault()` vuelve a azul (`new L.Icon.Default()`) al deseleccionar el partido.
- `syncMap()` vuelve a aplicar `recolorMarkersByTeams()` tras recrear marcadores, para que filtrar/buscar con un partido seleccionado no pierda los colores.

No cambiar colores, iconos, condiciones ni la leyenda salvo petición explícita.

Otros usos de los mismos colores: `index.html` preselecciona el partido si la URL lleva `?match=fecha|local|visitante` (enlaces "Where to watch" de `places.js`, con `city=` en páginas de ciudad y equipo-en-ciudad). En `places.js › drawMap()` las páginas `{equipo}-in-{ciudad}` pintan en verde las peñas del equipo y los bares que han anunciado (`confirmedMatches`) alguno de sus próximos partidos, y en gris el resto de bares de la ciudad; las páginas de equipo usan el azul por defecto y, al acercar el mapa a una ciudad (zoom ≥ 10, `places.js › cityView()`), pasan a esos mismos colores: peñas y bares que anuncian un partido del equipo en verde, el resto de bares en gris. En las páginas de partido grande (`{local}-vs-{visitante}-in-{ciudad}`, `places.js › renderMatch()`) van en verde los bares que han anunciado el partido y las peñas de ambos equipos, y en gris el resto.

### 5. Cabecera, navegación y pie consistentes
Al modificar `<header class="top">`, `<nav>` o `<footer>`, aplicar el mismo cambio en **todos** los `.html` activos:
- **Home y partidos:** `index.html`, `fixtures.html`
- **Ciudades:** `barcelona`, `london`, `new-york`, `paris`, `madrid`, `dublin`, `berlin`, `rome`, `amsterdam`, `munich`, `lisbon`, `liverpool-city`, `manchester`
- **Equipos:** `barca`, `realmadrid`, `boca`, `river`, `liverpool`, `manutd`, `bayern`, `arsenal`, `manchester-city`

Manchester: la ciudad es `/manchester` (`manchester.html`) y el club Manchester City es `/manchester-city` (`manchester-city.html`); `/mancity` redirige 301 a `/manchester-city`. Las páginas equipo-en-ciudad conservan el prefijo `mancity-in-…` (`tools/generate_team_city.py › TEAM_PAGE_FILE`).
- **Guías:** `nfl-spain`, `nfl-france`, `laliga-china`, `india`

**Ignorar plantillas antiguas:** `*base.html` (`amsterdambase`, `fixturesbase`, `madridbase`, `parisbase`) y `*patron.html` (`barcapatron`, `realmadridpatron`). Igualmente `data/barsbase.json`.

Notas actuales: la nav de `index.html` (con menú "Your team" e i18n `data-i18n`) difiere de la de las páginas de ciudad; varias páginas no tienen `<footer>`. Antes de un cambio global, revisar con `grep` qué variante usa cada archivo y adaptar sin romperla. Si se añade una página nueva, actualizar también `sitemap.xml` y los enlaces de `index.html` (secciones `#guides` / `#cities` / menú de equipos).

## Mapa de archivos
| Archivo | Función |
|---|---|
| `index.html` | Home: buscador, mapa Leaflet, selector de partido, directorio, guías, ciudades |
| `styles.css` | Estilos globales compartidos |
| `app.js` | Lógica de la home: i18n (en/es/zh), filtros, geolocalización, mapa, tarjetas |
| `for-bars.html` + `bar-owners.js` | Formulario para bares: pantallas, equipos preferidos y partidos de la semana confirmados (Supabase); panel de aprobación para el admin |
| `community.js` | Módulo de comunidad/admin (comentarios, amenities) cargado como `type="module"` |
| `fixtures.js` | Lógica de partidos (`CONFIRMED_MATCHES`, filtros por liga/equipo) |
| `fixtures.html` | Página de partidos (script inline propio); su lista estática la genera `tools/generate_fixtures_page.py` desde `data/fixtures.json` |
| `data/bars.json` | Fuente principal de locales (`id`, `city`, `lat`, `lng`, `sports`, `isPena`, `team`, `community`…) |
| `penyas.json` | Peñas por equipo (usadas por las páginas de equipo y el selector) |
| `data/match-pages.json` | Páginas de partido grande vigentes (las genera `tools/generate_match_pages.py`) |
| `data/fixtures.json` | Partidos destacados y competiciones del selector (`fixtures.json` en raíz es copia) |
| `api/fixtures.js` | Función serverless Vercel (TheSportsDB) |
| `sitemap.xml`, `robots.txt` | SEO |

## Datos
- JSON válido siempre (sin comentarios ni comas finales); verificar con `python3 -m json.tool archivo.json`.
- No inventar bares, horarios ni partidos confirmados: solo datos de fuentes públicas.
- Cada bar necesita `id` único; con `lat`/`lng` aparece en el mapa. La ciudad debe existir en `CITY_CENTERS` de `app.js` para centrar el mapa.
- Las horas de `data/fixtures.json` van en **UTC**. Tras cambiar `data/fixtures.json`, copiarlo a `fixtures.json` (raíz) y ejecutar `python3 tools/generate_fixtures_page.py`, que reescribe la lista de `fixtures.html`.
- Tras cambiar `data/bars.json` o `data/fixtures.json`, ejecutar `python3 tools/generate_team_city.py && python3 tools/generate_match_pages.py && python3 tools/prerender_places.py`. El primero crea/actualiza las páginas `{equipo}-in-{ciudad}.html` (equipos con página y al menos 1 peña en la misma ciudad; indexables solo con ≥2 peñas en una ciudad con ≥10 locales, si no `noindex` y fuera del sitemap), `data/team-city.json` y el sitemap. `generate_match_pages.py` crea las páginas `{local}-vs-{visitante}-in-{ciudad}.html` de los partidos grandes de los próximos 4 días (ambos equipos top, derbis, Champions con un top o ≥2 bares que lo anuncian), una por ciudad con ≥2 locales relevantes (bares con `confirmedMatches` + peñas de ambos equipos); indexables con ≥3 y hasta que se juega, si no `noindex`; las borra 7 días después del partido y actualiza `data/match-pages.json` y el sitemap. Conviene ejecutarlo también cada pocos días aunque no cambien los datos, para crear las nuevas y retirar las jugadas. `prerender_places.py` reescribe dentro de `#mab-places` (páginas de ciudad y de equipo) la lista estática de bares/peñas y su JSON-LD, que es lo que ve Google sin JavaScript. `places.js` la sustituye por la versión con mapa al cargar. En las páginas equipo-en-ciudad la lista de otros bares muestra solo los `OTHERS_SHOWN` (8) más cercanos a la peña, con enlace a la página de ciudad (igual en `places.js`). Además escribe `<section id="mab-faq">` (preguntas frecuentes visibles + `FAQPage`, solo con datos de `bars.json`) tras `#mab-places` en páginas de ciudad y equipo-en-ciudad, y `<nav id="mab-links">` (enlaces a ciudades, equipos y equipo-en-ciudad indexables) al principio de cada `<footer>`: por eso debe ejecutarse siempre el último.
- Las notas genéricas repetidas ("Listed in public sports-bar guides…", "Reliable sports bar…") no se muestran (`GENERIC_NOTES` en `app.js`, `places.js` y `prerender_places.py`). Las notas de `bars.json` van en inglés (`notes`), con su traducción en `notesEs`, que usa la home en español; al añadir o cambiar una nota, actualizar también `notesEs`.
- La home pinta el directorio de 18 en 18 (`DIR_PAGE` en `app.js`, botón `#dir-more`); el mapa recibe siempre todos los locales. Sin JavaScript (lo que ve Google) `#grid` lleva 18 locales destacados (`HOME_FEATURED`: el mejor de cada ciudad con página y luego las ciudades más grandes) y su `ItemList` (`#mab-home-ld`), que escribe `prerender_places.py`; `app.js` los sustituye al cargar.

## Verificación
No hay tests ni build. Para probar en local: `python3 -m http.server 8000` y abrir `http://localhost:8000` (solo para pruebas locales; nunca usar `http://` en el código).
