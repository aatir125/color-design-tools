# Colour Design Tools

Six free colour tools for designers and developers, as a static website hosted on GitHub Pages. Everything runs in the browser — no sign-up, no ads, no tracking, no backend, no database, no paid APIs.

Live site: https://aatir125.github.io/color-design-tools/

## Tools

| Page | What it does |
| --- | --- |
| `index.html` | Home page with a card for each tool |
| `color-picker.html` | Colour picker showing HEX, RGB, HSL and CMYK values with copy buttons and preset swatches |
| `palette-generator.html` | 5-colour palettes from a base colour: complementary, analogous, triadic, monochrome and random; lock individual colours, copy all, export as CSS variables |
| `gradient-generator.html` | Linear gradient builder with 2–5 colour stops, angle/direction, live preview and copyable CSS |
| `contrast-checker.html` | WCAG 2.1 contrast checker: exact ratio plus AA/AAA pass/fail for normal and large text, with a live text sample |
| `color-converter.html` | HEX ↔ RGB ↔ HSL converter in all directions, with copy buttons on every value |
| `color-name-finder.html` | Nearest named colour from the 148 CSS named colours, plus the nearest Tailwind CSS v3 palette colour (22 hues × shades 50–950) |

## Files

- `styles.css` — shared styles (system fonts, card layout, responsive)
- `tools.js` — shared colour maths as pure functions, exported with a UMD pattern (`typeof module` check) so it works in the browser and in Node
- `test.js` — Node tests for the core maths (not part of the published site)
- `sitemap.xml` — every page under the site's base URL

## How the tools work

- **Conversions:** standard RGB ↔ HEX and RGB ↔ HSL maths. HSL saturation/lightness are rounded to one decimal place, so an RGB → HSL → RGB round-trip can shift a channel by 1 (e.g. #3B82F6 → #3B83F6) — normal rounding, invisible to the eye.
- **Contrast:** WCAG 2.1 relative luminance and ratio `(L1 + 0.05) / (L2 + 0.05)`. Black on white is 21:1; grey #808080 on white is 3.95:1. AA needs 4.5:1 (normal) / 3:1 (large); AAA needs 7:1 (normal) / 4.5:1 (large).
- **Palettes:** built from the base colour's hue on the 360° wheel — complementary (+180°), analogous (±30°/±60°), triadic (+120°/+240°), monochrome (same hue, five lightness levels), random.
- **Name finding:** straight-line (Euclidean) distance in RGB space against the 148 CSS named colours and the 242-colour Tailwind v3 default palette.

## Tests

```bash
node test.js
```

56 checks, all passing. They cover known values: #FF0000 → RGB(255, 0, 0) and HSL(0, 100%, 50%), black vs white contrast = 21:1, #808080 vs white ≈ 3.95:1, palette size and HEX validity, gradient CSS output, and nearest-name lookups (#FF0000 → red, #EF4444 → red-500).

## Deploy to GitHub Pages

1. Create a public GitHub repository named `color-design-tools`.
2. Upload the site files (`index.html`, `styles.css`, the six tool pages, `tools.js`, `README.md`, `sitemap.xml`). Do **not** upload `test.js`.
3. In the repository, go to **Settings → Pages**, set the source to **Deploy from a branch**, choose the `main` branch and the `/ (root)` folder, and save.
4. The site will be live at `https://aatir125.github.io/color-design-tools/` within a few minutes.
