"""Testes da cadeia que produz o palpite do modelo no jogo, com dados sintéticos.

Copia src/ para uma pasta temporária, cria 20 CSV sintéticos (10 cidades x dias úteis e
fim de semana, no formato dos arquivos originais) e roda prepare.py, model.py e
build_report.py como o run_all.sh, sem rede. Os arquivos do repositório não são tocados.

O que fica garantido:
- as duas cópias de um anúncio (dia útil e fim de semana) recebem o mesmo id;
- cada anúncio fica numa só parte da validação cruzada (sem vazamento entre partes);
- o palpite do modelo no jogo é a previsão fora da amostra, na escala por noite;
- o pool do jogo segue as regras descritas na página;
- o centro de cada cidade é recuperado das distâncias.
"""
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

REPO = Path(__file__).resolve().parent.parent
CITIES = ["amsterdam", "athens", "barcelona", "berlin", "budapest",
          "lisbon", "london", "paris", "rome", "vienna"]
N_LISTINGS = 40        # anúncios por cidade na busca de dias úteis
N_WEEKEND_ONLY = 4     # anúncios que só aparecem na busca de fim de semana
ROOMS = ["Entire home/apt", "Private room", "Shared room"]


def haversine(lng, lat, lng0, lat0):
    lng, lat, lng0, lat0 = map(np.radians, (lng, lat, lng0, lat0))
    a = np.sin((lat - lat0) / 2) ** 2 + np.cos(lat) * np.cos(lat0) * np.sin((lng - lng0) / 2) ** 2
    return 6371 * 2 * np.arcsin(np.sqrt(a))


def synthetic_city(rng, k, lng0, lat0):
    """Anúncios sintéticos de uma cidade; true_id identifica o anúncio para os testes."""
    n = N_LISTINGS + N_WEEKEND_ONLY
    lng = np.round(lng0 + rng.normal(0, 0.03, n), 5)
    lat = np.round(lat0 + rng.normal(0, 0.02, n), 5)
    room = rng.choice(ROOMS, n, p=[0.6, 0.35, 0.05])
    bedrooms = rng.integers(0, 4, n)
    # Dois anúncios no mesmo ponto com quartos diferentes: devem continuar separados.
    lng[1], lat[1], room[1], bedrooms[1] = lng[0], lat[0], room[0], (bedrooms[0] + 1) % 4
    host = rng.integers(0, 3, n)
    base = pd.DataFrame({
        "true_id": [f"{k}-{i}" for i in range(n)],
        "room_type": room,
        "room_shared": room == "Shared room",
        "room_private": room == "Private room",
        "person_capacity": rng.integers(2, 7, n).astype(float),
        "host_is_superhost": rng.random(n) < 0.25,
        "multi": (host == 1).astype(int),
        "biz": (host == 2).astype(int),
        "cleanliness_rating": rng.integers(6, 11, n).astype(float),
        "guest_satisfaction_overall": rng.integers(60, 101, n).astype(float),
        "bedrooms": bedrooms,
        "dist": haversine(lng, lat, lng0, lat0),
        "metro_dist": rng.uniform(0.05, 2.0, n),
        "lng": lng,
        "lat": lat,
    })
    base["attr_index"] = 800 * np.exp(-base["dist"] / 3) * rng.uniform(0.8, 1.2, n)
    base["rest_index"] = 1500 * np.exp(-base["dist"] / 3) * rng.uniform(0.8, 1.2, n)
    effect = rng.normal(0, 0.15, n)      # parte do preço própria de cada anúncio
    log_price = (np.log(300) + 0.3 * (k % 4) - 0.5 * base["room_private"] - 0.9 * base["room_shared"]
                 + 0.08 * base["person_capacity"] + 0.12 * base["bedrooms"]
                 - 0.15 * np.log(base["dist"]) + effect)

    def offers(rows, weekend):
        f = base.iloc[rows].copy()
        noise = rng.normal(0, 0.1, len(f))
        f.insert(0, "realSum", np.round(np.exp(log_price.iloc[rows] + 0.03 * weekend + noise), 2))
        return f.reset_index(drop=True)

    weekday = offers(np.arange(N_LISTINGS), 0)
    both = rng.choice(N_LISTINGS, int(N_LISTINGS * 0.7), replace=False)
    weekend = offers(np.r_[both, np.arange(N_LISTINGS, n)], 1)
    return weekday, weekend


