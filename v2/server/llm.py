"""The only file that talks to an AI provider (NFR-12). To change the provider, change this file."""
import json
import threading
import time

import requests

API = "https://generativelanguage.googleapis.com/v1beta"


class AiError(Exception):
    """The AI gave no usable answer. Callers fall back to rules or say so."""


class Gemini:
    def __init__(self, key, model, timeout=20):
        self.key, self.model, self.timeout = key, model, timeout
        self.lock = threading.Lock()
        self.plain = False  # True after a model refused the thinking setting

    @property
    def on(self):
        return bool(self.key)

    def json(self, system, messages, schema, image=None, temperature=0.6):
        """Sends a conversation and returns the answer as a dict that follows `schema`.
        messages: [("me" | "coach", text)]. image: (mime type, base64) added to the last message."""
        if not self.on:
            raise AiError("no key")
        contents = [{"role": "model" if who == "coach" else "user", "parts": [{"text": t}]} for who, t in messages]
        if image:
            contents[-1]["parts"].insert(0, {"inlineData": {"mimeType": image[0], "data": image[1]}})
        payload = {"systemInstruction": {"parts": [{"text": system}]}, "contents": contents,
                   "generationConfig": {"temperature": temperature, "maxOutputTokens": 8192, "responseMimeType": "application/json", "responseSchema": schema}}
        end = time.monotonic() + self.timeout
        for _ in range(3):  # the second and third tries are only for a wrong model name or setting
            if not self.plain:
                payload["generationConfig"]["thinkingConfig"] = {"thinkingLevel": "LOW"}
            else:
                payload["generationConfig"].pop("thinkingConfig", None)
            res = self._send("POST", f"/models/{self.model}:generateContent", end, payload)
            if res.status_code == 404:
                self._find_model(end)
            elif res.status_code == 400 and not self.plain and "thinking" in res.text.lower():
                self.plain = True
            else:
                break
        if res.status_code != 200:
            raise AiError(f"HTTP {res.status_code}: {res.text[:300]}")
        try:
            parts = res.json()["candidates"][0]["content"]["parts"]
            out = json.loads("".join(p.get("text", "") for p in parts if not p.get("thought")))
        except (KeyError, IndexError, TypeError, ValueError) as e:
            raise AiError(f"unreadable answer: {e}") from e
        if not isinstance(out, dict):
            raise AiError("the answer is not an object")
        return out

    def key_problem(self):
        """Asks Google about the model, which uses no quota. Returns "" when the key works."""
        try:
            res = self._send("GET", f"/models/{self.model}", time.monotonic() + 8)
        except AiError as e:
            return f"no connection to Google ({e})"
        return "" if res.status_code in (200, 404) else f"Google refused the key (HTTP {res.status_code})"  # 404 = the key is fine, the model name is old. json() then finds a new one

    def _send(self, method, path, end, payload=None):
        left = end - time.monotonic()
        if left < 1:
            raise AiError("timeout")
        try:
            return requests.request(method, API + path, json=payload, headers={"x-goog-api-key": self.key}, timeout=(min(8, left), left))
        except requests.RequestException as e:
            raise AiError(type(e).__name__) from e

    def _find_model(self, end):
        """The model name is gone: use the newest stable Flash model this key can use."""
        res = self._send("GET", "/models?pageSize=1000", end)
        if res.status_code != 200:
            raise AiError(f"HTTP {res.status_code} when listing models")
        names = [m["name"].split("/")[-1] for m in res.json().get("models", []) if "generateContent" in m.get("supportedGenerationMethods", [])]
        flash = sorted(n for n in names if "flash" in n and not any(w in n for w in ("preview", "exp", "tts", "image", "audio", "live", "lite", "latest")))
        if not flash:
            raise AiError("no Flash model on this key")
        with self.lock:
            self.model = flash[-1]
