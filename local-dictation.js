import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { DICTATION_PATH, MAX_WAV_BYTES, SAMPLE_RATE, WAV_HEADER_BYTES } from "./src/lib/dictationAudio.js";

const run = promisify(execFile);

function reply(response, status, body) {
  if (response.destroyed) return;
  response.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  response.end(JSON.stringify(body));
}

function isDictationWav(audio) {
  return audio.length > WAV_HEADER_BYTES && audio.length <= MAX_WAV_BYTES &&
    audio.toString("ascii", 0, 4) === "RIFF" &&
    audio.readUInt32LE(4) === audio.length - 8 &&
    audio.toString("ascii", 8, 16) === "WAVEfmt " &&
    audio.readUInt32LE(16) === 16 &&
    audio.readUInt16LE(20) === 1 &&
    audio.readUInt16LE(22) === 1 &&
    audio.readUInt32LE(24) === SAMPLE_RATE &&
    audio.readUInt16LE(34) === 16 &&
    audio.toString("ascii", 36, 40) === "data" &&
    audio.readUInt32LE(40) === audio.length - WAV_HEADER_BYTES &&
    audio.length % 2 === 0;
}

export function localDictation(env) {
  const directory = join(homedir(), ".cache", "mira-whisper");
  const model = env.MIRA_WHISPER_MODEL || join(directory, "ggml-base.en.bin");
  const executable = env.MIRA_WHISPER_CLI || join(directory, "whisper.cpp", "build", "bin", "whisper-cli");
  let running = false;

  return {
    name: "mira-local-dictation",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(DICTATION_PATH, async (request, response) => {
        const { host, origin } = request.headers;
        if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host || "") ||
            (origin && origin !== `http://${host}`)) {
          return reply(response, 403, { message: "Voice input is available in the localhost preview." });
        }
        if (request.method !== "POST") return reply(response, 405, { message: "Send an audio recording to transcribe." });
        if (request.headers["content-type"] !== "audio/wav") return reply(response, 415, { message: "Voice input needs a WAV recording." });
        if (running) return reply(response, 429, { message: "Another clip is being transcribed. Try again in a moment." });

        let length = 0;
        const chunks = [];
        try {
          for await (const chunk of request.iterator({ destroyOnReturn: false })) {
            length += chunk.length;
            if (length > MAX_WAV_BYTES) {
              request.resume();
              return reply(response, 413, { message: "The recording is too long. Try a shorter clip." });
            }
            chunks.push(chunk);
          }
        } catch {
          return reply(response, 400, { message: "The recording upload was interrupted." });
        }
        const audio = Buffer.concat(chunks);
        if (!isDictationWav(audio)) return reply(response, 400, { message: "Could not read the audio. Try recording again." });
        if (running) return reply(response, 429, { message: "Another clip is being transcribed. Try again in a moment." });

        running = true;
        let workdir;
        const abort = new AbortController();
        const closed = () => abort.abort();
        response.once("close", closed);
        try {
          workdir = await mkdtemp(join(tmpdir(), "mira-dictation-"));
          const file = join(workdir, "speech.wav");
          const output = join(workdir, "transcript");
          await writeFile(file, audio);
          await run(executable, [
            "--model", model, "--file", file, "--language", "en", "--threads", "4",
            "--no-gpu", "--no-timestamps", "--output-txt", "--output-file", output,
          ], { timeout: 25_000, signal: abort.signal });
          const text = (await readFile(`${output}.txt`, "utf8")).trim();
          if (!text || !/[a-z0-9]/i.test(text.replace(/\[[^\]]*\]/g, ""))) {
            return reply(response, 422, { message: "Whisper did not hear clear speech. Try recording again." });
          }
          return reply(response, 200, { text });
        } catch (error) {
          if (!abort.signal.aborted) {
            server.config.logger.warn(`Local Whisper could not transcribe: ${error.code || error.name}`);
            reply(response, 503, { message: "Local Whisper could not finish. Try a shorter recording or type your expense." });
          }
        } finally {
          response.off("close", closed);
          running = false;
          if (workdir) {
            await rm(workdir, { recursive: true, force: true })
              .catch(() => server.config.logger.warn("Could not remove temporary dictation files."));
          }
        }
      });
    },
  };
}
