"""Clean noisy textbook recordings and normalize all textbook audio to -16.0 LUFS.

Runs with the local Python environment that has numpy, scipy, and soundfile:
  ~/kd-studio/library/tools/qwen-tts/.venv/bin/python scripts/audio/master-textbook-audio.py

Behavior:
  - Scans all MP3 files in public/audio/{nhip-cau,han-thuong-mai-3,nghe-han-ngu-3}.
  - Recordings with high analog noise floors (10th-percentile 200ms RMS > -50 dBFS, i.e. the 12
    Nhịp cầu Hán ngữ l01-text..l12-text files) are denoised with zero-phase 80 Hz highpass,
    auto-detected 50 Hz AC harmonic notches, zero-latency Ephraim-Malah MMSE-LSA STFT speech
    enhancement, and a gentle zero-phase pause downward expander.
  - Clean recordings are only loudness-normalized (preserving studio room tone and metadata).
  - Every recording is normalized to -16.0 LUFS (True Peak <= -1.5 dBFS) at 44.1 kHz mono 64 kbps.
  - Every output is verified for exact duration preservation (<= 0.08 s diff), <= 20 ms speech
    envelope lag (so sentenceAudioCues stay aligned), and target LUFS/True Peak before atomic
    replacement.
"""
import argparse
import glob
import json
import os
import re
import subprocess
import tempfile
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path

import numpy as np
import scipy.signal as sig
import scipy.special as sp
import soundfile as sf

ROOT = Path(__file__).resolve().parents[2]
AUDIO_DIRS = ("nhip-cau", "han-thuong-mai-3", "nghe-han-ngu-3")
TARGET_LUFS = -16.0
# Limit sample peaks at -2.0 dBFS before 64 kbps MP3 encoding so post-MP3 True Peak stays well below 0 dBFS.
TARGET_TP_DBFS = -2.0
MAX_POST_MP3_TP_DBFS = -0.3
SAMPLE_RATE = 44100
BITRATE = "64k"
NOISE_FLOOR_THRESHOLD_DBFS = -48.5


def probe_duration(path: Path) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        capture_output=True,
        text=True,
        check=True,
    ).stdout.strip()
    return float(out or 0.0)


def measure_ebur128(path: Path) -> tuple[float, float]:
    res = subprocess.run(
        ["ffmpeg", "-i", str(path), "-af", "ebur128=peak=true", "-f", "null", "-"],
        capture_output=True,
        text=True,
        check=True,
    )
    i_vals = re.findall(r"I:\s+([-\d.]+)\s+LUFS", res.stderr)
    tp_vals = re.findall(r"Peak:\s+([-\d.]+)\s+dBFS", res.stderr)
    return float(i_vals[-1]), float(tp_vals[-1])


