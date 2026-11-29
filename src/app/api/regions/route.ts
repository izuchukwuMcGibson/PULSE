import { getRegions } from "@/lib/data";
import { json } from "@/lib/api";

export function GET(request: Request) {
  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.toLowerCase();
  const country = url.searchParams.get("country")?.toLowerCase();
  const rating = url.searchParams.get("rating")?.toUpperCase();
  const crash = url.searchParams.get("crash_result")?.toUpperCase();
  const page = Math.max(Number(url.searchParams.get("page") ?? 1) || 1, 1);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 50) || 50, 1), 212);
  let regions = getRegions().filter((region) => (!q || `${region.system_code} ${region.system_name} ${region.country_name}`.toLowerCase().includes(q)) && (!country || region.country_name.toLowerCase() === country) && (!rating || region.rating === rating) && (!crash || region.crash_result === crash));
  const sort = url.searchParams.get("sort") === "pulse_score" ? "pulse_score" : "system_id";
  // Ranking by score defaults to best first; `order=asc|desc` overrides.
  const orderParam = url.searchParams.get("order");
  const order = orderParam === "asc" || orderParam === "desc" ? orderParam : sort === "pulse_score" ? "desc" : "asc";
  const dir = order === "desc" ? -1 : 1;
  regions = [...regions].sort((a, b) => dir * (Number(a[sort]) - Number(b[sort])));
  const start = (page - 1) * limit;
  return json({ data: regions.slice(start, start + limit).map(({ system_id, system_code, system_name, country_name, iso3, rating, pulse_score, crash_result }) => ({ system_id, system_code, system_name, country_name, iso3, rating, pulse_score, crash_result })), pagination: { page, limit, total: regions.length, pages: Math.ceil(regions.length / limit) } });
}
