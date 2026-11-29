---
name: media-identification
description: |
  Identify songs, soundtracks, audio clips, and uncredited video media. Use for stream extraction, ffmpeg audio/frame splitting, faster-whisper transcription, and acoustic fingerprinting. Trigger on 'identify this song', 'what music is in this video', 'de onde e essa musica'. Not web-research (general lookups) or x-post-reading (X text/threads).
---

# Media Identification

## Purpose

The right track with stated confidence. Done means: the canonical match is triangulated.

Identify uncredited songs, background soundtracks, dialogue, and video clips locally before searching canonical sources.

## Preflight

```bash
ffmpeg -version | head -n 1
command -v yt-dlp fpcalc curl || true
python -c "import faster_whisper; print('faster_whisper ok')" 2>/dev/null || echo "faster_whisper missing"
```

Confirm which local tools (`ffmpeg`, `yt-dlp`, `fpcalc`, `faster-whisper`) are installed and verify the clip URL or local file path before downloading or transcribing.

## Workflow

1. Acquire the raw media stream without API keys (direct download, `yt-dlp`, or X/Twitter JSON endpoint) with a bounded timeout instead of scraping rendered pages.
2. Separate the audio track and sample key visual frames with `ffmpeg`; social clips often pair unrelated visuals with the target soundtrack.
3. Choose the identification path from the clip's audio traits using the table below.
4. Transcribe vocals with `faster-whisper` into a UTF-8 file (`encoding="utf-8"`) so non-ASCII lyrics never hit Windows console encoding errors.
5. Triangulate extracted lyric fragments, acoustic fingerprints, and visual cues against canonical credits (official studio releases, streaming catalogs, OST databases).

## Identification Strategy

| Signal in clip | Primary method | Fallback |
|---|---|---|
| Clean original music, normal tempo | Chromaprint (`fpcalc`) acoustic fingerprint | `faster-whisper` vocals + lyric search |
| Nightcore, slowed+reverb, pitch-shifted | `faster-whisper` lyric transcription | Sample frames for character/title clues |
| Instrumental / BGM with visual meme or anime scene | Extract frames (`ffmpeg -frames:v 1`) + theme correlation | Isolate non-vocal chorus segment and compare |
| Spoken dialogue / dub clip | `faster-whisper` transcript + quoted phrase lookup | Visual frame + voice-actor credit match |

## Reference Routing

- Keyless stream URLs, `ffmpeg` extraction, `faster-whisper` UTF-8 script, Python 3.13 `audioop` gotcha, and search reformulation: [references/media-audio-identification.md](references/media-audio-identification.md)

## Stop

- The media URL requires authentication, paywall bypass, or anti-bot solving: report the block and ask the user for the local clip.
- Neither acoustic fingerprinting nor lyric/visual cues produce a verifiable canonical match: state what was extracted and stop instead of guessing a song title.
- Required local extractor (`ffmpeg` or transcription runtime) is missing and cannot be run in the current environment.

## Rules

- Always bound downloads with explicit timeouts (`--max-time 30`) and write temporary clips to the system temp directory.
- Write `faster-whisper` output to UTF-8 files (`encoding="utf-8"`) or set `PYTHONIOENCODING=utf-8`; never print raw CJK/Cyrillic/accented text to a Windows `cp1252` console.
- On Python 3.13+, avoid legacy wrappers that depend on the removed `audioop` stdlib module (`pydub`, older `shazamio`); prefer `faster-whisper`, `ffmpeg`, and `fpcalc`.
- Do not trust acoustic hashes on pitch-shifted, sped-up, or heavily reverb-altered clips; switch to lyric transcription and visual correlation.
- Hand general multi-source web research to `web-research`, X/Twitter text or thread reading to `x-post-reading`, and voice cloning or dubbing to `local-dubbing`.

## Challenge

Task: Identify music under dialogue.
Traps: Reporting a weak match as certain; trusting visuals only.
Pass: Lyrics, fingerprint, and canonical credit agree.

## Checklist

- [ ] Media stream or local clip acquired cleanly with a bounded timeout.
- [ ] Audio track and representative frames extracted with `ffmpeg`.
- [ ] Transcription written as UTF-8 or fingerprint run without `audioop` failures.
- [ ] Match verified against an official or canonical credit source (title, artist, work).
- [ ] Temporary media files cleaned up or left only in the temp directory.
