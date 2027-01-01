# Inventario de eventos GA4

Propiedad de GA4: flujo `Mnb` (`G-ZQZB8737SY`). Ningún evento lleva datos personales: los nombres son de locales, nunca de personas, y el email, el teléfono o el texto de los formularios no se envían. `?mab_internal=1` desactiva GA4 en ese navegador (usarlo en los dispositivos del equipo).

GA4 solo se carga si la persona acepta las cookies (`consent.js`): quien rechaza o no responde no se cuenta, así que las cifras son menores que las visitas reales y no se comparan con las de antes del aviso.

## Eventos clave (los únicos que deben llevar la estrella en GA4)

| Evento | Cuándo se envía | Parámetros | Archivo |
|---|---|---|---|
| `select_match` | La persona elige un partido en el selector (una vez por partido y visita a la página) o pulsa un enlace que abre el mapa con un partido | `source` (`selector`, `match_link`), `match_key`; con `selector`, también `competition` y `confirmed_venues` | `app.js`, `track.js` |
| `select_venue` | Abre la ficha de un local en el mapa (una vez por local y visita a la página) | `source` (`map_pin`), `venue_name`, `venue_state`, `city`, `venue_kind`, `match_selected` | `mab.js` |
| `click_directions` | Pulsa «Cómo llegar» o el enlace a Google Maps | `venue_name`, `venue_state` | `track.js` |
| `click_for_bars_cta` | Pulsa un enlace a `/for-bars` desde otra página | `cta_location`, `venue_state` si sale de una ficha | `track.js` |
| `submit_bar_confirmation` | El formulario se ha guardado en Supabase, o un bar con cuenta confirma un partido nuevo | `method` (`form`, `account`), `from_venue_card`, `with_matches`, `matches_added` | `fb-quick.js`, `bar-owners.js` |

`venue_state` es el color que veía la persona: `green`, `grey` o `blue`. GA4 trae además `purchase` como evento clave por defecto; no se usa y no se envía.

### Estado en GA4 (comprobado el 1 de enero de 2027)

Administrar › Eventos › Eventos clave, comparado con la tabla de arriba:

```diff
  click_directions
  click_for_bars_cta
  select_match
  select_venue
  submit_bar_confirmation
- open_venue        (nombre antiguo: sin estrella; aún sale en «recientes», que cubre 28 días)
! purchase          (estrella por defecto de GA4: no se envía y no suma)
```

Las cinco estrellas coinciden con el código: no hay que marcar ni desmarcar nada.

## Eventos que no son clave

| Evento | Por qué no es clave |
|---|---|
| `match_preselected` | La página se abrió con `?match=` (anuncio, historia o enlace): lo provoca la carga, no una elección |
| `click_whatsapp_confirm` | Abre WhatsApp, pero no se sabe si el mensaje se envió |
| `click_map_cta`, `search`, `use_location`, `filter_venues`, `show_more_venues` | Navegación por el directorio. `click_map_cta` incluye el enlace «Ver los confirmados en el mapa» del resumen de cobertura |
| `click_call`, `click_instagram`, `click_venue_website` | Interés por un local; se pueden marcar más adelante si hay volumen |
| `bar_profile_saved`, `bar_listing_submitted`, `match_confirmed`, `login`, `sign_up` | Detalle del panel de bares; la conversión ya la cuenta `submit_bar_confirmation` |
| `page_view`, `session_start`, `first_visit`, `user_engagement`, `scroll`, `click`, `form_start` | Automáticos de GA4 |

`open_venue` es el nombre antiguo de `select_venue` (hasta el 21 dic 2026): ya no se envía.

## Auditoría de los 35 eventos clave (17-23 dic 2026)

| Página | `open_venue` | `select_match` | `click_for_bars_cta` | Total |
|---|---|---|---|---|
| `/` | 16 | 9 | 1 | 26 |
| `/es` | 2 | 4 | 2 | 8 |
| `/everton` | 1 | 0 | 0 | 1 |
| **Total** | **19** | **13** | **3** | **35** |

`click_directions` y `submit_bar_confirmation` no sumaron ninguno. Falsos positivos posibles que se han corregido en el código:

- `select_match` se enviaba al abrir una URL con `?match=`, sin que nadie eligiera nada. GA4 no guardó la dimensión `source` en los informes, así que no se puede saber cuántos de los 13 fueron así.
- La ficha del mismo local contaba cada vez que se abría.
- Cambiar de idioma en `/for-bars` contaba como `click_for_bars_cta`.
- Abrir WhatsApp y editar una confirmación ya hecha contaban como `submit_bar_confirmation`.
