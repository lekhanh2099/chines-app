"""Voice the clips listed by collect-voice-pack.mts into public/audio/voice-pack/<lang>/<id>.mp3.

Runs on the Mac with the local models, one language per run, each in the Python that has its engine:
  zh: Qwen3-TTS-12Hz-1.7B-Base-8bit (mlx-audio), cloning the Nghe Hán ngữ 3 narrator from a reference cue
      ~/kd-studio/library/tools/qwen-tts/.venv/bin/python scripts/voice-pack/generate-voice-pack.py <tsv> --lang zh
  vi: VieNeu-TTS v3 Turbo, preset "Mỹ Duyên"
      ~/kd-studio/library/tools/vieneu/.venv/bin/python scripts/voice-pack/generate-voice-pack.py <tsv> --lang vi

Each clip is written atomically and named by its id, so a stopped run resumes where it stopped and a new textbook
only voices what is missing. Afterwards name-voice-pack.mts renames the new clips and rewrites manifest.json.
"""
import argparse
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import numpy as np
import scipy.signal as sig

ROOT = Path(__file__).resolve().parents[2]
PACK = ROOT / "public" / "audio" / "voice-pack"
REF_AUDIO = ROOT / "public" / "audio" / "nghe-han-ngu-3" / "l01-main-text.mp3"
REF_START, REF_END = 3.06, 13.3
REF_TEXT = "人际交往中，常常会有些迎来送往，这时候我们怎么做才会比较得体呢？"
QWEN_MODEL = "mlx-community/Qwen3-TTS-12Hz-1.7B-Base-8bit"
VI_PRESET = "Mỹ Duyên"
SAMPLE_RATE = 24000
# Calibrated BS.1770 K-weighted active-speech loudness matching -16.0 LUFS continuous textbook audio.
TARGET_ACTIVE_LUFS = -14.75
TARGET_TP_DBFS = -1.5
# Byte framing expected by src/features/passive-listening/runtime/vocab-recording.ts.
CLIP_HEAD_BYTES = 236
FRAME_BYTES = 144
FRAME_HEADER = bytes([0xFF, 0xF3, 0x64, 0xC4])


def ffmpeg(*args):
    subprocess.run(["ffmpeg", "-y", "-v", "error", *args], check=True)


def duration(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                         capture_output=True, text=True, check=True).stdout.strip()
    return float(out or 0)


def k_weight(samples, sr=SAMPLE_RATE):
    """ITU-R BS.1770-4 K-weighting filter at arbitrary sample rate."""
    f0, gain_db, q = 1681.974450955533, 3.999843853973347, 0.7071752369554196
    k = np.tan(np.pi * f0 / sr)
    vh = 10.0 ** (gain_db / 20.0)
    vb = vh ** 0.4996667741545416
    a0 = 1.0 + k / q + k * k
    b1 = np.array([(vh + vb * k / q + k * k) / a0, 2.0 * (k * k - vh) / a0, (vh - vb * k / q + k * k) / a0])
    a1 = np.array([1.0, 2.0 * (k * k - 1.0) / a0, (1.0 - k / q + k * k) / a0])

    f0_hp, q_hp = 38.13547087602444, 0.5003270373238773
    k2 = np.tan(np.pi * f0_hp / sr)
    a0_2 = 1.0 + k2 / q_hp + k2 * k2
    b2 = np.array([1.0 / a0_2, -2.0 / a0_2, 1.0 / a0_2])
    a2 = np.array([1.0, 2.0 * (k2 * k2 - 1.0) / a0_2, (1.0 - k2 / q_hp + k2 * k2) / a0_2])
    return sig.lfilter(b2, a2, sig.lfilter(b1, a1, samples.astype(np.float64)))


