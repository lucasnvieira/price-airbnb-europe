"""Hedonic price models, cross-validated, plus the checks reported on the page.

1. Hedonic regression (Rosen, 1974) of log price, fitted separately for each city, the same
   OLS baseline used by Gyodi & Nawaro (2021). Variables enter in blocks, so the page can
   show how much each block adds to the out-of-sample R2.
2. Gradient boosting with the same variables plus coordinates, as a flexible benchmark.
3. Moran's I of the OLS residuals (10 nearest neighbours), to check the spatial dependence
   the original paper reports. The spatial models themselves are not re-estimated here.
4. Distance to the centre with and without the attraction and restaurant indices.
5. Pooled model with city fixed effects for the small effects (weekend, superhost...).
All validation is grouped by listing, so the weekday and weekend copies of a listing never
fall on both sides of a split.
"""
import json
import numpy as np
import pandas as pd
import statsmodels.api as sm
from scipy.spatial import cKDTree
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.model_selection import GroupKFold
from config import PROCESSED, SEED, N_FOLDS

d = pd.read_parquet(PROCESSED / "listings.parquet")
y = d["log_price"].to_numpy()

BLOCKS = [
    ("city", []),
    ("room", ["private", "shared"]),
    ("size", ["person_capacity", "bedrooms"]),
    ("location", ["log_dist", "log_metro_dist", "log_attr_index", "log_rest_index"]),
    ("quality", ["cleanliness_rating", "guest_satisfaction_overall", "superhost", "multi", "biz"]),
    ("weekend", ["weekend"]),
]
ALL = [v for _, b in BLOCKS for v in b]

# Folds: listings shuffled, then assigned with GroupKFold so each listing sits in one fold.
rng = np.random.default_rng(SEED)
perm = rng.permutation(d["listing"].max() + 1)
groups = perm[d["listing"].to_numpy()]
folds = np.zeros(len(d), dtype=int)
for k, (_, test) in enumerate(GroupKFold(N_FOLDS).split(d, groups=groups)):
    folds[test] = k


def design(frame, cols, train_mask=None):
    X = frame[cols].astype(float)
    # A city may have no shared rooms in the training fold.
    train = X if train_mask is None else X.loc[train_mask]
    X = X.loc[:, train.std() > 0]
    return sm.add_constant(X, has_constant="add")


def fit_city_ols(cols, train_mask):
    """Per-city OLS fitted on train rows; returns predictions for every row."""
    pred = np.empty(len(d))
    for city, idx in d.groupby("city").indices.items():
        sub = d.iloc[idx]
        tr = train_mask[idx]
        X = design(sub, cols, train_mask=tr)
        model = sm.OLS(sub["log_price"].to_numpy()[tr], X.to_numpy()[tr]).fit()
        pred[idx] = X.to_numpy() @ model.params
    return pred


def r2(true, pred):
    return 1 - np.sum((true - pred) ** 2) / np.sum((true - true.mean()) ** 2)


# 1. Blocks, out-of-fold
steps, cols = [], []
oof_full = None
for name, block in BLOCKS:
    cols = cols + block
    oof = np.empty(len(d))
    for k in range(N_FOLDS):
        p = fit_city_ols(cols, folds != k)
        oof[folds == k] = p[folds == k]
    in_sample = r2(y, fit_city_ols(cols, np.ones(len(d), bool)))
    steps.append({"block": name, "r2_cv": round(r2(y, oof), 4), "r2_in": round(in_sample, 4)})
    oof_full = oof
    print(name, steps[-1])

ape_ols = np.abs(np.exp(oof_full - y) - 1)      # error of the median prediction, in % of price

# 2. Gradient boosting benchmark
Xgb = d[ALL + ["lng", "lat"]].copy()
Xgb["city_code"] = d["city"].astype("category").cat.codes
oof_gb = np.empty(len(d))
for k in range(N_FOLDS):
    gb = HistGradientBoostingRegressor(max_iter=600, learning_rate=0.05, max_leaf_nodes=31,
                                       categorical_features=[Xgb.columns.get_loc("city_code")],
                                       random_state=SEED)
    gb.fit(Xgb[folds != k], y[folds != k])
    oof_gb[folds == k] = gb.predict(Xgb[folds == k])
ape_gb = np.abs(np.exp(oof_gb - y) - 1)
print("gb r2", r2(y, oof_gb))

# Full-sample per-city coefficients (used by the simulator) and residual quantiles
coefs, resid_q = {}, {}
full_pred = np.empty(len(d))
for city, idx in d.groupby("city").indices.items():
    sub = d.iloc[idx]
    X = design(sub, ALL)
    m = sm.OLS(sub["log_price"], X).fit()
    coefs[city] = {k: float(v) for k, v in m.params.items()}
    full_pred[idx] = m.fittedvalues
    res = sub["log_price"] - m.fittedvalues
    resid_q[city] = [float(np.quantile(res, q)) for q in (0.1, 0.9)]

