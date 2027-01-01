"""Turn lines/*.txt into one Colab notebook each. Run again after changing a line: python voices/build_notebooks.py"""
import json, re, sys
from pathlib import Path

HERE = Path(__file__).parent
PARLER = "d108732cd57788ec86bc857d99a6cabd66663d68"  # parler-tts version the notebooks install
MOODS = {"happy", "anger", "surprise", "conversation", "command", "sad", "fear", "neutral", "narration"}

CLEAR = "The recording is very clear audio with no background noise and the speaker sounds very close up."
LOUD = "calls out loudly across an open street with an energetic, expressive delivery at a moderate pace"
CALM = "speaks in a natural, relaxed conversational tone at a moderate pace"
SOFT = "speaks softly and warmly at a moderate pace"
OLD = "sounds like an elderly person, with a slightly rough, low-pitched voice at a slow pace"
YOUNG = "sounds young and lively, with a slightly high-pitched, expressive voice at a fast pace"
KID = "sounds like an excited young child, with a very high-pitched, playful voice at a fast pace"
# key: (speaker, how they sound, half-steps added afterwards)
VOICES = {
    **{f"{s.lower()}_{k}": (s, d, 0) for s in ("Suresh", "Chetan", "Anu", "Vidya") for k, d in
       {"loud": LOUD, "calm": CALM, "soft": SOFT, "old": OLD, "young": YOUNG}.items()},
    "kid_a": ("Anu", KID, 3), "kid_b": ("Chetan", KID, 6), "kid_c": ("Vidya", KID, 4), "kid_d": ("Suresh", KID, 7),
}
# Background murmur: name -> (roles, how many clips are laid over each other, seconds)
BEDS = {
    "1-street-vendors": {"market_street": (["veg_cart", "greens_lady", "flower_lady", "fruit_cart", "scrap_man"], 26, 40), "evening_food_stalls": (["chats_cart", "bajji_cart", "ice_cream", "tea_stall", "groundnut_seller"], 26, 40), "bus_stop": (["bus_conductor", "auto_driver"], 16, 30)},
    "2-people-and-shops": {"street_chatter": (["uncle", "aunty", "elder", "student"], 34, 45), "breakfast_hotel": (["hotel_server", "uncle", "elder", "friend"], 36, 45), "fight_crowd": (["fight_crowd"], 24, 25)},
    "3-childhood-games": {"playground": (["kids_call", "kho_kho", "hide_seek", "cycling_kids", "lock_and_key"], 40, 45), "gully_cricket": (["cricket"], 26, 40), "kabaddi_cheer": (["kabaddi"], 22, 25)},
    "4-festivals": {"ratha_procession": (["procession"], 40, 40), "dandiya_crowd": (["dandiya", "doll_hosts"], 24, 35), "temple_queue": (["temple_queue", "blossom_walkers"], 24, 40), "deepavali_ground": (["deepavali"], 26, 35)},
}
TITLES = {"1-street-vendors": "Street vendors, carts, autos and buses", "2-people-and-shops": "People on the street, friends and shops", "3-childhood-games": "Childhood games", "4-festivals": "Seasons and festivals"}


def read_lines(path):
    roles, role, seen = {}, None, set()
    for no, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        text = raw.strip()
        if not text or text.startswith("#"): continue
        where, parts = f"{path.name}:{no}", [p.strip() for p in text.lstrip("@").split("|")]
        if text.startswith("@"):
            assert len(parts) == 3, f"{where}: a role needs: name | voices | who they are"
            role, voices = parts[0], [v.strip() for v in parts[1].split(",")]
            assert re.fullmatch(r"[a-z_]+", role) and role not in roles, f"{where}: bad or repeated role {role}"
            assert all(v in VOICES for v in voices), f"{where}: unknown voice in {voices}"
            roles[role] = {"who": parts[2], "voices": voices, "lines": []}; continue
        assert role and len(parts) == 4, f"{where}: a line needs: when | mood | Kannada | English"
        when, mood, kn, en = parts
        assert mood in MOODS, f"{where}: unknown mood {mood}"
        assert re.fullmatch(r"[\u0C80-\u0CFF\u200c\u200d\s,.!?]+", kn), f"{where}: only Kannada letters and , . ! ? may be spoken: {kn}"
        assert (role, kn) not in seen, f"{where}: repeated line"; seen.add((role, kn))
        roles[role]["lines"].append([when, mood, kn, en])
    for name, r in roles.items(): assert r["lines"], f"{path.name}: {name} says nothing"
    return roles


