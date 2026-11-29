import { json } from "@/lib/api";
export function GET() { return json({ status: "ok", service: "pulse-api", data_source: "analysis/output" }); }
