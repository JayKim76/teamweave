import { NextResponse } from "next/server";
import { readWorkspace } from "@/lib/store";

export async function GET() {
  const state = await readWorkspace();
  return NextResponse.json(state);
}
