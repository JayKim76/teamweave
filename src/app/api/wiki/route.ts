import { NextResponse } from "next/server";
import { addWikiPage } from "@/lib/store";

export async function POST(req: Request) {
  const body = await req.json();
  if (!body?.title || !body?.content) {
    return NextResponse.json(
      { error: "문서 제목과 내용이 필요합니다." },
      { status: 400 }
    );
  }
  const page = await addWikiPage({
    title: String(body.title),
    category: String(body.category || "일반"),
    content: String(body.content),
  });
  return NextResponse.json({ page }, { status: 201 });
}
