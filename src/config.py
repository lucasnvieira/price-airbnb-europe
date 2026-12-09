"""Paths, sources and settings shared by every step."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / Path(os.environ.get("AIRBNB_DATA_DIR", "data")).expanduser()
RAW = DATA_DIR / "raw"
PROCESSED = DATA_DIR / "processed"
APP = ROOT / "app"
ANALYSIS = ROOT / "analysis"

CITIES = ["amsterdam", "athens", "barcelona", "berlin", "budapest",
          "lisbon", "london", "paris", "rome", "vienna"]
DAY_TYPES = ["weekdays", "weekends"]

# Canonical source: Gyodi & Nawaro (2021), Zenodo record 4446043, CC BY 4.0.
# The same 20 CSV files are mirrored, unchanged, on Hugging Face (kraina/airbnb); the
# download uses the mirror because it serves each file at a stable URL.
ZENODO = "https://zenodo.org/record/4446043"
MIRROR = "https://huggingface.co/datasets/kraina/airbnb/resolve/main/data/{city}_{day}.csv"

SEED = 2019          # the year the offers were collected
N_FOLDS = 5
GAME_PER_CITY = 30   # listings per city in the game pool
