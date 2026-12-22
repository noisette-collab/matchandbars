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
- **URL canónica (una por entidad e idioma):** `https://www.matchandbars.com/{slug}` sin `.html` ni barra final; home `/`. Español: `/es/{slug}`, home `/es`. `vercel.json` (`cleanUrls` + `trailingSlash: false` + `redirects`) redirige con 301/308 `/{slug}.html`, `/{slug}/`, `/index(.html)`, `/es/` y los alias (`/mancity`, `/mancity-in-:city`, plantillas `*base`/`*patron`, partidos pasados). Ciudad y equipo son entidades distintas (`/barcelona` ≠ `/barca`, `/madrid` ≠ `/realmadrid`, `/manchester` ≠ `/manchester-city`, `/liverpool-city` ≠ `/liverpool`): no se redirigen entre sí.
- Enlaces internos siempre en forma canónica (`/barcelona`, `/es/barcelona`, `/es`). Los generadores pueden escribir `barcelona.html`: `tools/prerender_places.py › canonical_links()` (último paso del pipeline) los reescribe en todas las páginas. En JS, usar `MAB.link()`.
- Cada página indexable lleva `<link rel="canonical">` = su URL canónica, `og:url` igual y, si tiene versión en el otro idioma, `hreflang` en/es/x-default. El sitemap solo lista URLs canónicas.
- Recursos propios con rutas relativas o absolutas al sitio: `logo.jpg`, `/logo.jpg`, `styles.css`, `data/bars.json`, `images/…`.
- Recursos externos siempre `https://`. **Nunca `http://`** (contenido mixto). Si un sitio externo no admite `https://`, quitar el enlace en lugar de usar `http://`.
- Las rutas `fetch()` y los scripts propios van absolutos a la raíz (`/data/bars.json`, `/data/fixtures.json`, `/mab.js`), para que funcionen igual en `/es/`.

### 4. Estados y colores de los locales (NO modificar sin petición explícita)
Regla de 3 estados, la misma en tarjetas, leyenda y marcadores de todas las páginas (componente único en `mab.js` › `state()`, `card()`, `drawMap()`, `legend()`):
- **Verde** (`#2ecc40`, pin `green`, badge 🟢): local confirmado. Con un partido elegido (`ctx.match`): peñas de cualquiera de los dos equipos (`isPena && team`), bares que lo anuncian (`confirmedMatches` en `data/bars.json`), bares que lo confirmaron en `for-bars` (Supabase `match_confirmations`, vía `window.mabBarConfirmed` o REST) o con confirmación de jornada vigente que lo cubre (Supabase `venue_confirmations`, desde `/admin-confirm`). Sin partido elegido no hay verde (todo azul), salvo con el filtro «🟢 Confirmados esta jornada» (home y páginas de ciudad; `mab.js › roundOf()` con los partidos de `data/fixtures.json` de la jornada en curso desde hoy, finde vie-dom o intersemanal lun-jue, hora de Madrid): deja solo los locales confirmados para al menos uno de esos partidos (misma regla, partido a partido, `ctx.roundOn`), en verde, y su tarjeta y la ficha del pin dicen qué partidos («Confirmado esta jornada: …»); el mapa no se mueve, al alejarlo aparecen los de zonas cercanas. Las páginas de equipo y equipo-en-ciudad usan como partido elegido el próximo partido del equipo (`places.js › nextMatchCtx()`, con la línea «Colores para el próximo partido…»); sin partido en 21 días, todo azul. La ficha verde dice de dónde sale la confirmación (`mab.js › confirmedBy()`: `club`, `round`, `venue`, `announced`).
- **Azul** (`#3388ff`, `L.Icon.Default`, badge 🔵 «Peña oficial» o «Bar deportivo» según el local): **todos los locales sin partido elegido** (también en la lista estática que ve Google). Con un partido elegido (`ctx.match`) solo hay verde o gris: las peñas de otros equipos salen en gris.
- **Gris** (pin `grey`, badge ⚪): cualquier local no confirmado para el partido elegido (no significa «cerrado»: la tarjeta y el popup del pin dicen «⚠️ Este local aún no ha confirmado el partido… pregúntale antes de ir»). El aviso de «pregunta antes de ir» se reserva para los grises (y notas de cambio de sede): no usar copy genérico que dé a entender que nada está verificado. La leyenda (`legend(ctx)`) solo muestra azul sin partido y verde + gris con partido. Con un partido y 0 verdes en la vista, la lista muestra un aviso con CTA a `for-bars` (`.mab-nogreen`).
- Prioridad: verde > azul > gris. Las confirmaciones de jornada caducan solas (`expires_at`: finde → lunes 02:00, intersemanal/Champions → viernes 02:00, hora de Madrid); no hace falta ningún proceso para volver al color normal.
- Agrupación: los registros de `bars.json` con el mismo `venue` son un único local (una tarjeta, un marcador) con la insignia 🍺 si hay bar y la línea «🛡️ Peñas que se reúnen aquí: …» (`clubsMeet`) en la descripción de la ficha; `venueName` es el nombre del bar. Misma lógica en `mab.js › groupVenues()` y `tools/prerender_places.py › group_venues()`.
- La home (`app.js`) mantiene `normalizeTeamName()` (nombres del selector → `team` de `bars.json`, p. ej. `"Atlético Madrid"`, `"Barcelona"`, `"Bayern"`), `CITY_CENTERS` y `window.currentMatchTeams` / `window.currentMatchKey` para `community.js`. `?match=fecha|local|visitante` preselecciona el partido.

