<h2 align="center"><em><code>GeoQuest</code></em></h2>

<p align="center">The world is your quiz.</p>

<p align="center">
  <a href="https://playgeoquest.vercel.app"><strong>Play it live</strong></a> ·
  <a href="#features">Features</a> ·
  <a href="#developing">Run it locally</a>
</p>

GeoQuest is a geography game on a 3D globe you can spin, zoom and click. Find countries, capitals and flags, name countries from their outlines, take the daily challenge, and send friends a link with your score to beat. Every country, flag and border ships with the app, so it also works offline.

![GeoQuest home screen with the 3D globe](assets/geoquest-home.jpg "GeoQuest")

## By the numbers

| | |
| --- | --- |
| **7** game modes · **3** rule sets · **7** regions | 147 ways to play, from Find the Country to Silhouettes |
| **197** countries · **40** territories · **237** flags | every UN member, plus Vatican City, Palestine, Kosovo and Taiwan |
| **1,000+** accepted answers | 746 country names and 271 capitals, with typo tolerance ("Vietnma" counts) |
| **10**-question daily challenge | the same set for everyone, with an emoji result to share |
| **24** achievements · **8** level titles | from Tourist to Atlas |
| **153** languages · **161** currencies | in the Atlas, next to population, area and neighbours |
| **11** sound effects | synthesized live with Web Audio, no audio files |
| **0** API calls | 236 country outlines and 42,000+ border points in one 406 KB map file |

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="assets/geoquest-find.jpg" alt="Find the Country: a wrong click on Belarus while looking for Poland"><br><sub><b>Find the Country.</b> Miss, and it tells you what you clicked.</sub></td>
    <td width="50%"><img src="assets/geoquest-results.jpg" alt="Results screen with an S grade and the answers coloured on the map"><br><sub><b>Results.</b> A grade from S to D, your stats, XP and every answer on the map.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/geoquest-flags.jpg" alt="Flag Frenzy: the flag of Malawi with four options"><br><sub><b>Flag Frenzy.</b> Four options, then the globe flies to the answer.</sub></td>
    <td width="50%"><img src="assets/geoquest-shapes.jpg" alt="Silhouettes: the outline of Albania with four options"><br><sub><b>Silhouettes.</b> Recognise a country from its outline alone.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/geoquest-name-it.jpg" alt="Name It: the Philippines highlighted with a typed answer"><br><sub><b>Name It.</b> A country lights up and you type its name.</sub></td>
    <td width="50%"><img src="assets/geoquest-higher-lower.jpg" alt="Higher or Lower: Oman against Kuwait by population"><br><sub><b>Higher or Lower.</b> Which country has more people, or more land?</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/geoquest-atlas.jpg" alt="The Atlas card for Ethiopia"><br><sub><b>The Atlas.</b> Capital, population, languages, currency and neighbours for every country.</sub></td>
    <td width="50%"><img src="assets/geoquest-profile.jpg" alt="Profile panel with level, stats and mastery by continent"><br><sub><b>Your journey.</b> Levels, accuracy, mastery by continent and a practice list.</sub></td>
  </tr>
</table>

<table>
  <tr>
    <td width="25%"><img src="assets/geoquest-phone-home.jpg" alt="Home screen on a phone"></td>
    <td width="25%"><img src="assets/geoquest-phone-play.jpg" alt="Find the Country on a phone"></td>
    <td width="25%"><img src="assets/geoquest-phone-flags.jpg" alt="Flag Frenzy on a phone"></td>
    <td width="25%"><img src="assets/geoquest-phone-atlas.jpg" alt="The Atlas on a phone"></td>
  </tr>
</table>

<details>
<summary><b>More screenshots</b></summary>
<br>
<table>
  <tr>
    <td width="33%"><img src="assets/geoquest-setup.jpg" alt="Game setup with Europe selected"><br><sub><b>Setup.</b> Pick a region and rules, with a live preview on the globe.</sub></td>
    <td width="33%"><img src="assets/geoquest-flat-map.jpg" alt="Capital Hunt on the flat map"><br><sub><b>Flat map.</b> Press <code>G</code> to switch between the globe and a flat map.</sub></td>
    <td width="33%"><img src="assets/geoquest-mastery.jpg" alt="Mastery map coloured by how well you know each country"><br><sub><b>Mastery map.</b> The globe coloured by how well you know each country.</sub></td>
  </tr>
