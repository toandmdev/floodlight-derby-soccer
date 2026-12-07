# Floodlight Derby

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/toandmdev/floodlight-derby-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/toandmdev/floodlight-derby-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A six-a-side night soccer game for the desktop browser: Saltmarsh Gulls against Kilnworth Foxes
under four floodlights. Static files, no network, no build step.

- Weighted ground passes, lofted through balls timed to land on a run, charged shots that rise with power
- Sprinting drains stamina; tired legs lose pace and tackles
- CPU teams keep shape, press with two players, make support runs; keepers dive, catch and parry
- Throw-ins, corners, goal kicks, two halves, a match clock and a full-time stats report
- Terraces that lean in near goal and lift their scarves for a goal; synthesized whistle, kicks and crowd

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

WASD or arrows run, Shift sprints, Space passes (or tackles), E plays a through ball,
hold F and release to shoot, Q switches player. Click to pass to a spot, right-click to shoot.

## Hand in

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are staged scenes of the game's own code: `?shot=match|goal|title|fulltime`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
