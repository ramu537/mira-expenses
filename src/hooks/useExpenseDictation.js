import { useEffect, useRef, useState } from "react";
import { apiRequest } from "../api/client";
import { DICTATION_PATH, RECORDING_SECONDS, toDictationWav } from "../lib/dictationAudio";

const idle = { phase: "idle", message: "" };

function release(session) {
  if (!session) return;
  window.clearTimeout(session.timer);
  session.request.abort();
  if (session.recorder) {
    session.recorder.onstop = null;
    if (session.recorder.state === "recording") session.recorder.stop();
  }
  session.stream?.getTracks().forEach((track) => track.stop());
}

function microphoneError(error) {
  if (error.name === "NotAllowedError") return "Allow microphone access to use voice input.";
  if (error.name === "NotFoundError") return "No microphone was found. Connect one or type your expense.";
  return "Could not start the microphone. Check that it is available and try again.";
}

export function useExpenseDictation(onTranscript) {
  const [state, setState] = useState(idle);
  const current = useRef(null);
  const supported = Boolean(
    navigator.mediaDevices?.getUserMedia && window.MediaRecorder &&
    (window.AudioContext || window.webkitAudioContext) &&
    (window.OfflineAudioContext || window.webkitOfflineAudioContext),
  );

  useEffect(() => () => {
    const session = current.current;
    current.current = null;
    release(session);
  }, []);

  function cancel() {
    const session = current.current;
    current.current = null;
    release(session);
    setState(idle);
  }

  async function transcribe(session, recording) {
    if (current.current !== session) return;
    window.clearTimeout(session.timer);
    session.stream.getTracks().forEach((track) => track.stop());
    setState({ phase: "transcribing", message: "Transcribing your recording…" });
    try {
      const audio = await toDictationWav(recording);
      if (current.current !== session) return;
      const options = { method: "POST", body: audio, signal: session.request.signal };
      const result = import.meta.env.DEV
        ? await localTranscript(options)
        : await apiRequest("/expenses/dictation", { ...options, headers: { "Content-Type": "audio/wav" } });
      if (current.current !== session) return;
      onTranscript(result.text);
      setState({ phase: "done", message: "Voice added. Check the amount and merchant before logging." });
    } catch (error) {
      if (current.current === session) setState({ phase: "error", message: error.message || "Could not transcribe this recording. Try again." });
    } finally {
      if (current.current === session) current.current = null;
    }
  }

  async function start() {
    if (!supported || current.current) return;
    const session = { request: new AbortController() };
    current.current = session;
    setState({ phase: "requesting", message: "Waiting for microphone access…" });
    try {
      session.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, noiseSuppression: true } });
      if (current.current !== session) {
        release(session);
        return;
      }
      const recorder = new MediaRecorder(session.stream);
      session.recorder = recorder;
      const chunks = [];
      recorder.ondataavailable = ({ data }) => { if (data.size) chunks.push(data); };
      recorder.onstop = () => transcribe(session, new Blob(chunks, { type: recorder.mimeType }));
      recorder.onerror = () => {
        if (current.current !== session) return;
        current.current = null;
        release(session);
        setState({ phase: "error", message: "The recording stopped unexpectedly. Try again." });
      };
      recorder.start();
      session.timer = window.setTimeout(() => {
        if (recorder.state === "recording") recorder.stop();
      }, RECORDING_SECONDS * 1000);
      setState({ phase: "recording", message: `Recording for up to ${RECORDING_SECONDS} seconds. Tap Stop when you’re done.` });
    } catch (error) {
      if (current.current !== session) return;
      current.current = null;
      release(session);
      setState({ phase: "error", message: microphoneError(error) });
    }
  }

  function stop() {
    const recorder = current.current?.recorder;
    if (recorder?.state === "recording") recorder.stop();
  }

  return { supported, ...state, start, stop, cancel };
}

async function localTranscript(options) {
  const response = await fetch(DICTATION_PATH, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || "Could not transcribe this recording. Try again.");
  return result;
}
