#!/bin/bash
# Baixa uma cópia dos dados da sala da nuvem (canais, histórico dos canais de texto e
# imagens deles, soundboard, senha da sala) e dos segredos da VM (/etc/telinha: senha de
# admin, segredo do SFU, token do DuckDNS) pro SEU PC. Com isso dá pra recriar a sala
# igualzinha numa VM nova (docs/RECUPERAR-SERVIDOR.md). Roda no seu PC:
#
#   npm run backup
#
# Os backups ficam em ~/Teletela-backups (ou BACKUP_DIR) e só os 7 mais novos são mantidos.
# O deploy também faz um backup antes de mexer na VM.
# Rodando sozinho (timer do backup-auto.sh), espera a call esvaziar: são quase 5 GB saindo da VM,
# e em 26/12/2026 isso deixou todo mundo com ping ruim. À mão, roda na hora.
# Variáveis: BACKUP_DIR, KEEP, ESPERA_MAX e ESPERA_PASSO em segundos (VM e SSH_KEY vêm do config.sh).
set -euo pipefail

source "$(dirname "$0")/config.sh"
BACKUP_DIR="${BACKUP_DIR:-$HOME/Teletela-backups}"
KEEP="${KEEP:-7}"  # 7 (era 15): com os vídeos do Discord cada backup tem uns 3 GB
SSH=(ssh -i "$SSH_KEY" -o BatchMode=yes -o ConnectTimeout=30 "$VM")

# Tem segredos dentro: só você lê
umask 077
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
file="$BACKUP_DIR/teletela-dados-$(date +%Y-%m-%d_%H-%M-%S).tar.gz"
tmp="$file.parcial"

# SYSTEMD_EXEC_PID só bate com o nosso PID quando foi o timer que chamou (o terminal herda as
# variáveis do systemd, então só conferir se existem faria o backup à mão esperar). Depois de ESPERA_MAX faz mesmo assim: ficar sem backup é pior.
if [ "${SYSTEMD_EXEC_PID:-}" = "$$" ]; then
  limite=$((SECONDS + ${ESPERA_MAX:-21600}))
  while curl -fsS -m 10 "${SAUDE_URL:-https://$DOMAIN/api/health}" 2>/dev/null | grep -q '"voiceOccupied":true' && [ "$SECONDS" -lt "$limite" ]; do
    echo "   Tem gente na call: espero pra não atrapalhar o ping."
    sleep "${ESPERA_PASSO:-600}"
  done
fi

echo "== Baixando os dados da sala ($VM)"
# Mídias do chat da call ficam de fora: elas já somem a cada reinício do servidor
# No arquivo: data/ (dados da sala) e telinha/ (o /etc/telinha da VM)
# O servidor grava tudo via .tmp + rename, então a pasta muda durante a cópia sem deixar
# arquivo pela metade: o tar avisa com código 1 ("file changed as we read it"), que não é
# erro. Só o código 2 (erro de verdade) derruba o backup.
# --hard-dereference: nessa troca o arquivo novo pode ganhar o número do que acabou de sair, e o tar
# guardava um como atalho do outro (em 26/12/2026 o placar.json saiu com o conteúdo do fichas.json).
if ! "${SSH[@]}" 'sudo test -d /opt/telinha/data && { sudo nice -n 19 tar --warning=no-file-changed --hard-dereference -I "gzip -1" -cf - --exclude=data/chat-images --exclude=data/chat-files --exclude=data/sugestoes-midia -C /opt/telinha data -C /etc telinha; [ $? -le 1 ]; }' > "$tmp"; then
  rm -f "$tmp"
  echo "❌ Não deu pra baixar o backup." >&2
  exit 1
fi
mv "$tmp" "$file"
echo "   $(du -h "$file" | cut -f1)  $file"

# Fica só com os mais novos
ls -1t "$BACKUP_DIR"/teletela-dados-*.tar.gz 2>/dev/null | tail -n +"$((KEEP + 1))" | xargs -r rm -f
echo "   $(ls -1 "$BACKUP_DIR"/teletela-dados-*.tar.gz | wc -l) backup(s) em $BACKUP_DIR"
