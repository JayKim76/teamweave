import { NextResponse, type NextRequest } from "next/server";
import { readWorkspace } from "@/lib/store";
import { authorizeRequest, isAuthEnforced } from "@/lib/auth";

export async function GET(req: NextRequest) {
  if (isAuthEnforced()) {
    const user = await authorizeRequest(req);
    if (!user) {
      return NextResponse.json(
        { error: "로그인이 필요합니다." },
        { status: 401 }
      );
    }
  }
  const state = await readWorkspace();
  return NextResponse.json(state);
}
