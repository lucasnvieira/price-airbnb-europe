"""Joins the 20 files into one table with clean names and the variables used by the models."""
import numpy as np
import pandas as pd
from config import RAW, PROCESSED, CITIES, DAY_TYPES

frames = []
for city in CITIES:
    for day in DAY_TYPES:
        f = pd.read_csv(RAW / f"{city}_{day}.csv", index_col=0)
        f["city"] = city.title()
        f["weekend"] = int(day == "weekends")
        frames.append(f)
d = pd.concat(frames, ignore_index=True)

# realSum is the full price for two guests and two nights, fees included (EUR).
d["price_night"] = d["realSum"] / 2
d["log_price"] = np.log(d["realSum"])
d["private"] = d["room_private"].astype(int)
d["shared"] = d["room_shared"].astype(int)
d["superhost"] = d["host_is_superhost"].astype(int)
for col in ["dist", "metro_dist", "attr_index", "rest_index"]:
    d["log_" + col] = np.log(d[col])

# The same listing often appears in both files (weekday and weekend searches). There is no
# listing id, so a listing is identified by city + coordinates + room type + capacity +
# bedrooms. Cross-validation keeps every listing in a single fold so that a weekend copy
# never helps predict its own weekday price.
key = ["city", "lng", "lat", "room_type", "person_capacity", "bedrooms"]
d["listing"] = d.groupby(key, sort=False).ngroup()

PROCESSED.mkdir(parents=True, exist_ok=True)
d.to_parquet(PROCESSED / "listings.parquet", index=False)
print(f"{len(d):,} offers, {d['listing'].nunique():,} distinct listings, {d['city'].nunique()} cities")
