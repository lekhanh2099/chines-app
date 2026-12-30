"""Re-normalize all existing voice-pack MP3 clips to match the -16.0 LUFS textbook target.

Runs with either local TTS Python environment (needs numpy + scipy):
  ~/kd-studio/library/tools/qwen-tts/.venv/bin/python scripts/voice-pack/normalize-voice-pack.py

Preserves exact MP3 framing required by src/features/passive-listening/runtime/vocab-recording.ts:
  - 24 kHz mono, 48 kbps CBR libmp3lame
  - 236-byte head + N * 144-byte frames starting with 0xff 0xf3 0x64 0xc4
  - Atomic replacement per clip; already-leveled clips within tolerance are skipped.
"""
import argparse
import glob
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import importlib.util

spec = importlib.util.spec_from_file_location("generate_voice_pack", Path(__file__).resolve().parent / "generate-voice-pack.py")
gvp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gvp)

ROOT = Path(__file__).resolve().parents[2]
PACK = ROOT / "public" / "audio" / "voice-pack"
TARGET_ACTIVE_LUFS = gvp.TARGET_ACTIVE_LUFS
TARGET_TP_DBFS = gvp.TARGET_TP_DBFS
SAMPLE_RATE = gvp.SAMPLE_RATE


def normalize_clip(path: Path, force: bool) -> tuple[str, float, float]:
    cur = gvp.active_k_lufs(path, SAMPLE_RATE)
    if cur <= -65.0:
        return ("silent", cur, cur)

    if not force and abs(cur - TARGET_ACTIVE_LUFS) <= 0.35:
        # Also confirm MP3 framing is already valid before skipping.
        gvp.verify_mp3_framing(path)
        return ("skipped", cur, cur)

    tmp = path.with_suffix(".norm.tmp.mp3")
    gain_db = float(np.clip(TARGET_ACTIVE_LUFS - cur, -12.0, 18.0))
    try:
        post = cur
        for _ in range(2):
            af = f"volume={gain_db:.2f}dB,alimiter=limit={TARGET_TP_DBFS}dB:attack=3:release=40:level=false"
            subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-v",
                    "error",
                    "-i",
                    str(path),
                    "-af",
                    af,
                    "-ac",
                    "1",
                    "-ar",
                    str(SAMPLE_RATE),
                    "-c:a",
                    "libmp3lame",
                    "-b:a",
                    "48k",
                    str(tmp),
                ],
                check=True,
            )
            post = gvp.active_k_lufs(tmp, SAMPLE_RATE)
            if abs(post - TARGET_ACTIVE_LUFS) <= 0.45:
                break
            gain_db = float(np.clip(gain_db + (TARGET_ACTIVE_LUFS - post), -12.0, 18.0))
        gvp.verify_mp3_framing(tmp)
        tmp.replace(path)
        return ("updated", cur, post)
    finally:
        if tmp.exists():
            tmp.unlink()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--lang", choices=["zh", "vi", "all"], default="all")
    parser.add_argument("--workers", type=int, default=10)
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()

    langs = ["zh", "vi"] if args.lang == "all" else [args.lang]
    files: list[Path] = []
    for lang in langs:
        files.extend(sorted(Path(p) for p in glob.glob(str(PACK / lang / "*.mp3"))))

    print(
        f"Normalizing {len(files)} voice-pack clips ({args.lang}) -> active BS.1770 {TARGET_ACTIVE_LUFS:.2f} LUFS (workers={args.workers})...",
        flush=True,
    )
    started = time.time()
    updated = skipped = silent = failed = 0
    post_vals: list[float] = []

    def safe_worker(p: Path):
        try:
            return (p, normalize_clip(p, args.force), None)
        except Exception as exc:
            return (p, None, exc)

    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        for index, (path, res, err) in enumerate(pool.map(safe_worker, files), 1):
            if err is not None:
                failed += 1
                print(f"ERROR {path.name}: {err}", file=sys.stderr, flush=True)
            else:
                status, _cur, post = res
                if status == "updated":
                    updated += 1
                    post_vals.append(post)
                elif status == "skipped":
                    skipped += 1
                    post_vals.append(post)
                else:
                    silent += 1
            if index % 1000 == 0 or index == len(files):
                elapsed = time.time() - started
                rate = index / max(elapsed, 0.1)
                print(
                    f"  {index}/{len(files)} updated={updated} skipped={skipped} silent={silent} failed={failed} ({rate:.1f} clips/s)",
                    flush=True,
                )

    if post_vals:
        arr = np.array(post_vals)
        print(
            f"Post active LUFS: min={arr.min():.1f} p5={np.percentile(arr,5):.1f} "
            f"med={np.median(arr):.1f} p95={np.percentile(arr,95):.1f} max={arr.max():.1f}"
        )
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
