// Settings shared by the bot and the admin page. Kept in memory; they reset on restart.
const VALID_VOICES = ["alloy", "echo", "fable", "onyx", "nova", "shimmer"];
const MAX_PERSONA_CHARS = 2000;

const state = {
  voice: "alloy",
  systemPrompt: "You are a helpful assistant. Always respond super concisely.",
};

module.exports = { state, VALID_VOICES, MAX_PERSONA_CHARS };
