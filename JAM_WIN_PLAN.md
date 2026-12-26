# Snow Surprise (RUN Winter Jam) — Win Plan

_Last updated: Dec 23, 2026 · Working folder: `C:\Users\Aditya Dev Sharma\Desktop\gamedev`_

---

## 1. The jam in one page

| Item | Detail |
|---|---|
| Jam | **Snow Surprise** — RUN "Winter Jam" (Series Entertainment) |
| Theme | **Snow Surprise** — something unexpected waiting in the snow (gift, monster, secret, twist) |
| Entry window | Dec 17, 2026 12:00 PT → **Jan 11, 2027 12:00 PT** (if you're on IST that's **Jan 12, 1:30 AM**) |
| Time left from today | ~19 days (hard deadline; late = disqualified) |
| Build tools | **Game Studio** (browser, cloud AI builder) **or** **rundot CLI** (local project + AI coding agent, e.g. Claude/Cursor/Codex — or me) |
| Entry format | **Games only** this jam (no videos/stories categories). New games, or a substantial new themed mode/event added to an existing game. |
| How to enter | 1) Build around the theme → 2) Game is **public and approved** on RUN → 3) Creator Hub → **Enter the jam** on the Snow Surprise card → pick the game. Publishing alone does **not** enter you. Updates never reset your entry. |
| Judging | **10 Editor's Choice** prizes, picked by the RUN team: **40% metrics** (size + retention of player base), **40% editor judgment** (fun, polish, originality, hook, hit potential), **20% creative use of theme**. |
| Community | **Community Choice**: most votes Jan 11–15 (noon PT). Each user can cast **1 vote per entry per calendar day (UTC)**, up to **10 votes/day total**. An entry can win both. |
| Prize pool | **$20,000** — 1st $10,000 · 2nd $3,000 · 3rd $2,000 · 4th $1,000 · 5th $850 · 6th $700 · 7th $600 · 8th $500 · 9th $450 · 10th $400 · Community Choice $500 |
| Cost / credits | Free to enter. **50,000 free credits** by signing up with email on the jam page (code emailed; redeem via CLI). More credits appear via Discord / quests during the jam. |
| Eligibility | 18+ (or age of majority), valid email, resident of a country where RUN can legally pay via Tipalti. No banned accounts. Original ideas only: no 1:1 clones, no copyrighted names/art. |

**Rule traps to avoid**
- Vote gaming (bots, alt accounts, vote trading, **incentivized voting**) = disqualification. Encouraging people to vote is fine; paying/rewarding them for votes is not.
- Missing the Creator Hub "Enter the jam" step = not entered, even if public.
- Asset/art originality: everything must be ours or generated/licensed for RUN. No famous characters, no "1:1 clone" of an existing game.
- Public release goes through RUN review → allow buffer time; submit the entry the moment it is approved public.

---

## 2. What actually wins (evidence from RUN's earlier jams)

### 2.1 October Jam: Monster Mash (the closest analog)
- **Scale:** 1,533 entries from 986 creators, $30,000 prizes, 310,000+ plays, 27,000+ votes in 25 days. Expect Winter Jam to be similarly crowded (likely 1,000+ games). Top 10 = roughly the top 0.7%.
- **Winners and why they won**
  - **MONSTER CONGA! ($15,000)** — one-finger arcade: lead a conga line of monsters; dodge the Keeper's lantern; at the milestone "midnight" every grave bursts open and scores double. Shop + rewarded ads + "Party Pack". _Read: instantly readable hook, juicy escalation moment, simple control, meta economy._
  - **The Humans Are Coming ($3,000)** — story campaign + nightly endless waves + daily leaderboard + "send a friend a link that mashes your monster into theirs." _Read: retention + virality loops built in._
  - **Mawborn ($2,000)** — dark-fantasy action RPG with body-part builds, missions, pet, endless dungeon. _Read: depth and content volume._
  - **Tap Tap Terror ($1,200)** — rhythm arm-wrestling with leaderboards, **race ghosts, live 1v1 duels**. _Read: async + live competition._
  - **Grayford: Undead Open World Hustle ($800)** — comedic open-world pixel job sim. _Read: humor + a unique world._
  - Special awards: Most Sticky (**Night of Spiders** — daily reason to return), Best Monetization, Best Social Features (co-op **FRAGTOWN**), Best Use of Theme (**Not on the List**). Three awards went to repeat top creator **saizuo**; two to **jollyghost505**.
- **Community Vote winners:** GULP ($2,000, 3-minute rounds, online or solo), Tag Team Terror, HollowHeart — broad, immediately playable, social.

### 2.2 Earlier jams
- **Idle Hands** (116 entries): idle games.
- **Stay Awhile Cozy Jam** (55 entries): 1st = **Little Light Shop** (paint glowing stained glass by night, sell by day).
- **September Jam** (100 entries).

### 2.3 RUN's own post-mortems (what they reward)
- **Harbormaster Dev Diary** (RUN.sterf, Dec 2026): went from prototype to **~3,200 players, 35% D1 retention, $2,457 in purchases** in ~3 weeks by:
  - publishing early and **reading the tutorial funnel every version** (every drop-off cliff = a bug or an unclear step),
  - fixing a tutorial: completion **49% → 73% → 84%**; adding an always-visible **GOAL strip** (a "what am I saving for next?" tentpole) gave **35% D1 vs 22%**,
  - A/B testing, local notifications, in-world purchase signs, replying to every comment, fixing deadlocks players reported.