# 3. Moran's I on weekday residuals (the paper's main sample), 10 nearest neighbours,
#    row-standardised weights, 999 permutations.
moran = {}
for city, idx in d[d["weekend"] == 0].groupby("city").indices.items():
    sub = d[d["weekend"] == 0].iloc[idx]
    e = (sub["log_price"] - full_pred[sub.index]).to_numpy()
    e = e - e.mean()
    # lon/lat to km on a local plane
    xy = np.c_[sub["lng"] * 111.32 * np.cos(np.radians(sub["lat"].mean())), sub["lat"] * 110.57]
    _, nn = cKDTree(xy).query(xy, k=11)
    nn = nn[:, 1:]

    def stat(v):
        return float((v * v[nn].mean(axis=1)).sum() / (v ** 2).sum())

    obs = stat(e)
    sims = np.array([stat(rng.permutation(e)) for _ in range(999)])
    moran[city] = {"I": round(obs, 3), "p": round((1 + (sims >= obs).sum()) / 1000, 3)}
print("moran", moran)

# 4. Distance with and without attraction/restaurant indices (log-log, per city, all rows,
#    standard errors clustered by listing). Effect shown as % change when distance doubles.
base = ["private", "shared", "person_capacity", "bedrooms", "cleanliness_rating",
        "guest_satisfaction_overall", "superhost", "multi", "biz", "weekend"]
dist_cmp = {}
for city, idx in d.groupby("city").indices.items():
    sub = d.iloc[idx]
    out = {}
    for label, extra in [("only_distance", ["log_dist", "log_metro_dist"]),
                         ("with_attractions", ["log_dist", "log_metro_dist", "log_attr_index", "log_rest_index"])]:
        X = design(sub, base + extra)
        m = sm.OLS(sub["log_price"], X).fit(cov_type="cluster", cov_kwds={"groups": sub["listing"]})
        b, se = m.params["log_dist"], m.bse["log_dist"]
        out[label] = {"pct": round((2 ** b - 1) * 100, 1),
                      "lo": round((2 ** (b - 1.96 * se) - 1) * 100, 1),
                      "hi": round((2 ** (b + 1.96 * se) - 1) * 100, 1)}
    dist_cmp[city] = out

# 5. Pooled model with city fixed effects, small effects as % (clustered by listing)
Xp = pd.get_dummies(d["city"], drop_first=True, dtype=float)
Xp = sm.add_constant(pd.concat([Xp, d[ALL].astype(float)], axis=1))
mp = sm.OLS(d["log_price"], Xp).fit(cov_type="cluster", cov_kwds={"groups": d["listing"]})
pooled = {}
for var, scale in [("weekend", 1), ("superhost", 1), ("cleanliness_rating", 1),
                   ("guest_satisfaction_overall", 10), ("multi", 1), ("biz", 1),
                   ("private", 1), ("person_capacity", 1), ("bedrooms", 1)]:
    b, se = mp.params[var] * scale, mp.bse[var] * scale
    pooled[var] = {"pct": round((np.exp(b) - 1) * 100, 1),
                   "lo": round((np.exp(b - 1.96 * se) - 1) * 100, 1),
                   "hi": round((np.exp(b + 1.96 * se) - 1) * 100, 1)}

d["oof_ols"] = np.exp(oof_full) / 2
d["oof_gb"] = np.exp(oof_gb) / 2
d["ape_ols"] = ape_ols
d["fold"] = folds
d.to_parquet(PROCESSED / "predictions.parquet", index=False)

results = {
    "n_offers": int(len(d)), "n_listings": int(d["listing"].nunique()),
    "steps": steps,
    "ols": {"r2_cv": steps[-1]["r2_cv"], "mdape": round(float(np.median(ape_ols)), 4),
            "within20": round(float((ape_ols <= 0.2).mean()), 4)},
    "gb": {"r2_cv": round(r2(y, oof_gb), 4), "mdape": round(float(np.median(ape_gb)), 4),
           "within20": round(float((ape_gb <= 0.2).mean()), 4)},
    "mdape_by_city": {c: round(float(np.median(g)), 4) for c, g in d.groupby("city")["ape_ols"]},
    "coefs": coefs, "resid_q": resid_q, "moran": moran, "dist_cmp": dist_cmp, "pooled": pooled,
}
(PROCESSED / "results.json").write_text(json.dumps(results, indent=1))
print(json.dumps({k: results[k] for k in ["ols", "gb", "pooled", "mdape_by_city"]}, indent=1))
