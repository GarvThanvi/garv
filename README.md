# garv

My portfolio: what I've worked on, and how to reach me. Built with Next.js, TypeScript and plain CSS.

![The banner: a knight resting by a campfire in a misty forest](docs/banner.png)

## What's in it

- **Morning, evening and night**: the page takes its colours from your local time. The button by my name turns the earth to the next one: the stars wheel and the sun or moon goes down, in the banner and behind the whole page.
- **A campfire banner** that follows your local time. Click or drag to push the fog around. Tap the knight and he shares a thought; tap the fire and see.
- **A forest behind the banner**: tap the banner three times quickly (anywhere but the fire) and you're the knight, on foot in 3D. Six people live there, each busy with something and happy to talk. Sit by the fire, fish, ring the bell. Works with a keyboard and mouse or two thumbs. Everything in it, sounds included, is made in code, and none of it loads until you tap.
- **A live GitHub graph**, refreshed every hour, with a tooltip you can also use from the keyboard.
- **Project previews** that scroll through each landing page when you hover.
- **Embers and an ASCII footer** drawn on canvas, both of which react to the pointer.
- **Fast on slow phones and networks**: the text and a still of the banner come first, and everything that moves joins in after.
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
| Jobs, projects, skills, links, what the knight says | `src/data/content.ts` |
| Intro text | `src/app/page.tsx` |
| Search description and link preview | `src/app/layout.tsx`, `src/app/opengraph-image.tsx` |
| Skill icons | `src/data/icons.ts` |
| Page structure | `src/app/page.tsx` |
| Colours and layout | `src/app/globals.css` |
| Resume | `public/Garv_Thanvi_Resume.pdf` (keep the file name) |
| Morning, evening and night themes | `src/components/clock.ts`, colours in `globals.css` |
| What the people in the forest say | `src/data/folk.ts` |
| The forest itself | `src/world/`: `land.ts` for the ground and where things stand, `huts.ts`, `people.ts`, `life.ts` for what everyone does, `props.ts` for what he holds, `chart.ts` for the map, `game.ts` for the controls, camera and how much detail each device gets, `lens.ts` for the glow and the dots |
| Buttons and words over the forest | `src/components/World.tsx`, `src/app/world/world.css` |
| Banner animation | `src/components/Campfire.tsx` |
| Banner artwork | the knight in `scripts/campfire-model.mjs`, the trees in `scripts/campfire-assemble.mjs`, then run `node scripts/render-campfire.mjs` |
| Banner stills shown while the page loads | `src/assets/banner-*.webp`: the banner at 9:30, 18:12 and 23:00 with no sun, moon, stars or fire. Retake them if the artwork changes |

Add `?hour=18.5` to the address to see the page at a different time of day.

## Credits

Text animation by [Torph](https://github.com/lochie/torph). Typeface: [Geist](https://vercel.com/font). The forest runs on [three.js](https://threejs.org). Skill and social logos: [Simple Icons](https://simpleicons.org).
