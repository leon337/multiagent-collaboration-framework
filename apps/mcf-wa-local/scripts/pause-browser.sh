#!/usr/bin/env bash
# Pause automatic Brave relaunch. Does not close the current browser or touch its profile.
set -euo pipefail
control_dir="$HOME/.config/mcf-wa-local"
mkdir -p "$control_dir"
chmod 700 "$control_dir"
: > "$control_dir/browser.paused"
chmod 600 "$control_dir/browser.paused"
printf '%s\n' "Automatic Brave relaunch paused. You may now close the dedicated Brave window."
