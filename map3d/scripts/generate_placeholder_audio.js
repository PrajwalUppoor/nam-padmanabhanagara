/**
 * Write tiny valid WAV placeholders so <audio> never hits 0-byte HTTP 416.
 * Replace with real tracks when available.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, "../public/audio");

function writeToneWav(filePath, { seconds = 2, freq = 440, volume = 0.15, sampleRate = 22050 }) {
  const n = Math.floor(sampleRate * seconds);
  const dataSize = n * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    const env = Math.min(1, t * 4) * Math.min(1, (seconds - t) * 4);
    const sample = Math.sin(2 * Math.PI * freq * t) * volume * env;
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.floor(sample * 32767))), 44 + i * 2);
  }
  fs.writeFileSync(filePath, buf);
}

fs.mkdirSync(outDir, { recursive: true });

// Keep .mp3 filenames but write WAV bytes — browsers sniff content; also write .wav siblings.
const tracks = [
  { name: "door_open", freq: 320, seconds: 0.25, volume: 0.2 },
  { name: "door_close", freq: 180, seconds: 0.3, volume: 0.18 },
  { name: "radio_kannada_1", freq: 392, seconds: 8, volume: 0.12 },
  { name: "radio_lofi_1", freq: 220, seconds: 8, volume: 0.1 },
  { name: "radio_synthwave_1", freq: 523, seconds: 8, volume: 0.11 },
];

for (const t of tracks) {
  const wav = path.join(outDir, `${t.name}.wav`);
  writeToneWav(wav, t);
  // Replace empty mp3 with same wav bytes so existing URLs work without 416
  fs.copyFileSync(wav, path.join(outDir, `${t.name}.mp3`));
  console.log("wrote", t.name, fs.statSync(wav).size, "bytes");
}
