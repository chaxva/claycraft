# HyggeMakers (hyggemakers.com)

Craft designs and tutorials website, with one section per craft.

- Content: `src/designs.json`. Each design has `"section"`: `"clay"` (default) or `"sashiko"`.
- Sections are defined in `SECTIONS` in `src/build.py` (hub pages at `/clay/` and `/sashiko/`, own Pinterest link, own color).
- Design pages live at `/<slug>/` for every section, so links already pinned on Pinterest keep working.
- Optional `"facts"`: list of `[label, value]` pairs to replace the default Difficulty / Time / Drying / Cost boxes (useful for sashiko, e.g. `["Fabric", "Indigo cotton"]`).
- Colors: site = sage, Clay = terracotta, Sashiko = indigo (`docs/css/style.css`).
- Build: `python3 src/build.py` (writes the site into `docs/`)
- Hosting: GitHub Pages from `main` / `docs`
- Sashiko pattern maker: `src/maker.html` (page), `docs/js/sashiko-core.js` (geometry, PDF), `docs/js/sashiko-maker.js` (controls), `docs/css/maker.css`. Its name is `MAKER` in `src/build.py`. Give a design `"maker": "p=shippo&r=80"` to open the tool with those settings.
