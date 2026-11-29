import fs from "node:fs";
import path from "node:path";
import type { Region, Thresholds } from "./types";

const outputDir = path.join(process.cwd(), "analysis", "output");
let regionsCache: Region[] | undefined;
let configCache: Record<string, unknown> | undefined;
let timeseriesCache: Record<string, unknown>[] | undefined;

function readJson<T>(name: string): T {
  return JSON.parse(fs.readFileSync(path.join(outputDir, name), "utf8")) as T;
}

export function getRegions(): Region[] {
  if (!regionsCache) regionsCache = readJson<Region[]>("pulse_regions.json");
  return regionsCache;
}

export function getConfig(): Record<string, unknown> {
  if (!configCache) configCache = readJson<Record<string, unknown>>("pulse_config.json");
  return configCache;
}

function parseCsv(text: string): Record<string, unknown>[] {
  const lines = text.trim().split(/\r?\n/);
  const headers = lines.shift()!.split(",");
  return lines.map((line) => {
    const values = line.split(",");
    return Object.fromEntries(headers.map((header, i) => {
      const value = values[i] ?? "";
      const numeric = Number(value);
      return [header, value !== "" && Number.isFinite(numeric) ? numeric : value];
    }));
  });
}

export function getTimeseries(): Record<string, unknown>[] {
  if (!timeseriesCache) {
    timeseriesCache = parseCsv(fs.readFileSync(path.join(outputDir, "pulse_timeseries.csv"), "utf8"));
  }
  return timeseriesCache;
}

export function findRegion(id: number): Region | undefined {
  return getRegions().find((region) => region.system_id === id);
}

export function getThresholds(overrides?: Partial<Thresholds>): Thresholds {
  const configured = (getConfig().thresholds ?? {}) as Partial<Thresholds>;
  return {
    icu_occupancy_pct: overrides?.icu_occupancy_pct ?? configured.icu_occupancy_pct ?? 85,
    ed_4hr_pct: overrides?.ed_4hr_pct ?? configured.ed_4hr_pct ?? 60,
    elective_wait_weeks: overrides?.elective_wait_weeks ?? configured.elective_wait_weeks ?? 18
  };
}