- **Tutorials That Don't Suck, Part 2**: players quit where the game **stops them, hides the next tap, or makes them wait**. First screen = the game, one thing to tap; goals with one action each; highlight the next tap in one strong color; show have/need; track each tutorial step; test on a real phone.
- **Your Game Is Not Ugly, It Is Unfinished** (RUN team): 7 polish layers — locked palette + shape language, pipeline (DPR clamp 2, crisp rendering), grounding (parallax, gradients, shadows), **juice** (hitstop, camera kick, easing, squash), **sequenced effects** (flash → spikes → sparks → ring → smoke; mixed sizes), **UI presentation** (2 fonts, tabular numerals, 8px grid, counters that tick), and **eyes on screenshots** (change → look → direct → repeat).
- **Why Telling an AI "No" Broke My Game**: pipeline **references → assets → game → sounds → efficiency**; give the AI concrete references and stage-by-stage direction; don't say "no procgen" when you mean "no procedural graphics".
- **Designing for the Thumb**: one-thumb controls in the bottom half, 44–48px tap targets, progressive disclosure, autosave, resume instantly.
- **Getting to your first 100 players**: Discord first; raw 15-second gameplay clips with the coolest 2 seconds in frame #1; "X meets Y" captions; in-game share links + QR + launch intents (`RundotGameAPI.social.shareLinkAsync`, reward loops).

### 2.4 The winning formula distilled
1. **A one-sentence hook you can picture instantly** (and show in a 512×512 thumbnail).
2. **One-thumb control, fun in the first 10 seconds**, no text wall before play.
3. **A spectacle moment** ("midnight double points", the yeti eruption) people clip and share.
4. **A reason to come back tomorrow**: daily seed/gift, streak, GOAL strip, journal silhouettes, leaderboard rank.
5. **Inevitability of "one more run"**: short sessions, fast restart, streak multiplier.
6. **Polish that reads as a real game**, not a vibe-coded demo: locked art direction, audio, juice, no default fonts/colors.
7. **Ship early, run live ops**: metrics are 40% of the score; every day public = more plays, more D1 data, more votes later.

---

## 3. Candidate concepts (scored)

Scores 1–10. Weights mirror judging: Metrics ×2, Editor ×2, Theme ×1; Feasibility and Virality are "can we actually win with it in 19 days."

| # | Concept (one-line hook) | Metrics | Editor | Theme | Feasibility | Virality | Verdict |
|---|---|---|---|---|---|---|---|
| 1 | **Under the Snow** — dig up buried treasure and weird relics before you wake the thing sleeping beneath the snowfield; bank your haul or dig once more. | 9 | 8.5 | 10 | 7.5 | 8.5 | **Primary pick** |
| 2 | **SURPRISE! (Yeti pop-out)** — you're the yeti under the snow; pop out at the perfect moment to launch passing skiers into orbit. | 7 | 7.5 | 8 | 9.5 | 8.5 | Best low-risk fallback; crowded theme space |
| 3 | **Snowblind** — downhill roguelite on a snowed-under mountain: every fork hides something (ramp, rock, gift, sleeping yeti); read the cues, survive. | 7 | 8.5 | 9 | 6.5 | 9 | High hook, fairness/physics tuning risk |
| 4 | **Snowed In** — every day something new is buried at your cabin door (a penguin, a vending machine, a UFO). Dig it out, decide what to do with it. | 7.5 | 7 | 9.5 | 8.5 | 8.5 | Charming daily-habit game; less kinetic "fun" |
| 5 | **What Bites? (ice fishing)** — drill holes in the frozen lake; collect 60 weird catches before you hook the leviathan. | 8 | 7 | 7 | 8.5 | 7.5 | Same loop as #1 but weaker theme fit |
| 6 | **The Thing Under Millbrook** — something tunnels under the village; see only its moving snow-trail, place traps/towers before it reaches the lodge, then meet what it was. | 6.5 | 7.5 | 9 | 5 | 6.5 | Great tension, too big for 19 days |
| 7 | **Thaw** — spring is melting the snow; rescue snowfolk and buried critters before they're exposed. | 6.5 | 7 | 8 | 8 | 6.5 | Wholesome, weaker hook |
| 8 | **Snowball!** — roll a snowball downhill picking up everything buried along the way; at the bottom it pops open like a piñata. | 6 | 7 | 7.5 | 6 | 8 | Physics fun, risk of Katamari-clone optics & tuning pain |

**Why not pure "cozy" or "story"**: October's top games were kinetic, systems-rich, and built around a spectacle; cozy/story entries (Grayford excepted) had a much harder time getting metrics. Our single biggest edge is engineering speed + iteration, so we want a game with juicy arcade feel **and** strong live-ops systems.

**Why not the obvious yeti/skier chase**: it's literally the jam's hero image — hundreds of entries will do "skier runs from yeti", "gift box surprise", "snowman comes alive". Same for generic "snowman builder". Originality is 40% of the editor score; we need the theme in the mechanics, not the skin.

---

## 4. Recommended game: **UNDER THE SNOW** (working title)

