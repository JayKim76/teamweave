import { NextResponse } from "next/server";
import {
  answerWikiQuestion,
  extractTasksFromText,
  generateWeeklyReport,
} from "@/lib/ai-copilot";
import { addTask, readWorkspace } from "@/lib/store";

export async function POST(req: Request) {
  const body = await req.json();
  const mode = String(body?.mode || "");
  const state = await readWorkspace();

  if (mode === "extract_tasks") {
    const text = String(body?.text || "").trim();
    const projectId = String(body?.projectId || state.projects[0]?.id || "proj-1");
    if (!text) {
      return NextResponse.json({ error: "텍스트를 입력해 주세요." }, { status: 400 });
    }
    const { tasks: drafts, engine } = await extractTasksFromText(text, state.members);
    const created = [];
    for (const d of drafts) {
      created.push(
        await addTask({
          projectId,
          title: d.title,
          description: d.description,
          assignee: d.assignee,
          dueDate: d.dueDate,
          status: "request",
        })
      );
    }
    return NextResponse.json({ created, engine });
  }

  if (mode === "ask_wiki") {
    const question = String(body?.question || "").trim();
    if (!question) {
      return NextResponse.json({ error: "질문을 입력해 주세요." }, { status: 400 });
    }
    const result = await answerWikiQuestion(question, state.wikiPages);
    return NextResponse.json(result);
  }

  if (mode === "weekly_report") {
    const result = await generateWeeklyReport(state);
    return NextResponse.json(result);
  }

  return NextResponse.json({ error: "지원하지 않는 AI 모드입니다." }, { status: 400 });
}
