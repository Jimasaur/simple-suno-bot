const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true });

const fs = require("fs");
const os = require("os");

// Use the bundled ffmpeg unless FFMPEG_PATH is already set. Must happen before discord-player loads.
if (!process.env.FFMPEG_PATH) {
  try {
    process.env.FFMPEG_PATH = require("ffmpeg-static");
  } catch {
    console.log("ffmpeg-static not found, using system ffmpeg");
  }
}

const { Client, GatewayIntentBits, EmbedBuilder, Events } = require("discord.js");
const { Player, QueryType } = require("discord-player");
const { DefaultExtractors } = require("@discord-player/extractor");
const { OpenAI } = require("openai");

const { startAdmin, addLog, incrementMetric } = require("./admin-server");
const { state, VALID_VOICES, MAX_PERSONA_CHARS } = require("./state");
const { isSunoUrl, findAudioAttachment, splitForDiscord, parseCommand } = require("./lib");

const CHAT_MODEL = process.env.OPENAI_CHAT_MODEL || "gpt-5-mini";
const TTS_MODEL = process.env.OPENAI_TTS_MODEL || "tts-1";
const MAX_SPEAK_CHARS = 1000;
const HISTORY_MESSAGES = 20;
const TTS_DIR = path.join(os.tmpdir(), "simple-suno-bot-tts");

const SUNO_HELP =
  "Suno no longer lets bots stream its songs. Download the song from Suno " +
  "(⋯ menu → Download → MP3), then send `!play` with the file attached.";
const PLAY_HELP =
  "Attach an audio file to `!play`, or give a direct audio link or a SoundCloud link: `!play <link>`";

if (!process.env.DISCORD_TOKEN) {
  console.error("DISCORD_TOKEN is missing from .env. Run the setup script or add it, then start again.");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});
const player = new Player(client);
const openai = process.env.OPEN_AI_API_KEY ? new OpenAI({ apiKey: process.env.OPEN_AI_API_KEY }) : null;
const chatHistory = new Map(); // channel id -> recent messages

fs.mkdirSync(TTS_DIR, { recursive: true });

function queueOptions(message) {
  return {
    leaveOnEnd: false,
    leaveOnEmpty: true,
    leaveOnEmptyCooldown: 5 * 60 * 1000,
    leaveOnStop: false,
    selfDeaf: true,
    metadata: { channel: message.channel, author: message.author },
  };
}

function voiceChannelOf(message) {
  return message.member?.voice?.channel ?? null;
}

// Speech files are kept for an hour so queued ones are still there when their turn comes.
function removeOldSpeechFiles() {
  const cutoff = Date.now() - 60 * 60 * 1000;
  for (const name of fs.readdirSync(TTS_DIR)) {
    const file = path.join(TTS_DIR, name);
    try {
      if (fs.statSync(file).mtimeMs < cutoff) fs.unlinkSync(file);
    } catch {
      // already gone
    }
  }
}

const isSpeechTrack = (track) => String(track?.url ?? "").startsWith(TTS_DIR);

// ---- commands ---------------------------------------------------------------

async function chat(message, prompt) {
  if (!openai) return message.reply("Chat is off: no OpenAI key is set.");
  if (!prompt) return message.reply("Usage: `!chat Hello bot`");

  await message.channel.sendTyping();
  const history = chatHistory.get(message.channel.id) ?? [];
  const completion = await openai.chat.completions.create({
    model: CHAT_MODEL,
    messages: [{ role: "system", content: state.systemPrompt }, ...history, { role: "user", content: prompt }],
  });
  const reply = completion.choices[0]?.message?.content?.trim() || "(no reply)";

  history.push({ role: "user", content: prompt }, { role: "assistant", content: reply });
  chatHistory.set(message.channel.id, history.slice(-HISTORY_MESSAGES));
  incrementMetric("chat");
  addLog("info", `Chat: ${prompt.slice(0, 50)}`);

  for (const part of splitForDiscord(reply)) await message.reply(part);
}

async function reset(message) {
  chatHistory.delete(message.channel.id);
  return message.reply("🧹 Chat history for this channel has been cleared.");
}

async function speak(message, text) {
  if (!openai) return message.reply("Speech is off: no OpenAI key is set.");
  if (!text) return message.reply("Usage: `!speak Hello everyone`");
  if (text.length > MAX_SPEAK_CHARS) return message.reply(`Please keep it under ${MAX_SPEAK_CHARS} characters.`);
  const channel = voiceChannelOf(message);
  if (!channel) return message.reply("Join a voice channel first!");

  await message.channel.sendTyping();
  const audio = await openai.audio.speech.create({ model: TTS_MODEL, voice: state.voice, input: text });
  removeOldSpeechFiles();
  const file = path.join(TTS_DIR, `${message.id}.mp3`);
  fs.writeFileSync(file, Buffer.from(await audio.arrayBuffer()));

  await player.play(channel, file, { searchEngine: QueryType.FILE, nodeOptions: queueOptions(message) });
  incrementMetric("tts");
  addLog("info", `Speak: ${text.slice(0, 50)}`);
}

async function setvoice(message, text) {
  const voice = text.split(/\s+/)[0]?.toLowerCase();
  if (!VALID_VOICES.includes(voice)) {
    return message.reply(`Please pick one of: ${VALID_VOICES.join(", ")}`);
  }
  state.voice = voice;
  return message.reply(`✅ Voice set to: **${voice}**`);
}

