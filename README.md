# Simple Suno & Chat Bot

An experimental Discord bot combining music playback, text chat, and voice responses. The runnable application lives in [`clean_export/`](clean_export/), rather than the repository root.

## What this demonstrates

- Discord message and voice-channel integration.
- OpenAI-backed chat and text-to-speech.
- Music queue and playback commands for supported sources.
- Configurable voice and persona behavior.

## Start here

Read the [application setup and command reference](clean_export/README.md). The quickest install is the setup script, which asks for each credential one at a time:

```bash
curl -fsSLO https://raw.githubusercontent.com/Jimasaur/simple-suno-bot/main/setup.sh
bash setup.sh
```

The application reads `DISCORD_TOKEN` and `OPEN_AI_API_KEY` (including the underscore in `OPEN_AI`). Keep credentials out of source control. Use Node.js 22.12 or newer: `@discordjs/voice` needs it, and Discord now requires its encrypted voice support (0.19.2+).

Suno song links can no longer be streamed by bots: Suno now protects its audio. Download a song from Suno and attach the file to `!play` instead.

## Status and limitations

This is a personal integration experiment, not a supported music service. Playback depends on provider availability and permissions. Use only content you are authorized to play and follow the relevant platform terms. Messages or audio sent to external APIs may incur charges; use a test Discord server and synthetic content when evaluating.

`npm test` (in `clean_export/`) runs unit tests for the command parsing and message helpers. Discord, OpenAI and playback are not covered by automated tests.
