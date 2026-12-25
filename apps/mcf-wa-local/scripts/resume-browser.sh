#!/usr/bin/env bash
# Resume automatic Brave availability. The supervisor opens it within its next polling cycle.
set -euo pipefail
pause_file="$HOME/.config/mcf-wa-local/browser.paused"
rm -f "$pause_file"
printf '%s\n' "Automatic Brave relaunch resumed. The supervisor will check CDP and start Brave if needed."
