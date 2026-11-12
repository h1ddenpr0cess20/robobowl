# Robobowl

Ten-pin bowling with robots, and a nine-hole Glow Golf course in the same building, built on the [Madness engine](https://github.com/h1ddenpr0cess20/madness-engine).

You are the robot in the middle of a full set of seven lanes; the other robots bowl on the lanes beside you.
Everything comes from the engine: the standard and heavy robots with their resin, metal and wood finishes, the
bowling ball and pins with their designs and colors, the lacquered wood lane, the light-show rigs (PAR cans,
mirror ball, strobes, lasers, moving heads), the dances, and the band.

```sh
npm install
npm run dev      # play
npm test         # scoring, lane physics, golf physics, rules and unlock tests
```

The menu's Settings switch between the two games (or open the page with `?mode=golf` or `?mode=bowling`); the same robot,
locker, light show and music are in both.

## Bowling

Controls: arrows move, Q/E aim, Up/Down power, Z/X hook, T auto-aim, Space throws, L locker, M sound.
Strikes make your robot dance. Pins, strikes, spares and games unlock finishes, dances and light rigs in the locker.

## Glow Golf

Nine holes of black-light mini golf in the same carpeted, neon-lit building: felt painted in neon, glowing rails, bumpers,
windmills, slime pools and wormholes, with your robot and three others playing the course together. Every hole is its own
layout, and every ball is the engine's: a rolling disc on a hand-written 2D physics (`src/golf/physics.js`) in real metres.

Controls: arrows aim and set the power, T auto-aim, Space putts, V fast forward, F fight, L locker, M sound.

- **Turns.** On the tee whoever scored best on the last hole goes first; after that it is whoever is farthest from the cup. So
  you wait for your turn while the robots take theirs. A ball in the slime goes back and costs a stroke; six strokes and it is picked up.
- **Waiting.** Fast forward speeds things along. If you are out of patience, press F and have it out with whoever is holding the game
  up: you both drop your putters on the carpet and box, with the engine's boxing stance and punches (left and right with J and K, hold S to
  block). First to be knocked out loses, and takes a stroke.
- **The robots.** They read each putt by playing it out ahead of time (`src/golf/ai.js`) and carry it out as well as their skill allows,
  so a windmill's turn is read too, and they miss now and then.
- **The putter.** Yours is the engine's customizable putter (`madness-engine/props/putter`): earn heads, metals, grips, sight glows and ball
  glows by playing (holes, birdies, holes in one, rounds, fights won), and choose them in the locker.
