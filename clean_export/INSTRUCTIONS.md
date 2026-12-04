# Simple Suno Bot - Raspberry Pi Setup Guide

Works on a 64-bit Raspberry Pi OS (or any Linux box).

## 1. Install Node.js 22.12+ and git

```bash
node -v   # needs v22.12 or newer
```

If it's missing or older, install Node 22 from NodeSource (the Debian/Raspberry Pi OS package is too old):

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs git
```

## 2. Run the setup script

```bash
curl -fsSLO https://raw.githubusercontent.com/Jimasaur/simple-suno-bot/main/setup.sh
bash setup.sh
```

It installs the bot to `~/simple-suno-bot`, asks for your Discord token and OpenAI key one at a time,
and offers to start the bot now and on every boot. `npm ci` can take a few minutes on a Pi.

## 3. Day to day

```bash
systemctl --user status simple-suno-bot     # is it running?
journalctl --user -u simple-suno-bot -f     # live logs
systemctl --user restart simple-suno-bot    # after editing ~/simple-suno-bot/clean_export/.env
bash setup.sh                               # update to the latest code (keeps your .env)
```

If the bot stops when you log out, run once: `sudo loginctl enable-linger $USER`.