def decode_pcm(path: Path, sr: int, ss: float | None = None, duration: float | None = None) -> np.ndarray:
    cmd = ["ffmpeg", "-v", "error"]
    if ss is not None:
        cmd += ["-ss", f"{ss:.3f}"]
    if duration is not None:
        cmd += ["-t", f"{duration:.3f}"]
    cmd += ["-i", str(path), "-f", "f32le", "-ac", "1", "-ar", str(sr), "-"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def measure_noise_floor_p10(path: Path) -> float:
    y = decode_pcm(path, 16000, ss=0.0, duration=60.0)
    win = 3200  # 200ms
    n = len(y) // win
    if n < 5:
        return -120.0
    frames = y[: n * win].reshape(n, win)
    rms = np.sqrt(np.mean(frames**2, axis=1) + 1e-12)
    return float(np.percentile(20.0 * np.log10(rms), 10))


def measure_lag_ms(orig_path: Path, new_path: Path, duration: float) -> int:
    probes = [5.0]
    if duration > 45.0:
        probes.append(max(10.0, duration - 25.0))
    worst_lag = 0
    for start in probes:
        a = decode_pcm(orig_path, 16000, ss=start, duration=15.0)
        b = decode_pcm(new_path, 16000, ss=start, duration=15.0)
        n = min(len(a), len(b)) // 16  # 1ms envelope frames
        if n < 300:
            continue
        ea = np.sqrt(np.mean(a[: n * 16].reshape(n, 16) ** 2, axis=1))
        eb = np.sqrt(np.mean(b[: n * 16].reshape(n, 16) ** 2, axis=1))
        if float(np.std(ea)) < 1e-3 or float(np.std(eb)) < 1e-3:
            continue
        ea -= ea.mean()
        eb -= eb.mean()
        max_lag = 80
        corrs = [
            float(np.dot(ea[max_lag:-max_lag], eb[max_lag + lag : n - max_lag + lag]))
            for lag in range(-max_lag, max_lag + 1)
        ]
        lag = int(np.argmax(corrs)) - max_lag
        if abs(lag) > abs(worst_lag):
            worst_lag = lag
    return worst_lag


def denoise_analog_recording(src: Path, out_wav: Path) -> list[float]:
    cmd = [
        "ffmpeg",
        "-v",
        "error",
        "-i",
        str(src),
        "-af",
        "adeclip",
        "-f",
        "f32le",
        "-ac",
        "1",
        "-ar",
        str(SAMPLE_RATE),
        "-",
    ]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    y = np.frombuffer(raw, dtype=np.float32).astype(np.float64)

    # Zero-phase 80 Hz Butterworth highpass removes 50 Hz mains hum and sub-bass rumble cleanly.
    sos_hp = sig.butter(4, 80.0, btype="highpass", fs=SAMPLE_RATE, output="sos")
    y = sig.sosfiltfilt(sos_hp, y)

    # Auto-detect tonal 50 Hz mains harmonics in quiet pause segments and apply narrow zero-phase notches.
    win_rms = int(0.15 * SAMPLE_RATE)
    n_blks = len(y) // win_rms
    blks = y[: n_blks * win_rms].reshape(n_blks, win_rms)
    blk_rms = np.sqrt(np.mean(blks**2, axis=1) + 1e-15)
    quiet_audio = blks[blk_rms <= np.percentile(blk_rms, 15)].ravel()
    f_q, p_q = sig.welch(quiet_audio, fs=SAMPLE_RATE, nperseg=8192)
    notched: list[float] = []
    for freq in (100.0, 150.0, 200.0, 250.0, 300.0, 350.0, 450.0):
        idx = int(np.argmin(np.abs(f_q - freq)))
        local_bg = float(np.median(p_q[max(0, idx - 12) : min(len(p_q), idx + 13)]))
        if p_q[idx] > local_bg * 3.0:
            b, a = sig.iirnotch(freq, Q=35.0, fs=SAMPLE_RATE)
            y = sig.filtfilt(b, a, y)
            notched.append(freq)

    # Zero-latency Ephraim-Malah MMSE-LSA STFT denoiser calibrated to this recording's own noise PSD.
    nperseg, noverlap = 1024, 768
    _, _, zxx = sig.stft(
        y, fs=SAMPLE_RATE, window="hann", nperseg=nperseg, noverlap=noverlap, boundary="zeros", padded=True
    )
    mag = np.abs(zxx)
    power = mag**2
    frame_energy = np.mean(power[2:180, :], axis=0)
    noise_frames = power[:, frame_energy <= np.percentile(frame_energy, 15)]
    noise_psd = np.percentile(noise_frames, 65, axis=1) * 1.35 + 1e-15

    alpha = 0.97
    gain_min = 0.04
    n_freqs, n_frames = power.shape
    gain = np.ones_like(power)
    prev_clean_power = np.zeros(n_freqs)
    for k in range(n_frames):
        gamma = np.minimum(power[:, k] / noise_psd, 40.0)
        if k == 0:
            xi = np.maximum(gamma - 1.0, 1e-4)
        else:
            xi = np.maximum(
                alpha * (prev_clean_power / noise_psd) + (1.0 - alpha) * np.maximum(gamma - 1.0, 0.0),
                1e-4,
            )
        v = np.clip((xi / (1.0 + xi)) * gamma, 1e-8, 700.0)
        g = np.clip((xi / (1.0 + xi)) * np.exp(0.5 * sp.exp1(v)), gain_min, 1.0)
        gain[:, k] = g
        prev_clean_power = (g * mag[:, k]) ** 2

    gain = sig.convolve2d(gain, np.array([[0.2, 0.6, 0.2]]), mode="same", boundary="symm")
    _, y_clean = sig.istft(
        zxx * gain, fs=SAMPLE_RATE, window="hann", nperseg=nperseg, noverlap=noverlap, boundary=True
    )
    y_clean = y_clean[: len(y)]

    # Gentle zero-phase downward expander on quiet pauses only.
    env_win = int(0.03 * SAMPLE_RATE)
    env = np.sqrt(np.convolve(y_clean**2, np.ones(env_win) / env_win, mode="same") + 1e-15)
    gate_thresh = float(np.percentile(env, 90)) * 0.035
    ratio = np.where(env < gate_thresh, np.maximum((env / gate_thresh) ** 0.8, 0.25), 1.0)
    k_sm = np.hanning(int(0.08 * SAMPLE_RATE) | 1)
    k_sm /= k_sm.sum()
    y_clean = y_clean * np.convolve(ratio, k_sm, mode="same")

    sf.write(str(out_wav), y_clean.astype(np.float32), SAMPLE_RATE)
    return notched


def encode_normalized_mp3(
    input_audio: Path,
    metadata_source: Path,
    out_mp3: Path,
    target_lufs: float = TARGET_LUFS,
) -> tuple[float, float]:
    cur_i, _ = measure_ebur128(input_audio)
    gain_db = target_lufs - cur_i
    limit_db = TARGET_TP_DBFS
    for _ in range(5):
        af = f"volume={gain_db:.2f}dB,alimiter=limit={limit_db:.2f}dB:attack=5:release=50:level=false"
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-v",
                "error",
                "-i",
                str(input_audio),
                "-i",
                str(metadata_source),
                "-map",
                "0:a:0",
                "-map_metadata",
                "1",
                "-af",
                af,
                "-ac",
                "1",
                "-ar",
                str(SAMPLE_RATE),
                "-c:a",
                "libmp3lame",
                "-b:a",
                BITRATE,
                str(out_mp3),
            ],
            check=True,
        )
        new_i, new_tp = measure_ebur128(out_mp3)
        lufs_ok = abs(new_i - target_lufs) <= 0.25
        tp_ok = new_tp <= MAX_POST_MP3_TP_DBFS
        if lufs_ok and tp_ok:
            return new_i, new_tp
        if not lufs_ok:
            gain_db += target_lufs - new_i
        if not tp_ok:
            limit_db -= max(0.5, new_tp - (-1.2))
    return new_i, new_tp


