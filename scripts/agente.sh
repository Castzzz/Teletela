#!/usr/bin/env bash
# Uma worktree por agente de IA (Claude, Codex, Gemini…): cada um mexe na própria pasta e no
# próprio branch, então ninguém sobrescreve o trabalho do outro. O dono junta no main.
#   npm run agente -- novo <agente> <tarefa>   cria ../teletela-<agente>-<tarefa> (branch <agente>/<tarefa>)
#   npm run agente -- lista                    mostra as worktrees e o quadro
#   npm run agente -- fim <agente> <tarefa>    apaga a worktree (o branch só some se já estiver no main)
set -euo pipefail
ROOT="$(git -C "$(dirname -- "${BASH_SOURCE[0]}")" rev-parse --path-format=absolute --git-common-dir)"
ROOT="$(dirname -- "$ROOT")"
QUADRO="$ROOT/notas/QUADRO.md"

# Coisas fora do git que o app e os testes precisam: ligadas por link, não copiadas
# (sons e artes são grandes e não podem ir pro repositório público).
COMPARTILHADOS=(node_modules notas public/sounds public/cassino-local electron/bin deploy/oracle/local.sh
  AGENTS.md CLAUDE.md GEMINI.md)

uso() { sed -n '2,6p' "$0" | sed 's/^# \{0,1\}//'; exit 1; }
nome_ok() { [[ "$1" =~ ^[a-z0-9][a-z0-9-]*$ ]] || { echo "Nome inválido: '$1' (use letras minúsculas, números e -)"; exit 1; }; }

# O .gitignore usa "pasta/", que não pega links; sem isto um "git add -A" na worktree
# commitaria os links. O exclude é local (não vai pro repositório) e vale pra todas as worktrees.
garantir_exclude() {
  local exclude="$ROOT/.git/info/exclude" item
  mkdir -p "$(dirname -- "$exclude")"; touch "$exclude"
  for item in "${COMPARTILHADOS[@]}"; do
    # public/sounds fica de fora: ignorado, ele faz o "git add … ':!public/sounds'" da regra dar erro.
    [[ "$item" == public/sounds ]] && continue
    grep -qxF "/$item" "$exclude" || echo "/$item" >> "$exclude"
  done
}

garantir_quadro() {
  [[ -f "$QUADRO" ]] && return
  mkdir -p "$(dirname -- "$QUADRO")"
  cat > "$QUADRO" <<'EOF'
# Quadro dos agentes

Quem está fazendo o quê agora. Leia antes de começar; atualize a sua linha ao terminar.
Fora do git (fica em notas/). O histórico detalhado continua no PENDENCIAS.md.

| Início | Agente | Branch | Pasta | Arquivos/área | Status |
|---|---|---|---|---|---|
EOF
}

novo() {
  local agente="$1" tarefa="$2"; nome_ok "$agente"; nome_ok "$tarefa"
  local branch="$agente/$tarefa" pasta; pasta="$(dirname -- "$ROOT")/teletela-$agente-$tarefa"
  [[ -e "$pasta" ]] && { echo "Já existe: $pasta"; exit 1; }
  if git -C "$ROOT" show-ref --verify --quiet "refs/heads/$branch"; then
    git -C "$ROOT" worktree add "$pasta" "$branch"
  else
    git -C "$ROOT" worktree add -b "$branch" "$pasta" main
  fi
  garantir_exclude
  for item in "${COMPARTILHADOS[@]}"; do
    [[ -e "$ROOT/$item" && ! -e "$pasta/$item" ]] || continue
    mkdir -p "$(dirname -- "$pasta/$item")"
    ln -s "$ROOT/$item" "$pasta/$item"
  done
  garantir_quadro
  echo "| $(date '+%d/%m %H:%M') | $agente | \`$branch\` | \`../teletela-$agente-$tarefa\` | (preencher) | em andamento |" >> "$QUADRO"
  echo
  echo "Pronto: abra o agente em $pasta"
  echo "Servidor de teste lá dentro: use outra porta (ex.: PORT=40$((RANDOM % 90 + 10))) pra não brigar com o seu."
}

fim() {
  local agente="$1" tarefa="$2"; nome_ok "$agente"; nome_ok "$tarefa"
  local branch="$agente/$tarefa" pasta; pasta="$(dirname -- "$ROOT")/teletela-$agente-$tarefa"
  [[ -d "$pasta" ]] || { echo "Não achei $pasta"; exit 1; }
  # O link public/sounds aparece como "??" (fica fora do exclude de propósito): não conta como mudança.
  local sujo; sujo="$(git -C "$pasta" status --porcelain | grep -vxF '?? public/sounds' || true)"
  if [[ -n "$sujo" ]]; then echo "Tem mudança sem commit em $pasta:"; echo "$sujo"; exit 1; fi
  for item in "${COMPARTILHADOS[@]}"; do if [[ -L "$pasta/$item" ]]; then rm "$pasta/$item"; fi; done
  git -C "$ROOT" worktree remove "$pasta"
  if git -C "$ROOT" merge-base --is-ancestor "$branch" main; then
    git -C "$ROOT" branch -d "$branch"
  else
    echo "O branch $branch ainda não está no main; deixei ele guardado."
  fi
  if [[ -f "$QUADRO" ]]; then sed -i "s#^\(.*| \`$branch\` |.*| \)em andamento |#\1encerrado |#" "$QUADRO"; fi
}

case "${1:-}" in
  novo) [[ $# -eq 3 ]] || uso; novo "$2" "$3" ;;
  fim)  [[ $# -eq 3 ]] || uso; fim "$2" "$3" ;;
  lista) git -C "$ROOT" worktree list; echo; [[ -f "$QUADRO" ]] && cat "$QUADRO" || echo "(quadro vazio)" ;;
  *) uso ;;
esac
