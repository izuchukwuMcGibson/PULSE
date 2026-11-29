import { findRegion } from "@/lib/data";
import { error, json } from "@/lib/api";

export function GET(_: Request, { params }: { params: { systemId: string } }) {
  const id = Number(params.systemId);
  if (!Number.isInteger(id)) return error("systemId must be an integer");
  const region = findRegion(id);
  return region ? json(region) : error("Region not found", 404);
}
