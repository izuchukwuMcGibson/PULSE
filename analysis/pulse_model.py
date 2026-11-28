"""
PULSE - Health System Stress Test (10Alytics Global Hackathon 2026, Health track)

Builds, for each of the 212 health-system regions:
  1. Shock score      - how much ICU, ER 4-hour and elective waits worsened (pre-pandemic -> worst phase)
  2. Recovery score   - how much of that damage was undone by 2024
  3. Efficiency score - results achieved vs. what the region's spending, staff and beds predict
  4. PULSE rating     - AAA ... D, from the three scores
  5. Crash test       - "what if COVID happened again, starting from 2024?"
  6. Twin             - most similar region (size, spending, staff) that is rated clearly better
  7. Impact           - money and capacity freed if the region matched its twin
  8. What-if model    - effect of burnout / vacancies on ER % and waits (region fixed effects)

DATA NOTE: the dataset is synthetic (simulated for the challenge). Results describe the scenario,
not real countries.

Run:  python pulse_model.py   ->  writes everything to ./output/
"""
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression
from sklearn.neighbors import NearestNeighbors
from sklearn.preprocessing import StandardScaler

RAW = Path(__file__).parent / "data" / "raw"
OUT = Path(__file__).parent / "output"
OUT.mkdir(exist_ok=True)

PHASES = ["Pre-Pandemic", "Acute Pandemic", "Recovery", "Post-Pandemic"]
STRAIN = ["icu_occupancy_pct", "ed_4hr_pct", "elective_wait_weeks"]
HIGHER_IS_WORSE = {"icu_occupancy_pct": True, "ed_4hr_pct": False, "elective_wait_weeks": True}

# Crash-test danger lines = the level only the worst 10% of all region-quarters (2018-2024) ever reached
# (ICU 90th pct = 84.8, ER 10th pct = 60.8, waits 90th pct = 18.5). Adjustable in the API.
THRESHOLDS = {"icu_occupancy_pct": 85.0, "ed_4hr_pct": 60.0, "elective_wait_weeks": 18.0}
MAX_TWIN_DISTANCE = 2.0   # standardised units; beyond this, no credible twin

CRASH_RANK = {"PASS": 0, "AT RISK": 1, "FAIL": 2}
RATING_BANDS = [(90, "AAA"), (80, "AA"), (65, "A"), (50, "BBB"), (35, "BB"), (20, "B"), (10, "CCC"), (0, "D")]


def load():
    rd = lambda f: pd.read_csv(RAW / f"{f}.csv", encoding="utf-8-sig")
    return rd("country"), rd("date"), rd("health_system"), rd("health_performance"), rd("workforce")


def z(s):
    return (s - s.mean()) / s.std(ddof=0)


def pct_rank(s):
    return s.rank(pct=True) * 100