INSTALL = f'''#@title 1. Install (about the slowest part after the voices themselves)
!pip -q install "git+https://github.com/huggingface/parler-tts.git@{PARLER}" soundfile librosa
import torch
assert torch.cuda.is_available(), "No GPU. Use the menu: Runtime > Change runtime type > T4 GPU, then Run all again."
print("Ready on", torch.cuda.get_device_name(0))'''

LOGIN = '''#@title 2. Sign in to Hugging Face (your key is not saved in this notebook)
# First open https://huggingface.co/ai4bharat/indic-parler-tts while signed in, and accept its conditions.
from huggingface_hub import login
from getpass import getpass
try:
    from google.colab import userdata
    key = userdata.get("HF_TOKEN")   # optional: a Colab secret with this name saves typing it
except Exception:
    key = None
login(token=key or getpass("Paste your Hugging Face read token, then press Enter: "))'''

SETUP = '''#@title 3. Lines, voices and where to save
import json, hashlib, random, time, unicodedata, zipfile
from pathlib import Path
SAVE_TO_DRIVE = False #@param {type:"boolean"}
BATCH = 8 #@param {type:"integer"}
NAME = __NAME__
ROLES = json.loads(r"""__ROLES__""")
VOICES = json.loads(r"""__VOICES__""")
BEDS = json.loads(r"""__BEDS__""")
CLEAR = __CLEAR__
if SAVE_TO_DRIVE:
    from google.colab import drive; drive.mount("/content/drive"); OUT = Path("/content/drive/MyDrive/padmanabhanagar-voices") / NAME
else:
    OUT = Path("voices") / NAME
OUT.mkdir(parents=True, exist_ok=True)
MOOD = {"happy": "happy and cheerful", "anger": "angry and annoyed", "surprise": "surprised", "conversation": "friendly", "command": "commanding", "sad": "sad and disappointed", "fear": "worried and urgent", "neutral": "neutral", "narration": "thoughtful, as if telling a story"}
def description(voice, mood):
    speaker, how, _ = VOICES[voice]
    return f"{speaker} {how}. The tone is {MOOD[mood]}. {CLEAR}"
JOBS = []
for role, r in ROLES.items():
    for when, mood, kn, en in r["lines"]:
        for voice in r["voices"]:
            # The name comes from the words, so changing one line only makes that line again.
            tag = hashlib.sha1(kn.encode()).hexdigest()[:8]
            JOBS.append({"file": f"{role}/{when}_{tag}_{voice}.ogg", "role": role, "who": r["who"], "when": when, "mood": mood, "voice": voice, "kn": kn, "en": en})
print(len(JOBS), "clips to make for", len(ROLES), "kinds of people. Saving in", OUT)'''

MODEL = '''#@title 4. Load the voice model
import numpy as np, soundfile as sf, librosa, torch
from parler_tts import ParlerTTSForConditionalGeneration
from transformers import AutoTokenizer, set_seed
REPO = "ai4bharat/indic-parler-tts"
model = ParlerTTSForConditionalGeneration.from_pretrained(REPO).to("cuda").eval()
say_tok = AutoTokenizer.from_pretrained(REPO, padding_side="left")
how_tok = AutoTokenizer.from_pretrained(model.config.text_encoder._name_or_path, padding_side="left")
RATE = model.config.sampling_rate

def syllables(text):
    """Kannada letters, not counting the ones joined under another."""
    return max(1, sum(unicodedata.category(c) == "Lo" and (i == 0 or text[i - 1] != "\\u0ccd") for i, c in enumerate(text)))

def speak(jobs, seed):
    """Speak several lines at once; if the GPU runs out of room, do half at a time."""
    try:
        set_seed(seed)
        how = how_tok([description(j["voice"], j["mood"]) for j in jobs], return_tensors="pt", padding=True).to("cuda")
        say = say_tok([j["kn"] for j in jobs], return_tensors="pt", padding=True).to("cuda")
        limit = min(2580, int(86 * (3 + 0.6 * max(syllables(j["kn"]) for j in jobs))))
        with torch.inference_mode():
            g = model.generate(input_ids=how.input_ids, attention_mask=how.attention_mask, prompt_input_ids=say.input_ids, prompt_attention_mask=say.attention_mask, do_sample=True, return_dict_in_generate=True, max_new_tokens=limit)
        return [g.sequences[i, :int(g.audios_length[i])].float().cpu().numpy() for i in range(len(jobs))]
    except torch.cuda.OutOfMemoryError:
        if len(jobs) == 1: raise
    torch.cuda.empty_cache(); half = len(jobs) // 2
    return speak(jobs[:half], seed) + speak(jobs[half:], seed)

def finish(wave, job):
    """Cut silence, make children's voices higher, even out the loudness. Returns (sound, what looks wrong)."""
    wave = np.asarray(wave, dtype=np.float32).reshape(-1)
    if wave.size < RATE * 0.1 or not np.isfinite(wave).all() or np.abs(wave).max() < 0.01: return None, "silent"
    wave, _ = librosa.effects.trim(wave, top_db=35)
    seconds, n = len(wave) / RATE, syllables(job["kn"])
    wrong = "too short" if seconds < 0.12 + 0.05 * n else "too long" if seconds > 2 + 0.55 * n else ""
    steps = VOICES[job["voice"]][2]
    if steps: wave = librosa.effects.pitch_shift(wave, sr=RATE, n_steps=steps)
    wave = wave * (0.1 / (np.sqrt(np.mean(wave ** 2)) + 1e-6)); wave = wave * min(1, 0.95 / (np.abs(wave).max() + 1e-6))
    edge = min(len(wave) // 4, int(RATE * 0.01)); ramp = np.linspace(0, 1, edge); wave[:edge] *= ramp; wave[-edge:] *= ramp[::-1]
    return wave, wrong
print("Loaded")'''

