import React, { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";

const SpeechApi = () =>
  typeof window !== "undefined" &&
  (window.SpeechRecognition || window.webkitSpeechRecognition);

export function VoiceButton({ disabled, onText, onFinal, onError }) {
  const [listening, setListening] = useState(false);
  const recRef = useRef(null);
  const supported = Boolean(SpeechApi());

  useEffect(() => {
    return () => {
      try {
        recRef.current?.abort();
      } catch {}
    };
  }, []);

  function toggle() {
    if (disabled) return;
    const Rec = SpeechApi();
    if (!Rec) {
      onError?.("Voice input works in Chrome or Edge on localhost/HTTPS.");
      return;
    }
    if (listening) {
      try {
        recRef.current?.stop();
      } catch {}
      setListening(false);
      return;
    }

    onError?.("");
    const rec = new Rec();
    rec.lang = navigator.language || "en-US";
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    let finalText = "";
    rec.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const chunk = event.results[i][0]?.transcript || "";
        if (event.results[i].isFinal) finalText += chunk;
        else interim += chunk;
      }
      const live = (finalText + interim).trim();
      if (live) onText?.(live);
    };

    rec.onerror = (event) => {
      const code = event.error;
      if (code === "not-allowed" || code === "service-not-allowed") {
        onError?.("Allow microphone access in your browser to use voice.");
      } else if (code === "audio-capture") {
        onError?.("No microphone found on this device.");
      } else if (code === "no-speech") {
        onError?.("Didn't catch that. Tap the mic and try again.");
      } else if (code !== "aborted") {
        onError?.("Voice recognition unavailable right now.");
      }
      setListening(false);
    };

    rec.onend = () => {
      setListening(false);
      const clean = finalText.trim();
      if (clean) onFinal?.(clean);
    };

    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
      onError?.("Could not start microphone.");
    }
  }

  return (
    <button
      type="button"
      className={"micBtn " + (listening ? "listening" : "")}
      disabled={disabled}
      aria-label={listening ? "Stop voice input" : "Start voice input"}
      aria-pressed={listening}
      title={
        supported
          ? listening
            ? "Listening… click to stop"
            : "Speak your request"
          : "Voice input requires Chrome or Edge"
      }
      onClick={toggle}
    >
      {listening ? <MicOff /> : <Mic />}
    </button>
  );
}
