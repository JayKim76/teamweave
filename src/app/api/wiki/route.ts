import { NextResponse } from "next/server";
import { addWikiPage, removeWikiPage, updateWikiPage } from "@/lib/store";

export async function POST(req: Request) {
  const body = await req.json();
  if (!body?.title) {
    return NextResponse.json(
      { error: "문서 제목이 필요합니다." },
      { status: 400 }
    );
  }
  const page = await addWikiPage({
    parentId: body.parentId ?? null,
    projectId: body.projectId ? String(body.projectId) : null,
    icon: body.icon ? String(body.icon) : "📄",
    title: String(body.title),
    category: String(body.category || "일반"),
    content: body.content ? String(body.content) : "",
    blocks: Array.isArray(body.blocks) ? body.blocks : undefined,
  });
  return NextResponse.json({ page }, { status: 201 });
}

export async function PATCH(req: Request) {
  const body = await req.json();
  if (!body?.id) {
    return NextResponse.json({ error: "id가 필요합니다." }, { status: 400 });
  }
  const page = await updateWikiPage({
    id: String(body.id),
    projectId:
      body.projectId !== undefined
        ? body.projectId
          ? String(body.projectId)
          : null
        : undefined,
    title: body.title !== undefined ? String(body.title) : undefined,
    icon: body.icon !== undefined ? String(body.icon) : undefined,
    category: body.category !== undefined ? String(body.category) : undefined,
    blocks: Array.isArray(body.blocks) ? body.blocks : undefined,
    isPublished:
      typeof body.isPublished === "boolean" ? body.isPublished : undefined,
  });
  if (!page) {
    return NextResponse.json({ error: "문서를 찾을 수 없습니다." }, { status: 404 });
  }
  return NextResponse.json({ page });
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
  const ok = await removeWikiPage(id);
  if (!ok) {
    return NextResponse.json(
      { error: "문서를 찾을 수 없습니다." },
      { status: 404 }
    );
  }
  return NextResponse.json({ ok: true });
}
