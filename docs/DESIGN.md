# Design

## Where the styles are

- Site: `src/app/(frontend)/styles.css` (Tailwind 4, tokens in `@theme`).
- Admin: `src/app/(payload)/custom.scss`.
- Fonts: Saans, Inter, Source Serif 4 (`public/fonts/`).
- Components: `src/components/frontend/`. Buttons come from the shared fields in `src/fields/cta.ts`.

## Colour

- Each site sets its colours in the CMS: main colour (text, borders, navigation), main background colour, and additional colours. Defaults are in `src/lib/site-colors.ts`.
- **Text is in the main colour.** On a dark surface it takes the colour of that surface's text.
- **An accent is an underline or a surface**, never the colour of the text.
- Underline in rich text: `src/lib/lexical-text-color.ts`. Hero headings: `.hero-underline-*`.

## Layout

- Spacing uses the tokens `--spacing-section`, `--spacing-grid`, `--spacing-card` and `--spacing-content`.
- Check each change at desktop width and at 390 px.