TRY = '''#@title 5. Listen first: one line in each voice
# If a voice sounds wrong for its part, change it in VOICES or ROLES in step 3, then run from step 3 again.
from IPython.display import Audio, display
tests = list({j["voice"]: j for j in JOBS}.values())
for k in range(0, len(tests), BATCH):
    part = tests[k:k + BATCH]
    for job, raw in zip(part, speak(part, 1)):
        wave, wrong = finish(raw, job); print(job["voice"], "|", job["kn"], "|", job["en"], "|", wrong or "ok")
        if wave is not None: display(Audio(wave, rate=RATE))'''

MAKE = '''#@title 6. Make every clip (safe to stop and run again: finished clips are kept)
NOTES = OUT / "check_these.json"
check = json.loads(NOTES.read_text(encoding="utf-8")) if NOTES.exists() else {}
todo = sorted((j for j in JOBS if not (OUT / j["file"]).exists()), key=lambda j: syllables(j["kn"]))
total, done, start = len(todo), 0, time.time()
for attempt in range(3):
    again = []
    for k in range(0, len(todo), BATCH):
        part = todo[k:k + BATCH]
        for job, raw in zip(part, speak(part, 100 * attempt + k)):
            wave, wrong = finish(raw, job)
            if wrong and attempt < 2: again.append(job); continue
            check.pop(job["file"], None)
            if wrong: check[job["file"]] = wrong
            if wave is not None:
                path = OUT / job["file"]; path.parent.mkdir(parents=True, exist_ok=True); part_file = path.with_suffix(".part")
                sf.write(part_file, wave, RATE, format="OGG", subtype="VORBIS"); part_file.replace(path)
            done += 1
        NOTES.write_text(json.dumps(check, ensure_ascii=False, indent=1), encoding="utf-8")
        if done: print(f"\\r{done} of {total} done, about {(time.time() - start) / done * (total - done) / 60:.0f} min left   ", end="")
    todo = again
    if not todo: break
    print(f"\\nTrying {len(todo)} again")
made = [j for j in JOBS if (OUT / j["file"]).exists()]
print(f"\\n{len(made)} of {len(JOBS)} clips are ready. {len(check)} need a listen.")'''

BED = '''#@title 7. Mix the background crowds (each one loops without a gap)
from scipy.signal import butter, sosfilt
far = butter(2, [250, 2600], btype="band", fs=RATE, output="sos")   # voices lose their highs and lows at a distance
beds = []
for name, (roles, layers, seconds) in BEDS.items():
    pool = [j for j in made if j["role"] in roles and j["file"] not in check]
    if not pool: print("no clips for", name); continue
    rnd, n = random.Random(name), int(seconds * RATE); mix = np.zeros(n, dtype=np.float32)
    for k in range(layers):
        wave, _ = sf.read(OUT / rnd.choice(pool)["file"], dtype="float32"); wave = sosfilt(far, wave)[:n]
        at = (int(n * k / layers) + rnd.randrange(RATE)) % n
        np.add.at(mix, (at + np.arange(len(wave))) % n, wave * rnd.uniform(0.25, 1))   # runs past the end back to the start
    mix *= 0.6 / (np.abs(mix).max() + 1e-6)
    path = OUT / "crowd" / f"{name}.ogg"; path.parent.mkdir(exist_ok=True)
    with sf.SoundFile(path, "w", RATE, 1, format="OGG", subtype="VORBIS") as f:   # in pieces: long ones can crash the writer
        for k in range(0, n, RATE): f.write(mix[k:k + RATE])
    beds.append({"file": f"crowd/{name}.ogg", "role": "crowd", "when": name, "loop": True, "seconds": seconds}); print(name); display(Audio(mix, rate=RATE))'''

