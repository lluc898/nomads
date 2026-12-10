import { NextResponse } from "next/server";

export function unauthorized() {
  return NextResponse.json({ message: "No autorizado." }, { status: 401 });
}

export function noStore() {
  return { headers: { "Cache-Control": "private, no-store" } };
}
