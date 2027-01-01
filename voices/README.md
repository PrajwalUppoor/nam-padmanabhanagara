# Kannada voices

- `lines/*.txt`: every spoken line, with its English meaning. Correct the Kannada here.
- `build_notebooks.py`: checks the lines and writes `notebooks/*.ipynb`. Run it after any change.
- `test_notebooks.py`: runs every notebook cell with a stand-in for the voice model (needs numpy and scipy).
- `notebooks/`: open in Google Colab on a T4 GPU, then Run all. Each one downloads a zip of `.ogg` clips, looping crowds and `voices.json`, which says who speaks, when, and the words.

Voices come from Indic Parler-TTS (AI4Bharat, Apache 2.0). No real person's voice is copied.
The model page does not say whether each speaker is a man or a woman: listen in step 5 before making everything.
The game does not play these clips yet.