> **"Poke the snow. Dig up the weird. Bank it before it wakes up."**

### 4.1 Fantasy
You're a bundled-up little digger, alone on a moonlit snowfield with a lantern and a sled. An entire lost world lies buried under the snow — junk, treasure, and relics so odd they don't make sense. But the snowfield isn't empty: **something colossal is asleep underneath it**, and every dig stirs it.

### 4.2 Core loop (one run = 45–120 seconds)
1. Start on a snowfield of mounds (start 3×3, later 4×4). Each mound shows a **readable cue**: sparkle, red ribbon (gift), plain bump, warm glow, snore bubbles, hairline cracks, tiny peeking eyes…
2. **Tap a mound** → juicy dig: snow spray, scoop, item pops out, name + value stamp, it flies to your sled. **Stir meter** (the Sleeper's "wake" gauge) rises by that item's noise.
3. **Decide**: **Sled Home** to bank the haul and keep your streak multiplier, or **dig one more**.
4. If the Stir meter fills → **SURPRISE!** The ground erupts and the Sleeper bursts out (giant Yeti, Frost Squid, Snow Serpent, Giant Snow Bunny, Mammoth, a haunted snowplow…). You lose unbanked loot and your streak resets — but the moment is a hilarious, spectacular reveal, and **first sighting of each Sleeper fills the journal and pays a reward**.
5. Results screen: item cards with "NEW!", banked sparkles, streak, share button (brag card: _"I dug up a taxidermy penguin wearing sunglasses"_).

### 4.3 What makes it a game, not a slot machine
- **Cue → risk mapping is learnable.** Cues tell you the noise band and rough value; item identity stays a surprise.
- **Stir meter is visible.** "3 stirs until wake" — so the last dig is a calculated gamble, not a coin flip.
- **Push-your-luck banking** with a streak multiplier that rewards long safe runs (and gives a comeback reason).
- **Field modifiers** rotate daily: e.g., _Golden Day_ (epics ×2), _Light Snow_ (stir meter is bigger), _Gift Storm_ (3 ribbon mounds), _Sleepy Giant_ (low noise, low value).
- **Upgrades change strategy** (spend sparkles):
  - **Lantern** — shows exact noise pips on every mound before digging.
  - **Beagle "Biscuit"** — once per run, sniffs out the highest-value mound with a paw print.
  - **Lucky Mittens** — keep 25–50% of unbanked loot when caught.
  - **Thermos** — once per run, calm the Sleeper by one stir after digging.
  - **Sled Wax** — +1 item slot / +10% value.
  - **Fine Brush** — dig animation faster; "perfect dig" timing mini-window for bonus value (skill expression).
- **Fields (biomes)** unlock by lifetime sparkles — the always-visible **GOAL strip** (Harbormaster's biggest D1 lever): Backyard Hill → Old Ski Resort → Deep Pines → Frozen Lake → Ghost Town → The Summit (endless). Each field: new palette, new item pool, new Sleeper.

### 4.4 Retention & live-ops systems (the 40% metrics engine)
| System | What it does | Why |
|---|---|---|
| **Field Journal** | 60–80 items + ~8 Sleepers, 4 rarities, flavor text, silhouettes for undiscovered, rewards per set | Collection completionists; "I wonder what else is down there" |
| **Daily Field** | One shared seed for everyone + modifiers; separate daily leaderboard; 1 free entry, replay for score | Habit; shared experience; Discord chatter ("today's field is wild") |
| **Daily Gift** | A wrapped present buried somewhere in today's field; streak calendar (Day 2, 3, 7 rewards) | Return-tomorrow hook; theme-native |
| **GOAL strip** | Always shows the next unlock: "Next: Deep Pines at 2,500 ⭐" with progress bar | Harbormaster: 35% vs 22% D1 |
| **Leaderboards** | All-time best haul, Daily Field, weekly; show rank + top 3 on home screen | Competition; async goals |
| **Share** | Brag card with best find; `shareLinkAsync` (web copy / mobile share sheet); share link opens game | Free virality, Community Choice reach |
| **Notifications** | Opt-in up front (RUN data: 16.5% vs 2.9% later): "Your Daily Gift is buried", "Daily Field resets in 1h" | Re-engagement |
| **Rewarded ads** | Optional: "Second Chance" (Sleeper burps back 50% of your haul) once per run; double Daily Gift | Non-pay-to-win monetization (also potential hidden special award) |
| **Cosmetics** | Cheap/free unlockable shovel & mitten colors, "Supporter Pack" | Direct purchase, no loot boxes, no gambling-with-money optics |

### 4.5 Art direction (locked before a single asset is generated)
- **Style:** storybook papercraft / gouache at night — chunky rounded shapes, soft grain, clean silhouettes.
- **Palette (law):** deep indigo `#141B3C`, twilight teal `#1F3A5F`, snow blue `#BFD7EA`, snow cream `#F7F3E8`, moon cream `#FFE9A8`, **lantern amber `#FFB23E`** (player/warmth only), **present coral `#FF5A5F`** (Surprise/danger only), mint `#7DF2C0` (sparkles/currency only), charcoal `#23263A` for text shadows. No default purples, no random extra hues.
- **Typography:** one chunky display face (e.g., Baloo 2 / Fredoka, OFL) + one clean sans (Nunito, OFL); tabular numerals for counters; 8px spacing grid.
- **Thumbnail (512×512):** enormous glowing eyes under a snow ridge staring at a tiny lantern-lit kid, a coral gift ribbon poking out of the snow, moon behind. Must read at 100px.
- **The reveal is the brand:** each Sleeper is huge, goofy, and distinct; eruption = slow-mo, snow explosion, camera kick, bass drop, confetti; the whole screen is the payoff.

### 4.6 Audio plan
- Field loop: quiet, cozy celesta/music-box with a ticking undercurrent that adds layers as the Stir meter climbs.
- Dig: crisp crunch, rising pop pitch on chains, sparkle arpeggio for rare finds.
- Eruption: deep comedic roar/boing + cymbal + confetti pop ("ba-dum-tss" energy).
- UI clicks, coin ticks, streak fanfare, journal stamp thump, gentle home loop. Separate Music/SFX sliders + mute.

### 4.7 Tech plan
- **Template:** `rundot init --template 2d-pixi` (PixiJS v8 + React + Tailwind + TypeScript + Vite). Pixi for sprites/particles/transitions; React for menus, shop, journal, results.
- **Data-driven content:** `items.ts`, `fields.ts`, `sleepers.ts`, `upgrades.ts`, `dailyModifiers.ts` — tune balance without touching logic.
- **RUN SDK:** auth/profile, cloud storage (save: sparkles, unlocks, journal, settings, streak), leaderboards, analytics events, social share, notifications, ads (rewarded), purchases (later).
- **Funnel analytics** (named steps!): `open → tutorial_start → tutorial_dig_done → tutorial_bank → first_run_start → first_run_end → second_run_start → field_unlock → daily_start → daily_end → share_click`.
- **Local dev:** `npm run dev` in browser at phone size; RUN Playground key for SDK calls; `rundot predeploy`; private deploy to a real phone every single day.
- **Performance:** DPR clamp 2, sprite atlases, object pools, no heavy full-screen filters, under ~15MB assets, 60fps target on mid phones, test on device.

### 4.8 10-second first-time experience (no words-first intro)
Game opens on the snowfield with **one mound pulsing amber** and one instruction, "Tap to dig." First tap is scripted to be a satisfying common+ item (e.g., a rusted sled bell) with full juice → "Tap another" → second reveals a gift → Stir meter visibly moves, Sleeper eye opens on horizon, bubbles show → "Sled Home to keep it" button pulses → banked! → GOAL strip appears → second run starts unscripted. Tutorial = ≤25 seconds, ≤4 taps, one action per goal, nothing can be lost during it.

### 4.9 Name shortlist (do a trademark/search check before public)
1. **Under the Snow** (clear theme, searchable)
2. **Snowbelly** (memorable, weird, likely clear)
3. **Surprise Below**
4. **Dig & Dash: Snow Surprise** (descriptive)
5. **Yukon't** (jokey: "Yukon't dig one more")
Avoid "Snowpoke" (Pokémon echo), "Snowbound" (common/existing titles).

---

## 5. Where the game is built (cloud vs. our system)

**Short answer: we build it locally on this PC with the `rundot` CLI; RUN's cloud handles identity, AI asset generation, hosting, distribution, analytics, leaderboards, storage, and (optionally) ads.**

| Thing | Where it lives / happens | Notes |
|---|---|---|
| Game source code | `C:\Users\Aditya Dev Sharma\Desktop\gamedev\<project>\` | Yours; versioned with local git; I edit files directly here |
| Writing code | This machine (me + you) | Faster iteration and far finer control than cloud Game Studio |
| `npm run build` | This PC (Node 26 already installed) | Outputs `dist/`; Vite `base: './'` for RUN's subpath hosting |
| Asset generation (images, sprites, music, SFX, 3D, video) | **RUN cloud** via `rundot generate …` (billed in credits) | Covered by the 50,000 free credits; estimate before each batch |
| Sign-in / account | Browser via `rundot login` | You complete Google/Apple/email sign-in; token stored in `%USERPROFILE%\.rundot_cli\` |
| Game registration | RUN cloud via `rundot init` | Writes `game.config.prod.json` (game ID) into the project |
| Hosting & players | **RUN cloud CDN** served in RUN web player, iOS app, Android app | Private link for testing; `--public` for Explore/search (needs review/approval) |
| Saves, leaderboards, analytics, multiplayer | **RUN cloud SDK** (no server code of our own) | Cloud storage, leaderboards, analytics, sharing, notifications |
| Jam submission | RUN Creator Hub (browser) → Enter the jam | Must do manually before Jan 11 noon PT |
| Alternative | **Game Studio** (run.world/studio) | Fully cloud browser AI builder; easier for non-coders, less control, AI builds in its own sandbox — not our recommended path |

**Local browser preview** (`npm run dev`) works for game feel; SDK features that need a real RUN identity are tested via Playground/private deploy on phone. `rundot download-docs` pulls the full SDK docs into the project so we use the exact current APIs.

---

## 6. 19-day plan to win (Dec 23 → Jan 15)

### Phase 0 — Setup & lock (Dec 23–24)
- [ ] Verify eligibility: 18+, payout country (Tipalti), valid email. (You, not me.)
- [ ] Sign up on the jam page with email → get the 50,000-credit code. Join the Discord.
- [ ] Install `rundot` CLI (PowerShell installer), refresh PATH, `rundot --help`.
- [ ] `rundot login` (you sign in in the browser); `rundot whoami`; `rundot credits`; redeem code; `rundot quests` for free credit tasks.
- [ ] `rundot init --template 2d-pixi` into `Desktop\gamedev\snow-surprise` (empty folder allowed); `rundot download-docs`; `git init` first commit.
- [ ] Pipeline smoke test: template running locally → private deploy → open on phone. Do this before any game code.
- [ ] Lock concept, name, palette, and the one-page GDD (this doc §4).
- [ ] Generate/record **references first** (moodboard, title screen comp, item sprite sheet comp) and approve them.

### Phase 1 — Vertical slice / "does it feel good?" (Dec 25–27)
- [ ] Pixi field of mounds + dig + item fly + Stir meter + bank/caught + results + restart.
- [ ] Scripted first 25 seconds; core SFX + rough music; big eruption animation for 2 Sleepers.
- [ ] 10–15 items, 1 field, no meta yet. Debug panel (`?dev=1`: force cue, seed, time-scale).
- [ ] Polish pass #1: hitstop, camera kick, squash/stretch, snow spray, counter ticks, no default UI.
- [ ] **Gate test:** 5 fresh people play on a phone. "Did you want to dig again?" "Did the eruption make you laugh?" "Did you understand what the cues mean?" If no → tune or switch to fallback concept (#2) by Dec 28; do not drag a weak core into Phase 2.

### Phase 2 — Content & systems (Dec 28–30)
- [ ] All items for fields 1–3 (≈45 items), 4 Sleepers with reveal animations; journal UI + silhouettes; GOAL strip; upgrades shop; streak multiplier.
- [ ] Daily Field (seeded) + Daily Gift + streak calendar; leaderboards (all-time, daily); cloud save; share brag card; opt-in notifications.
- [ ] Tutorial funnel analytics with named steps; sound settings; pause/resume; orientation portrait, mobile-first layout.
- [ ] Art batches estimated and generated (`rundot generate estimate …` first); final thumbnail 512×512 JPG.

### Phase 3 — Private beta → PUBLIC (Dec 30 – Jan 2)
- [ ] Private deploy to Discord/playtesters (5–20 people). Read funnel by step; fix cliffs; check crashes on real devices; comment/reply loop.
- [ ] `rundot predeploy`; store page (name, description, keywords, cover, 8 screenshots); **go public**; submit in Creator Hub **Enter the jam** as soon as approved (updates don't reset entry).
- [ ] Start launch content: 1 launch clip, Discord post, social posts, `rundot socials` launch packet.

### Phase 4 — Live ops & growth (Jan 2–10) — where the 40% metrics are won
- [ ] Ship an update every **1–2 days** (patch/minor): new field or Sleeper, daily modifier rotation, balance from data, bug fixes, new cosmetics; write short update notes.
- [ ] Daily: reply to every RUN comment (`rundot game comments`), post a 15-second clip (coolest 2 seconds first), share in Discord/Reddit/X/group chats with one clear CTA ("Play now on RUN").
- [ ] Daily: read metrics — tutorial funnel by step, D1, runs/player, caught vs banked ratio, field progress, crash-free — fix the biggest cliff.
- [ ] Evaluate a small `rundot marketing` test only if retention reads healthy and budget is fine; otherwise invest in organic clips + Discord events (e.g., "Today's Daily Field top score challenge" — no prizes for votes).
- [ ] **Freeze date Jan 9:** no risky features after Jan 9; only polish/bug fixes and content rotations.
- [ ] Jan 10: full QA on web + phone, verify entry is live and listed on the jam leaderboard page.

### Phase 5 — Community Choice push (Jan 11–15)
- [ ] In-game banner + one notification when voting opens: "Vote for Under the Snow in Snow Surprise — once every day!" (encouragement only, no rewards).
- [ ] Daily vote reminder posts with new clip/funny Sleeper reveal; thank-you post when milestones hit.
- [ ] Keep servers/build stable; fix anything that hurts new voters' first 10 seconds.
- [ ] Do not touch risky code; judges are playing all week.

### Phase 6 — Jan 15: winners announced live. Then: keep the game alive with RUN's Keep Going-style programs.

---

## 7. Credit budget (50,000)

| Bucket | Plan | Est. credits | Notes |
|---|---|---|---|
| Reference & concept art | 3–5 image gens at draft sizes | 500–1,500 | Approve style before batch |
| Core art (title, bg layers, kid, mounds, UI icons, FX sheet) | ~15–20 images | 3,000–6,000 | Reuse & atlas; avoid one-by-one gens |
| Item sprites (60 items) | Batch, small sizes, icon model; generate as grouped sheets where possible | 6,000–12,000 | Or draw simple ones procedurally in palette |
| Sleepers (8 big splash arts) | 8 images | 1,500–3,500 | Share silhouette style |
| Audio | 2–3 music loops, 12–16 SFX | 3,000–8,000 | Estimate each first |
| Thumbnail + store screenshots + share card art | 6–10 images | 1,000–2,500 | After game is real (real screenshots + title art) |
| Iterations / re-rolls / event art | Reserve | 10,000 | The real usage is always in revisions |
| Buffer | Keep unspent | 7,000+ | Emergency re-gens |

Rules: run `rundot generate estimate <type> …` before every new kind of generation; log every spend; check `rundot credits` daily; do `rundot quests` and watch Discord for bonus codes. Fallback if credits run low: canvas-drawn vector art in the locked palette, WebAudio-synthesized SFX, reuse/variants of existing sprites.

---

## 8. KPIs & targets (what "winning" looks like before Jan 11)

| Metric | Target | Source |
|---|---|---|
| Tutorial completion (open → first bank) | ≥ 80% | Funnel analytics |
| D1 retention | ≥ 30% | RUN analytics |
| Runs per player per day | ≥ 4 | Analytics |
| Avg session | 4–6 min | Analytics |
| Crash-free sessions | ≥ 99.5% | Analytics / device tests |
| Public launch | On or before **Jan 2** | Calendar |
| Plays by Jan 10 | As high as possible; daily growth, not one spike | RUN dashboard |
| Community votes | Sustained daily votes Jan 11–15 | Jam page |

If D1 < 15% after a real sample of players → per Harbormaster: check funnel cliffs first (bug/clarity), then the GOAL strip and daily gift; if still flat, the core hook isn't landing — ship fixes fast, don't add content.

---

## 9. Risk register

| Risk | Likelihood | Mitigation |
|---|---|---|
| Core loop isn't fun enough on first play | Medium | Gate test Dec 27; 10-second tutorial; fallback concept #2 pre-scored; cut scope, not feel |
| Crowded theme space (yetis, gifts, snowmen) | High | Distinct mechanic + name + art identity; theme is in the mechanics (dig/stir/surprise) |
| Scope too big for 19 days | High | MVP list locked; fields 4–6 and extra systems are post-launch stretch goals; polish beats volume |
| Credits run out | Medium | Estimates first, budget table, procedural fallbacks, daily `rundot credits`, quests/Discord codes |
| "Feels like gambling" / unfair RNG | Medium | Visible cues + Stir meter, learnable odds, reward for discovering Sleepers, no paid random loot boxes |
| Public review delay | Medium | Go public by Jan 2 with buffer; all original assets; clean store page |
| Save loss / mobile perf / tutorial cliffs | Medium | Cloud save + retries, DPR cap, device testing daily, funnel analytics by step & version, private deploy before public |
| Vote disqualification | Low | No bots/alt accounts/vote trading/rewards for votes; only encourage voting |
| Eligibility/payout | Low–Medium | Verify 18+, country payout eligibility, Tipalti/tax details before investing weeks |
| Burnout / timezone deadline miss | Medium | Hard internal freeze Jan 9; submit by Jan 2; deadline in your local time noted; no changes after Jan 10 unless critical |

---

## 10. Immediate next steps (in order)

1. **You:** confirm you're 18+ and in a payout-eligible country; sign up on the jam page for the 50,000-credit code; redeem it; join the RUN Discord (#snow-surprise / jam channels).
2. **You + me:** approve installing the `rundot` CLI on this PC (`irm https://github.com/series-ai/rundot-cli-releases/releases/latest/download/install.ps1 | iex`), then run `rundot login` and finish the browser sign-in. (First install + login is the only step I can't do alone.)
3. **Me (immediately after login):** `rundot whoami`, `rundot credits`, `rundot quests`, redeem code if it's a CLI command, `rundot init --template 2d-pixi` into `Desktop\gamedev\snow-surprise`, `rundot download-docs`, first private deploy smoke test.
4. **Us:** lock name + palette + GDD; I generate reference art for approval; build the vertical slice Dec 25–27; gate test; then execute Phases 2–5 above.

---

## 11. Second concept slate (user-provided) — ranked

Scores 1–10. Judging lens: Metrics (40%), Editor (40%), Theme (20%), with Feasibility (18 days, solo + AI) as the make-or-break filter.

| Rank | Concept | Metrics | Editor | Theme | Feasibility | Virality | Risk-adjusted read |
|---|---|---|---|---|---|---|---|
| **1** | **Shovel or Run!** — cozy snow-clearing job that turns into mimics, sinkholes, portals and snowball monsters | 8.5 | 9 | 9 | 8.5 | 9 | Best blend of originality, theme-in-mechanics, clipability and buildable scope |
| **2** | **The Thaw** — hairdryer melt-extraction: uncover clues/gear/exits before the battery dies; thawed creatures and flash freezes | 8 | 9 | 9.5 | 7.5 | 8.5 | Most distinctive look; strongest "stand out on the leaderboard" play; slightly heavier content/feel work |
| **3** | **Avalanche Excavation** — 4-player 90s race digging mounds (treasure, cocoa, spring traps, sleeping yeti chases) before the blizzard | 8.5* | 8 | 9.5 | 5.5 | 8.5 | Great theme + chaos, but multiplayer cold-start and netcode risk in 18 days. *Only if rebuilt solo-first with bots/ghosts |
| **4** | **Frostbite Drift** — downhill sledder where snowbanks hide ramps, pads, hazards and hitchhiking penguins | 8 | 7 | 7.5 | 7.5 | 7.5 | Safe, mobile-friendly leaderboard chaser; crowded genre (jam hero is skier downhill), lowest originality |
| **5** | **Snowball Alchemist** — multiplayer snowball fight where snow patches hide random ball properties | 6 | 7.5 | 8 | 5 | 8.5 | Highest fun ceiling in a full lobby, highest cold-start + balancing + netcode risk; wrong bet for a solo 18-day race |

### Notes per concept (what must be true to win)
- **Shovel or Run!** — Win condition: snow-clearing itself must feel *great* (soft crunch, clean peel, combo driveways, tip jar) so the first 10 seconds are satisfying before any surprise appears; surprise cadence must escalate (silly → weird → chasing). Scope: single-player first, top-down 2D tile map, 1 street → town unlocks, 20–25 handcrafted "jobs" plus daily street; co-op is a stretch goal only. Add a **Weird Things Found** journal (silhouettes), visible **Next Job / tool upgrade** goal strip, daily "Mystery Driveway", leaderboard (fastest/cleanest street), share card ("I found a…"). Steal from the other concepts: Avalanche's blizzard timer as an optional rush mode, The Thaw's melting-reveal satisfaction for the snow-peel effect.
- **The Thaw** — Win condition: the melt must be viscerally satisfying (steam, dripping, layers exposing color) and runs must be short with a clear extraction choice. Scope: one frozen town district, seeded per run, 20–30 hidden things, 4–5 hazard types, battery timer, journal + daily town + leaderboard. Biggest danger: content authoring and slow starts; fix with procedural shuffling of hand-built set pieces. Strongest pick if we want "beautiful and memorable" over "funny and viral".
- **Avalanche Excavation** — Only viable as **solo-first**: AI rivals / async ghost racers, real-time friends race as an optional mode later. That makes it essentially "Under the Snow + race placement + blizzard timer"; keep the banking/stir tension or the race, not both half-built. If multiplayer is non-negotiable, drop to #4.
- **Frostbite Drift** — Pick only if we want a low-risk fast build: seeded track + hidden modifiers + daily leaderboard + ghost. Needs one strong twist beyond "sledder with random stuff" to escape the crowded downhill field; physics tuning can eat days.
- **Snowball Alchemist** — Needs lobbies full on day one or it fails; RUN multiplayer is real but matchmaking + physics sync + 5+ ball types + zone balance is a 5-week project, not 18 days. Pass for this jam.

**Verdict:** Prototype **Shovel or Run!** first (it is the most original + most buildable). If the snow-clearing feel/mystery hook does not land in 48 hours, pivot to **The Thaw**. Treat **Avalanche Excavation** as a source of mechanics to borrow (blizzard timer, tile surprises, yeti chase), not as the primary build.

---

## 12. Third slate — fresh ideas (beyond the first two slates)

Scores 1–10, same lenses: Metrics, Editor, Theme, Feasibility (18 days solo + AI), Virality.

| Rank | Concept | Metrics | Editor | Theme | Feasibility | Virality | One-line verdict |
|---|---|---|---|---|---|---|---|
| **A** | **Fox Pounce (Snow Dive)** — red fox hunts by sound under the snow; aim, pounce, see what pops out (vole, boot, alarm clock, a sleeping yeti's nose) | 8 | 8 | 9 | 9 | 8.5 | Charming, ultra-feasible dark horse; needs zones + daily hunt to carry retention |
| **B** | **Who's There? (Brush Off)** — every blizzard night something knocks; brush the snow off the visitor to reveal who/what it is, then decide to let them in | 7.5 | 8.5 | 9.5 | 7 | 9 | Most charming/clip-friendly new idea; art-heavy (snowed + revealed versions), needs light consequence system |
| **C** | **Tracks in the Snow** — something visits the village each night and only leaves footprints; follow clues, deduce the creature, set a camera, reveal it | 7.5 | 8.5 | 9.5 | 6.5 | 8 | Highest originality/mystery; deduction must be made readable and fast |
| **D** | **Snow Globe Detective** — each case is a snow globe crime scene; tilt/shake to roll the snow away and uncover hidden clues and tiny culprits | 7 | 8.5 | 9 | 6.5 | 8 | Iconic toy-like visuals; case authoring + gimmick depth risk |
| **E** | **Snowsweeper** — daily deduction puzzle: numbers show how many surprises sit in neighboring mounds; flag the yetis, uncover a buried village | 8.5 | 6.5 | 8 | 9 | 7 | Proven daily habit + shareable grid; derivative (Minesweeper), low action/editor ceiling |
| **F** | **Snowspot (daily snow search)** — five surprises are camouflaged in today's snow scene; find and photograph them, fill a field guide | 8 | 7.5 | 8.5 | 7.5 | 7.5 | Broad casual appeal + daily scene; hidden-object originality is moderate, scene authoring load |
| **G** | **Subnivean** — you're a mouse building a burrow beneath the snowfield; surface objects crash through (a boot, a coin, a yeti's paw) | 7.5 | 7.5 | 8.5 | 7 | 7 | Cozy base-building under the snow; slower hook, weaker "surprise" punch |
| **H** | **The 25th Layer (giant present)** — a 25-metre present in the square; one layer opens per day, each hiding a new toy/mini-surprise, finale on Jan 11 | 8 | 7.5 | 10 | 5.5 | 8.5 | Brilliant *meta layer*, risky as a standalone (late players miss days, 25 surprises to author) |

### 12b. Slate-2 extras (not scored above) + master tier list of all 18 ideas

| Concept | Metrics | Editor | Theme | Feasibility | Virality | Read |
|---|---|---|---|---|---|---|
| **Frost-Check** — Papers, Please with snowmen/packages at your window; inspect and Keep / Toss / Run | 7 | 8.5 | 9.5 | 7 | 8.5 | Best *new* dark horse: killer "X meets Y" pitch, cheap to build (paper/UI), content = writing (AI-fast), risk = rule clarity & comedy must land |
| **Don't Wake the Drift** — one-button tiptoe across a colossal creature sleeping under the snow, its shape revealed step by step | 7.5 | 8.5 | 10 | 8.5 | 9 | Tightest new arcade idea: tense, gorgeous, very buildable; needs creature variety + daily drift + leaderboard for retention |
| **Snow Globe Shake-Up** — shake a globe town to trigger avalanches that uncover buildings, dragons, UFOs (merges with Snow Globe Detective) | 7.5 | 8 | 9.5 | 7 | 8.5 | Iconic toy visuals; one strong gimmick — needs a real goal loop beyond shaking |
| **Black Ice Delivery** — precision postal-van arcade where snow hides black ice, potholes, trampolines, ponds, tunnels | 7.5 | 7.5 | 8.5 | 7.5 | 8 | Funny and readable, but shares the crowded "vehicle + hidden hazard" lane; driving feel tuning eats time |
| **Snow Angel Trap** — stealth/prank sandbox luring NPCs into buried mushrooms, badgers, hot springs | 6 | 7 | 8 | 5.5 | 7.5 | NPC pathing/AI is the wrong risk for 18 days |

**Master tiers (all 18)**
- **S (lock-worthy now):** #1 Shovel or Run!
- **A (strong, pick if #1 fails the feel test):** #11 Fox Pounce · #10 Don't Wake the Drift · #2 The Thaw · #8 Frost-Check · #12 Who's There?
- **B (good with a caveat):** #3 Avalanche Excavation (solo + bots only) · #6 Snow Globe Shake-Up / #14 Snow Globe Detective (same lane) · #13 Tracks in the Snow · #15 Snowsweeper (low ceiling) · #7 Black Ice Delivery · #4 Frostbite Drift · #16 Snowspot
- **C (pass for this jam):** #5 Snowball Alchemist · #9 Snow Angel Trap · #17 Subnivean
- **Bolt-on only:** #18 The 25th Layer — do not build as a standalone; attach to the winner as a daily-unwrap home-screen present with a Jan 11 finale.

**Podium of the new slate**
1. **Fox Pounce (Snow Dive)** — best risk-adjusted bet of the fresh ideas: adorable, one-thumb, instantly understandable, physics comedy, "what did it catch?!" clips, very buildable. To win it needs: 3–4 snowy zones, a Field Guide of 40+ buried things, daily seeded hunt, streak, leaderboard, and a "warmth/combo" skill layer so it isn't just luck.
2. **Who's There? (Brush Off)** — best charm/virality; a two-stage art pipeline (snow-covered silhouette + revealed guest) and a light "let in / send away / feed" consequence loop with a guest journal. Could be the breakout if the writing and reveals are funny.
3. **Tracks in the Snow** — the most "I've never seen that" idea; needs a tight deduction design (3–4 evidence types, 5-night cases, auto-notebook) to avoid being slow.

**Portable meta ideas to steal regardless of winner**
- **The 25th Layer**: attach a giant daily-unwrapping present to our main game — one layer per real day, guaranteed cosmetic/bonus + a finale event on Jan 11. Binge players still get the core game.
- **Fox's "what did I catch?" share line** and **Who's There's "don't let that one in"** framing → both are ready-made clip captions.
- **Snowsweeper's shareable daily result grid** → cheapest possible Community Choice/virality artifact.

**Comparison with current #1 (Shovel or Run!)**: none of the fresh ideas clearly beats it on the combined rubric, but **Fox Pounce** is the strongest low-risk alternative and **Who's There?** the strongest high-charm gamble. Proposed bake-off: 48-hour paper/prototype test of Shovel or Run! vs Fox Pounce; pick on feel, not on paper.

---

## 13. Sources
- Jam page: https://events.run.world/events/winterjam · Official rules: https://policy.run.world/winterjam-rules.html
- Agent setup guide: https://events.run.world/events/cli-setup/agent.md · Docs: https://series-1.gitbook.io/rundot-docs/readme/getting-started · CLI reference: https://series-1.gitbook.io/rundot-docs/dev/readme/cli-reference
- October Jam winners: https://run.world/blog/october-jam-2026-winners · Harbormaster diary: https://run.world/blog/harbormaster-dev-diary
- Polish layers: https://run.world/blog/your-game-is-not-ugly-it-is-unfinished · AI process: https://run.world/blog/rpg-slots · Tutorials: https://run.world/blog/tutorials-that-dont-suck-part-2 · First 100 players: https://run.world/blog/getting-to-your-first-100-players · Mobile UX: https://run.world/blog/designing-for-the-thumb-how-to-master-mobile-game-ux-and-why-it-beats-desktop
