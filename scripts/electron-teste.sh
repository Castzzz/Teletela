#!/bin/bash
# Roda um teste de tela no Electron sem encostar na sessão de quem está usando o PC:
# sem janela no monitor, sem som na caixa e sem D-Bus (avisos e portais não vazam).
#   bash scripts/electron-teste.sh tests/mobile-browser.cjs
# Toda janela do teste precisa de `offscreen: true`; sem isso o modo headless derruba o Electron.
set -euo pipefail
electron=${ELECTRON_PATH:-/usr/lib/electron42/electron}
[ -x "$electron" ] || electron=$(command -v electron || ls /usr/lib/electron*/electron | head -n1)
unset DISPLAY HYPRLAND_INSTANCE_SIGNATURE
export WAYLAND_DISPLAY=teletela-teste-sem-monitor
# Sem D-Bus. (dbus-run-session não serve: ele liga portais que ficam vivos e travam o teste.)
export DBUS_SESSION_BUS_ADDRESS=unix:path=/dev/null
exec "$electron" --ozone-platform=headless --disable-gpu --mute-audio "$@"
