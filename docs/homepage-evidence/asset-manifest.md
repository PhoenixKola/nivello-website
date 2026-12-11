# Homepage asset manifest

All runtime art is original, generated for this task through the owner's signed-in Codex CLI (local bridge `tools/codex-imagegen/`, invoking model `gpt-6.1-sol`; Codex does not report the internal image model). Prompts: `prompts/`. Full provenance (prompt, reference image, thread id, time): `generation-log.md`. Raw PNG originals: `raw/` (local only, git-ignored). Processing: `process-assets.mjs` (Sharp, WebP; both cut-outs are cropped to one shared box so the light and dark screens register within 1 px; screen rectangle in `geometry.json`).

Rights: original generated artwork, no third-party stock, no hotlinks. No logo, client screenshot, client photo or private data was sent to Codex (the hero logo carousel reuses the existing approved files in `public/client-logos/` unchanged); prompts were text only or referenced earlier generated frames. Client screenshots on the display are the existing approved files in `public/work-*.webp` (the ProGreen app uses the existing redacted file). Generated scenery is conceptual and labelled as such on the page; it is not evidence of client properties. Interface text, the Nivello mark and all UI are live DOM, never generated.

Fallback for every image: solid colour behind CSS backgrounds (room: #ece7df / #0b1226; screen: #dcdad5), so content never depends on an image loading.

| Runtime file | Size | Alpha | Bytes | Source | Purpose |
|---|---|---|---|---|---|
| public/home/demo-glaze.webp | 320×320 | no | 11.8 KB | raw/f3-fornace-glaze.png | Photo for the fictional Fornace concept demo. |
| public/home/demo-hero.webp | 560×700 | no | 25.5 KB | raw/f1-fornace-hero.png | Photo for the fictional Fornace concept demo. |
| public/home/demo-wheel.webp | 320×320 | no | 8.4 KB | raw/f2-fornace-wheel.png | Photo for the fictional Fornace concept demo. |
| public/home/launch-photo.webp | 520×347 | no | 6.8 KB | raw/l1-launch-photo.png | Generic placeholder photo inside the launcher layout mock. |
| public/home/launch-sketch.webp | 520×347 | no | 12.5 KB | raw/l2-launch-sketch.png | Sketch-paper texture for the "not sure yet" launcher layout. |
| public/home/studio-object-dark-1440.webp | 1440×791 | yes | 52.2 KB | raw/d1-desk-dark.png | Studio desk + monitor cut-out, dusk (alpha). Edited from c2-studio-walnut. |
| public/home/studio-object-dark-820.webp | 820×450 | yes | 22.7 KB | raw/d1-desk-dark.png | Studio desk + monitor cut-out, dusk (alpha). Edited from c2-studio-walnut. |
| public/home/studio-object-light-1440.webp | 1440×791 | yes | 55.4 KB | raw/d2-desk-light.png | Studio desk + monitor cut-out, daylight relight (alpha). Edited from d1. |
| public/home/studio-object-light-820.webp | 820×450 | yes | 25.1 KB | raw/d2-desk-light.png | Studio desk + monitor cut-out, daylight relight (alpha). Edited from d1. |
| public/home/studio-room-dark-1280.webp | 1280×720 | no | 18.0 KB | raw/d3-room-dark.png | Empty studio at dusk (desk removed). Edited from c2-studio-walnut. |
| public/home/studio-room-dark-1920.webp | 1672×941 | no | 27.8 KB | raw/d3-room-dark.png | Empty studio at dusk (desk removed). Edited from c2-studio-walnut. |
| public/home/studio-room-dark-portrait.webp | 820×1457 | no | 21.5 KB | raw/d5-room-dark-portrait.png | Mobile background, dusk. Reference-conditioned on d3. |
| public/home/studio-room-light-1280.webp | 1280×720 | no | 35.8 KB | raw/d4-room-light.png | Empty studio in daylight. Edited from d3. |
| public/home/studio-room-light-1920.webp | 1672×941 | no | 52.9 KB | raw/d4-room-light.png | Empty studio in daylight. Edited from d3. |
| public/home/studio-room-light-portrait.webp | 820×1457 | no | 40.6 KB | raw/d6-room-light-portrait.png | Mobile background, daylight. Reference-conditioned on d4. |
| public/home/world-consteam-1024.webp | 1024×576 | no | 15.0 KB | raw/w-consteam.png | Conceptual facility-services scenery for Consteam (cleaning & maintenance, per project copy). |
| public/home/world-consteam-1920.webp | 1672×941 | no | 28.4 KB | raw/w-consteam.png | Conceptual facility-services scenery for Consteam (cleaning & maintenance, per project copy). |
| public/home/world-gjergj-jozef-kola-1024.webp | 1024×577 | no | 19.0 KB | raw/w-gjergj-jozef-kola.png | Conceptual literary study scenery for the author site. |
| public/home/world-gjergj-jozef-kola-1920.webp | 1671×941 | no | 38.5 KB | raw/w-gjergj-jozef-kola.png | Conceptual literary study scenery for the author site. |
| public/home/world-le-camelie-1024.webp | 1024×576 | no | 15.8 KB | raw/w-le-camelie.png | Conceptual guest-accommodation scenery for Le Camelie (not the property). |
| public/home/world-le-camelie-1920.webp | 1672×941 | no | 33.4 KB | raw/w-le-camelie.png | Conceptual guest-accommodation scenery for Le Camelie (not the property). |
| public/home/world-progreen-1024.webp | 1024×576 | no | 43.0 KB | raw/w-progreen.png | Conceptual landscaping/construction scenery for ProGreen (not the client property). |
| public/home/world-progreen-1920.webp | 1672×941 | no | 85.6 KB | raw/w-progreen.png | Conceptual landscaping/construction scenery for ProGreen (not the client property). |
| public/home/world-rombo-nord-1024.webp | 1024×576 | no | 31.7 KB | raw/w-rombo-nord.png | Conceptual seaside hospitality scenery for Rombo Nord (not the venue). |
| public/home/world-rombo-nord-1920.webp | 1672×941 | no | 66.6 KB | raw/w-rombo-nord.png | Conceptual seaside hospitality scenery for Rombo Nord (not the venue). |
| public/home/world-your-assist-in-italy-1024.webp | 1024×576 | no | 25.8 KB | raw/w-your-assist-in-italy.png | Conceptual Florence consultancy scenery for Your Assist in Italy. |
| public/home/world-your-assist-in-italy-1920.webp | 1672×941 | no | 56.3 KB | raw/w-your-assist-in-italy.png | Conceptual Florence consultancy scenery for Your Assist in Italy. |

Unused candidates kept for the record: raw/a1-atelier.png, raw/a2-workbench.png, raw/a3-gallery.png (first-round gallery direction, replaced after owner review because the plinth and architectural model read as an architecture studio, not a tech studio), raw/b1–b6 (gallery cut-outs and rooms, replaced), raw/c1-studio-oak.png (daylight studio candidate, not selected). Selected master frame: raw/c2-studio-walnut.png.
