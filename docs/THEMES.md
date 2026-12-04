# Themes

RecompReady wears SWS's themes as the other scarletnx.dev sites do (wimsy-core's `docs/THEMES.md`): Sepia, Wimsy and
Fuddles, each in Auto (the system's light or dark), Light and Dark, and Default, dark only. Sepia in Auto is what a
reader sees until they pick, and a pick made on any of those sites holds here too.

| Piece | What it does |
|---|---|
| `scripts/sws/sync.sh WIMSY_CORE_CHECKOUT` | copies wimsy-core's `tracer/site/sws/<id>.css` into `src/features/sws/shared/themes.ts`, each role renamed `--sws-<role>`, in the order of Tracer's picker; run it again when wimsy-core changes a theme or adds one |
| `src/app/sws/theme.css/route.ts` | the reader's pick as a stylesheet, from their `sws_theme` and `sws_mode` cookies, `Cache-Control: private, no-cache` and `Vary: Cookie` so no cache gives one reader's to another |
| `src/app/globals.css` | the app's tokens (`--background`, `--primary`...) take the roles, Sepia's values standing in until that stylesheet loads |
| `src/features/sws/client/SwsPicker.tsx` | the picker in the navbar and the footer: links to `https://issues.scarletnx.dev/sws/<theme>` and `/<mode>`, whose nginx sets the cookie for all of scarletnx.dev and sends the reader back (wimsy-core's `dist/freebsd/tracer-nginx.conf` lists recompready. among the sites it returns to) |
| `src/components/ThemeProvider.tsx` and `SWS_FIRST_PAINT` | the class `light` or `dark` of the pick's mode, which the components' `dark:` styles read, set before the first paint; Auto leaves it to the system |
| `src/features/sws/client/OldSwitch.tsx` | the app's old light and dark switch kept its choice in localStorage: a reader who chose Light or Dark there and has no mode yet gets that mode once, with a note saying so, and the old key goes |

The navbar and the footer take only tokens; `src/components/navbar/tokens.test.ts` fails on a Tailwind palette colour
there. The two sides of the pull request page's charts, main and a pull request, are colours of their own
(`--chart-main`, `--chart-pr`), checked against each theme's background, since SWS has no categorical pair.
