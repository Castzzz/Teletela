#!/bin/sh
# Compila o teletela-controle.exe (passar o controle no Windows) a partir do Linux.
# Precisa do mingw-w64: sudo pacman -S mingw-w64-gcc
# vigem/ é o ViGEmClient (MIT, github.com/nefarius/ViGEmClient), sem mudanças; mingw/ só acerta maiúsculas.
set -e
cd "$(dirname "$0")"
mkdir -p ../../electron/bin
x86_64-w64-mingw32-g++ -std=c++17 -O2 -static -s -w -Imingw -Ivigem/include -Ivigem \
  -o ../../electron/bin/teletela-controle.exe teletela-controle.cpp vigem/ViGEmClient.cpp \
  -lsetupapi -ldwmapi -luser32
echo "ok: electron/bin/teletela-controle.exe"
