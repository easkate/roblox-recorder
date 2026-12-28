# Roblox player recorder

Every hour, saves the live player count of every game on Roblox's charts (about 900 games) to `data/`, one file per day, in UTC. Keeps 60 days.

To always record a game that isn't on the charts, add its universe ID to `always.json`.

To check it works: Actions > Record Roblox players > Run workflow.
