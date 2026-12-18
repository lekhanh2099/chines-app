"""Voice the clips listed by collect-voice-pack.mts into public/audio/voice-pack/<lang>/<id>.mp3.

Runs on the Mac with the local models, one language per run, each in the Python that has its engine:
  zh: Qwen3-TTS-12Hz-1.7B-Base-8bit (mlx-audio), cloning the Nghe Hán ngữ 3 narrator from a reference cue
      ~/kd-studio/library/tools/qwen-tts/.venv/bin/python scripts/voice-pack/generate-voice-pack.py <tsv> --lang zh
  vi: VieNeu-TTS v3 Turbo, preset "Mỹ Duyên"
      ~/kd-studio/library/tools/vieneu/.venv/bin/python scripts/voice-pack/generate-voice-pack.py <tsv> --lang vi

Each clip is written atomically and named by its id, so a stopped run resumes where it stopped and a new textbook
only voices what is missing. The manifest is rebuilt from the folder after every run.
"""
import argparse
import json
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PACK = ROOT / "public" / "audio" / "voice-pack"
REF_AUDIO = ROOT / "public" / "audio" / "nghe-han-ngu-3" / "l01-main-text.mp3"
REF_START, REF_END = 3.06, 13.3
REF_TEXT = "人际交往中，常常会有些迎来送往，这时候我们怎么做才会比较得体呢？"
QWEN_MODEL = "mlx-community/Qwen3-TTS-12Hz-1.7B-Base-8bit"
VI_PRESET = "Mỹ Duyên"
SAMPLE_RATE = 24000


def ffmpeg(*args):
    subprocess.run(["ffmpeg", "-y", "-v", "error", *args], check=True)


def duration(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                         capture_output=True, text=True, check=True).stdout.strip()
    return float(out or 0)


def finish(raw_wav, dst):
    """Trim silence at both ends, even out loudness, then encode a small mono mp3."""
    tmp = dst.with_suffix(".tmp.mp3")
    ffmpeg("-i", str(raw_wav), "-af",
           "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,"
           "areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse,"
           "loudnorm=I=-17:TP=-1.5:LRA=7,apad=pad_dur=0.12",
           "-ac", "1", "-ar", str(SAMPLE_RATE), "-c:a", "libmp3lame", "-b:a", "48k", str(tmp))
    tmp.replace(dst)


def plausible(seconds, text, lang):
    """Reject clips a model clearly cut short or ran on with (the clone sometimes babbles after a short word)."""
    units = len(text) if lang == "zh" else len(text.split())
    longest = 1.6 + units * (0.55 if lang == "zh" else 0.5)
    return 0.25 <= seconds <= longest


def rows(tsv, lang):
    for line in Path(tsv).read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        row_lang, clip_id, text, *_ = line.split("\t")
        dst = PACK / row_lang / f"{clip_id}.mp3"
        if row_lang == lang and not dst.exists():
            yield clip_id, text, dst


def qwen_voice():
    import numpy as np
    import soundfile as sf
    from mlx_audio.tts.utils import load_model

    model = load_model(QWEN_MODEL)
    ref = Path(tempfile.mkdtemp()) / "ref.wav"
    ffmpeg("-ss", str(REF_START), "-to", str(REF_END), "-i", str(REF_AUDIO), "-ac", "1", "-ar", str(SAMPLE_RATE), str(ref))

    def voice(text, out_wav):
        chunks = [np.array(result.audio) for result in
                  model.generate(text=text, ref_audio=str(ref), ref_text=REF_TEXT, lang_code="zh")]
        sf.write(str(out_wav), np.concatenate(chunks), model.sample_rate)

    return voice


def vieneu_voice():
    from vieneu import Vieneu

    tts = Vieneu()

    def voice(text, out_wav):
        tts.save(tts.infer(text, voice=VI_PRESET), str(out_wav))

    return voice


def write_manifest():
    manifest = {lang: sorted(p.stem for p in (PACK / lang).glob("*.mp3") if not p.stem.endswith(".tmp"))
                for lang in ("zh", "vi")}
    (PACK / "manifest.json").write_text(json.dumps(manifest, separators=(",", ":")) + "\n", encoding="utf-8")
    return {lang: len(ids) for lang, ids in manifest.items()}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("tsv")
    parser.add_argument("--lang", required=True, choices=["zh", "vi"])
    parser.add_argument("--limit", type=int, default=0)
    args = parser.parse_args()

    todo = list(rows(args.tsv, args.lang))
    if args.limit:
        todo = todo[: args.limit]
    (PACK / args.lang).mkdir(parents=True, exist_ok=True)
    if not todo:
        print("nothing to voice", write_manifest())
        return
    voice = qwen_voice() if args.lang == "zh" else vieneu_voice()
    started, done, failed = time.time(), 0, []
    with tempfile.TemporaryDirectory() as work:
        raw = Path(work) / "raw.wav"
        for index, (clip_id, text, dst) in enumerate(todo, 1):
            for _attempt in range(3):
                try:
                    voice(text, raw)
                except Exception as error:  # a model error on one clip must not stop the run
                    print("error", clip_id, text, error, file=sys.stderr, flush=True)
                    continue
                if plausible(duration(raw), text, args.lang):
                    finish(raw, dst)
                    done += 1
                    break
            else:
                failed.append(f"{clip_id}\t{text}")
            if index % 25 == 0 or index == len(todo):
                rate = (time.time() - started) / index
                print(f"{index}/{len(todo)} done={done} failed={len(failed)} {rate:.2f}s/clip", flush=True)
                if index % 200 == 0:
                    write_manifest()
    print("manifest", write_manifest())
    if failed:
        print("failed clips:\n" + "\n".join(failed))


if __name__ == "__main__":
    main()
