# Photo Studio

Frames a photo with its camera details, and asks Claude for feedback, titles and a caption. Private: one person, one passcode.

This branch shares no history with `main`. Don't merge them.

## Run it locally

Copy `.env.example` to `.env.local`, fill it in, then `npm install` and `npm run dev`.

## Host it on Vercel

Use a separate Vercel project from the main site, with `studio` as its production branch. It needs these environment variables:

| Name | Value |
| --- | --- |
| `ANTHROPIC_API_KEY` | A Claude API key, with a monthly spend limit set in the Claude Console |
| `STUDIO_PASSCODE` | At least 16 characters. Shorter ones are refused online |
| `STUDIO_SECRET` | A random string of 32 or more characters |
| `DAILY_LIMIT` | Feedback requests a day, such as `40` |

`DAILY_LIMIT` is counted in memory, so it's only approximate when hosted. The spend limit is the real cap.