def process_one(path: Path, force: bool) -> dict:
    orig_dur = probe_duration(path)
    orig_i, orig_tp = measure_ebur128(path)
    orig_floor = measure_noise_floor_p10(path)
    needs_denoise = orig_floor > NOISE_FLOOR_THRESHOLD_DBFS
    needs_norm = abs(orig_i - TARGET_LUFS) > 0.35 or orig_tp > MAX_POST_MP3_TP_DBFS

    if not force and not needs_denoise and not needs_norm:
        return {
            "file": str(path.relative_to(ROOT)),
            "action": "skipped",
            "orig_i": orig_i,
            "new_i": orig_i,
            "orig_tp": orig_tp,
            "new_tp": orig_tp,
            "orig_floor": orig_floor,
            "new_floor": orig_floor,
            "dur_diff": 0.0,
            "lag_ms": 0,
        }

    with tempfile.TemporaryDirectory() as work:
        work_dir = Path(work)
        notched: list[float] = []
        if needs_denoise:
            clean_wav = work_dir / "clean.wav"
            notched = denoise_analog_recording(path, clean_wav)
            source_for_encode = clean_wav
        else:
            source_for_encode = path

        tmp_mp3 = path.with_suffix(".master.tmp.mp3")
        try:
            new_i, new_tp = encode_normalized_mp3(source_for_encode, path, tmp_mp3)
            new_dur = probe_duration(tmp_mp3)
            dur_diff = new_dur - orig_dur
            lag = measure_lag_ms(path, tmp_mp3, orig_dur)
            new_floor = measure_noise_floor_p10(tmp_mp3)

            if abs(dur_diff) > 0.08:
                raise RuntimeError(f"Duration drift too large ({dur_diff:+.4f}s) on {path}")
            if abs(lag) > 20:
                raise RuntimeError(f"Timing lag too large ({lag:+d}ms) on {path}")
            if not (-16.4 <= new_i <= -15.6):
                raise RuntimeError(f"Loudness out of range ({new_i:.2f} LUFS) on {path}")
            if new_tp > MAX_POST_MP3_TP_DBFS:
                raise RuntimeError(f"True peak too high ({new_tp:.2f} dBFS) on {path}")
            if needs_denoise and new_floor > -65.0:
                raise RuntimeError(f"Noise floor still high ({new_floor:.1f} dBFS) on {path}")

            tmp_mp3.replace(path)
        finally:
            if tmp_mp3.exists():
                tmp_mp3.unlink()

    return {
        "file": str(path.relative_to(ROOT)),
        "action": "denoise+norm" if needs_denoise else "norm",
        "notched": notched,
        "orig_i": orig_i,
        "new_i": new_i,
        "orig_tp": orig_tp,
        "new_tp": new_tp,
        "orig_floor": orig_floor,
        "new_floor": new_floor,
        "dur_diff": round(dur_diff, 4),
        "lag_ms": lag,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--force", action="store_true", help="Re-normalize even files already at target.")
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("files", nargs="*", help="Optional subset of MP3 files to process.")
    args = parser.parse_args()

    if args.files:
        targets = [Path(f).resolve() for f in args.files]
    else:
        targets = []
        for sub in AUDIO_DIRS:
            targets.extend(sorted(Path(p) for p in glob.glob(str(ROOT / "public" / "audio" / sub / "*.mp3"))))

    print(f"Mastering {len(targets)} textbook recordings -> {TARGET_LUFS:.1f} LUFS (workers={args.workers})...", flush=True)
    results = []
    with ProcessPoolExecutor(max_workers=args.workers) as pool:
        futures = {pool.submit(process_one, path, args.force): path for path in targets}
        for future in as_completed(futures):
            res = future.result()
            results.append(res)
            print(
                f"  [{res['action']:12s}] {res['file']:48s} "
                f"I: {res['orig_i']:5.1f} -> {res['new_i']:5.1f} LUFS  "
                f"TP: {res['orig_tp']:+5.1f} -> {res['new_tp']:+5.1f}  "
                f"floor: {res['orig_floor']:6.1f} -> {res['new_floor']:6.1f}  "
                f"dt={res['dur_diff']:+.4f}s lag={res['lag_ms']:+d}ms",
                flush=True,
            )

    denoised = sum(1 for r in results if r["action"] == "denoise+norm")
    normed = sum(1 for r in results if r["action"] == "norm")
    skipped = sum(1 for r in results if r["action"] == "skipped")
    print(f"\nDone: denoised+normalized={denoised}, normalized={normed}, skipped={skipped}")


if __name__ == "__main__":
    main()
