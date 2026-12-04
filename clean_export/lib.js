// Small helpers with no Discord or network code, so they can be tested on their own.
const AUDIO_EXTENSIONS = /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|webm|mp4)$/i;

function isSunoUrl(text) {
  try {
    const host = new URL(text).hostname.toLowerCase();
    return host === "suno.com" || host.endsWith(".suno.com") ||
      host === "suno.ai" || host.endsWith(".suno.ai");
  } catch {
    return false;
  }
}

// First attachment that looks like audio (or a video with sound), or null.
function findAudioAttachment(attachments) {
  for (const a of attachments ?? []) {
    const type = (a.contentType || "").toLowerCase();
    if (type.startsWith("audio/") || type.startsWith("video/") || AUDIO_EXTENSIONS.test(a.name || "")) {
      return a;
    }
  }
  return null;
}

// Split text into pieces under Discord's 2000-character limit, preferring line and word breaks.
function splitForDiscord(text, max = 1900) {
  const parts = [];
  let rest = String(text ?? "").trim();
  while (rest.length > max) {
    let cut = rest.lastIndexOf("\n", max);
    if (cut < max / 2) cut = rest.lastIndexOf(" ", max);
    if (cut < max / 2) cut = max;
    parts.push(rest.slice(0, cut).trimEnd());
    rest = rest.slice(cut).trimStart();
  }
  if (rest) parts.push(rest);
  return parts;
}

// "!play some text" -> { command: "play", text: "some text" }; null if not a command.
function parseCommand(content, prefix = "!") {
  if (!content || !content.startsWith(prefix)) return null;
  const match = content.slice(prefix.length).match(/^(\S+)\s*([\s\S]*)$/);
  if (!match) return null;
  return { command: match[1].toLowerCase(), text: match[2].trim() };
}

module.exports = { isSunoUrl, findAudioAttachment, splitForDiscord, parseCommand };
