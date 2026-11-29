export type Region = Record<string, unknown> & {
  system_id: number;
  system_code: string;
  system_name: string;
  country_name: string;
  iso3: string;
  rating: string;
  pulse_score: number;
  crash_result: CrashResult;
};

export type CrashResult = "PASS" | "AT RISK" | "FAIL";

export type Thresholds = {
  icu_occupancy_pct: number;
  ed_4hr_pct: number;
  elective_wait_weeks: number;
};

export type StressTestBody = {
  system_id: number;
  severity?: number;
  thresholds?: Partial<Thresholds>;
};
