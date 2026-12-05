import { NextResponse } from "next/server";
import { addMessage, convertMessageToTask } from "@/lib/store";

export async function POST(req: Request) {
  const body = await req.json();

  if (body?.action === "convert" && body?.messageId) {
    const res = await convertMessageToTask(String(body.messageId));
    if (!res) {
      return NextResponse.json({ error: "메시지를 찾을 수 없습니다." }, { status: 404 });
    }
    return NextResponse.json(res);
  }

  if (!body?.projectId || !body?.content) {
    return NextResponse.json(
      { error: "프로젝트와 메시지 내용이 필요합니다." },
      { status: 400 }
    );
  }

  const message = await addMessage({
    projectId: String(body.projectId),
    sender: String(body.sender || "김대표"),
    content: String(body.content),
  });
  return NextResponse.json({ message }, { status: 201 });
}
