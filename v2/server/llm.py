"""The only file that talks to an AI provider (NFR-12). To change the provider, change this file."""
import json
import re
import threading
import time

import requests

API = "https://generativelanguage.googleapis.com/v1beta"


class AiError(Exception):
    """The AI gave no usable answer. Callers fall back to rules or say so."""


class Busy(AiError):
    """This model cannot answer now: too many people are using it, or today's free requests are used up."""


class Gemini:
    """Asks the first model in the list. When it is busy, the next one gets the same question."""

    def __init__(self, key, models, timeout=20):
        self.key, self.models, self.timeout = key, list(models), timeout
        self.busy, self.plain, self.lock = {}, set(), threading.Lock()  # busy: model -> when to try it first again. plain: models that refuse the thinking setting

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
        start = time.monotonic()
        end, problem = start + self.timeout, None
        models = sorted(self.models, key=lambda m: self.busy.get(m, 0) > start)
        for i, model in enumerate(models):
            left = end - time.monotonic()
            try:
                # every model that is still waiting keeps a fair part of the time
                return self._ask(model, payload, time.monotonic() + left / (len(models) - i))
            except Busy as e:
                self.busy[model] = time.monotonic() + 60
                problem = e
        raise problem or AiError("no model")

    def _ask(self, model, payload, end):
        for _ in range(3):  # the second and third tries are only for a wrong model name or setting
            if model in self.plain:
                payload["generationConfig"].pop("thinkingConfig", None)
            else:
                payload["generationConfig"]["thinkingConfig"] = {"thinkingLevel": "LOW"}
            res = self._send("POST", f"/models/{model}:generateContent", end, payload)
            if res.status_code == 404:
                model = self._replace(model, end)
            elif res.status_code == 400 and model not in self.plain and "thinking" in res.text.lower():
                self.plain.add(model)
            else:
                break
        if res.status_code != 200:
            raise (Busy if res.status_code in (404, 429, 500, 502, 503, 504) else AiError)(f"{model}: HTTP {res.status_code}: {res.text[:300]}")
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
            res = self._send("GET", f"/models/{self.models[0]}", time.monotonic() + 8)
        except AiError as e:
            return f"no connection to Google ({e})"
        return "" if res.status_code in (200, 404) else f"Google refused the key (HTTP {res.status_code})"  # 404 = the key is fine, the model name is old. json() then finds a new one

    def _send(self, method, path, end, payload=None):
        left = end - time.monotonic()
        if left < 1:
            raise Busy("timeout")
        try:
            return requests.request(method, API + path, json=payload, headers={"x-goog-api-key": self.key}, timeout=(min(8, left), left))
        except requests.RequestException as e:
            raise Busy(type(e).__name__) from e

    def _replace(self, old, end):
        """The model name is gone: use the newest stable Flash model of the same kind that this key can use."""
        res = self._send("GET", "/models?pageSize=1000", end)
        if res.status_code != 200:
            raise Busy(f"HTTP {res.status_code} when listing models")
        names = [m["name"].split("/")[-1] for m in res.json().get("models", []) if "generateContent" in m.get("supportedGenerationMethods", [])]
        flash = [n for n in names if re.fullmatch(r"gemini-[\d.]+-flash(-lite)?", n) and n.endswith("-lite") == ("lite" in old)]
        if not flash:
            raise Busy("no Flash model on this key")
        new = max(flash, key=lambda n: [int(x) for x in re.findall(r"\d+", n)])
        with self.lock:
            self.models = [new if m == old else m for m in self.models]
        return new