async function setpersona(message, persona) {
  if (!persona) return message.reply("Usage: `!setpersona You are a helpful cat.`");
  if (persona.length > MAX_PERSONA_CHARS) return message.reply(`Please keep it under ${MAX_PERSONA_CHARS} characters.`);
  state.systemPrompt = persona;
  return message.reply(`✅ Persona updated! The bot will now behave as: "${persona.slice(0, 300)}"`);
}

async function play(message, text) {
  const channel = voiceChannelOf(message);
  if (!channel) return message.reply("Join a voice channel first!");

  const attachment = findAudioAttachment(message.attachments.values());
  const query = attachment?.url ?? text.split(/\s+/)[0];
  if (!query) return message.reply(PLAY_HELP);
  if (!attachment && isSunoUrl(query)) return message.reply(SUNO_HELP);

  let result;
  try {
    result = await player.play(channel, query, { nodeOptions: queueOptions(message) });
  } catch (e) {
    if (e.code === "ERR_NO_RESULT" || /no results/i.test(e.message)) {
      return message.reply(`Couldn't play that. ${PLAY_HELP}`);
    }
    throw e;
  }

  const title = result.track?.title || attachment?.name || "Unknown";
  incrementMetric("play", { url: attachment ? attachment.name : query, title });
  addLog("info", `Play: ${title}`);
  if (result.queue.currentTrack && result.queue.currentTrack.id !== result.track.id) {
    return message.reply(`➕ Added to the queue: **${title}**`);
  }
}

function withQueue(action) {
  return async (message) => {
    const queue = player.nodes.get(message.guild.id);
    if (!queue || !queue.currentTrack) return message.reply("Nothing is playing right now.");
    return action(queue, message);
  };
}

const stop = withQueue((queue, message) => {
  queue.delete();
  return message.reply("⏹️ Stopped the music and left the channel.");
});
const pause = withQueue((queue, message) => {
  queue.node.setPaused(true);
  return message.reply("⏸️ Paused.");
});
const resume = withQueue((queue, message) => {
  queue.node.setPaused(false);
  return message.reply("▶️ Resumed.");
});
const skip = withQueue((queue, message) => {
  queue.node.skip();
  return message.reply("⏭️ Skipped.");
});
const showQueue = withQueue((queue, message) => {
  const upNext = queue.tracks.toArray();
  let text = `**Now playing:** ${queue.currentTrack.title}\n\n`;
  if (upNext.length === 0) {
    text += "Nothing else in the queue.";
  } else {
    text += "**Up next:**\n" + upNext.slice(0, 15).map((t, i) => `${i + 1}. ${t.title}`).join("\n");
    if (upNext.length > 15) text += `\n…and ${upNext.length - 15} more`;
  }
  return message.reply(splitForDiscord(text)[0]);
});

async function help(message) {
  const embed = new EmbedBuilder()
    .setTitle("Suno Bot Commands")
    .addFields(
      { name: "!play (with a file attached)", value: "Plays an audio file, e.g. an MP3 downloaded from Suno." },
      { name: "!play <link>", value: "Plays a direct audio link or a SoundCloud link. Suno links can no longer be streamed." },
      { name: "!pause / !resume / !skip / !stop", value: "Control playback. !stop also leaves the voice channel." },
      { name: "!queue", value: "Shows what is playing and what is next." },
      { name: "!chat <message>", value: `Ask ${CHAT_MODEL}. Persona: ${state.systemPrompt.slice(0, 60)}…` },
      { name: "!reset", value: "Clears the chat history for this channel." },
      { name: "!speak <text>", value: `Says your text in your voice channel (voice: ${state.voice}).` },
      { name: "!setvoice <name>", value: VALID_VOICES.join(", ") },
      { name: "!setpersona <prompt>", value: "Changes how the bot behaves in !chat." },
    )
    .setColor("#ff0055");
  return message.reply({ embeds: [embed] });
}

const commands = {
  chat, reset, speak, setvoice, setpersona, play, stop, pause, resume, skip, help,
  queue: showQueue,
};

// ---- events -------------------------------------------------------------------

client.once(Events.ClientReady, () => {
  addLog("info", `Logged in as ${client.user.tag}`);
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot || !message.guild) return;
  const parsed = parseCommand(message.content);
  const handler = parsed && commands[parsed.command];
  if (!handler) return;

  try {
    await handler(message, parsed.text);
  } catch (e) {
    addLog("error", `!${parsed.command}: ${e.message}`);
    await message.reply(`❌ Error: ${e.message}`).catch(() => {});
  }
});

player.events.on("playerStart", (queue, track) => {
  if (isSpeechTrack(track)) return;
  queue.metadata.channel.send(`🎶 Now playing: **${track.title}**`).catch(() => {});
});
player.events.on("error", (queue, error) => addLog("error", `Queue error: ${error.message}`));
player.events.on("playerError", (queue, error) => addLog("error", `Player error: ${error.message}`));

process.on("unhandledRejection", (e) => addLog("error", `Unhandled: ${e?.message ?? e}`));
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    client.destroy().finally(() => process.exit(0));
  });
}

async function main() {
  startAdmin();
  if (!openai) addLog("info", "No OPEN_AI_API_KEY: !chat and !speak are off");
  await player.extractors.loadMulti(DefaultExtractors);
  await client.login(process.env.DISCORD_TOKEN);
}

main().catch((e) => {
  console.error("Could not start:", e.message);
  process.exit(1);
});
