# Murales · clientes

A free phone web app, in Spanish, that gives a mural artist a short weekly list of who to approach and how, and keeps her outreach inside Spanish law. It never sends anything itself.

## What is here

| Path | What it is |
|---|---|
| `app/` | The whole app: plain HTML, CSS and JavaScript. No build step, no packages. |
| `app/data/semilla.json` | 126 organisations from the research (no named people), with the contact details they publish themselves. The large public car-park operators were removed. |
| `app/data/senales.json` | What the weekly lead finder found (99 on the latest run). |
| `app/img/` | Crops of four of her artworks, used as the headers of the four tabs. |
| `tools/buscador.py` | The weekly lead finder. Standard-library Python, no packages. |
| `tools/buscador_estado.json` | The finder's memory between runs (what it has seen, cached coordinates). |
| `.github/workflows/semanal.yml` | Publishes the app and runs the finder every Monday. |
| `app/plantillas.js` | Message, letter and dossier texts in Spanish, Catalan and English. Edit freely. |
| `tools/build_seed.py` | Rebuilds `semilla.json` from the report's contact tables. |
| `tools/geocode.py` | Adds map coordinates to `semilla.json` (run it after `build_seed.py`; results are cached). |
| `tools/instagram.py` | Adds each organisation's Instagram handle to `semilla.json`, read from the Instagram link on its own home page (run it last; results are cached). |
| `tools/make_icons.py` | Rebuilds the app icon from her Palau Nacional garage-door mural (`tools/icono-mural.jpg`). Needs Pillow. |
| `tools/make_drips.py` | Redraws the paint-drip edges and splatters (`app/gotas.css`). |
| `reports/`, `design/`, `research_notes/` | The research report, the design and the raw notes behind them. Kept on the builder's computer only: they are excluded from the repository because they name individual contacts. `tools/build_seed.py` needs the report, so it only runs where those folders exist. |

## The four tabs

- **Favoritos**: her sales funnel, with a three-way switch at the top.
  - *Por contactar*: favourites she has not contacted yet, with "Sugerencias" below (every other contact by score; a star saves one).
  - *Seguimiento*: everything she has contacted. A contact moves here by itself when she logs a visit, email, call or letter, starred or not. It is grouped into Han contestado, Propuesta enviada, Toca seguimiento and Esperando respuesta.
  - *Cerrados*: won and lost.
  - Each contact in progress has a next date (14 days after a contact, 7 after a proposal) that she can change. An orange dot on the tab and on the switch shows when something is due or someone has answered.
- **Mapa**: every opportunity as a pin, with address, phone and email in the pop-up and a button to save it as a favourite (favourites get a gold ring). There is also a searchable list for the ones with no published address.
- **Calle**: add something seen on the street with a photo, location and, if visible, the phone number on the sign, plus an optional website and Instagram. It is saved straight into her favourites.
- **Más**: her finished murals, templates and letters, the printable dossier, settings and backup, and the rules.

## Built for her iPhone

The app is only meant to be used on a phone, from the home-screen icon.

- **Contact page:** a fixed bar at the bottom with Llamar, Escribir and Cómo llegar, and one "Apuntar contacto" button that opens the list of what she did.
- **"¿Has contactado?":** after she taps call, opens her mail or WhatsApp from a template, or opens a contact's Instagram, the app asks on her return whether it happened and logs it. For calls there is also "No contestaron", which sets a retry in three days.
- **Calendar:** "Añadir al calendario" next to a follow-up date opens the iPhone's own "Add to Calendar" sheet with an all-day event and a 9:00 reminder. iOS only does this for a real calendar file, so the page writes the event into a small cache (`murales-cal`) and the service worker answers `seguimiento.ics` from it; nothing about the contact goes into a web address or leaves the phone.
- **Printing:** an app opened from the home-screen icon cannot print on iOS (`window.print()` does nothing there). The print buttons say so instead of staying silent. Printing works when the site is opened in Safari, but Safari keeps its own separate data.
- **Weak signal:** the app asks the network first, and after 2.5 seconds without an answer it opens from the copy saved on the phone and refreshes that copy in the background.
- **Keyboard:** while she types, the tab bar and the contact action bar step aside, and bottom sheets sit above the keyboard.
- **Ruta de visitas:** under her favourites to contact, she ticks up to nine and Google Maps opens with all the stops, ordered nearest-first.
- **Backup banner:** once she has data and no backup in the last seven days, the first tab shows "Guarda una copia de tus datos" with one button. "Ahora no" hides it for three days.
- **iPhone details:** content keeps clear of the notch and home bar, text fields don't trigger zoom, and buttons are sized for a thumb.

Tested on the iOS Simulator (iPhone 18 Pro and iPhone SE, iOS 27), in Safari and from the home-screen icon. Real calls, the camera, Mail, WhatsApp, Instagram and Google Maps apps can only be checked on her phone.

## How the ranking works

Each contact gets points behind the scenes; the reasons are listed on its page under "puntos · por qué".