HEAR = '''#@title 8. Listen: clips that looked wrong first, then a few from everyone
by_file = {j["file"]: j for j in made}
pick = [f for f in check if f in by_file][:30] + [random.Random(r).choice([j["file"] for j in made if j["role"] == r]) for r in ROLES if any(j["role"] == r for j in made)]
for f in pick:
    j = by_file[f]; print(f, "|", j["kn"], "|", j["en"], "|", check.get(f, "ok")); display(Audio(str(OUT / f)))
# To make a bad clip again: delete it with  (OUT / "its file name").unlink()  and run step 6, then 9.'''

SAVE = '''#@title 9. Pack and download
made = [j for j in JOBS if (OUT / j["file"]).exists()]
listing = [{**j, "seconds": round(sf.info(str(OUT / j["file"])).duration, 2), **({"check": check[j["file"]]} if j["file"] in check else {})} for j in made] + beds
(OUT / "voices.json").write_text(json.dumps(listing, ensure_ascii=False, indent=1), encoding="utf-8")
pack = Path(f"{NAME}.zip")
with zipfile.ZipFile(pack, "w", zipfile.ZIP_STORED) as z:
    z.write(OUT / "voices.json", f"{NAME}/voices.json")
    for item in listing: z.write(OUT / item["file"], f"{NAME}/{item['file']}")
print(pack, round(pack.stat().st_size / 1e6, 1), "MB,", len(listing), "sounds")
from google.colab import files; files.download(str(pack))'''


def notebook(name, roles):
    used = sorted({v for r in roles.values() for v in r["voices"]})
    clips = sum(len(r["lines"]) * len(r["voices"]) for r in roles.values())
    for bed, (names, _, _) in BEDS[name].items(): assert all(n in roles for n in names), f"{bed}: unknown role"
    dump = lambda v: json.dumps(v, ensure_ascii=False, indent=0)
    setup = SETUP
    for key, value in {"__NAME__": json.dumps(name), "__ROLES__": dump(roles), "__VOICES__": dump({v: VOICES[v] for v in used}), "__BEDS__": dump(BEDS[name]), "__CLEAR__": json.dumps(CLEAR)}.items(): setup = setup.replace(key, value)
    intro = f"""# Padmanabhanagar voices: {TITLES[name]}

{sum(len(r['lines']) for r in roles.values())} Kannada lines, {len(roles)} kinds of people, {clips} clips, and {len(BEDS[name])} looping crowds.

1. Menu: **Runtime > Change runtime type > T4 GPU**.
2. Sign in to Hugging Face and accept the conditions at [ai4bharat/indic-parler-tts](https://huggingface.co/ai4bharat/indic-parler-tts) (once). You also need a free *read* token from [your settings](https://huggingface.co/settings/tokens).
3. Menu: **Runtime > Run all**. Paste the token when step 2 asks. If Colab asks to restart after step 1, restart and choose Run all again.
4. Listen in steps 5 and 8. Step 9 downloads **{name}.zip**.

Colab can disconnect. Tick `SAVE_TO_DRIVE` in step 3 to keep finished clips in your Google Drive and carry on later.

The voices are made by a computer (Indic Parler-TTS by AI4Bharat, Apache 2.0). No real person's voice is copied."""
    md = lambda t: {"cell_type": "markdown", "id": "intro", "metadata": {}, "source": t.splitlines(True)}
    code = lambda k, t: {"cell_type": "code", "id": f"step{k}", "execution_count": None, "metadata": {"cellView": "form"} if k != 3 else {}, "outputs": [], "source": t.splitlines(True)}
    cells = [md(intro)] + [code(k, t) for k, t in enumerate([INSTALL, LOGIN, setup, MODEL, TRY, MAKE, BED, HEAR, SAVE], 1)]
    return {"nbformat": 4, "nbformat_minor": 5, "metadata": {"accelerator": "GPU", "colab": {"provenance": [], "gpuType": "T4"}, "kernelspec": {"name": "python3", "display_name": "Python 3"}, "language_info": {"name": "python"}}, "cells": cells}, clips


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8"); out = HERE / "notebooks"; out.mkdir(exist_ok=True); lines = clips = 0
    for path in sorted((HERE / "lines").glob("*.txt")):
        roles = read_lines(path); nb, n = notebook(path.stem, roles); count = sum(len(r["lines"]) for r in roles.values())
        (out / f"{path.stem}.ipynb").write_text(json.dumps(nb, ensure_ascii=False, indent=1), encoding="utf-8", newline="\n")
        print(f"{path.stem}: {len(roles)} roles, {count} lines, {n} clips"); lines += count; clips += n
    print(f"all: {lines} lines, {clips} clips")
