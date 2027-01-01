"""Run every notebook cell with a stand-in for the voice model, so mistakes show up before using Colab's GPU."""
import contextlib, io, json, os, random, sys, tempfile, types, wave as wav, zipfile
from pathlib import Path
import numpy as np, scipy.signal  # scipy must load before the stand-in for torch
RATE = 8000; HERE = Path(__file__).parent; calls = {"n": 0, "oom": 0}

class T(np.ndarray):  # a numpy array that answers like a torch one
    def float(self): return self
    def cpu(self): return self
    def numpy(self): return np.asarray(self)
class Enc(dict):
    def to(self, _): return self
    __getattr__ = dict.__getitem__
class Tok:
    def __call__(self, texts, **k): assert k["padding"] and all(texts); return Enc(input_ids=texts, attention_mask=texts)
class OOM(Exception): pass
class Model:
    config = types.SimpleNamespace(sampling_rate=RATE, text_encoder=types.SimpleNamespace(_name_or_path="t5"))
    def to(self, _): return self
    def eval(self): return self
    def generate(self, prompt_input_ids, input_ids, max_new_tokens, **k):
        assert len(prompt_input_ids) == len(input_ids) and 0 < max_new_tokens <= 2580; calls["n"] += 1
        if calls["n"] == 2: calls["oom"] += 1; raise OOM()
        lens = [0 if random.random() < .05 else int(RATE * (.4 + .09 * len(t))) for t in prompt_input_ids]; out = np.zeros((len(lens), max(lens + [1]))).view(T)
        for i, n in enumerate(lens): out[i, :n] = .3 * np.sin(np.arange(n) * .3)
        return types.SimpleNamespace(sequences=out, audios_length=lens)
def mod(name, **k): m = types.ModuleType(name); m.__dict__.update(k); sys.modules[name] = m; return m
store = {}
def write(path, data, rate, **k): Path(path).write_bytes(np.asarray(data, dtype="<f4").tobytes())
def read(path, dtype): return np.frombuffer(Path(path).read_bytes(), dtype="<f4").copy(), RATE
class SoundFile:
    def __init__(self, path, *a, **k): self.f = open(path, "wb")
    def __enter__(self): return self
    def __exit__(self, *a): self.f.close()
    def write(self, d): self.f.write(np.asarray(d, dtype="<f4").tobytes())
mod("torch", cuda=types.SimpleNamespace(is_available=lambda: True, get_device_name=lambda _: "test", OutOfMemoryError=OOM, empty_cache=lambda: None), inference_mode=contextlib.nullcontext)
mod("soundfile", write=write, read=read, SoundFile=SoundFile, info=lambda p: types.SimpleNamespace(duration=os.path.getsize(p) / 4 / RATE))
mod("librosa", effects=types.SimpleNamespace(trim=lambda w, top_db: (w, None), pitch_shift=lambda w, sr, n_steps: w))
mod("parler_tts", ParlerTTSForConditionalGeneration=types.SimpleNamespace(from_pretrained=lambda _: Model()))
mod("transformers", AutoTokenizer=types.SimpleNamespace(from_pretrained=lambda *a, **k: Tok()), set_seed=lambda s: None)
mod("huggingface_hub", login=lambda token: None); got = []
mod("google"); mod("google.colab", userdata=types.SimpleNamespace(get=lambda _: "x"), files=types.SimpleNamespace(download=got.append)); mod("IPython"); mod("IPython.display", Audio=lambda *a, **k: None, display=lambda *a: None)
sys.stdout.reconfigure(encoding="utf-8"); names = sorted((HERE / "notebooks").glob("*.ipynb")); assert len(names) == 4
for path in names:
    nb = json.loads(path.read_text(encoding="utf-8")); code = ["".join(c["source"]) for c in nb["cells"] if c["cell_type"] == "code"]; assert len(code) == 9
    with tempfile.TemporaryDirectory() as d:
        os.chdir(d); ns = {}; calls.update(n=0, oom=0)
        def run(k):
            with contextlib.redirect_stdout(io.StringIO()) as o: exec(compile("\n".join(l for l in code[k - 1].splitlines() if not l.startswith("!")), f"{path.stem} step {k}", "exec"), ns)
            return o.getvalue()
        for k in range(1, 10): run(k)
        assert calls["oom"] == 1, "running out of GPU memory was not tried"
        z = zipfile.ZipFile(got[-1]); items = json.loads(z.read(f"{path.stem}/voices.json")); files = {n.split("/", 1)[1] for n in z.namelist()}; z.close()
        assert all(i["file"] in files for i in items) and len({i["file"] for i in items}) == len(items); assert sum(i.get("loop", False) for i in items) == len(ns["BEDS"])
        jobs = ns["JOBS"]; assert len(items) >= len(jobs) * .98, "clips were lost"
        # Changing nothing makes nothing again; a deleted clip is the only one made again.
        Path(ns["OUT"], jobs[0]["file"]).unlink(missing_ok=True); missing = sum(not (ns["OUT"] / j["file"]).exists() for j in jobs); before = calls["n"]; said = run(6)
        assert f"of {missing} done" in said and calls["n"] - before <= 3 * missing, said
        print(f"PASS {path.stem}: {len(jobs)} clips, {len(ns['BEDS'])} crowds"); os.chdir(HERE)
