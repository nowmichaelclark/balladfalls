"""Split a track into stems: drums, bass, other, vocals.

Usage: python3 -I split.py IN OUT_DIR [--mode auto|demucs|mdx|hpss] [--seconds N] [--no-vocals] [--device cpu|cuda]

--no-vocals skips the MDX-Net vocals model (silent vocals.wav): for instrumental
records on the MDX path; Demucs makes all four stems in one pass either way.

auto (default): Demucs htdemucs on the CPU when it is installed and the
weights load; otherwise MDX-Net (the four UVR `kuielab_a_*.onnx` models, run
by `audio-separator`, from MDX_DIR or /tmp; they come from the TRvlvr
model_repo GitHub release, which a workspace that blocks the Demucs weights
still reaches); otherwise harmonic/percussive separation plus band splits.
Ears 6 used MDX-Net for pile 2 (Demucs weights were blocked): its drums stem
takes in some low end, so check_stems.py matters more.
Writes OUT_DIR/{drums,bass,other,vocals}.wav (44.1 kHz stereo) and
OUT_DIR/split.json with the mode used and the time taken, so a card says
which separator its stems came from.

Long tracks (Ears 10): over CHUNK_S + 60 s, Demucs runs on CHUNK_S pieces that
overlap by OVERLAP_S and are crossfaded, to keep memory near a 10-minute track.

Fallback (hpss), described honestly: percussive part -> "drums" (this
includes any transient, not only drums); harmonic part below 200 Hz ->
"bass"; harmonic part above 200 Hz -> "other"; "vocals" is left silent
(no separation of voices without a model). Per-stem measures taken from the
fallback are about bands and transients, not about instruments.
"""
import json, os, shutil, subprocess, sys, tempfile, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # python3 -I drops the script folder
import numpy as np
import soundfile as sf

from cardlib import decode


DEVICE = "cpu"   # item 131: --device cpu|cuda; set by split() so the Demucs calls below use it
CHUNK_S, OVERLAP_S = 600, 10   # Ears 10: Demucs holds a whole track's stems in memory


def _duration(src):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src],
                         capture_output=True, text=True).stdout.strip()
    return float(out) if out else 0.0


