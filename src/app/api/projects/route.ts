import { NextResponse } from "next/server";
import { addProject, readWorkspace, removeProject } from "@/lib/store";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const name = String(body?.name || "").trim();
  if (!name) {
    return NextResponse.json(
      { error: "프로젝트 이름이 필요합니다." },
      { status: 400 }
    );
  }
  const project = await addProject({
    name,
    description: body?.description ? String(body.description) : "",
    color: body?.color ? String(body.color) : undefined,
  });
  return NextResponse.json({ project }, { status: 201 });
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json(
      { error: "id가 필요합니다." },
      { status: 400 }
    );
  }
  const state = await readWorkspace();
  if (!state.projects.some((p) => p.id === id)) {
    return NextResponse.json(
      { error: "프로젝트를 찾을 수 없습니다." },
      { status: 404 }
    );
  }
  if (state.projects.length <= 1) {
    return NextResponse.json(
      { error: "마지막 프로젝트는 삭제할 수 없습니다." },
      { status: 400 }
    );
  }
  const ok = await removeProject(id);
  if (!ok) {
    return NextResponse.json(
      { error: "프로젝트를 찾을 수 없습니다." },
      { status: 404 }
    );
  }
  return NextResponse.json({ ok: true });
}
