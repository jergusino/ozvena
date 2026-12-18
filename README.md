# Ozvena

A daily Slovak word game. Three short games every day, the same questions for everyone, a shared result card, and private leaderboards for friends.

**Ozvena** means *echo*. You shout an answer into the hills, and the echo tells you how many other people shouted the same thing.

| Mode | Goal | What the animation shows |
| --- | --- | --- |
| 🪁 **Šarkan** (kite) | Write the answer most people will write. | Your kite climbs over the village. The more players wrote the same, the more wind and the higher it flies, up to 500 m. A wrong answer means no wind. |
| 🦇 **Jaskyňa** (cave) | Write a correct answer almost nobody thinks of. | Your lantern goes down the cave. Deeper = rarer, up to 500 m. Each question hides one treasure worth 100. |
| 🚂 **Vlak** (train) | Name a thing from a year as close as possible to the target year. | Your train stops on a timeline. The gap to the station is your delay in years. |

Each mode has 3 questions with a 20–25 second timer. That makes about 3 minutes a day.

## Everything is done by AI

- **Questions:** every night a cron job asks an open-weight model (`gpt-oss-120b` on Cloudflare Workers AI) for tomorrow's questions, with seed answers and popularity guesses for each one. Code checks the output and throws away junk. A hand-checked backup bank fills any gap, so the game never breaks.
- **Answer checking:** a typed answer is first matched locally (diacritics, case, small typos). Anything new goes to the AI judge. It accepts typos, other grammatical cases, Czech and abbreviations, returns the proper Slovak name and guesses its popularity (or year). The verdict is cached, so everyone gets the same ruling for the same text.
- **Appeals:** if the judge rejects an answer, the player can tap "Nesúhlasím". Two other open models (Llama 4 Scout and Gemma) vote. Only if both accept it does the answer count, and then it counts for everyone. One appeal per question, at most 3 a day per player.
- **Scoring:** the AI's popularity guess counts as 25 "virtual players". Real answers take over as people play.
- **Moderation:** nicknames and group names are checked by a blocklist and the AI.

All models are open-weight and run on the Cloudflare free tier. No paid API keys.

## The 10 problems and how the game handles them

| # | Problem | Fix |
| - | --- | --- |
| 1 | Small market (5M Slovaks) | Works with very few players, because the AI guesses popularity until real data exists. Accepts Czech answers, so the Czech market is open too. |
| 2 | Ponor was first | Different game: 3 modes, two of which (Šarkan, Vlak) Ponor doesn't have. Groups take one tap to join through an invite link. |
| 3 | Feels like a copy | Own modes, own Slovak theme (salaš, caves, trains, Čičmany ornaments), own animations. |
| 4 | Slovak grammar breaks checking | Local matching without diacritics plus an AI judge that understands cases, typos and Czech. Rejected answers can be appealed to a panel of two other models ("Nesúhlasím"). |
| 5 | Content grind | The AI writes every day's set. Code validates it. The backup bank covers failures. |
| 6 | One known best answer | Šarkan and Jaskyňa are scored against other players, not fixed facts. Vlak uses a new target year every day, chosen from the middle of the answer spread, so there is no single "best" answer. |
| 7 | Googling | 20–25 s timer enforced on the server. The question text is only sent when your timer starts. Leaving the tab is shown as 👀 on the leaderboard. |
| 8 | Too many rules | One way to play everywhere: type one answer. Each mode has a one-line rule. |
| 9 | Too long | 3 × 3 questions, about 3 minutes. The weekly leaderboard sums days, so a skipped day doesn't knock you out. |
| 10 | Hype fades, costs | Runs entirely on free tiers. The AI budget is capped in code, so it never costs money. Streaks and "yesterday's echo" bring people back. |

## Privacy

- No e-mail, no login, no real names. Each browser gets a random secret; the server stores only its SHA-256 hash.
- The nickname is the only public thing. Players can delete all their data from the profile page.
- Typed answers are wiped after 30 days; only counts remain.
- Spam limits use a salted hash that changes every day and is deleted after 2 days. IP addresses are never stored.
- No cookies, no analytics, no ads, no third-party requests. Fonts are self-hosted (SIL Open Font License, see `public/fonts/LICENSE.txt`).
- Strict Content-Security-Policy, an API that only accepts the game's own origins (CORS allowlist), input length limits, and AI prompts that treat player text as data only.

## Look

Ozvena is printed like **modrotlač**, the Slovak indigo blueprint cloth on the UNESCO heritage list. White resist on indigo, in a few shades of dye, carries everything. One extra ink, **saffron**, does three jobs only: it marks *you* (your kite, your lantern, your train, your row), *now* (the active tab, the timer running out) and *the next thing to press*. Linen and mist are quiet neutrals for zebra rows and secondary text. Folk ornaments (kite, rosette, sun-lantern, tulip, sprig, cottage, bell tower) are stamps from `public/motifs.js`, slightly chewed by an ink filter; mountains are shaded with dotted contour lines, meadows are printed in border rows. Cards are pinked or hand-pressed, outlines are stitches, motion is stepped like a print run.

