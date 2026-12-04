#!/usr/bin/env bash
# Sets up simple-suno-bot: download, install, ask for each secret one at a time,
# and optionally run it as a service that starts on boot.
# Usage: bash setup.sh [install-folder]     (default: ~/simple-suno-bot)
# Safe to re-run: it updates the code and keeps your .env unless you choose to replace it.
set -euo pipefail

dir="${1:-$HOME/simple-suno-bot}"
branch="${BRANCH:-main}"

for c in git node npm; do
  command -v "$c" >/dev/null || { echo "Missing '$c'. Install it, then re-run."; exit 1; }
done
node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>22||(a===22&&b>=12)?0:1)' \
  || { echo "Node $(node -v) is too old. Install Node 22.12 or newer, then re-run."; exit 1; }

if [ -d "$dir/.git" ]; then
  git -C "$dir" fetch -q origin "$branch"
  git -C "$dir" checkout -q "$branch"
  git -C "$dir" pull -q --ff-only origin "$branch"
else
  git clone -q --branch "$branch" https://github.com/Jimasaur/simple-suno-bot.git "$dir"
fi
cd "$dir/clean_export"
npm ci --no-fund --no-audit

ask() {  # ask <label> ; result in $REPLY, input hidden
  REPLY=""
  while [ -z "$REPLY" ]; do
    read -rsp "$1: " REPLY || { echo; echo "Cancelled; nothing saved."; exit 1; }
    echo
    REPLY="${REPLY//[[:space:]]/}"
  done
  echo "  got ${#REPLY} characters"
}

write_env=y
if [ -f .env ]; then
  read -rp ".env already exists. Replace it? [y/N] " yn
  [ "$yn" = "y" ] || { write_env=n; echo "Kept the existing .env."; }
fi

if [ "$write_env" = y ]; then
  echo
  echo "1 of 2 - Discord bot token (Developer Portal > your app > Bot > Reset Token)"
  ask "DISCORD_TOKEN"; discord="$REPLY"
  echo "2 of 2 - OpenAI API key (platform.openai.com > API keys)"
  ask "OPEN_AI_API_KEY"; openai="$REPLY"
  ( umask 077; printf 'DISCORD_TOKEN=%s\nOPEN_AI_API_KEY=%s\n' "$discord" "$openai" > .env )
  chmod 600 .env
  echo "Saved to $PWD/.env (readable only by you)."
fi

echo
read -rp "Run the bot now and start it on every boot? [y/N] " yn
if [ "$yn" = "y" ] && command -v systemctl >/dev/null; then
  unit_dir="$HOME/.config/systemd/user"
  mkdir -p "$unit_dir"
  cat > "$unit_dir/simple-suno-bot.service" <<EOF
[Unit]
Description=Simple Suno Bot (Discord)
After=network-online.target
Wants=network-online.target

[Service]
WorkingDirectory=$PWD
ExecStart=$(command -v node) index.js
Restart=on-failure
RestartSec=30

[Install]
WantedBy=default.target
EOF
  systemctl --user daemon-reload
  systemctl --user enable --now simple-suno-bot.service
  if [ "$(loginctl show-user "$USER" -p Linger --value 2>/dev/null)" != "yes" ]; then
    loginctl enable-linger "$USER" 2>/dev/null \
      || echo "To keep it running after reboot without logging in, run once:  sudo loginctl enable-linger $USER"
  fi
  echo
  echo "Started. Check it with:  systemctl --user status simple-suno-bot"
  echo "Logs:                    journalctl --user -u simple-suno-bot -f"
  echo "After changing .env:     systemctl --user restart simple-suno-bot"
else
  echo "Start the bot with:  cd $PWD && npm start"
fi
echo "Admin page (on this machine): http://127.0.0.1:3999"
