# Identify a song, soundtrack, or clip

## Contents

- Preflight and workflow
- Identification strategy
- Stop and rules
- Details

Use for "what song is this" on a video or audio clip. Run the local tools first, then verify against canonical credits.

## Preflight and workflow

```bash
ffmpeg -version | head -n 1
command -v yt-dlp fpcalc curl || true
python -c "import faster_whisper; print('faster_whisper ok')" 2>/dev/null || echo "faster_whisper missing"
```

Confirm which local tools (`ffmpeg`, `yt-dlp`, `fpcalc`, `faster-whisper`) are installed and verify the clip URL or local file path before downloading or transcribing.

1. Acquire the raw media stream without API keys (direct download, `yt-dlp`, or X/Twitter JSON endpoint) with a bounded timeout instead of scraping rendered pages.
2. Separate the audio track and sample key visual frames with `ffmpeg`; social clips often pair unrelated visuals with the target soundtrack.
3. Choose the identification path from the clip's audio traits using the table below.
4. Transcribe vocals with `faster-whisper` into a UTF-8 file (`encoding="utf-8"`) so non-ASCII lyrics never hit Windows console encoding errors.
5. Triangulate extracted lyric fragments, acoustic fingerprints, and visual cues against canonical credits (official studio releases, streaming catalogs, OST databases).

## Identification strategy

| Signal in clip | Primary method | Fallback |
|---|---|---|
| Clean original music, normal tempo | Chromaprint (`fpcalc`) acoustic fingerprint | `faster-whisper` vocals + lyric search |
| Nightcore, slowed+reverb, pitch-shifted | `faster-whisper` lyric transcription | Sample frames for character/title clues |
| Instrumental / BGM with visual meme or anime scene | Extract frames (`ffmpeg -frames:v 1`) + theme correlation | Isolate non-vocal chorus segment and compare |
| Spoken dialogue / dub clip | `faster-whisper` transcript + quoted phrase lookup | Visual frame + voice-actor credit match |

## Stop and rules

- The media URL requires authentication, paywall bypass, or anti-bot solving: report the block and ask the user for the local clip.
- Neither acoustic fingerprinting nor lyric/visual cues produce a verifiable canonical match: state what was extracted and stop instead of guessing a song title.
- Required local extractor (`ffmpeg` or transcription runtime) is missing and cannot be run in the current environment.

- Always bound downloads with explicit timeouts (`--max-time 30`) and write temporary clips to the system temp directory.
- Write `faster-whisper` output to UTF-8 files (`encoding="utf-8"`) or set `PYTHONIOENCODING=utf-8`; never print raw CJK/Cyrillic/accented text to a Windows `cp1252` console.
- On Python 3.13+, avoid legacy wrappers that depend on the removed `audioop` stdlib module (`pydub`, older `shazamio`); prefer `faster-whisper`, `ffmpeg`, and `fpcalc`.
- Do not trust acoustic hashes on pitch-shifted, sped-up, or heavily reverb-altered clips; switch to lyric transcription and visual correlation.
- Hand general multi-source web research to `web-research`, X/Twitter text or thread reading to `x-post-reading`, and voice cloning or dubbing to `local-dubbing`.

## Details

Techniques for identifying soundtracks, background audio, music, and uncredited media from social video clips (X/Twitter, TikTok, YouTube Shorts, Reels) when no textual metadata is present.

## Keyless Stream Extraction

Retrieve the underlying media stream directly without relying on browser rendering or official platform API credentials:

| Platform | Endpoint / Technique | Output |
|---|---|---|
| **X/Twitter** | `https://api.fxtwitter.com/:user/status/:id` | JSON payload containing direct MP4 variant URLs in `tweet.media.videos[].variants[].url`. |
| **YouTube / Shorts** | `yt-dlp --print urls "<url>"` | Direct media stream URL or format list without browser automation. |
| **Direct MP4/WebM** | `curl.exe -s -L --max-time 30 "<video_url>" -o "$TEMP/clip.mp4"` | Raw media file bounded by download timeout. |

## Audio and Visual Extraction

Social clips frequently place a distinct audio track over unrelated visual content, or use visual memes to hint at the audio origin:

```bash
# 1. Extract audio track to standard MP3
ffmpeg -i clip.mp4 -vn -c:a mp3 -b:a 192k audio.mp3 -y

# 2. Extract visual frames at distinct timestamps for character/text clues
ffmpeg -ss 00:00:10 -i clip.mp4 -frames:v 1 frame1.jpg -y
ffmpeg -ss 00:00:30 -i clip.mp4 -frames:v 1 frame2.jpg -y
```

## Transcription and Lyric Extraction

When the track contains vocals or spoken dialogue, transcribe phonetically to unlock search queries:

```python
# Always force UTF-8 output to avoid Windows console cp1252/cp850 UnicodeEncodeError
from faster_whisper import WhisperModel

model = WhisperModel("tiny", device="cpu", compute_type="int8")
segments, info = model.transcribe("audio.mp3", beam_size=1)
lyrics = "\n".join([s.text for s in segments])

with open("lyrics.txt", "w", encoding="utf-8") as f:
    f.write(lyrics)
```

### Gotchas

- **Windows Console Encoding**: Printing non-ASCII transcriptions (Japanese kana/kanji, Korean, Cyrillic, accented Latin) directly to stdout on Windows default `cp1252` throws `UnicodeEncodeError`. Always write transcriptions directly to a file with `encoding="utf-8"` or set `$env:PYTHONIOENCODING = "utf-8"`.
- **Python 3.13+ Audioop Removal**: Python 3.13 and 3.14 removed the standard library `audioop` module. Legacy audio fingerprinting packages (e.g. older `pydub`, `shazamio`) fail on import with `ModuleNotFoundError: No module named 'audioop'`. Prefer local speech-to-text models (`faster-whisper`), Chromaprint CLI (`fpcalc`), or standalone binaries over unmaintained Python wrappers.
- **Vocal Pitches & Speed Modifications**: Nightcore, slowed+reverb, or pitch-shifted audio will fail acoustic fingerprinting. Transcribed lyrical fragments remain robust to tempo and pitch shifts where acoustic hashes fail.

## Search Reformulation for Soundtracks

Triangulate identity using the extracted audio and visual fragments:

1. **Phonetic Phrases**: Quote distinctive multi-word fragments from the transcription:
   `"distinctive lyric fragment"` or `"repeated chorus phrase"`
2. **Visual + Theme Correlation**: Pair visual character attributes or meme text with anime/show themes:
   `"character name" dance song` or `"series title" non-credit ending`
3. **Official Attribution**: Verify against canonical sources (official studio channels, streaming platform series entries, database records) to pinpoint track title, performing artist / voice actor (CV), and release episode (OP/ED/Insert).
