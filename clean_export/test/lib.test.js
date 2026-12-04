const test = require("node:test");
const assert = require("node:assert/strict");
const { isSunoUrl, findAudioAttachment, splitForDiscord, parseCommand } = require("../lib");

test("isSunoUrl recognises Suno links only", () => {
  assert.equal(isSunoUrl("https://suno.com/song/bd9386bb-efad-45ec-9b5c-5b8f0a707288"), true);
  assert.equal(isSunoUrl("https://app.suno.ai/song/abc"), true);
  assert.equal(isSunoUrl("https://soundcloud.com/artist/track"), false);
  assert.equal(isSunoUrl("https://notsuno.com/x"), false);
  assert.equal(isSunoUrl("https://example.com/?u=suno.com"), false);
  assert.equal(isSunoUrl("not a url"), false);
});

test("findAudioAttachment picks the first audio file", () => {
  const files = [
    { name: "cover.png", contentType: "image/png", url: "a" },
    { name: "song.mp3", contentType: "audio/mpeg", url: "b" },
    { name: "other.wav", contentType: "audio/wav", url: "c" },
  ];
  assert.equal(findAudioAttachment(files).url, "b");
  assert.equal(findAudioAttachment([{ name: "Track.M4A", contentType: null, url: "d" }]).url, "d");
  assert.equal(findAudioAttachment([{ name: "notes.txt", contentType: "text/plain" }]), null);
  assert.equal(findAudioAttachment([]), null);
  assert.equal(findAudioAttachment(undefined), null);
});

test("splitForDiscord keeps every piece under the limit and loses no words", () => {
  const words = Array.from({ length: 900 }, (_, i) => `word${i}`).join(" ");
  const parts = splitForDiscord(words);
  assert.ok(parts.length > 1);
  for (const p of parts) assert.ok(p.length <= 1900);
  assert.equal(parts.join(" "), words);
  assert.deepEqual(splitForDiscord("short"), ["short"]);
  assert.deepEqual(splitForDiscord(""), []);
  const noSpaces = "x".repeat(4000);
  assert.equal(splitForDiscord(noSpaces).join(""), noSpaces);
});

test("parseCommand splits command and text", () => {
  assert.deepEqual(parseCommand("!Play https://x.test/a.mp3"), { command: "play", text: "https://x.test/a.mp3" });
  assert.deepEqual(parseCommand("!play"), { command: "play", text: "" });
  assert.deepEqual(parseCommand("!chat line one\nline two"), { command: "chat", text: "line one\nline two" });
  assert.equal(parseCommand("hello"), null);
  assert.equal(parseCommand("!"), null);
  assert.equal(parseCommand(""), null);
});