| Signal | Points |
|---|---|
| Reaches many buildings or members (property manager, guild) | +30 |
| Asked her for information | +30 |
| Recommended by a past client | +25 |
| Surface big enough for 1,800 EUR, or recent opening or refurbishment | +20 each |
| Mural agency that invites artists | +20 |
| Large building with garage, or visible tagging | +15 each |
| She has a named contact person | +12 |
| The organisation publishes who is responsible (no personal contact yet) | +8 |
| Near one of her murals, good season, or first tier in the research | +10 each |
| Address to visit, phone, mobile or WhatsApp number, email | +6 each |
| Website or Instagram | +3 |
| Surface too small for 1,800 EUR | −40 |
| Private individual | −20 |

The weights live in `puntua()` in `app/app.js`.

## Look and feel

- **Base:** white background, black type and pill buttons, like her website.
- **Headers:** each of the four tabs opens with one of her pieces: the starry mural of the woman with the blade (Favoritos), her half of the turquoise mural with the purple balaclava (Mapa), the kiss in the fire (Calle) and the flowers on corrugated plastic (Más). To change one, replace its file in `app/img/`.
- **Drips:** every header ends in its own irregular paint edge, drawn by `tools/make_drips.py`. Change a seed there and run it to get a different edge.
- **Colour follows the artwork:** filled buttons, the selected switch and filter, and the paint splatters at the screen edges use the colours of the piece at the top of that tab. The colour lists are in `tools/make_drips.py` (splatters) and near the end of `app/styles.css` (button gradients).
- **Hand-made touches:** marker lettering for titles and section labels, a gold brush stroke under labels, slightly uneven outlines, and brush-shaped edges on filled buttons.
- **Font:** Permanent Marker by Font Diner, Apache License 2.0, stored in `app/fonts/` so it works offline.

## Try it on this computer

```
python -m http.server 8765 --directory app
```

Then open http://localhost:8765 and narrow the window to phone width.

## The weekly lead finder

`python tools/buscador.py` reads five free sources and rewrites `app/data/senales.json`. Each source is independent: if one fails, the others still run and the failed one keeps its last results.

| Source | What it adds | First run |
|---|---|---|
| News feeds (12 RSS feeds) | Openings and refurbishments in Barcelona: headline, date and link only | 2 |
| Companies gazette (BORME), last 7 days | New hospitality companies in the metro area, with registered address | 4 |
| Catalan tourism register | Hotels of 40+ places newly registered since the last run | 12 most recent |
| Barcelona census of ground-floor premises | Private neighbourhood garages (those that call themselves a garage; public, hourly, operator-run and shop, hospital or hotel car parks are filtered out by name) | 41 |
| L'Hospitalet vehicle-crossing register | Garage entrances 5 to 7 m wide, up to five per neighbourhood | 40 |

News items stay 45 days, new companies and hotels 120 days. Fresh items are marked "Nuevo" and have their own "Novedades" filter in the suggestions. Once she acts on a found lead it is saved on her phone, so it does not vanish when it leaves the feed. Names of private individuals in the sources (company administrators, register holders) are never stored.

## Put it online for her (free)

1. Create a GitHub repository and upload this whole folder to its `main` branch.
2. In the repository, open Settings > Pages and set Source to "GitHub Actions".
   The site is public to anyone who has its address. The page carries a "noindex" tag so search engines leave it out, but the repository itself is public and appears on the owner's GitHub profile.
3. The workflow in `.github/workflows/semanal.yml` then publishes the `app` folder on every push, and every Monday at 05:00 UTC it runs the finder, saves the results and republishes. It can also be run by hand from the Actions tab.
4. Open the address GitHub gives you on her phone and choose "Add to Home Screen". On iPhone this step matters: it protects the data the app stores on the phone.

The workflow has not been run yet; it was written here and needs a first run on GitHub to confirm. GitHub pauses scheduled workflows in repositories with no activity for 60 days; the weekly commit should prevent that, and a manual run restarts it if not.

## Where her data lives

Everything she writes (visits, notes, photos, people, the "No contactar" list) stays in her phone's browser storage. Nothing is uploaded. Ajustes has "Guardar una copia" and "Recuperar una copia"; the app reminds her when her last copy is more than seven days old.

## Things that reach the internet

- `data/*.json` from the same site, to refresh the lead list.
- A small QR-code script and the Leaflet map script from jsDelivr, the first time the dossier or the map is opened (cached afterwards).
- Map images from OpenStreetMap while the map is on screen.
- OpenStreetMap's address lookup, only when she taps "Usar mi ubicación".
- Links she taps herself: maps, Street View ("Ver la calle" opens Google Maps at that spot; no key or account needed), web search, her own mail and WhatsApp.

## Rules the app keeps

- Email, WhatsApp and call are available from the first contact. The default first message is an information request (who handles this, may I send my work) with no prices or offers.
- Follow-ups are unlimited; each one moves the next date two weeks on.
- A named person cannot be saved without where the contact came from.
- Private individuals: no outreach, replies only.
- "No contactar" is permanent and checked everywhere.
- Named contacts with no reply are removed after twelve months.

An earlier version locked email, WhatsApp and call until the prospect asked first, and capped new first contacts at ten a week. Both were removed at the owner's request.
