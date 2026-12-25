# garv

My portfolio: what I've worked on, and how to reach me. Built with Next.js, TypeScript and plain CSS.

![The banner: a knight resting by a campfire in a snowy forest](docs/banner.png)

## What's in it

- **A campfire banner** that follows your local time, from dawn to night. Click or drag to push the fog around.
- **A live GitHub graph**, refreshed every hour, with a tooltip you can also use from the keyboard.
- **Project previews** that scroll through each landing page when you hover.
- **Embers and an ASCII footer** drawn on canvas, both of which react to the pointer.
- **Reduced motion support**: if your device asks for less motion, only simple fades remain.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000. Use `npm run build` for a production build. No environment variables are needed.

## Change it

| What | Where |
| --- | --- |
| Text, jobs, projects, links | `src/data/content.ts` |
| Page structure | `src/app/page.tsx` |
| Colours and layout | `src/app/globals.css` |
| Resume | `public/Garv_Thanvi_Resume.pdf` (keep the file name) |
| Banner artwork | `node scripts/render-campfire.mjs` |

Add `?hour=18.5` to the address to see the banner at a different time of day.

## Credits

Text animation by [Torph](https://github.com/lochie/torph). Typeface: [Geist](https://vercel.com/font).