</table>
</details>

## Features

**Seven game modes**

| Mode | How it works |
| --- | --- |
| Find the Country | We name a country, you click it on the globe |
| Capital Hunt | Given a capital city, click its country |
| Flag Finder | See a flag, find its country on the map |
| Name It | A country lights up, you type its name |
| Capital Recall | We show a country, you type its capital |
| Flag Frenzy | Rapid-fire flags, four options each |
| Silhouettes | Recognise a country from its outline |

Every mode works with any region (World, Africa, Asia, Europe, North America, South America, Oceania) and three rule sets: **Classic** (10, 20 or all countries, three tries each), **Time Attack** (60 or 120 seconds) and **Survival** (three lives).

**Also**

- **Daily Challenge**: ten mixed questions, the same for everyone each day, with a shareable emoji result and a daily streak.
- **Challenge a friend**: a link that replays your exact questions, plus the score to beat. No server needed.
- **Higher or Lower**: which country has more people, or more land?
- **The Atlas**: explore freely, search any country, and see its capital, population, languages, currency and neighbours.
- **Scoring**: points for speed and streaks (up to ×2), hints that cost points, and a grade from S to D.
- **Progress**: XP and levels, 24 achievements, personal bests, per-country mastery, a "needs practice" list and a mastery map.
- **Fair answers**: typing accepts small typos and other common names ("UK", "Ivory Coast", "Czech Republic"), and a miss flies you to the right answer.
- **The globe**: a custom canvas renderer with a 3D globe and a flat map, smooth fly-to camera, pinch and scroll zoom, inertia, and dots for tiny countries so they can still be clicked.
- **Polish**: synthesized sound effects, haptics, confetti, keyboard shortcuts, a colour-blind palette, reduced motion, screen-reader announcements and phone layouts.
- **Offline**: all data is bundled and a service worker caches the app, so it installs as a PWA and works without a connection.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `H` / `S` | Hint / skip (`⌥H` / `⌥S` while typing) |
| `Space` | Next question after an answer |
| `1`–`4` | Pick an option |
| `G` | Globe ↔ flat map |
| `R`, `+`, `−`, arrows | Reset, zoom, pan |
| `/` | Search the Atlas |
| `M` / `L` | Mastery map / labels in the Atlas |
| `Esc` | Pause / close |
| `?` | Help |

## How it works

- **Rendering**: the globe is drawn on a canvas with `d3-geo` (orthographic and Natural Earth projections). It culls the far side of the globe, batches fills by colour, and animates colour changes and camera flights.
- **Data**: `npm run data` builds everything from open datasets into three outputs: a simplified TopoJSON map, a country metadata file, and SVG flags. Flags that look alike, such as Chad and Romania, count as correct for each other.
- **Daily and challenge games**: a seeded random generator picks the questions, so a date or a link always gives the same set, with no backend.
- **Storage**: progress and settings live in `localStorage` on your device.

## Developing

```bash
npm install
npm run dev
```

Build for production with `npm run build` and check the result with `npm run preview`.

## Data

`npm run data` regenerates the bundled files from these sources:

- `src/lib/data/world.json`: country shapes from [Natural Earth](https://www.naturalearthdata.com/) via `world-atlas` (1:50m), simplified and quantized.
- `src/lib/data/countries.json`: names, capitals, borders, languages and currencies from [`world-countries`](https://github.com/mledoze/countries), plus population figures in `scripts/population.json` (about 2020, from the restcountries project).
- `static/flags/`: SVG flags from [`flag-icons`](https://github.com/lipis/flag-icons).

Borders follow Natural Earth's depiction, including for disputed areas.

## Stack

SvelteKit 2 and Svelte 5, `d3-geo` and `topojson-client` for the map, `@lucide/svelte` icons, and Fraunces, Geist and Geist Mono fonts.
