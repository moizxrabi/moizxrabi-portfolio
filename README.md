# MOIZ® — Creative Developer & Digital Artist Portfolio

A self-contained, gallery-style portfolio built with vanilla HTML, CSS, JavaScript and a custom **Three.js / WebGL** sculpture. No build step, no npm, no external CDN required — everything (including fonts and Three.js) lives on D drive so it works offline and deploys anywhere.

## Open it

Double-click `index.html`. That's it.

Or serve locally if you prefer:

```powershell
cd "D:\Code\Open code projects\portfolio"
npx serve .
```

## What's inside

| File | Purpose |
| --- | --- |
| `index.html` | Semantic markup, three art-directed project illustrations, all content & links |
| `styles.css` | Design system, typography, editorial grid, responsive layout, motion |
| `app.js` | Custom GLSL shader sculpture, scroll choreography, cursor, reveals, menu |
| `vendor/three.min.js` | Local Three.js r150 (offline-ready) |
| `fonts/*.woff2` | Local Instrument Serif, Syne & Manrope fonts |

## Highlights

- **Living WebGL centerpiece** — procedural simplex-noise displacement with analytic normals, iridescent fresnel shading, geometric cages, orbital rings and stardust; reacts to pointer movement and scroll.
- **Confident editorial identity** — obsidian + vermilion, huge Syne display + expressive Instrument Serif italics, film-grain overlay, kinetic marquee, scroll progress.
- **Interactive work gallery** — pointer-driven depth parallax on each project artwork, light-sweep & accent-glow hover, magnetic buttons, animated nav underlines, direct links to all three live builds. Uses the native system cursor (no fake cursor overlay).
- **Accessible & respectful** — semantic landmarks, keyboard-focusable menu (Esc closes), `prefers-reduced-motion` static render, pause when tab hidden, responsive down to small phones.

## Customize

- Name, copy, projects, email and social links: edit `index.html` (search for `MOIZ`, `moizxrabi@gmail.com`, `achiles566`).
- Colours & type scale: `:root` at the top of `styles.css`.
- Sculpture shape, palette & camera: uniforms / `render()` in `app.js`.

## Deploy

Upload the whole folder to GitHub Pages, Netlify, Vercel or any static host. Because all assets are relative paths, it works at both a root domain and a `/repo-name/` subpath.

To replace the old portfolio at `D:\Code\website\portfolio website`, copy `index.html`, `styles.css`, `app.js`, `vendor\` and `fonts\` there (keep a backup of the original first).