def demucs_split_chunked(src, out_dir, total):
    """Tracks over CHUNK_S + 60 s: Demucs on CHUNK_S pieces that overlap by OVERLAP_S, crossfaded
    linearly over the overlap. Memory stays near a 10-minute track's (Ears 10: by an estimate, a 28.6-minute track
    would need about 5 GB in one piece). Returns (seconds taken, audio seconds, pieces)."""
    tmp = tempfile.mkdtemp(prefix="demucs_")
    step = CHUNK_S - OVERLAP_S
    starts = [s for s in np.arange(0, total, step) if s == 0 or s + OVERLAP_S < total]
    wavs = []
    for i, s in enumerate(starts):
        w = os.path.join(tmp, f"p{i:02d}.wav")
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-ss", str(s), "-t", str(CHUNK_S), "-i", src,
                        "-ar", "44100", "-ac", "2", w], check=True)
        wavs.append(w)
    t0 = time.time()
    subprocess.run([sys.executable, "-m", "demucs", "-n", "htdemucs", "-d", DEVICE,
                    "-o", os.path.join(tmp, "out")] + wavs, check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    took = time.time() - t0
    os.makedirs(out_dir, exist_ok=True)
    ov = int(OVERLAP_S * 44100)
    ramp = np.linspace(0, 1, ov, dtype=np.float32)[:, None]
    n = 0
    for st in ("drums", "bass", "other", "vocals"):
        n = 0
        with sf.SoundFile(os.path.join(out_dir, st + ".wav"), "w", 44100, 2, "PCM_16") as fo:
            tail = None
            for i in range(len(wavs)):
                x, _ = sf.read(os.path.join(tmp, "out", "htdemucs", f"p{i:02d}", st + ".wav"), dtype="float32")
                if tail is not None:
                    k = min(ov, len(x), len(tail))
                    x[:k] = tail[:k] * (1 - ramp[:k]) + x[:k] * ramp[:k]
                last = i == len(wavs) - 1
                body = x if last else x[:-ov]
                tail = None if last else x[-ov:]
                fo.write(body)
                n += len(body)
    shutil.rmtree(tmp, ignore_errors=True)
    return took, n / 44100, len(wavs)


def demucs_split(src, out_dir, seconds=None):
    if not seconds:
        total = _duration(src)
        if total > CHUNK_S + 60:
            took, dur, pieces = demucs_split_chunked(src, out_dir, total)
            return took, dur, pieces
    tmp = tempfile.mkdtemp(prefix="demucs_")
    wav = os.path.join(tmp, "in.wav")
    cmd = ["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", src, "-ar", "44100", "-ac", "2"]
    if seconds:
        cmd += ["-t", str(seconds)]
    subprocess.run(cmd + [wav], check=True)
    t0 = time.time()
    subprocess.run([sys.executable, "-m", "demucs", "-n", "htdemucs", "-d", DEVICE,
                    "-o", os.path.join(tmp, "out"), wav], check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    took = time.time() - t0
    src_dir = os.path.join(tmp, "out", "htdemucs", "in")
    os.makedirs(out_dir, exist_ok=True)
    for s in ("drums", "bass", "other", "vocals"):
        shutil.move(os.path.join(src_dir, s + ".wav"), os.path.join(out_dir, s + ".wav"))
    n = sf.info(os.path.join(out_dir, "drums.wav")).frames
    shutil.rmtree(tmp, ignore_errors=True)
    return took, n / 44100, 1


MDX_MODELS = {"drums": "Drums", "bass": "Bass", "other": "Other", "vocals": "Vocals"}


def mdx_split(src, out_dir, seconds=None, skip_vocals=False):
    """Four MDX-Net models (kuielab_a_<stem>.onnx), one pass each. With skip_vocals the
    vocals model is not run and vocals.wav is silent (about a quarter less time; use it on
    instrumental records, where that stem was only hat and pad bleed in Ears 6)."""
    mdx_dir = os.environ.get("MDX_DIR", "/tmp")
    for s in MDX_MODELS:
        if skip_vocals and s == "vocals":
            continue
        if not os.path.exists(os.path.join(mdx_dir, f"kuielab_a_{s}.onnx")):
            raise FileNotFoundError(f"kuielab_a_{s}.onnx not in {mdx_dir}")
    tmp = tempfile.mkdtemp(prefix="mdx_")
    wav = os.path.join(tmp, "in.wav")
    cmd = ["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", src, "-ar", "44100", "-ac", "2"]
    if seconds:
        cmd += ["-t", str(seconds)]
    subprocess.run(cmd + [wav], check=True)
    os.makedirs(out_dir, exist_ok=True)
    t0 = time.time()
    for s, label in MDX_MODELS.items():
        if skip_vocals and s == "vocals":
            continue
        subprocess.run(["audio-separator", wav, "--model_filename", f"kuielab_a_{s}.onnx",
                        "--model_file_dir", mdx_dir, "--output_dir", tmp, "--single_stem", label,
                        "--output_format", "WAV"], check=True,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        got = [f for f in os.listdir(tmp) if f.startswith("in_(") and f"({label})" in f]
        if not got:
            raise RuntimeError(f"no {s} output")
        shutil.move(os.path.join(tmp, got[0]), os.path.join(out_dir, s + ".wav"))
    took = time.time() - t0
    info = sf.info(os.path.join(out_dir, "drums.wav"))
    n = info.frames
    if skip_vocals:
        sf.write(os.path.join(out_dir, "vocals.wav"), np.zeros((n, info.channels), dtype=np.float32),
                 info.samplerate, subtype="PCM_16")
    shutil.rmtree(tmp, ignore_errors=True)
    return took, n / 44100


def hpss_split(src, out_dir, seconds=None):
    import librosa
    from scipy.signal import butter, sosfiltfilt
    sr = 44100
    t0 = time.time()
    x = decode(src, sr, 2, dur=seconds)
    os.makedirs(out_dir, exist_ok=True)
    # HPSS on the mid channel gives a mask; apply it to both channels.
    S = [librosa.stft(c, n_fft=2048, hop_length=512) for c in x]
    mid = np.abs(S[0] + S[1]) / 2
    H, P = librosa.decompose.hpss(mid, margin=2.0, kernel_size=(31, 31))
    eps = 1e-9
    mh = H ** 2 / (H ** 2 + P ** 2 + eps)
    perc = [librosa.istft(s * (1 - mh), hop_length=512, length=x.shape[1]) for s in S]
    harm = [librosa.istft(s * mh, hop_length=512, length=x.shape[1]) for s in S]
    lo = butter(4, 200, "lowpass", fs=sr, output="sos")
    hi = butter(4, 200, "highpass", fs=sr, output="sos")
    bass = np.stack([sosfiltfilt(lo, c) for c in harm])
    other = np.stack([sosfiltfilt(hi, c) for c in harm])
    stems = {"drums": np.stack(perc), "bass": bass, "other": other,
             "vocals": np.zeros_like(bass)}
    for k, v in stems.items():
        sf.write(os.path.join(out_dir, k + ".wav"), v.T.astype(np.float32), sr, subtype="PCM_16")
    return time.time() - t0, x.shape[1] / sr


def split(src, out_dir, mode="auto", seconds=None, skip_vocals=False, device="cpu"):
    global DEVICE
    if device not in ("cpu", "cuda"):
        raise ValueError("device must be cpu or cuda")
    DEVICE = device
    used, note, pieces = None, "", 1
    if mode in ("auto", "demucs"):
        try:
            import demucs  # noqa: F401
            took, dur, pieces = demucs_split(src, out_dir, seconds)
            used = "demucs-htdemucs"
            if pieces > 1:
                note = f"demucs in {pieces} pieces of {CHUNK_S} s, {OVERLAP_S} s crossfades"
        except Exception as e:  # install or weights missing, or it crashed
            if mode == "demucs":
                raise
            note = f"demucs failed ({type(e).__name__}); fell back"
    if used is None and mode in ("auto", "mdx"):
        try:
            took, dur = mdx_split(src, out_dir, seconds, skip_vocals)
            used = "mdx-net-kuielab_a"
            note = (note + "; " if note else "") + "mdx-net stems"
        except Exception as e:
            if mode == "mdx":
                raise
            note += f"; mdx failed ({type(e).__name__}); fell back"
    if used is None:
        took, dur = hpss_split(src, out_dir, seconds)
        used = "hpss+bands"
    info = {"mode": used, "audio_seconds": round(dur, 1), "wall_seconds": round(took, 1),
            "speed_x_realtime": round(dur / max(took, 1e-9), 2), "note": note, "source": os.path.basename(src),
            "device": DEVICE if used.startswith("demucs") else "cpu", "vocals_skipped": bool(skip_vocals and used.startswith("mdx"))}
    with open(os.path.join(out_dir, "split.json"), "w") as f:
        json.dump(info, f, indent=1)
    return info


if __name__ == "__main__":
    a = sys.argv[1:]
    mode, secs = "auto", None
    if "--mode" in a:
        i = a.index("--mode"); mode = a[i + 1]; del a[i:i + 2]
    if "--seconds" in a:
        i = a.index("--seconds"); secs = float(a[i + 1]); del a[i:i + 2]
    dev = "cpu"
    if "--device" in a:
        i = a.index("--device"); dev = a[i + 1]; del a[i:i + 2]
    skip_v = "--no-vocals" in a
    if skip_v:
        a.remove("--no-vocals")
    print(split(a[0], a[1], mode, secs, skip_v, dev))
