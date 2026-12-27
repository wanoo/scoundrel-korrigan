# Scoundrel Korrigan

A solo card game for the browser, in beta. Lead your korrigan from the standing stones to the lighthouse, through a deck of 52 cards. It is free, works offline after the first visit and has no account and no ads. English, French and Spanish.

**Play the beta: <https://korrigan-scoundrel.cleverapps.io/>**

![Four cards on the table at the standing stones: a reef shark, a war hammer, the watchers' candle and a kouign-amann](docs/screenshots/board.jpg)

## Where this game comes from

[Travelling Korrigan](https://travellingkorrigan.com) is the label of my friend Horacio Gonzalez ([LostInBrittany](https://github.com/LostInBrittany)). It publishes small, calm games built on web standards, with one promise: free to play, offline, no ads. Its games so far are Menhir Mahjong, Pebble Tide and Menhir Shepherd.

Scoundrel Korrigan is a proposal for that collection. It is not an official Travelling Korrigan release: Horacio decides whether it joins the label, and the characters are adapted from his own illustration (see [Credits](#credits-and-review)).

It is built to fit into the label's ecosystem:

- **Same foundations.** It uses [Korrigan Kit](https://github.com/TravellingKorrigan/korrigan-kit), the code the label's games share: saved games, the three languages, the install offer, quiet updates, the content security policy and the static server.
- **Same principles.** The game makes no network request at all. Everything is bundled, a test checks it, and the browser enforces it. No ads, no tracking, no dark patterns, no timer.
- **Same hosting.** It runs as a small Node.js application on Clever Cloud (see [Deploy](#deploy-on-clever-cloud)).
- **Same shop window.** A game page in English, French and Spanish is proposed to the label's website in [this pull request](https://github.com/TravellingKorrigan/travellingkorrigan-com/pull/17).

## The game

![The title screen, with the two korrigans on the coast path at dusk](docs/screenshots/home.jpg)

Your korrigan sets out from the standing stones and has to reach the sunset lighthouse to light it again. In between there is a wood, a ford, a beach, a coast path, and a deck of 52 cards to get through.

Each round, four cards are laid in front of you. You play three of them, in any order you like. The fourth stays on the table and waits for you in the next round. That is the whole game: what to face now, what to keep for later.

### Four kinds of cards

- **Monsters** are the spades and clubs, from the hermit crab to the sea dragon. Each one costs its value in health.
- **Weapons** are the diamonds, from the catapult to the tidal trident. A weapon reduces the damage, but it wears out: after a monster, it only blocks weaker monsters.
- **Healing** cards are the hearts, from the raspberry tonic to the kouign-amann. Only one heal counts per round.
- **Relics** are the eight red face cards. They let you retreat, strengthen a heal, swap a card with the deck or banish a monster.

![A red ace is active: the sea dragon is marked to be banished without damage](docs/screenshots/relic.jpg)

If the hand looks too rough, you can flee before playing the first card. All four cards go back under the deck. But not twice in a row.

### One korrigan, one class

Choose the Korrigan or the Korrigane. Each has a power that works once per game: he dodges one monster, she brews a herbal tea that restores 3 health.

Then choose one of six classes. The Peasant has nothing special and is the right choice to start with. The Fighter has more health but cannot flee. The Rogue has better weapons. The Cleric gets more out of every heal. The Berserker has 35 health and never heals. The Cheat has only 10, but can flee as often as they like.

![The six classes, each with its health and its rule](docs/screenshots/classes.jpg)

### Made to be calm

There is no timer. Every card tells you what it will do before you play it. Undo is unlimited, even after a defeat. A guided game of two rounds shows fights, healing, weapon wear and relics.

The game saves to your device after every move. Play with a mouse, a finger or a keyboard.

<img src="docs/screenshots/mobile.jpg" width="300" alt="On a phone: a card is selected and its cost of 9 health is shown before it is played">

### Score

Every card you get past scores 1 point. Reaching the lighthouse adds your remaining health, and a final healing card left in hand adds its value too. So any win beats any defeat, and going further always scores more.

![The beacon is lit: 52 cards passed, 20 health left and a final heal of 8 make a score of 80](docs/screenshots/victory.jpg)

## Run locally

Use Node.js 22.14 or a newer LTS release and npm.

```sh
npm ci --ignore-scripts
npm run dev
```

Open the local address printed by Vite. For an installable build, run `npm run build` then `npm run preview`. Deploy the contents of `dist/` over HTTPS. The service worker runs on localhost or HTTPS in the production build.

## Deploy on Clever Cloud

The web version is a Node.js application, like the other Travelling Korrigan games. `npm start` runs [server.mjs](server.mjs), the static server from Korrigan Kit. It serves `dist/` on `0.0.0.0` and the port in `PORT`. Clever Cloud does not run the build by itself and the build tools are development dependencies, so set these variables on the application:

```sh
clever env set CC_NODE_BUILD_TOOL custom
clever env set CC_CUSTOM_BUILD_TOOL "npm ci --include=dev --ignore-scripts && npm run build"
clever env set NODE_ENV production
```

Then attach the domain `scoundrel-korrigan.travellingkorrigan.com` and push the branch. The game itself never connects to anything. The server can forward an anonymous play count to the label's Umami, with nothing about the player: it does so only when `NODE_ENV` is `production` and `UMAMI_WEBSITE_ID` is set. Leave that variable unset, or set `UMAMI_DISABLED`, to count nothing.

## Rules in detail

Choose the Korrigan or the Korrigane, then pick a class. A two-round guided game is available from the title screen and the help menu. It uses its own hand and leaves saved progress untouched. Each deal shuffles all 52 cards. Play three of the four visible cards in any order. The fourth keeps its place. New cards are dealt face down and turn over automatically. You can flee before playing the first card, returning all four to the bottom in order. Only the Cheat can flee twice in a row. The Fighter cannot flee.

- Spades and clubs are monsters. They cost their value in health. Jack, queen, king and ace count as 11, 12, 13 and 14.
- Diamonds from 2 to 10 replace your weapon. Its power reduces damage down to zero. The number after ≤ is the highest monster it can block. It starts at 14 and drops to one below each blocked monster. Blocking a 2 breaks the weapon. Tap the weapon to fight barehanded next time.
- Hearts from 2 to 10 restore health. Only one healing card per round can restore health. Discarding a card at full health preserves that opportunity.
- Heart relics are gold and diamond relics are silver. Red jacks return the rest of the hand to the bottom. Red queens add 3 to the next heal. Red kings let you select a card or drag it to the deck. It goes to the bottom without taking effect. The top card turns over in its place. Only the king counts as a play. If the king is third, swap the carry-over before the next deal. An empty deck means no swap. Red aces banish the next monster without using your weapon. Matching symbols mark the targets. Banished monsters burn away unless reduced motion is enabled. A queen or an ace stays active until it is used, across deals if needed.
- Your chosen character can use one power once per journey. The korrigan dodges one monster. The korrigane restores up to 3 health. The Berserker cannot heal.

Play the last monster even if it is the only card left. A healing card left alone at the end is kept for the score. The score is one point per card you got past. Reaching the beacon adds your remaining health and that final healing card.

Click a card, drag it onto your character or select it with the keyboard and press Enter. Tap twice on a touch screen. Return a dragged card outside the target to cancel. Use the curved arrow to undo. The help menu includes language, the tutorial, reduced motion and a background music slider. Set the slider to zero to keep only the sound effects. The speaker button mutes all sound.

## Development

- [Game rules](src/game.ts) are pure transitions shared by previews, play and replay. The local save `scoundrel-korrigan:game-v2` stores the character, class, shuffled identifiers and actions. Undo covers the move and any resulting automatic draw. Preferences are stored separately.
- [Card data](artwork/deck/deck.json) and [class data](artwork/duo/classes.json) include all three languages. The [portrait table](artwork/duo/class-reactions.json) maps class, character and expression to 96 WebP files.
- [Motion](src/motion.ts), [expressions](src/faces.ts) and [audio](src/audio.ts) are independent of game progression. Six landscapes follow the number of resolved cards.
- The game uses TypeScript, Vite, Workbox and [Korrigan Kit v0.3.0](https://github.com/TravellingKorrigan/korrigan-kit/tree/v0.3.0). The kit provides storage, localisation, installation, updates, build information and the content security policy.
- The scripts under [artwork/deck](artwork/deck) and [artwork/duo](artwork/duo) rebuild `public/art/` from the master images with ImageMagick 7. The masters, the audio originals and the contact sheets are kept under `artwork/` so that other Travelling Korrigan games can reuse them.

```sh
npx playwright install chromium --only-shell
npm run check
```

The check runs the Node tests, TypeScript, the production build and Chromium scenarios. Set `CHROMIUM_BIN` to an existing Chromium executable or `CAPTURES` to a directory for screenshots. The GitHub Actions workflow runs the same checks on pushes and pull requests.

## Credits and review

Card mechanics draw on [Scoundrel by Zach Gage and Kurt Bieg (2011)](http://stfj.net/art/2011/Scoundrel.pdf) and the classes and relics in [Scoundrel+](https://scoundrel-game.com/). The coastal journey, companion powers and illustration set belong to this proposal.

[Sous les chênes](public/audio/sous-les-chenes.mp3) is a 64-second instrumental loop generated with Sound for this game and edited to join on the beat. It is cached locally with the artwork and pauses when the page is hidden.

The two characters are based on [Horacio Gonzalez’s illustration for Pebble Tide](https://github.com/TravellingKorrigan/travellingkorrigan-com/blob/73782d1aaa8582495ac41e5e45e128c2c631561f/img/games/pebble-tide/korrigans.webp). The artwork includes generated illustrations and adaptations of that reference. Please confirm the illustrations and permission to publish the characters with Horacio before release. [Third-party notices](public/NOTICE.txt) cover the kit, fonts and Workbox.