### 5. Cabecera, navegación y pie consistentes
Al modificar `<header class="top">`, `<nav>` o `<footer>`, aplicar el mismo cambio en **todos** los `.html` activos:
- **Home y partidos:** `index.html`, `fixtures.html`
- **Ciudades:** `barcelona`, `london`, `new-york`, `paris`, `madrid`, `dublin`, `berlin`, `rome`, `amsterdam`, `munich`, `lisbon`, `liverpool-city`, `manchester`
- **Equipos:** `barca`, `realmadrid`, `boca`, `river`, `liverpool`, `manutd`, `bayern`, `arsenal`, `manchester-city`
- **Guías:** `nfl-spain`, `nfl-france`, `laliga-china`, `india`

**Ignorar plantillas antiguas:** `*base.html` (`amsterdambase`, `fixturesbase`, `madridbase`, `parisbase`) y `*patron.html` (`barcapatron`, `realmadridpatron`). Igualmente `data/barsbase.json`.

Manchester: la ciudad es `/manchester` (`manchester.html`) y el club Manchester City es `/manchester-city` (`manchester-city.html`); `/mancity` redirige 301 a `/manchester-city` y `/mancity-in-:city` a `/manchester-city-in-:city`.

Notas actuales: la nav de `index.html` (con menú "Your team" e i18n `data-i18n`) difiere de la de las páginas de ciudad; varias páginas no tienen `<footer>`. Antes de un cambio global, revisar con `grep` qué variante usa cada archivo y adaptar sin romperla. Si se añade una página nueva, actualizar también `sitemap.xml` y los enlaces de `index.html` (secciones `#guides` / `#cities` / menú de equipos).

