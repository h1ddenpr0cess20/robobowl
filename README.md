# Robobowl

Ten-pin bowling with robots, built on the [Madness engine](https://github.com/h1ddenpr0cess20/madness-engine).

You are the robot in the middle of a full set of seven lanes; the other robots bowl on the lanes beside you.
Everything comes from the engine: the standard and heavy robots with their resin, metal and wood finishes, the
bowling ball and pins with their designs and colors, the lacquered wood lane, the light-show rigs (PAR cans,
mirror ball, strobes, lasers, moving heads), the dances, and the band.

```sh
npm install
npm run dev      # play
npm test         # scoring, lane physics and unlock tests
```

Controls: arrows move, Q/E aim, Z/X hook, T auto-aim, Space throws, L locker, M sound.
Space starts the power meter and a second press stops it: land the needle on the gold mark for the power the aiming guide shows, and the farther off you are, the softer or harder the ball goes. There is no Power slider: power is all in the timing. Difficulty (Settings, default Easy) sets how fast the needle sweeps.
Strikes make your robot dance. Pins, strikes, spares and games unlock finishes, dances and light rigs in the locker.