def active_k_lufs(audio_path, sr=SAMPLE_RATE):
    """BS.1770 K-weighted active-speech loudness, accurate on short single-word clips."""
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(audio_path), "-f", "f32le", "-ac", "1", "-ar", str(sr), "-"],
        capture_output=True,
        check=True,
    ).stdout
    y = np.frombuffer(raw, dtype=np.float32)
    win, hop = int(0.05 * sr), int(0.01 * sr)
    if len(y) < win:
        return -70.0
    yk = k_weight(y, sr)
    n = (len(yk) - win) // hop + 1
    frames = np.lib.stride_tricks.as_strided(yk, shape=(n, win), strides=(yk.strides[0] * hop, yk.strides[0]))
    ms = np.mean(frames**2, axis=1) + 1e-15
    peak = float(np.max(ms))
    speech_cand = ms >= max(peak * (10.0 ** (-25.0 / 10.0)), 10.0 ** (-55.0 / 10.0))
    if not np.any(speech_cand):
        return -70.0
    mean_cand = float(np.mean(ms[speech_cand]))
    active = ms >= mean_cand * (10.0 ** (-10.0 / 10.0))
    return float(-0.691 + 10.0 * np.log10(np.mean(ms[active])))


def verify_mp3_framing(path):
    data = Path(path).read_bytes()
    if len(data) <= CLIP_HEAD_BYTES or (len(data) - CLIP_HEAD_BYTES) % FRAME_BYTES != 0:
        raise RuntimeError(f"Unexpected voice-pack MP3 size {len(data)} for {path}")
    if data[CLIP_HEAD_BYTES : CLIP_HEAD_BYTES + 4] != FRAME_HEADER:
        raise RuntimeError(f"Unexpected voice-pack MP3 frame header for {path}")


def finish(raw_wav, dst, lead_trim=0.0):
    """Trim silence at both ends, match active speech loudness to -16 LUFS textbooks, then encode mono mp3.
    lead_trim drops that many seconds from the start first: Qwen3-TTS opens every clip with a ~30 ms
    thump, which would otherwise count as sound, survive the silence trim and play as a pop.
    src/features/passive-listening/runtime/vocab-recording.ts joins the clips byte by byte: another encoding
    here needs new numbers there and all clips made again."""
    trimmed = Path(raw_wav).with_suffix(".trimmed.wav")
    tmp = dst.with_suffix(".tmp.mp3")
    lead = f"atrim=start={lead_trim},asetpts=PTS-STARTPTS," if lead_trim else ""
    ffmpeg(
        "-i",
        str(raw_wav),
        "-af",
        lead
        + "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,"
        "areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse,"
        "apad=pad_dur=0.12",
        "-ac",
        "1",
        "-ar",
        str(SAMPLE_RATE),
        str(trimmed),
    )
    cur = active_k_lufs(trimmed, SAMPLE_RATE)
    gain_db = float(np.clip(TARGET_ACTIVE_LUFS - cur, -12.0, 18.0))
    for _ in range(2):
        af = f"volume={gain_db:.2f}dB,alimiter=limit={TARGET_TP_DBFS}dB:attack=3:release=40:level=false"
        ffmpeg("-i", str(trimmed), "-af", af, "-ac", "1", "-ar", str(SAMPLE_RATE), "-c:a", "libmp3lame", "-b:a", "48k", str(tmp))
        post = active_k_lufs(tmp, SAMPLE_RATE)
        if abs(post - TARGET_ACTIVE_LUFS) <= 0.4:
            break
        gain_db = float(np.clip(gain_db + (TARGET_ACTIVE_LUFS - post), -12.0, 18.0))
    verify_mp3_framing(tmp)
    if trimmed.exists():
        trimmed.unlink()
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
        print("nothing to voice")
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
                    finish(raw, dst, lead_trim=0.04 if args.lang == "zh" else 0.0)
                    done += 1
                    break
            else:
                failed.append(f"{clip_id}\t{text}")
            if index % 25 == 0 or index == len(todo):
                rate = (time.time() - started) / index
                print(f"{index}/{len(todo)} done={done} failed={len(failed)} {rate:.2f}s/clip", flush=True)
    print("next: node scripts/voice-pack/name-voice-pack.mts")
    if failed:
        print("failed clips:\n" + "\n".join(failed))


if __name__ == "__main__":
    main()