def build():
    country, date, system, perf, wf = load()
    perf = perf.merge(date[["date_id", "year", "year_quarter", "pandemic_phase"]], on="date_id")

    # ---------- per-region phase means ----------
    ph = perf.groupby(["system_id", "pandemic_phase"])[STRAIN].mean().unstack()
    latest = perf[perf.year == 2024].groupby("system_id").mean(numeric_only=True)
    wf24 = wf[wf.survey_year == 2024].set_index("system_id")

    reg = system.merge(country, on="country_id").set_index("system_id")
    reg["population"] = reg["population_thousands"] * 1000

    # ---------- 1. SHOCK + 2. RECOVERY ----------
    shock_parts, rec_parts = [], []
    for m in STRAIN:
        pre = ph[(m, "Pre-Pandemic")]
        phase_vals = ph[m][["Acute Pandemic", "Recovery"]]
        worst = phase_vals.max(axis=1) if HIGHER_IS_WORSE[m] else phase_vals.min(axis=1)
        damage = (worst - pre) if HIGHER_IS_WORSE[m] else (pre - worst)          # >0 = got worse
        now = latest[m]
        undone = (worst - now) if HIGHER_IS_WORSE[m] else (now - worst)          # >0 = improved since worst
        recovery = (undone / damage.where(damage > 0.5)).clip(0, 1.2).fillna(1.0)
        reg[f"{m}_pre"] = pre
        reg[f"{m}_worst"] = worst
        reg[f"{m}_2024"] = now
        reg[f"{m}_damage"] = damage
        reg[f"{m}_recovery"] = recovery
        shock_parts.append(z(damage / pre.abs()))   # relative damage, comparable across metrics
        rec_parts.append(recovery)
    reg["shock_index"] = pd.concat(shock_parts, axis=1).mean(axis=1)               # higher = hit harder
    reg["recovery_ratio"] = pd.concat(rec_parts, axis=1).mean(axis=1)             # 1.0 = fully recovered

    # ---------- 3. EFFICIENCY (2024) ----------
    reg["spend_per_capita_2024"] = latest["health_spend_per_capita_usd"]
    reg["beds_per_1000_2024"] = latest["beds_per_1000"]
    reg["los_2024"] = latest["avg_length_of_stay_days"]
    reg["readmission_2024"] = latest["readmission_30d_pct"]
    for col in ["doctors_per_1000", "nurses_per_1000", "vacancy_rate_pct", "burnout_index"]:
        reg[f"{col}_2024"] = wf24[col]
    # outcome index: good ER %, short waits, low ICU pressure, few readmissions
    reg["outcome_index"] = (z(reg["ed_4hr_pct_2024"]) - z(reg["elective_wait_weeks_2024"])
                            - z(reg["icu_occupancy_pct_2024"]) - z(reg["readmission_2024"])) / 4
    X_in = np.column_stack([np.log(reg["spend_per_capita_2024"]), reg["doctors_per_1000_2024"],
                            reg["nurses_per_1000_2024"], reg["beds_per_1000_2024"]])
    eff_model = LinearRegression().fit(X_in, reg["outcome_index"])
    reg["expected_outcome"] = eff_model.predict(X_in)
    reg["efficiency_resid"] = reg["outcome_index"] - reg["expected_outcome"]   # >0 = better than resources predict

    # ---------- 4. PULSE SCORE + RATING ----------
    reg["shock_score"] = 100 - pct_rank(reg["shock_index"])        # 100 = least hit
    reg["recovery_score"] = pct_rank(reg["recovery_ratio"])
    reg["efficiency_score"] = pct_rank(reg["efficiency_resid"])
    reg["pulse_score"] = (0.3 * reg["shock_score"] + 0.3 * reg["recovery_score"] + 0.4 * reg["efficiency_score"]).round(1)
    pr = pct_rank(reg["pulse_score"])
    reg["rating"] = pr.apply(lambda p: next(b for cut, b in RATING_BANDS if p >= cut))
    reg["rating_rank"] = reg["rating"].map({b: i for i, (_, b) in enumerate(RATING_BANDS)})  # 0 = AAA

    # ---------- 5. CRASH TEST ----------
    reg = reg.join(crash_test(reg, severity=1.0))

    # ---------- 6. TWIN + 7. IMPACT ----------
    reg = reg.join(find_twins(reg))

    # ---------- 8. WHAT-IF MODEL ----------
    whatif = fit_whatif(perf, wf)

    return reg, perf, wf, country, date, eff_model, whatif


def crash_test(reg, severity=1.0, thresholds=THRESHOLDS, damage=None, suffix=""):
    """Replay each region's own worst pandemic damage (or a given relative damage) on top of its 2024 level."""
    out = pd.DataFrame(index=reg.index)
    breaks = pd.Series(0, index=reg.index)
    for m in STRAIN:
        if damage is None:
            dmg = reg[f"{m}_damage"].clip(lower=0) * severity
        else:   # damage given as a share of the pre-pandemic level (e.g. the twin's)
            dmg = (damage[m] * reg[f"{m}_pre"].abs()).clip(lower=0) * severity
        proj = reg[f"{m}_2024"] + dmg if HIGHER_IS_WORSE[m] else reg[f"{m}_2024"] - dmg
        if m == "icu_occupancy_pct":
            proj = proj.clip(upper=100)
        out[f"{m}_crash{suffix}"] = proj.round(1)
        broke = proj > thresholds[m] if HIGHER_IS_WORSE[m] else proj < thresholds[m]
        out[f"{m}_breaks{suffix}"] = broke
        breaks += broke.astype(int)
    out[f"breaks{suffix}"] = breaks
    out[f"crash_result{suffix}"] = breaks.map(lambda b: "PASS" if b == 0 else ("AT RISK" if b == 1 else "FAIL"))
    return out


