export const DICTATION_PATH = "/__mira/dictation";
export const RECORDING_SECONDS = 15;
export const SAMPLE_RATE = 16000;
export const WAV_HEADER_BYTES = 44;
export const MAX_WAV_BYTES = WAV_HEADER_BYTES + RECORDING_SECONDS * SAMPLE_RATE * 2;

export async function toDictationWav(recording) {
  const decoder = new (window.AudioContext || window.webkitAudioContext)();
  let decoded;
  try {
    decoded = await decoder.decodeAudioData(await recording.arrayBuffer());
  } finally {
    await decoder.close();
  }

  const frames = Math.min(Math.ceil(decoded.duration * SAMPLE_RATE), RECORDING_SECONDS * SAMPLE_RATE);
  if (frames < SAMPLE_RATE / 3) throw new Error("Record a little longer, then try again.");

  const resampler = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, frames, SAMPLE_RATE);
  const source = resampler.createBufferSource();
  source.buffer = decoded;
  source.connect(resampler.destination);
  source.start();
  const samples = (await resampler.startRendering()).getChannelData(0);

  const dataBytes = samples.length * 2;
  const wav = new DataView(new ArrayBuffer(WAV_HEADER_BYTES + dataBytes));
  wav.setUint32(0, 0x52494646); // RIFF
  wav.setUint32(4, 36 + dataBytes, true);
  wav.setUint32(8, 0x57415645); // WAVE
  wav.setUint32(12, 0x666d7420); // fmt
  wav.setUint32(16, 16, true);
  wav.setUint16(20, 1, true); // PCM
  wav.setUint16(22, 1, true); // Mono
  wav.setUint32(24, SAMPLE_RATE, true);
  wav.setUint32(28, SAMPLE_RATE * 2, true);
  wav.setUint16(32, 2, true);
  wav.setUint16(34, 16, true);
  wav.setUint32(36, 0x64617461); // data
  wav.setUint32(40, dataBytes, true);

  let energy = 0;
  for (let i = 0; i < samples.length; i++) {
    const sample = Math.max(-1, Math.min(1, samples[i]));
    energy += sample * sample;
    wav.setInt16(WAV_HEADER_BYTES + i * 2, Math.round(sample * 0x7fff), true);
  }
  if (Math.sqrt(energy / samples.length) < 0.002) throw new Error("No speech was audible. Try again a little closer to the microphone.");
  return new Blob([wav.buffer], { type: "audio/wav" });
}
