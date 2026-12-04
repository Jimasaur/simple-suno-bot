# Simple Suno & Chat Bot

A small Discord bot that plays music in your voice channel, chats with an OpenAI model, and reads text aloud.

> **Suno links no longer stream.** Suno now protects its song audio, so a bot can't play `suno.com/song/...` links any more.
> Download the song from Suno (⋯ menu → Download → MP3), then send `!play` with the file attached.

## Setup

Needs Node.js **22.12 or newer** and `git`. From any folder:

```bash
curl -fsSLO https://raw.githubusercontent.com/Jimasaur/simple-suno-bot/main/setup.sh
bash setup.sh
```

The script downloads the bot to `~/simple-suno-bot`, installs it, and asks for two values one at a time (input hidden):

| Value | Where to get it |
|---|---|
| `DISCORD_TOKEN` | [Discord Developer Portal](https://discord.com/developers/applications) → your app → Bot → Reset Token. Turn on **Message Content Intent** on the same page. |
| `OPEN_AI_API_KEY` | [platform.openai.com](https://platform.openai.com/) → API keys. Optional: without it `!chat` and `!speak` are off. |

It can also install a service so the bot starts on every boot (`systemctl --user status simple-suno-bot`).
Optional settings (models, admin port) are listed in [`.env.example`](.env.example).

## Commands

### Music
* `!play` with an audio file attached: plays the file (MP3, M4A, WAV, OGG, FLAC…).
* `!play <link>`: plays a direct audio link or a SoundCloud link.
* `!pause`, `!resume`, `!skip`
* `!stop`: stops and leaves the voice channel.
* `!queue`: shows what's playing and what's next.

### AI & Voice
* `!chat <message>`: ask the AI (default model `gpt-5-mini`). Each channel keeps its last 10 exchanges.
* `!reset`: clears this channel's chat history.
* `!speak <text>`: says your text in your voice channel (up to 1000 characters).
* `!setvoice <name>`: `alloy`, `echo`, `fable`, `onyx`, `nova`, `shimmer`.
* `!setpersona <prompt>`: changes how the bot behaves in `!chat`, e.g. `!setpersona You are a grumpy pirate.`

Voice and persona changes apply to everyone and reset when the bot restarts.

### General
* `!help`: lists the commands.

## Admin page

Shows plays, chat and speech counts, recent logs, and lets you change the persona and voice.
It has no password, so it only listens on the machine the bot runs on: <http://127.0.0.1:3999>.
To open it from another computer, use an SSH tunnel: `ssh -L 3999:127.0.0.1:3999 <user>@<bot-machine>`, then browse to the same address.

## Troubleshooting

* **Bot doesn't reply:** turn on **Message Content Intent** in the Developer Portal, and check the logs (`journalctl --user -u simple-suno-bot -f`, or the terminal).
* **"Couldn't play that":** use an attached audio file, a direct audio link or a SoundCloud link. YouTube and Spotify are not supported.
* **Voice won't connect:** Discord requires encrypted voice; run `npm ci` again so `@discordjs/voice` 0.19.2 or newer is installed.

## Tests

```bash
npm test
```
