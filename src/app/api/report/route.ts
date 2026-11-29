import { z } from "zod";
import { error, json } from "@/lib/api";
import { findRegion } from "@/lib/data";
import { buildReport } from "@/lib/report";
const schema = z.object({ system_id: z.number().int() });
export async function POST(request: Request) {
  try { const body = schema.parse(await request.json()); const region = findRegion(body.system_id); return region ? json(buildReport(region)) : error("Region not found", 404); }
  catch (e) { return error("Invalid request body", 422, e instanceof z.ZodError ? e.flatten() : undefined); }
}
