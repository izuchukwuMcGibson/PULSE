import { findRegion } from "@/lib/data";
import { error, json } from "@/lib/api";
export function GET(_: Request, { params }: { params: { systemId: string } }) {
  const region = findRegion(Number(params.systemId));
  if (!region) return error("Region not found", 404);
  if (!region.twin_id) return json({ system_id: region.system_id, twin: null, message: "No twin needed / none close enough" });
  const fields = ["twin_id", "twin_code", "twin_name", "twin_rating", "twin_distance", "gap_vacancy_pts", "gap_burnout_pts", "gap_los_days", "gap_spend_usd", "money_saved_usd_per_year", "extra_patients_same_beds_pct", "bed_days_freed_per_year", "icu_occupancy_pct_crash_fixed", "ed_4hr_pct_crash_fixed", "elective_wait_weeks_crash_fixed", "breaks_fixed", "crash_result_fixed"];
  return json({ system_id: region.system_id, twin: Object.fromEntries(fields.map((field) => [field, region[field]])) });
}
