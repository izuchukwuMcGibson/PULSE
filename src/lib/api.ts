import { NextResponse } from "next/server";

export function json<T>(body: T, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "no-store");
  return NextResponse.json(body, { ...init, headers });
}

export function error(message: string, status = 400, details?: unknown) {
  return json({ error: message, ...(details === undefined ? {} : { details }) }, { status });
}

export function withCors(response: NextResponse) {
  response.headers.set("Access-Control-Allow-Origin", "*");
  response.headers.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  response.headers.set("Access-Control-Allow-Headers", "Content-Type");
  return response;
}

export function options() { return withCors(new NextResponse(null, { status: 204 })); }