def find_twins(reg, k=15):
    """Nearest regions by size, spending, staff and beds that are rated at least 2 notches better."""
    feats = pd.DataFrame({
        "log_spend": np.log(reg["spend_per_capita_2024"]),
        "log_pop": np.log(reg["population"]),
        "doctors": reg["doctors_per_1000_2024"],
        "nurses": reg["nurses_per_1000_2024"],
        "beds": reg["beds_per_1000_2024"],
    })
    Xs = StandardScaler().fit_transform(feats)
    nn = NearestNeighbors(n_neighbors=len(reg)).fit(Xs)
    dist, idx = nn.kneighbors(Xs)
    ids = reg.index.to_numpy()
    rows = []
    for i, sid in enumerate(ids):
        me = reg.loc[sid]
        twin, tdist = None, None
        for d_, j in zip(dist[i][1:], idx[i][1:]):
            if d_ > MAX_TWIN_DISTANCE:
                break
            cand = reg.loc[ids[j]]
            if (cand["country_id"] != me["country_id"] and cand["rating_rank"] <= me["rating_rank"] - 2
                    and CRASH_RANK[cand["crash_result"]] < CRASH_RANK[me["crash_result"]] or
                    (cand["country_id"] != me["country_id"] and cand["rating_rank"] <= me["rating_rank"] - 2
                     and cand["crash_result"] == "PASS")):
                twin, tdist = ids[j], d_
                break
        if twin is None:
            rows.append({"system_id": sid, "twin_id": None})
            continue
        t = reg.loc[twin]
        pop = me["population"]
        # re-test: my 2024 baseline, but a shock absorbed the way my twin's system absorbed it
        rel = {m: t[f"{m}_damage"] / abs(t[f"{m}_pre"]) for m in STRAIN}
        rt = crash_test(reg.loc[[sid]], damage=rel, suffix="_fixed").iloc[0]
        # money: same population, spending at the twin's level when the twin gets better outcomes for less
        spend_gap = me["spend_per_capita_2024"] - t["spend_per_capita_2024"]
        money_saved = max(spend_gap, 0) * pop if t["outcome_index"] > me["outcome_index"] else 0.0
        # capacity: shorter stay -> same beds treat more patients
        extra_patients_pct = max(me["los_2024"] / t["los_2024"] - 1, 0) * 100
        beds_total = me["beds_per_1000_2024"] * pop / 1000
        bed_days_freed = beds_total * 365 * (1 - t["los_2024"] / me["los_2024"]) if t["los_2024"] < me["los_2024"] else 0.0
        rows.append({
            "system_id": sid, "twin_id": int(twin), "twin_code": t["system_code"], "twin_name": t["system_name"],
            "twin_rating": t["rating"], "twin_distance": round(float(tdist), 3),
            "gap_vacancy_pts": round(me["vacancy_rate_pct_2024"] - t["vacancy_rate_pct_2024"], 1),
            "gap_burnout_pts": round(me["burnout_index_2024"] - t["burnout_index_2024"], 1),
            "gap_los_days": round(me["los_2024"] - t["los_2024"], 2),
            "gap_spend_usd": round(spend_gap, 0),
            "money_saved_usd_per_year": round(money_saved, 0),
            "extra_patients_same_beds_pct": round(extra_patients_pct, 1),
            "bed_days_freed_per_year": round(bed_days_freed, 0),
            **{f"{m}_crash_fixed": rt[f"{m}_crash_fixed"] for m in STRAIN},
            "breaks_fixed": int(rt["breaks_fixed"]), "crash_result_fixed": rt["crash_result_fixed"],
        })
    return pd.DataFrame(rows).set_index("system_id")