@pytest.fixture(scope="module")
def run(tmp_path_factory):
    root = tmp_path_factory.mktemp("pipeline")
    shutil.copytree(REPO / "src", root / "src", ignore=shutil.ignore_patterns("__pycache__"))
    (root / "app").mkdir()
    raw = root / "data" / "raw"
    raw.mkdir(parents=True)
    rng = np.random.default_rng(7)
    centres = {}
    for k, city in enumerate(CITIES):
        lng0, lat0 = -8.0 + 3.0 * k, 38.0 + 1.5 * k
        centres[city.title()] = (lng0, lat0)
        weekday, weekend = synthetic_city(rng, k, lng0, lat0)
        weekday.to_csv(raw / f"{city}_weekdays.csv")
        weekend.to_csv(raw / f"{city}_weekends.csv")
    env = dict(os.environ, AIRBNB_DATA_DIR=str(root / "data"))
    for script in ["prepare.py", "model.py", "build_report.py"]:
        done = subprocess.run([sys.executable, script], cwd=root / "src", env=env,
                              capture_output=True, text=True)
        assert done.returncode == 0, f"{script} falhou:\n{done.stderr[-3000:]}"
    s = (root / "app" / "data.js").read_text(encoding="utf-8")
    return {
        "listings": pd.read_parquet(root / "data" / "processed" / "listings.parquet"),
        "pred": pd.read_parquet(root / "data" / "processed" / "predictions.parquet"),
        "results": json.loads((root / "data" / "processed" / "results.json").read_text()),
        "data": json.loads(s[s.index("{"):s.rindex("}") + 1]),
        "centres": centres,
    }


def test_mesmo_anuncio_recebe_o_mesmo_id_nas_duas_buscas(run):
    d = run["listings"]
    assert d.groupby("true_id")["listing"].nunique().max() == 1
    assert d.groupby("listing")["true_id"].nunique().max() == 1
    assert d["listing"].nunique() == len(CITIES) * (N_LISTINGS + N_WEEKEND_ONLY)
    assert run["results"]["n_listings"] == d["listing"].nunique()
    # Mesmo ponto, número de quartos diferente: anúncios diferentes.
    first = d[d["true_id"].isin(["0-0", "0-1"])]
    assert first["listing"].nunique() == 2


def test_preco_por_noite_e_log_do_total_de_duas_noites(run):
    d = run["listings"]
    np.testing.assert_allclose(d["price_night"], d["realSum"] / 2)
    np.testing.assert_allclose(d["log_price"], np.log(d["realSum"]))


def test_cada_anuncio_fica_numa_so_parte_da_validacao(run):
    p = run["pred"]
    assert p.groupby("listing")["fold"].nunique().max() == 1
    assert sorted(p["fold"].unique()) == [0, 1, 2, 3, 4]


def test_previsao_fora_da_amostra_vem_de_ajuste_sem_a_parte(run):
    """Refaz, para uma cidade e uma parte, a regressão só com as outras partes."""
    p = run["pred"]
    cols = ["private", "shared", "person_capacity", "bedrooms",
            "log_dist", "log_metro_dist", "log_attr_index", "log_rest_index",
            "cleanliness_rating", "guest_satisfaction_overall", "superhost", "multi", "biz", "weekend"]
    sub = p[p["city"] == "Lisbon"]
    train, test = sub[sub["fold"] != 2], sub[sub["fold"] == 2]
    keep = [c for c in cols if train[c].astype(float).std() > 0]
    X = np.c_[np.ones(len(train)), train[keep].to_numpy(float)]
    beta, *_ = np.linalg.lstsq(X, train["log_price"].to_numpy(), rcond=None)
    expected = np.c_[np.ones(len(test)), test[keep].to_numpy(float)] @ beta
    np.testing.assert_allclose(np.log(2 * test["oof_ols"]), expected, rtol=1e-6)


def test_palpite_do_jogo_e_o_fora_da_amostra_por_noite(run):
    p, pool = run["pred"], run["data"]["pool"]
    assert pool
    for item in pool:
        row = p[(p["city"] == item["city"]) & (p["lng"] == item["lng"]) & (p["lat"] == item["lat"])
                & (p["weekend"] == item["weekend"]) & (p["bedrooms"] == item["bed"])]
        assert len(row) == 1
        row = row.iloc[0]
        # data.js guarda 1 casa decimal; o round do NumPy e o do Python podem divergir no meio-termo.
        assert item["price"] == pytest.approx(row["realSum"] / 2, abs=0.051)
        assert item["model"] == pytest.approx(row["oof_ols"], abs=0.051)


def test_pool_do_jogo_segue_as_regras_da_pagina(run):
    p, pool = run["pred"], pd.DataFrame(run["data"]["pool"])
    merged = pool.merge(p, left_on=["city", "lng", "lat", "weekend", "bed"],
                        right_on=["city", "lng", "lat", "weekend", "bedrooms"])
    assert len(merged) == len(pool)
    assert set(merged["room_type"]) <= {"Entire home/apt", "Private room"}
    assert not merged.duplicated("listing").any()
    assert pool.groupby("city").size().max() <= 30
    for city, g in merged.groupby("city"):
        lo, hi = p.loc[p["city"] == city, "price_night"].quantile([0.05, 0.95])
        assert g["price_night"].between(lo, hi).all()


def test_centro_da_cidade_recuperado_pelas_distancias(run):
    for city, (lng0, lat0) in run["centres"].items():
        c = run["data"]["cities"][city]
        lng, lat = c["center"]
        assert haversine(lng, lat, lng0, lat0) < 0.005    # menos de 5 m
        assert c["center_err_km"] < 0.005
