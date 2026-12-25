# Garv Thanvi, portfolio

Next.js (App Router), TypeScript, plain CSS.

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # production build
```

- Text: `src/data/content.ts` (page structure is in `src/app/page.tsx`)
- Resume: replace `public/Garv_Thanvi_Resume.pdf`, keeping the name
- Colours: the variables at the top of `src/app/globals.css`
- Banner: the artwork is rendered by `node scripts/render-campfire.mjs` (trees in `campfire-assemble.mjs`), then animated in `src/components/Campfire.tsx` and dithered in `dither.ts`. Add `?hour=18.5` to the address to preview a time of day
