# PULSE: a stress test for health systems

**10Alytics Global Hackathon 2026 · Health track (SDG 12: Responsible Consumption & Production)**

> Banks must pass stress tests. Health systems don't, until the crisis is already here.
> PULSE rates every health region (AAA to D), crash-tests it with a replay of its own pandemic damage,
> and finds a similar region in another country that coped better, plus what matching it would save.

⚠️ **Synthetic data.** The challenge dataset is simulated. Country names and reference attributes are real;
all performance, workforce and spending figures are simulated. Every chart must carry the footer:
*"Synthetic data (10Alytics Global Hackathon 2026). Not real-world evidence."*

---

## Repo layout

```
data/raw/                  the 5 challenge CSVs (country, date, health_system, health_performance, workforce)
pulse_model.py             the whole model: scores, rating, crash test, twins, impact
PULSE_analysis.ipynb       analysis notebook: brief findings + model walk-through + method notes
output/
  pulse_regions.csv/.json  one row per region (212): everything the app needs
  pulse_timeseries.csv     quarterly series per region for charts
  pulse_config.json        thresholds, rating bands, weights, model coefficients
```

## Run it

```bash
pip install pandas numpy scikit-learn matplotlib
python pulse_model.py          # rebuilds everything in output/
```

---

## How PULSE works

| Step | What it does | Data used |
|---|---|---|
| **Shock** | How much ICU %, ER 4-hour % and elective waits worsened from pre-pandemic to the worst phase | health_performance × date phases |
| **Recovery** | Share of that damage undone by 2024 | same |
| **Efficiency** | 2024 results vs. what the region's spending, doctors, nurses and beds predict | performance + workforce |
| **Rating** | 0.3 shock + 0.3 recovery + 0.4 efficiency → percentile → AAA … D | |
| **Crash test** | 2024 level + the region's own worst pandemic damage. Breaks if ICU > 85%, ER < 60%, waits > 18 wks | |
| **Twin** | Nearest region (spending, size, staff, beds) in **another country**, rated ≥ 2 notches higher | |
| **Re-test** | Crash test again, but absorbing the shock the way the twin did | |
| **Impact** | Money: spending gap × population when the twin gets better results for less. Capacity: % more patients with the same beds if stays matched the twin | |

Danger lines = the level only the worst 10% of all region-quarters (2018-2024) ever reached.

---

## API spec (for the backend)

Load `output/pulse_regions.json` + `output/pulse_config.json` at startup. Suggested endpoints:

| Method | Endpoint | Returns |
|---|---|---|
| GET | `/regions` | list: `system_id, system_code, system_name, country_name, iso3, rating, pulse_score, crash_result` (for map + ranking) |
| GET | `/regions/{system_id}` | full row from `pulse_regions.json` |
| GET | `/regions/{system_id}/timeseries` | quarterly rows from `pulse_timeseries.csv` |
| POST | `/stress-test` | body `{system_id, severity (0.5-1.5, default 1), thresholds?}` → projected ICU/ER/waits, which lines break, PASS / AT RISK / FAIL |
| GET | `/regions/{system_id}/twin` | twin id/name/rating, gaps, re-test result (`*_crash_fixed`, `crash_result_fixed`), `money_saved_usd_per_year`, `extra_patients_same_beds_pct` |
| POST | `/report` | `{system_id}` → AI-written 1-page board brief, **built only from the region row** (pass the numbers in the prompt; no invented figures) |

### Stress-test formula (to re-compute live with the severity slider)

```
for m in [icu_occupancy_pct, elective_wait_weeks]:   projected = m_2024 + max(m_damage, 0) * severity   (ICU capped at 100)
for ed_4hr_pct:                                     projected = ed_2024 - max(ed_damage, 0) * severity
breaks: ICU > 85, ER < 60, waits > 18   →  0 breaks = PASS, 1 = AT RISK, 2-3 = FAIL
```

### Key fields in `pulse_regions.json`

- Identity: `system_id, system_code, system_name, country_name, iso3, who_region, income_group, population`
- Scores: `rating, pulse_score, shock_score, recovery_score, efficiency_score` (0-100, higher = better)
- Per metric `m` in `icu_occupancy_pct, ed_4hr_pct, elective_wait_weeks`: `m_pre, m_worst, m_2024, m_damage, m_recovery, m_crash, m_breaks, m_crash_fixed`
- Crash: `breaks, crash_result, breaks_fixed, crash_result_fixed`
- Twin: `twin_id, twin_code, twin_name, twin_rating, twin_distance, gap_vacancy_pts, gap_burnout_pts, gap_los_days, gap_spend_usd`
- Impact: `money_saved_usd_per_year, extra_patients_same_beds_pct, bed_days_freed_per_year`
- `twin_id` is empty for 82 regions (no credible twin: already top-rated or none close enough). Show "No twin needed / none close enough".

---

## Honest limits

- **Synthetic data**: results describe the challenge scenario, not real countries.
- **Not an epidemic model**: the crash test is a "what if COVID happened again from today" scenario.
- **Burnout & vacancies are not used as levers**: once the shared pandemic trend is removed they explain ~0% of outcome changes (see notebook §3). About 90% of outcome variation is between countries, which is why twins come from other countries.
- **Impact figures are estimates** under stated assumptions; the dataset has no supply, waste or admissions columns.
