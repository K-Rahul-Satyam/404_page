# AMBER-OS — Cinematic 3D 404 Experience

Built for the **haX.baby 404 Hackathon (Transmission #002)** under **World 04-C: Old Computer ("Insert Disk 404")**.

When a visitor hits any missing URL, a floating 1984 vintage CRT computer boots up, malfunctions, physically shatters into 3D debris, and pulls the visitor into a corrupted digital battlefield to face **NULL.exe** before escaping through an emerald portal back home.

---

## Routes & URLs

| Route | Status | Description |
| :--- | :---: | :--- |
| `/` | `200 OK` | Retro Old Computer Disk Catalogue (with category filters & search) |
| `/archive` | `200 OK` | Recovered 1984 field logs |
| `/about` | `200 OK` | Project overview |
| `/disks/sector-04` (or any missing path) | `404 Not Found` | Real HTTP 404 cinematic 3D CRT destruction & mini boss fight |
| `/deep/missing/route` | `404 Not Found` | Nested missing route verification (loads all root-relative assets cleanly) |

---

## Hidden Discovery

Inside the 3D corrupted battlefield, a **hidden golden 5.25" floppy disk (`DISK_84.IMG`)** floats near the left perimeter of the arena.
- **How to find it:** Walk near it or click directly on it during the fight.
- **Reward:** Triggers a golden particle burst, spin-up animation, and reveals the secret message:
  > *"TRACK 00 SURVIVED. THE ARCHIVE REMEMBERS EVERYONE WHO GOT LOST HERE."*

---

## Controls

- **Desktop:** `WASD` / `Arrow Keys` Move · `Space` or `Click` Fire Plasma Pulse · `Shift` Dodge · `Esc` Pause · `M` Toggle Sound
- **Mobile:** On-screen virtual joystick + `PULSE` and `DODGE` touch buttons
- **Escape Anytime:** `[ HOME ]`, `[ SKIP INTRO ]`, and `[ SKIP GAME ]` are always accessible.

---

## Run Locally (True HTTP 404)

```bash
node server.js
```

Open `http://127.0.0.1:4040/` or verify real HTTP 404 headers:

```bash
curl -I http://127.0.0.1:4040/disks/sector-04
curl -I http://127.0.0.1:4040/deep/missing/route
```

---

## Fast Deploy

Configured with `vercel.json` (`cleanUrls: true`) and root `404.html`:
- **Vercel:** `npx vercel --prod` (or import the GitHub repo at [vercel.com/new](https://vercel.com/new))
- **Netlify / Cloudflare Pages:** Connect the GitHub repo with build command *none* and publish directory `.`

---

## Credits & AI Disclosure

- **3D Engine:** [Three.js](https://threejs.org/) (`v0.170.0` via ES module importmap)
- **Fonts:** `VT323` and `IBM Plex Mono` via Google Fonts
- **Audio & Textures:** 100% procedural WebAudio synthesizer and HTML5 Canvas textures (zero external audio/image packs)
- **AI Assistance:** Built with Antigravity (Gemini) for 3D scene architecture, WebAudio synthesis, responsive UI, and HTTP 404 verification.
