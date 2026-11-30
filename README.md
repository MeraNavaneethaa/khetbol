# KhetBol (खेतबोल)

A voice-first way for small farmers in India to report crop damage for insurance (for example PMFBY) within the 72-hour window. The farmer speaks; the screen only mirrors what is said. No typing is needed.

**Theme:** Livelihoods and small business.

## Run it

```bash
docker compose up --build
```

Open **http://localhost:8080** in **Chrome** (desktop or Android) and tap the big mic.

- No API keys or environment variables are needed. Speech recognition and speech output use the browser's built-in Web Speech API.
- The microphone only works on `localhost` or `https`. If you open the app by a LAN IP over plain http, Chrome will block the mic. Use localhost, or Demo mode.
- No Docker? Open `app/index.html` through any static server, e.g. `cd app && python3 -m http.server 8080`.

## The flow (6 steps)

1. **Language:** say Hindi, Marathi or Telugu (or tap a language button).
2. **Crop:** 15 crops, with local names.
3. **Cause:** hail, flood or heavy rain, drought, pest, other.
4. **Location:** village and survey number, read back digit by digit.
5. **Area:** "do acre", "dhai acre", "2.5".
6. **Confirm:** the app reads everything back. "Haan" files the report and gives a claim ID (KB-xxxx) and a summary card. "Nahi" asks what to change and redoes only that step.

## When things go wrong

| Situation | What happens |
|---|---|
| Silence for 6 s | Repeats the question slower. After two tries it asks the farmer to move somewhere quiet and flags the report. |
| Recogniser confidence under 70% | Never guesses. Asks "Did you say soyabean?" |
| Answer not understood | Gives an example once. For crop and cause it then offers 3 spoken options ("1 for soybean, 2 for cotton..."). Still failing: the field stays empty and the report is flagged **needs human follow-up**. |
| Mixed languages ("soyabean ka ola-vrishti") | Words from Hindi, Marathi, Telugu and English are matched together. The cleaned value is stored, not the raw text. |
| Spoken numbers | Digits, Devanagari and Telugu digits, and number words (including "dhai", "derh", "saadhe teen"). |
| Survey number missing | Asked for again; if still missing the report is flagged, never silently skipped. |
| Off-topic question | "I only take crop damage reports", then the same question again. |
| Mic blocked or no network | Banner plus spoken instruction, partial report saved on the phone (localStorage), marked "waiting to send". |

## Honest limits of this prototype

- Speech recognition quality is whatever Chrome's recogniser gives for hi-IN, mr-IN and te-IN. Accents and noisy fields will cause errors; that is why every report is read back.
- Marathi and Telugu **spoken** prompts need a matching voice installed on the device. The text always shows on screen.
- Interrupting is **tap-to-interrupt** (tap the mic while the app is talking). True hands-free barge-in is not built, because phone speakers feed the app's own voice back into the mic.
- The phone-call and callback parts of the full product are **simulated** ("Call me back" only shows a message). Filing with an insurer is also mocked: reports are stored in the browser only.
- Claim IDs are random demo numbers.

## Demo mode

Tick **Demo mode** to type answers. Two buttons simulate silence and unclear audio, so you can show the error handling on a quiet desktop.

## Tests

```bash
node tests/parsers.test.js
```

Checks the parsing of crops, causes, villages, survey numbers, areas and yes/no across Hindi, Marathi, Telugu and Hinglish.

## Privacy

Stored fields: crop, cause, village, survey number, area, language, timestamp, claim ID. No Aadhaar, bank or phone numbers are asked for.

## Files

- `app/index.html`, `app/app.js`: interface and dialogue flow
- `app/parsers.js`: turns speech into clean values
- `tests/parsers.test.js`
- `Dockerfile`, `docker-compose.yml`


https://github.com/user-attachments/assets/5dd06e33-6d88-4f6b-8213-760a1f614006

