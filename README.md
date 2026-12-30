# Secret Stick Tennis

[![Secret Stick Tennis](assets/social.jpg)](https://secretsticktennis.vercel.app/)

**[Play in your browser](https://secretsticktennis.vercel.app/)** · [Try a swing](https://secretsticktennis.vercel.app/?aim) · [Singles IQ](https://secretsticktennis.vercel.app/?iq=singles) · [Doubles IQ](https://secretsticktennis.vercel.app/?iq=doubles)

Twelve friends, five Bay Area venues, and a different signature shot for every player. Play on a phone or computer. Start in first person or change the camera in Settings.

## Get a match going

- **[Play 99 Ranch after hours](https://secretsticktennis.vercel.app/?court=99)** — Take the court between the seafood tanks and produce at Milpitas Square. Each checkout register doubles as a scoreboard.

- **With friends** — Open [the game](https://secretsticktennis.vercel.app/), choose **Play online**, then **Vs friends** or **Co-op vs CPU**. Copy the room invite into your group chat. Once everyone is ready, the host starts the match.
- **On your own** — Choose **Play CPU** and try a seven-point tiebreak. Leave automatic footwork on for your first rally. Swing with the mouse or a swipe. Point the tip of the trail where you want the ball to go.
- **For practice** — Open **Training → Court IQ**. In doubles, try **Punish the early cross**. If the net player cuts across, aim up the line. Review your return, move the target, and play the same feed again.

[Controls, modes and signature shots](docs/playing.md) · [Court IQ drills and scoring](Court%20IQ.md)

## Run the source locally

Use Node.js 22, npm and a WebGL 2 browser. From a terminal run

```sh
git clone https://github.com/whatscoding/secret-stick-tennis.git
cd secret-stick-tennis
npm ci
npm run build
npm run play
```

Open the address printed in your terminal. To play offline, open the generated `index.html` directly. Rebuild after changing the source. The game stores settings and results in the browser.

For a game on the same Wi-Fi, run `npm run friends` after building. Open the temporary address and choose **Play friends**. Share it only with the people playing. The server stops after one hour or when you press **Control+C**. For remote play, voice chat and phone pairing, use the [hosted game](https://secretsticktennis.vercel.app/).

## Check your changes

- `npm test` runs the Node tests for physics, player motion, gestures, scoring, Court IQ and rooms.
- `npm run qa` opens a separate test build in headless Chrome and exercises desktop and touch play. Install Chrome or set `CHROME` to a Chromium executable. Screenshots go in `qa/`.

The game runs from `src/`. Player art, court art, fonts and game audio are in `assets/`. The local multiplayer server uses `scripts/online.mjs` and `scripts/rooms.mjs`. The hosted room and phone controller entry points are in `live/`. Running locally requires no cloud credentials. The public source edition uses illustrated portraits in the player profiles.
