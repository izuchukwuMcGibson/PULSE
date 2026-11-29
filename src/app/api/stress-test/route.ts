import { z } from "zod";
import { error, json } from "@/lib/api";
import { findRegion, getThresholds } from "@/lib/data";
import { runStressTest } from "@/lib/stress";
const schema = z.object({ system_id: z.number().int(), severity: z.number().min(0.5).max(1.5).default(1), thresholds: z.object({ icu_occupancy_pct: z.number().positive().optional(), ed_4hr_pct: z.number().positive().optional(), elective_wait_weeks: z.number().positive().optional() }).optional() });
export async function POST(request: Request) {
  try {
    const body = schema.parse(await request.json());
    const region = findRegion(body.system_id);
    if (!region) return error("Region not found", 404);
    return json(runStressTest(region, body.severity, getThresholds(body.thresholds)));
  } catch (e) { return error("Invalid request body", 422, e instanceof z.ZodError ? e.flatten() : undefined); }
}
