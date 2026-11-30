# AMBER-OS — Insert Disk 404

> Built for the **haX.baby 404 Hackathon (Transmission #002)** · **World 04-C: Old Computer ("Insert Disk 404")**

## Live Links
- **Public Live Site URL (`200 OK`):** https://404page-snowy.vercel.app/
- **Verified HTTP 404 Broken URL (Single):** https://404page-snowy.vercel.app/disks/sector-04
- **Verified HTTP 404 Broken URL (Nested):** https://404page-snowy.vercel.app/deep/missing/route
- **Public Repository:** https://github.com/K-Rahul-Satyam/404_page

---

## Short Project Story
- **Chosen World:** **File 04-C — Old Computer ("Insert Disk 404")**, styled in 1984 amber-phosphor (`#ffcf7b`) and CRT charcoal (`#1a1a16`) with `VT323` and `IBM Plex Mono` typography.
- **What the Lost Destination Represents:** On the `AMBER-OS` Disk Catalogue (`/`), clicking any missing disk or visiting an unwritten URL triggers a hardware-level `404` boot failure inside a floating 1984 CRT workstation. The terminal boots, malfunctions, physically shatters in slow motion, and pulls the visitor into a corrupted digital ruins battlefield to confront **NULL.exe** before escaping through an emerald portal back to `/`.
- **How Our Team Built It:** Built as a team of 2 during the 24-hour sprint using a zero-bundler **HTML / CSS / Vanilla ES Modules + Three.js** architecture, procedural HTML5 Canvas textures, and a custom WebAudio synthesizer.

---

## Tech Stack & 404 Routing Setup
- **Stack:** Vanilla HTML5, CSS3, JavaScript (ES Modules), [Three.js](https://threejs.org/) (`v0.170.0`), procedural WebAudio API, and a zero-dependency Node.js static server (`server.js`) for local testing.
- **How Real HTTP 404 Routing Works:**
  1. `vercel.json` sets `"cleanUrls": true` and `"trailingSlash": false`, serving `/`, `/archive`, and `/about` with **`HTTP 200`**.
  2. Any unmatched single-segment (`/disks/sector-04`) or nested (`/deep/missing/route`) path automatically serves root `404.html` with **`HTTP 404`** (never `200` or `302`).
  3. All styles, scripts, and links inside `404.html` use **root-relative paths** (`/css/404-3d.css`, `/js/main.js`, `/favicon.svg`, `/`) so nested missing URLs load assets cleanly with `HTTP 200`.

---

## Routes & Hidden Discovery

| Route | HTTP Status | Purpose |
| :--- | :---: | :--- |
| `/` | `200` | Old Computer Disk Catalogue with live category filters & search |
| `/archive` | `200` | Recovered 1984 field logs |
| `/about` | `200` | About AMBER-OS |
| `/disks/sector-04` | `404` | Missing disk route → triggers 3D CRT destruction & `NULL.exe` boss fight |
| `/deep/missing/route` | `404` | Nested missing route verification |

### Hidden Discovery (`DISK_84.IMG`)
Inside the 3D corrupted battlefield, a **hidden golden 5.25" floppy disk (`DISK_84.IMG`)** floats near the left perimeter of the arena. Walk near it or click directly on it to trigger a golden particle burst, spin-up animation, and reveal the secret message:
> *"TRACK 00 SURVIVED. THE ARCHIVE REMEMBERS EVERYONE WHO GOT LOST HERE."*

---

## Controls & Accessibility
- **Desktop:** `WASD` / `Arrow Keys` Move · `Space` or `Click` Fire Plasma Pulse · `Shift` Dodge · `Esc` Pause · `M` / `[ SOUND: ON/OFF ]` Toggle Audio
- **Mobile:** On-screen virtual joystick + `PULSE` and `DODGE` touch buttons
- **Always Escapable:** `[ HOME ]`, `[ SKIP INTRO ]`, and `[ SKIP GAME ]` are permanently accessible, and `prefers-reduced-motion` / WebGL-unavailable devices receive a clean safe-mode 404 screen.

---

## Run Locally & Verify HTTP 404

```bash
git clone https://github.com/K-Rahul-Satyam/404_page.git
cd 404_page
node server.js
```

Open `http://127.0.0.1:4040/` in your browser, or verify real HTTP status codes in a terminal:

```bash
curl -I http://127.0.0.1:4040/
curl -I http://127.0.0.1:4040/disks/sector-04
curl -I http://127.0.0.1:4040/deep/missing/route
```

---

## Honest AI Disclosure & Asset Credits
- **AI Tools Used:**
  - **Antigravity (Gemini):** Used for architecture planning, Three.js scene/destruction/boss-fight implementation, procedural WebAudio sound design, responsive CSS polish, README drafting, and HTTP 404 verification.
- **Open-Source & Asset Credits:**
  - **Three.js (`v0.170.0`)** — MIT License ([threejs.org](https://threejs.org/))
  - **Google Fonts (`VT323`, `IBM Plex Mono`)** — SIL Open Font License
  - **All 3D textures, SVG favicon, and WebAudio sound effects** — 100% procedurally generated in code for this sprint.

---

## Contributors
- **[@K-Rahul-Satyam](https://github.com/K-Rahul-Satyam)**
- **[@lohithakodani](https://github.com/lohithakodani)**
