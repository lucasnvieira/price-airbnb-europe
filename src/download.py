"""Downloads the 20 original CSV files (10 cities x weekdays/weekends)."""
from pathlib import Path
from tempfile import TemporaryDirectory
import urllib.request
from config import RAW, CITIES, DAY_TYPES, MIRROR

RAW.mkdir(parents=True, exist_ok=True)
for city in CITIES:
    for day in DAY_TYPES:
        target = RAW / f"{city}_{day}.csv"
        if target.exists() and target.stat().st_size > 0:
            continue
        # A failed transfer must not leave a file that the next run treats as complete.
        with TemporaryDirectory(dir=RAW) as tmp:
            partial = Path(tmp) / target.name
            urllib.request.urlretrieve(MIRROR.format(city=city, day=day), partial)
            partial.replace(target)
        print("downloaded", target.name)
print("raw files:", len(list(RAW.glob("*.csv"))))