## Mapa de archivos
| Archivo | Función |
|---|---|
| `index.html` | Home en 4 bloques: hero (buscador, chips, selectores), «Confirmados para esta jornada», explorador por ciudad y equipo, banner para bares; mapa diferido |
| `styles.css` | Estilos globales compartidos |
| `app.js` | Home (`/` y `/es/`): arranca cerca del visitante (GPS si ya hay permiso, si no la ciudad aproximada de `/api/geo`, sin pedir permiso); las fichas son los locales de la vista actual del mapa (desde zoom 4), por km (con partido: verdes y luego grises); buscador (ciudad o bar), chips, selector de partido y ciudad, bloque «Confirmados para esta jornada» (también resultados), mapa diferido, contadores del explorador |
| `mab.js` | Componente compartido de locales: agrupación por `venue`, 3 estados, tarjeta, barra de filtros (deporte, barrio, búsqueda, «Solo verdes» con partido elegido y «Confirmados esta jornada» sin partido) con contador, orden, paginación, mapa con clusters (Leaflet.markercluster 1.5.3; fondo de OpenStreetMap; Stadia Maps se quitó porque sin dominio autenticado devuelve 401 con una imagen de error que Leaflet no detecta), textos EN/ES. Cargar antes de `app.js` / `places.js` |
| `places.js` | Páginas de ciudad, equipo, equipo-en-ciudad y partido grande (usa `mab.js`, bilingüe) |
| `fb-quick.js` | Formulario rápido de `for-bars.html` (3 campos → Supabase `venue_claims`) y botón de WhatsApp (`/api/whatsapp`) |
| `admin-confirm.html` + `admin-confirm.js` | Panel privado (noindex): confirmar locales para el finde o el intersemanal con caducidad automática (Supabase `venue_confirmations`, solo admin) |
| `api/geo.js` | Devuelve `{lat, lng, city}` aproximados del visitante desde las cabeceras de geolocalización por IP de Vercel (sin guardar nada) |
| `api/whatsapp.js` | Redirige a `wa.me` con el número de la variable de entorno `NEXT_PUBLIC_WHATSAPP_NUMBER` (nunca en el repo) |
| `legal.html` | Aviso legal, privacidad, fuentes (OpenStreetMap ODbL) y créditos de imágenes |
| `es/*.html` | Versión en español (`/es/...`), generada por `tools/build_es.py` con la memoria `i18n/es.json`: no editar a mano |
| `for-bars.html` + `bar-owners.js` | Formulario para bares: pantallas, equipos preferidos y partidos de la semana confirmados (Supabase); panel de aprobación para el admin |
| `community.js` | Módulo de comunidad/admin (comentarios, amenities) cargado como `type="module"` |
| `fixtures.js` | Lógica de partidos (`CONFIRMED_MATCHES`, filtros por liga/equipo) |
| `fixtures.html` | Página de partidos (script inline propio); su lista estática la genera `tools/generate_fixtures_page.py` desde `data/fixtures.json` |
| `data/bars.json` | Fuente principal de locales (`id`, `city`, `lat`, `lng`, `sports`, `isPena`, `team`, `community`…) |
| `penyas.json` | Peñas por equipo (usadas por las páginas de equipo y el selector) |
| `data/match-pages.json` | Páginas de partido grande vigentes (las genera `tools/generate_match_pages.py`) |
| `data/fixtures.json` | Partidos destacados y competiciones del selector (`fixtures.json` en raíz es copia) |
| `api/fixtures.js` | Función serverless Vercel (TheSportsDB) |
| `data/bar-sources.json` + `tools/bar_schedules.py` | Bares que publican su programación en su web (id, parser `text`/`belushis`/`cards`/`fanzo`/`events_array`/`dnb`/`matchpint`/`sportsyear`/`mycalendar`, URLs (`{start}`/`{end}` = hoy y hoy+7 en MM/DD/YYYY; `{from_iso}`/`{to_iso}` en YYYY-MM-DD) y, si una web sirve a varios locales, `venue`): el script lee cada web, busca cada partido en `data/fixtures.json` (mismos equipos y hora ±20 min) y añade la clave a `confirmedMatches`. Solo añade, nunca borra; `dnb` (Dave & Buster's, JSON por local con hora local, `tz` del local) solo guarda fútbol, NFL y rugby; `matchpint` (O'Neill's y otros pubs de Mitchells & Butlers: `fanzo.verseapps.co.uk/matchpint/?bun={unidad}`, hora del Reino Unido); `sportsyear` (Crown Perth: `api.sportsyear.com.au/v1/fixtures/search`, UTC); `mycalendar` (listas del plugin My Calendar de WordPress, Michael Collins); lo que no está en `fixtures.json` solo se lista en el informe |
| `.github/workflows/bar-schedules.yml` | Cada día a las 06:30 UTC (y a mano con «Run workflow»): ejecuta `bar_schedules.py`, y si hay confirmaciones nuevas, el pipeline completo y push a `main` |
| `sitemap.xml`, `robots.txt` | SEO |
| `data/countries.json` + `tools/countries.py` | Criterio único para contar países (web, `llms.txt` y publicaciones): Estado soberano ISO 3166-1 (Inglaterra, Escocia y Gales = Reino Unido `GB`; Puerto Rico = `US`; Hong Kong = `CN`). Tabla ciudad → país de OpenStreetMap; `venues` solo para nombres de ciudad compartidos por dos países (Lagos). `python3 tools/countries.py [--match "fecha|local|visitante"]` da el recuento; `--check` lista ciudades sin país y `--fill` las añade desde Nominatim (revisar antes de commit). No contar países a mano |
| `track.js` | Eventos GA4 de clic (sin datos personales): `click_directions`, `click_call`, `click_instagram`, `click_venue_website` (con `venue_state` verde/gris/azul), `click_for_bars_cta` (`cta_location`) y `click_map_cta`. Los demás eventos los envían `app.js` (`select_match`, `source` selector/url), `mab.js` (`select_venue` al abrir un pin, filtros) y `fb-quick.js` / `bar-owners.js` (`submit_bar_confirmation`, `method` form/whatsapp_click/account) |
| `llms.txt` | Resumen del sitio para asistentes de IA (qué es, cómo funciona el mapa, rutas y recuentos de `bars.json`); lo escribe `prerender_places.py`: no editar a mano |
| `supabase/*.sql` | Esquemas: `bar-owners.sql` (fichas y confirmaciones por partido), `venue-confirmations.sql` (confirmaciones de jornada y solicitudes rápidas). Se ejecutan a mano en Supabase › SQL Editor |

## Datos
- JSON válido siempre (sin comentarios ni comas finales); verificar con `python3 -m json.tool archivo.json`.
- No inventar bares, horarios ni partidos confirmados: solo datos de fuentes públicas.
- Cada bar necesita `id` único; con `lat`/`lng` aparece en el mapa. La ciudad debe existir en `CITY_CENTERS` de `app.js` para centrar el mapa.
- Las horas de `data/fixtures.json` van en **UTC**. Tras cambiar `data/fixtures.json`, copiarlo a `fixtures.json` (raíz) y ejecutar `python3 tools/generate_fixtures_page.py`, que reescribe la lista de `fixtures.html`.
- Tras cambiar `data/bars.json` o `data/fixtures.json`, ejecutar `python3 tools/generate_team_city.py && python3 tools/generate_match_pages.py && python3 tools/prerender_places.py`. El primero crea/actualiza las páginas `{equipo}-in-{ciudad}.html` (equipos con página y al menos 1 peña en la misma ciudad; indexables solo con ≥2 peñas en una ciudad con ≥10 locales, si no `noindex` y fuera del sitemap), `data/team-city.json` y el sitemap. `generate_match_pages.py` crea las páginas `{local}-vs-{visitante}-in-{ciudad}.html` de los partidos grandes de los próximos 4 días (ambos equipos top, derbis, Champions con un top o ≥2 bares que lo anuncian), una por ciudad con ≥2 locales relevantes (bares con `confirmedMatches` + peñas de ambos equipos); indexables con ≥3 y hasta que se juega, si no `noindex`; las borra 7 días después del partido y actualiza `data/match-pages.json` y el sitemap. Conviene ejecutarlo también cada pocos días aunque no cambien los datos, para crear las nuevas y retirar las jugadas. `prerender_places.py` reescribe dentro de `#mab-places` (páginas de ciudad y de equipo) la lista estática de bares/peñas y su JSON-LD, que es lo que ve Google sin JavaScript. `places.js` la sustituye por la versión con mapa al cargar. En las páginas equipo-en-ciudad la lista de otros bares muestra solo los `OTHERS_SHOWN` (8) más cercanos a la peña, con enlace a la página de ciudad (igual en `places.js`). Además escribe `<section id="mab-faq">` (preguntas frecuentes visibles + `FAQPage`, solo con datos de `bars.json`) tras `#mab-places` en páginas de ciudad y equipo-en-ciudad, `<section id="mab-answer">` (respuesta directa de 2-3 frases con datos de `bars.json`, justo antes de `#mab-places`, también en las páginas de partido grande, que además reciben las preguntas frecuentes sobre el mapa), `<section id="mab-stats">` (contador de cobertura con fecha de referencia: locales, ciudades, países si existe `data/countries.json`, peñas y locales en verde para al menos un partido de la jornada en curso —finde vie-dom o intersemanal lun-jue, hora de Madrid— con peñas cuyo equipo juega según `data/fixtures.json` y bares con `confirmedMatches` de esas fechas; en home antes de `#explore`, en `for-bars` antes de `#for-bars` y en ciudades y equipos tras `#mab-answer`; las mismas cifras van en el `description` del `ItemList` JSON-LD y en `llms.txt`; las confirmaciones de Supabase solo se ven en el mapa) y `<nav id="mab-links">` (enlaces a ciudades, equipos y equipo-en-ciudad indexables) al principio de cada `<footer>`: por eso debe ejecutarse siempre el último.
- Las notas genéricas repetidas ("Listed in public sports-bar guides…", "Reliable sports bar…") no se muestran (`GENERIC_NOTES` en `app.js`, `places.js` y `prerender_places.py`). Las notas de `bars.json` van en inglés (`notes`), con su traducción en `notesEs`, que usa la home en español; al añadir o cambiar una nota, actualizar también `notesEs`.
- La home no pinta todos los locales: sin JavaScript (lo que ve Google) `#home-featured` lleva 12 locales destacados (`HOME_FEATURED`) y su `ItemList` (`#mab-home-ld`), y los contadores del explorador (`.xc-n`) llevan los totales reales; los escribe `prerender_places.py`. `app.js` los sustituye al cargar por los confirmados de la jornada o los más cercanos; las búsquedas se paginan con `mab.js`.

- Países: tras añadir bares de una ciudad nueva, ejecutar `python3 tools/countries.py --fill` (y `--check` debe decir «none»).
- Pins: `tools/geocode_bars.py` (Geocoding API v4 oficial de Google; en la nube la clave es un «network secret» de `geocode.googleapis.com` con cabecera `X-Goog-Api-Key`, en local la variable de entorno `GOOGLE_GEOCODING_KEY`; nunca en el repo) coloca los registros con `"approx": true` (o los `id` que se le pasen): dirección exacta → quita `approx`; solo calle → mueve el pin y deja `approx`. Usarlo tras importar bares nuevos y antes del pipeline.
- Campos de `bars.json` añadidos: `venue` / `venueName` (registros que comparten bar físico), `barrio` (barrio o distrito, de OpenStreetMap/Nominatim, ciudades principales; en París, el arrondissement del código postal). No inventarlos: si no hay dato, se omite.
- **Español (`/es/`)**: tras cualquier cambio en páginas inglesas, ejecutar al final `python3 tools/build_es.py && python3 tools/prerender_places.py`. Si aparece texto nuevo sin traducir, `build_es.py` se detiene y lo lista en `i18n/es-missing.json`: añadir la traducción en `i18n/es.json` (valor `null` = se deja igual, p. ej. nombres propios) y volver a ejecutar. Las páginas de partido grande (`*-vs-*-in-*`) de momento solo existen en inglés.
- Orden completo tras cambiar datos: `generate_team_city.py` → `generate_match_pages.py` → `build_es.py` → `prerender_places.py`.

## Verificación
No hay tests ni build. Para probar en local: `python3 -m http.server 8000` y abrir `http://localhost:8000` (solo para pruebas locales; nunca usar `http://` en el código).
