# Moped · The Last Ferry

Load [index.html](./index.html) in a local static preview with WebGL 2 and ES module support. No build, accounts, remote assets or online services are needed. Browsers that block module imports on file URLs need a local HTTP origin.

## Ride

| Action | Key |
| --- | --- |
| Start | Enter |
| Accelerate, brake and reverse | W / S or ↑ / ↓ |
| Turn, including while stationary | A / D or ← / → |
| Boost straight or drift through a turn | Space |
| Take a job or start a mail run | E |
| Rewind and recruit this ride | R |
| Map, select a destination, plot a route | M, arrow keys, Enter |
| Manage or erase the replay crew | C |
| Return to the nearest street | F |
| Pause, help, sound | P or Esc, H, V |

On touchscreens, steer with your left thumb and use the pedals and lightning bolt with your right. Tap the map to plot a route. Hold the gold action button as you enter a job ring.

## Find a line

- Start on the waterfront facing north. Ride straight to the gelato till. The first theft starts the ferry clock. Turn right onto the next long pier and ride through the open stern. Extra thefts raise the payout and the police response. Look for a 20-second stash and a rotating jackpot.
- Cut west at the till for Piazza pearls. Turn south into the pedestrian lane and slow down in Lemon Court to hide. Break sight with corners, alleys or height. Patrols can pin you while you're moving.
- Go north from the fish market ramp to cross two roofs. From the high street above Centro, go east over the terrace roofs or take the parallel stair drop. The big map shows stairs and roofs in purple.
- Turn around at the start for the promenade's green flag. The express mail route changes each ride. Pass the gates for boost. Stealing cancels the delivery. Collect all five postcards for a set bonus.
- Rewind to split up. Past rides repeat their recorded paths, draw patrols away, case jobs for easier pickups and +250, and earn extra seconds by reaching express gates first. Only the live scooter can take loot or board. Arrest or a missed sailing forfeits the haul. Keep exploring nearby or rewind to the waterfront.

## Local saves and checks

All recruited rides participate during the session. Up to 12 nearby allies are drawn in 3D at once. Very long recordings use progressively wider sample intervals. The latest eight rides, best score and preferences use local storage when available. With storage blocked, progress lasts until the page closes. Streets and rooftops are playable outdoors. Building interiors are scenery.

Run `node verify.mjs` for offline gameplay simulations. `window.rideSnapshot()` returns a detached copy of the current ride, objectives, road data, patrols and crew. Coordinates are metres, north is negative Z and heading is in radians, increasing leftward from north.