def fit_whatif(perf, wf):
    """Two-way fixed effects (region + year): do burnout / vacancies move ER % and waits once the shared
    pandemic trend is removed? (Finding: they barely do, R2 ~ 0. Reported as a valid 'no pattern' finding.)"""
    y = perf.groupby(["system_id", "year"]).mean(numeric_only=True).reset_index()
    p = y.merge(wf, left_on=["system_id", "year"], right_on=["system_id", "survey_year"], suffixes=("", "_wf"))
    feats = ["burnout_index", "vacancy_rate_pct", "doctors_per_1000", "nurses_per_1000"]
    res = {}
    for target in ["ed_4hr_pct", "elective_wait_weeks", "icu_occupancy_pct"]:
        cols = feats + [target]
        dm = p[cols] - p.groupby("system_id")[cols].transform("mean")   # remove each region's own level
        dm = dm - dm.groupby(p["year"]).transform("mean")                 # remove the shared pandemic trend
        lr = LinearRegression().fit(dm[feats], dm[target])
        res[target] = {"coef": dict(zip(feats, map(float, lr.coef_))), "r2_within": float(lr.score(dm[feats], dm[target]))}
    return res


def whatif_predict(row, whatif, burnout_change=0.0, vacancy_change=0.0):
    out = {}
    for t, m in whatif.items():
        delta = m["coef"]["burnout_index"] * burnout_change + m["coef"]["vacancy_rate_pct"] * vacancy_change
        out[t] = round(float(row[f"{t}_2024"] + delta), 1)
    return out


if __name__ == "__main__":
    reg, perf, wf, country, date, eff_model, whatif = build()
    keep = ["system_code", "system_name", "country_name", "iso3", "who_region", "income_group", "area_type",
            "population", "rating", "pulse_score", "shock_score", "recovery_score", "efficiency_score",
            "shock_index", "recovery_ratio", "efficiency_resid", "outcome_index",
            "spend_per_capita_2024", "doctors_per_1000_2024", "nurses_per_1000_2024", "beds_per_1000_2024",
            "vacancy_rate_pct_2024", "burnout_index_2024", "los_2024", "readmission_2024",
            *[f"{m}_{s}" for m in STRAIN for s in ["pre", "worst", "2024", "damage", "recovery", "crash", "breaks"]],
            "breaks", "crash_result", *[f"{m}_crash_fixed" for m in STRAIN], "breaks_fixed", "crash_result_fixed",
            "twin_id", "twin_code", "twin_name", "twin_rating", "twin_distance", "gap_vacancy_pts", "gap_burnout_pts",
            "gap_los_days", "gap_spend_usd", "money_saved_usd_per_year", "extra_patients_same_beds_pct", "bed_days_freed_per_year"]
    regions = reg[keep].reset_index()
    regions.to_csv(OUT / "pulse_regions.csv", index=False)
    regions.to_json(OUT / "pulse_regions.json", orient="records", indent=1)
    json.dump({"thresholds": THRESHOLDS, "rating_bands": RATING_BANDS, "whatif": whatif,
               "score_weights": {"shock": 0.3, "recovery": 0.3, "efficiency": 0.4},
               "efficiency_model": {"inputs": ["log_spend", "doctors_per_1000", "nurses_per_1000", "beds_per_1000"],
                                    "coef": list(map(float, eff_model.coef_)), "intercept": float(eff_model.intercept_)}},
              open(OUT / "pulse_config.json", "w"), indent=1)
    # quarterly series for the frontend charts
    ts = perf.merge(reg[["system_code"]], left_on="system_id", right_index=True)
    ts[["system_id", "system_code", "year_quarter", "pandemic_phase", *STRAIN, "avg_length_of_stay_days",
        "health_spend_per_capita_usd", "excess_mortality_per_100k"]].to_csv(OUT / "pulse_timeseries.csv", index=False)
    print(regions["rating"].value_counts().reindex([b for _, b in RATING_BANDS]).to_string())
    print(regions["crash_result"].value_counts().to_string())
    print(json.dumps(whatif, indent=1))
