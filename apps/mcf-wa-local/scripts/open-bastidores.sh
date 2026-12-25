#!/usr/bin/env bash
# Reopen/tile MCF observation windows without changing WhatsApp messages or model state.
set -euo pipefail
APP="/home/leo/Projetos/mcf-whatsapp-dsh-20261025/apps/mcf-wa-local"
PROFILE="$HOME/.config/mcf-backstage-browser"
export DISPLAY="${DISPLAY:-:0}"
export XAUTHORITY="${XAUTHORITY:-$HOME/.Xauthority}"
systemctl --user start mcf-wa-observatory.service 2>/dev/null || true
systemctl --user start mcf-wa-brave.service 2>/dev/null || true
mkdir -p "$PROFILE";chmod 700 "$PROFILE"
window() {
  wmctrl -l 2>/dev/null | grep -F "$1" | awk 'NR==1{print $1}'
}
if [[ -z "$(window "MCF • Bastidores ao vivo")" ]];then
  nohup /opt/brave.com/brave/brave \
    --user-data-dir="$PROFILE" \
    --remote-debugging-address=127.0.0.1 \
    --remote-debugging-port=9228 \
    --no-first-run --no-default-browser-check --disable-background-mode \
    --app='http://127.0.0.1:38767/' >/dev/null 2>&1 </dev/null &
fi
if [[ -z "$(window "DeepSeek Harness")" ]];then
  nohup /opt/brave.com/brave/brave --user-data-dir="$PROFILE" \
    --new-window --app='http://127.0.0.1:3080/' >/dev/null 2>&1 </dev/null &
fi
if [[ -z "$(window "MCF | TERMINAL AO VIVO")" ]];then
  nohup gnome-terminal --window --title='MCF | TERMINAL AO VIVO' \
    --geometry=68x36 -- /usr/bin/python3 "$APP/observatory/terminal.py" \
    >/dev/null 2>&1 </dev/null &
fi
for _ in {1..15};do
  [[ -n "$(window "MCF • Bastidores ao vivo")" && -n "$(window "DeepSeek Harness")" && \
     -n "$(window "MCF | TERMINAL AO VIVO")" ]] && break
  sleep 0.4
done
# Use the legitimate, local DSH launch URL if the persisted browser cookie expires.
# The token is never logged or passed as a subprocess command argument.
if curl -fsS --max-time 2 'http://127.0.0.1:9228/json/version' >/dev/null 2>&1; then
  /usr/bin/python3 "$APP/scripts/auth-dsh-local.py" >/dev/null 2>&1 || true
fi
tile(){
  local wid="$1" x="$2" y="$3" w="$4" h="$5"
  [[ -n "$wid" ]] || return 0
  wmctrl -ir "$wid" -b remove,maximized_vert,maximized_horz,fullscreen >/dev/null 2>&1 || true
  wmctrl -ir "$wid" -e "0,$x,$y,$w,$h" >/dev/null 2>&1 || true
}
# External VGA 1360x768 x=0; notebook 1366x768 x=1360.
if xrandr --listmonitors | grep -q 'VGA-1' && xrandr --listmonitors | grep -q 'LVDS-1';then
  waid="$(wmctrl -lp 2>/dev/null | awk '/WhatsApp Business - Brave/{print $1;exit}')"
  tile "$waid" 0 0 730 728
  tile "$(window "MCF • Bastidores ao vivo")" 730 0 630 728
  tile "$(window "DeepSeek Harness")" 1360 0 825 728
  tile "$(window "MCF | TERMINAL AO VIVO")" 2185 0 541 728
fi
printf '%s\n' "Bastidores do MCF abertos; somente janelas de observação organizadas."
