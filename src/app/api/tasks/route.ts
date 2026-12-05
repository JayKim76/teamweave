import { NextResponse } from "next/server";
import { addTask, addTaskComment, updateTaskStatus } from "@/lib/store";
import type { TaskStatus } from "@/types/teamweave";

export async function POST(req: Request) {
  const body = await req.json();
  if (!body?.title || !body?.projectId) {
    return NextResponse.json(
      { error: "프로젝트와 업무 제목이 필요합니다." },
      { status: 400 }
    );
  }
  const task = await addTask({
    projectId: String(body.projectId),
    title: String(body.title),
    description: body.description ? String(body.description) : "",
    status: (body.status as TaskStatus) || "request",
    assignee: body.assignee ? String(body.assignee) : undefined,
    dueDate: body.dueDate ? String(body.dueDate) : undefined,
    keyResultId: body.keyResultId ? String(body.keyResultId) : undefined,
  });
  return NextResponse.json({ task }, { status: 201 });
}

export async function PATCH(req: Request) {
  const body = await req.json();
  const taskId = String(body?.taskId || "");
  if (!taskId) {
    return NextResponse.json({ error: "taskId가 필요합니다." }, { status: 400 });
  }

  if (body.status) {
    const task = await updateTaskStatus(taskId, body.status as TaskStatus);
    if (!task) return NextResponse.json({ error: "업무 없음" }, { status: 404 });
    return NextResponse.json({ task });
  }

  if (body.comment && body.author) {
    const task = await addTaskComment(
      taskId,
      String(body.author),
      String(body.comment)
    );
    if (!task) return NextResponse.json({ error: "업무 없음" }, { status: 404 });
    return NextResponse.json({ task });
  }

  return NextResponse.json({ error: "변경할 내용이 없습니다." }, { status: 400 });
}
