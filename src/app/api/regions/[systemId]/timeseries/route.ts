import { getTimeseries } from "@/lib/data";
import { error, json } from "@/lib/api";
export function GET(_: Request, { params }: { params: { systemId: string } }) {
  const id = Number(params.systemId);
  if (!Number.isInteger(id)) return error("systemId must be an integer");
  const data = getTimeseries().filter((row) => Number(row.system_id) === id);
  return data.length ? json({ system_id: id, data }) : error("Region timeseries not found", 404);
}
