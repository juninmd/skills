---
name: local-dubbing
description: |
  Generate local AI dubbing previews and actor voice clones with Qwen3-TTS. Use for reference audio prep, dialogue translation, pronunciation checks, original-versus-synthetic comparison, and multi-character manifest planning. Trigger on 'clone the actor voice', 'dublagem local', 'copie a voz do ator', 'Qwen3-TTS'. Not motion-video or package-management.
---

# Local Dubbing

## Purpose

A distinct voice per character. Done means: a preview is approved before the batch.

Produce a short, reviewable voice preview locally before scaling a dub. Match the model variant to the user's choice: **Base** clones an actor reference; **VoiceDesign** creates original voices from text descriptions; **CustomVoice** uses predefined speakers.

**Not this skill:** beat-locked music or motion-graphics video (`motion-video`), general Python dependency repair (`package-management`), or game-engine binary repacking.

## Preflight

```powershell
& $python -c "import sys, torch; print(sys.executable, torch.__version__, 'CUDA:', torch.cuda.is_available())"
ffmpeg -version | Select-Object -First 1
ffprobe -v error -show_entries format=format_name,duration:stream=codec_name,sample_rate,channels -of default=nw=1 "$work/reference.wav"
```

Confirm target language, character, voice mode (Base clone vs VoiceDesign), one short test line, local model directory, CUDA/VRAM, and an untracked staging directory. Never guess audio codec or PCM layout from a file extension.

## Workflow

1. **Stage read-only:** Keep originals untouched; record source hashes/offsets and place weights, references, and takes outside Git.
2. **Select model variant:** Use **Base** with a 5–10 s clean single-speaker reference and its exact source-language transcript (`x_vector_only_mode=False`). Use **VoiceDesign** to create distinct original character voices, then retain each accepted clip as that character's Base reference.
3. **Prepare text:** Keep canonical subtitle text (`display_text`) separate from phonetic synthesis text (`synthesis_text`) for proper nouns. Never translate the reference transcript (`ref_text`) away from the reference audio's spoken language.
4. **Generate one preview:** Run `scripts/generate_voice_sample.py` with an explicit `--language` flag (e.g., `Portuguese`, `English`, `Spanish` — not BCP-47 tags like `pt-BR`) and a fresh `--output-dir`.
5. **Verify and compare:** Check finite non-empty output, duration, peak level, and target-language ASR. Build an A/B listening file with `scripts/compare_audio.py` and ask the user to judge accent, acting, and identity.
6. **Scale with a manifest:** Only after preview sign-off, drive batch runs from a JSONL manifest (schema below), changing one variable per retry.

## Decisions

| Goal or observation | Action |
|---|---|
| Clone an existing actor's voice | **Base** model + 5–10 s clean reference + exact source-language transcript |
| Distinct original voice per character | **VoiceDesign** (`generate_voice_design`), then save each approved take as a Base reference |
| Incompatible Transformers in shared Python | Use a dedicated venv or project-local `--extra-packages` overlay (see [qwen-local.md](references/qwen-local.md)) |
| FlashAttention missing | Use PyTorch SDPA; do not compile FlashAttention for a preview |
| Proper noun mispronounced | Adjust `synthesis_text` spelling while keeping `display_text` unchanged |
| Line exceeds timing slot | Shorten translation or regenerate before considering gentle time-stretching |

## Commands

### Base Actor Clone Preview & A/B Comparison

```powershell
& $python "$skill/scripts/generate_voice_sample.py" `
  --model "$work/model" `
  --model-revision fd4b254389122332181a7c3db7f27e918eec64e3 `
  --reference "$work/reference.wav" `
  --reference-text-file "$work/reference-src.txt" `
  --text-file "$work/synthesis.txt" `
  --language Portuguese `
  --output-dir "$work/take-01"

& $python "$skill/scripts/compare_audio.py" `
  --original "$work/reference.wav" `
  --synthetic "$work/take-01/sample.wav" `
  --output "$work/take-01/comparison.mp3"
```

Add `--extra-packages "$work/python-packages"` when using a local dependency overlay. Always pass `--language` explicitly (the script defaults to `Portuguese`).

### VoiceDesign Original Character Voice

`generate_voice_sample.py` implements Base cloning only. For original character voices, run `Qwen3-TTS-12Hz-1.7B-VoiceDesign` offline, then reuse the accepted WAV as a Base reference:

```python
import soundfile as sf
from qwen_tts import Qwen3TTSModel

model = Qwen3TTSModel.from_pretrained(f"{work}/model-voicedesign", device_map="cuda:0")
wavs, sr = model.generate_voice_design(
    text="Line to speak.",
    language="Portuguese",
    instruct="Low, calm baritone male voice, measured pacing, neutral studio acoustics.",
)
sf.write(f"{work}/char01-ref.wav", wavs[0], sr)
```

### Batch Scaling Manifest (JSONL)

Required fields per line in `manifest.jsonl`: `line_id`, `character_id`, `reference_path`, `reference_sha256`, `ref_text`, `display_text`, `synthesis_text`, `language`, `seed`, `take_dir`, `asr_text`, `status`.

```powershell
# Validate manifest schema and verify every referenced audio file exists
& $python -c "import json, pathlib; req={'line_id','character_id','reference_path','reference_sha256','ref_text','display_text','synthesis_text','language','seed','take_dir','status'}; rows=[json.loads(l) for l in open('manifest.jsonl',encoding='utf-8') if l.strip()]; miss=[(r.get('line_id'), req-set(r)) for r in rows if req-set(r)]; assert not miss, miss; print('Validated rows:', len(rows))"
```

## References

- [qwen-local.md](references/qwen-local.md) — Tested Qwen3-TTS runtime, isolated overlay setup, offline snapshot download, ASR check, and failure remedies.
- [soul-reaver-pc.md](references/soul-reaver-pc.md) — Optional worked example of legacy game audio archive extraction and speaker-boundary verification.

## Stop

- Local model/tokenizer weights, usable CUDA, or a clean single-speaker reference are missing: report the prerequisite before inference.
- Speaker boundaries or source audio encoding are unresolved: fix extraction before claiming a character match.
- Generated audio is empty, non-finite, silent, or truncated: keep the failed take separate and diagnose before scaling.
- A preview fails voice identity, accent, or pronunciation: deliver the comparison and fix that sample before batching a cast.

## Rules

- Preserve source rights, provenance, and synthetic labels; never upload actor references, model weights, or private archives to the repository.
- Run model downloads as a separate online setup step; keep inference scripts offline (`HF_HUB_OFFLINE=1`).
- Never overwrite existing take directories or modify shared ML environments / game archives to produce a preview.
- Report numerical and ASR checks separately from human listening sign-off; never present a standalone WAV as an installed, synchronized game mod.

## Challenge

Task: Dub with two similar voices.
Traps: Voices collapse into one; batching before the preview.
Pass: ASR in the target language; original compared with synthetic.

## Checklist

- [ ] Voice mode (Base vs VoiceDesign), `--language`, reference hash, and model revision recorded.
- [ ] Runtime isolated; originals read-only; no prior take overwritten.
- [ ] Raw float WAV, PCM16 listening copy, and A/B comparison generated and verified finite/non-silent.
- [ ] Target-language ASR inspected; pronunciation or timing issues flagged for human listening review.
- [ ] Batch manifest validated (if scaling) and synthetic output explicitly labeled.
- [ ] `display_text` and `synthesis_text` kept separate for proper nouns; `ref_text` left in the reference audio's spoken language.
