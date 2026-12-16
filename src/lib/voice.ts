// Only start a browser speech session in response to an explicit microphone tap.
export type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onstart: () => void;
  onresult: (e: {
    results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }>;
  }) => void;
  onerror: (e: { error: string }) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechAPI = {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

export function startVoice(
  browser: SpeechAPI | (Window & SpeechAPI),
  onStart: () => void,
  onPhrase: (text: string) => void,
  onFinish: (hint: string) => void,
) {
  const Speech = browser.SpeechRecognition || browser.webkitSpeechRecognition;
  if (!Speech) {
    onFinish("Type your request here, or use the mic on your keyboard.");
    return;
  }
  let active = true;
  let heard = false;
  let timeout: ReturnType<typeof setTimeout>;
  // Some browsers keep delivering results after abort, including after
  // someone has switched to typing or closed the dialog.
  function finish(hint: string) {
    if (!active) return;
    active = false;
    clearTimeout(timeout);
    onFinish(hint);
  }
  try {
    const r = new Speech();
    r.lang = "en-US";
    r.interimResults = true;
    r.continuous = false;
    r.onstart = () => {
      if (active) onStart();
    };
    r.onresult = ({ results }) => {
      if (!active) return;
      const phrase = Array.from(results, (v) => v[0].transcript)
        .join(" ")
        .trim();
      if (phrase) {
        heard = true;
        onPhrase(phrase);
      }
      if (results[results.length - 1]?.isFinal) {
        finish(heard ? "" : "Try again or type below.");
        r.stop();
      }
    };
    r.onend = () =>
      finish(heard ? "" : "I didn’t catch that. Try again or type below.");
    r.onerror = ({ error }) =>
      finish(
        error === "not-allowed" || error === "service-not-allowed"
          ? "Mic access is off. Type below or allow the mic in your browser."
          : "I couldn’t hear you. Try again or type below.",
      );
    timeout = setTimeout(() => {
      finish(heard ? "" : "Try the mic again or type your search below.");
      r.abort();
    }, 20000);
    r.start();
    return {
      stop: () => {
        if (active) r.stop();
      },
      abort: () => {
        if (!active) return;
        active = false;
        clearTimeout(timeout);
        r.abort();
      },
    };
  } catch {
    finish("Voice is unavailable here. Type your request below.");
  }
}