Each game shows one idea, nothing more:

- **Šarkan:** the cave turned upside down. A kite flies over the village and every band of sky is one dip lighter, edged with printed clouds. The more players wrote what you wrote, the higher it climbs. The three most common answers are listed under it.
- **Jaskyňa:** the cave is a dye vat. Every chamber is one more dip, so rarer answers sink your lantern into darker indigo.
- **Vlak:** your train stops on a timeline; the gap to the station is your delay in years.

The day itself is a print: the home screen shows a 3×3 swatch, one stamped square per answer, filling in as you play.

The layout is one design at every size, not a phone layout stretched or cropped:

- **Scenes** are drawn edge to edge for the screen they are on. The story stays in a 400-wide band in the middle and the landscape simply continues to the sides, so a wide screen sees more country, never a framed or cut-off picture.
- **Play screens** follow Krillion's pacing. Each scene is a tall (or, for Vlak, long) world and the camera travels with your kite, lantern or train, so 100 m is about a third of the screen and the zones are far apart. A thin ruler on the right edge carries a saffron "TY" marker; zone borders are dashed hairlines with small caps, plus a few notes along the way. A slim bar on top shows the instrument (height, depth or year), progress and points. The question card sits under it, the answer field is docked at the bottom, and the result (and the end-of-game summary) is printed straight onto the scene with one button below.
- **Home** is a printed valley across the full width with the day's title and one stamped button, then a single centred column: the games, today's print, the leaderboard.
- **Navigation** is a stitched dock at the bottom on phones and moves into the masthead from 900 px. Leaderboard, leagues and profile split into two columns there.

Sharing makes a 1080×1350 picture (`public/share-card.js`): your day as a printed swatch, drawn from your scores, ready for Instagram stories.

### Credits

Train silhouettes (`public/icon-paths.js`):

- Steam locomotive and coal wagon: [game-icons.net](https://game-icons.net) by Lorc, Delapouite and other authors, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).

## Stack

- **GitHub Pages** – the game page (`public/`), published by `.github/workflows/pages.yml` on every push
- **Cloudflare Workers** – the API at `ozvena-api.jergusino.com` (`src/`), deployed by `.github/workflows/api.yml`
- **Cloudflare D1** – SQLite database (`schema.sql`)
- **Cloudflare Workers AI** – `@cf/openai/gpt-oss-120b` and `@cf/openai/gpt-oss-20b` (Apache 2.0)
- Plain HTML, CSS and JavaScript. No framework, no build step. Fonts: Young Serif and Atkinson Hyperlegible Next (OFL).

All of this fits in the Cloudflare free plan. The daily AI budget (`AI_DAILY_BUDGET`, default 9 000 of the free 10 000 neurons) is checked before every call. When it runs low, the judge switches to the smaller model, and only already-known answers count.

## Run it locally

```bash
npm install
npm run dev        # local D1 + offline AI mock, http://localhost:8787 (the worker also serves the page)
npm test           # unit tests
```

## Deploy your own

```bash
npx wrangler login
npx wrangler d1 create ozvena          # put the id in wrangler.jsonc
npm run db:init
npx wrangler secret put ADMIN_TOKEN    # any long random string
npx wrangler secret put LIMIT_SALT     # any long random string
npm run deploy
# make the first day right away instead of waiting for the nightly cron:
curl -X POST "https://<your-worker>.workers.dev/api/admin/generate?day=$(date +%F)" -H "x-admin-token: <ADMIN_TOKEN>"
```

### From GitHub

- **Page:** Settings → Pages → Source: *GitHub Actions*, custom domain `ozvena.jergusino.com` (DNS: `CNAME ozvena → <user>.github.io`, not proxied).
- **API:** add repository secrets `CLOUDFLARE_API_TOKEN` (Workers Scripts, D1, Workers AI edit) and `CLOUDFLARE_ACCOUNT_ID`. Tests run on every push and pull request; the API deploys from `main` after they pass.
- If you host the page somewhere else, set `ALLOWED_ORIGINS` in `wrangler.jsonc` and `API_BASE` in `public/app.js`.

## Project layout

```
src/index.js     API routes, cron
src/content.js   daily question generation + validation
src/ai.js        Workers AI calls: generator, judge, moderation, budget
src/scoring.js   scoring for all modes (unit-tested)
src/fallback.js  hand-checked backup questions
public/          the game: app.js, scenes.js (animated scenes), motifs.js (modrotlač stamps),
                 share-card.js (share picture), styles.css, fonts/
schema.sql       database
test/            unit tests
```

## License

MIT
