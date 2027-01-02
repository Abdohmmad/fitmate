/** Turns speech into text with the browser's own service. Chrome and Safari have it, Firefox does not. */
import { ar } from "./i18n.js";

const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
export const canListen = () => !!Recognition;
/** listen({ onText(text, final), onEnd(error) }) returns the function that stops it. */
export function listen({ onText, onEnd }) {
  const r = new Recognition(); let error = "";
  r.lang = ar ? "ar-EG" : "en-US"; r.interimResults = true; r.maxAlternatives = 1;
  r.onresult = (e) => { const x = e.results[e.results.length - 1]; onText([...e.results].map((y) => y[0].transcript).join(" ").trim(), x.isFinal); };
  r.onerror = (e) => { error = e.error; };
  r.onend = () => onEnd(error);
  r.start();
  return () => { r.onend = null; r.abort(); };
}
