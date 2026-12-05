import type { Task, WikiPage, WorkspaceState } from "@/types/teamweave";

export interface ExtractedTaskDraft {
  title: string;
  description: string;
  assignee: string;
  dueDate: string;
}

async function callLLM(systemPrompt: string, userPrompt: string, json = false): Promise<string | null> {
  const openAiKey = process.env.OPENAI_API_KEY;
  if (openAiKey) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          ...(json ? { response_format: { type: "json_object" } } : {}),
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        return data.choices?.[0]?.message?.content ?? null;
      }
    } catch {
      // fallback
    }
  }

  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
            ...(json ? { generationConfig: { responseMimeType: "application/json" } } : {}),
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        return data.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
      }
    } catch {
      // fallback
    }
  }
  return null;
}

export async function extractTasksFromText(
  text: string,
  members: string[]
): Promise<{ tasks: ExtractedTaskDraft[]; engine: string }> {
  const sys = `당신은 협업툴 AI입니다. 회의록이나 채팅에서 실행해야 할 업무(Action Items)를 추출해 JSON으로만 답하세요.
스키마: { "tasks": [ { "title": "업무 제목", "description": "세부 설명", "assignee": "담당자", "dueDate": "YYYY-MM-DD" } ] }
가능한 담당자 목록: ${members.join(", ")}`;

  const llm = await callLLM(sys, text, true);
  if (llm) {
    try {
      const parsed = JSON.parse(llm);
      if (Array.isArray(parsed.tasks)) {
        return { tasks: parsed.tasks, engine: "llm" };
      }
    } catch {
      // fallback
    }
  }

  const lines = text
    .split(/[\n.!?]+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 5)
    .slice(0, 4);

  const tasks: ExtractedTaskDraft[] = (lines.length ? lines : [text.trim()]).map(
    (line, idx) => {
      const matchedMember =
        members.find((m) => line.includes(m.split("(")[0])) ||
        members[idx % members.length] ||
        "담당자 미정";
      return {
        title: line.slice(0, 48) + (line.length > 48 ? "..." : ""),
        description: `회의록/채팅 AI 자동 추출: "${line}"`,
        assignee: matchedMember,
        dueDate: "2026-12-10",
      };
    }
  );

  return { tasks, engine: "demo" };
}

export async function answerWikiQuestion(
  question: string,
  wikiPages: WikiPage[]
): Promise<{ answer: string; sources: string[]; engine: string }> {
  const context = wikiPages
    .map((w) => `[문서: ${w.title} (${w.category})]\n${w.content}`)
    .join("\n\n");

  const llm = await callLLM(
    "당신은 팀 위키 기반 사내 AI 어시스턴트입니다. 제공된 위키 문서 내용을 근거로 한국어로 간결하고 정확하게 답변하세요.",
    `위키 문서:\n${context}\n\n질문: ${question}`
  );
  if (llm) {
    return {
      answer: llm,
      sources: wikiPages.map((w) => w.title),
      engine: "llm",
    };
  }

  const keywords = question
    .replace(/[?.,!]/g, "")
    .split(/\s+/)
    .filter((k) => k.length >= 2);

  const ranked = wikiPages
    .map((page) => {
      const hay = `${page.title} ${page.category} ${page.content}`;
      const score = keywords.reduce(
        (acc, kw) => (hay.includes(kw) ? acc + 1 : acc),
        0
      );
      return { page, score };
    })
    .sort((a, b) => b.score - a.score);

  const top = ranked[0];
  if (top && top.score > 0) {
    return {
      answer: `**[${top.page.title}]** 문서에 따르면:\n\n${top.page.content}`,
      sources: [top.page.title],
      engine: "demo",
    };
  }

  return {
    answer:
      "현재 위키 문서에서 직접 일치하는 규정을 찾지 못했습니다. 위키에 관련 문서를 추가하시면 바로 학습해 답변해 드립니다.",
    sources: [],
    engine: "demo",
  };
}

export async function generateWeeklyReport(
  state: WorkspaceState
): Promise<{ report: string; engine: string }> {
  const doneTasks = state.tasks.filter((t) => t.status === "done");
  const progressTasks = state.tasks.filter(
    (t) => t.status === "progress" || t.status === "feedback"
  );

  const summaryInput = `완료 업무(${doneTasks.length}건): ${doneTasks
    .map((t: Task) => `${t.title}(${t.assignee})`)
    .join(", ")}
진행/피드백 업무(${progressTasks.length}건): ${progressTasks
    .map((t: Task) => `${t.title}(${t.assignee})`)
    .join(", ")}`;

  const llm = await callLLM(
    "팀의 이번 주 완료 업무와 진행 업무를 바탕으로 깔끔한 한국어 주간 업무 보고서(마크다운)를 작성하세요.",
    summaryInput
  );
  if (llm) {
    return { report: llm, engine: "llm" };
  }

  const report = `### 📊 ${state.workspaceName} 주간 업무 리포트
- **완료된 핵심 업무 (${doneTasks.length}건)**
${doneTasks.map((t) => `  - [완료] ${t.title} (${t.assignee})`).join("\n") || "  - 없음"}

- **진행 및 피드백 중 (${progressTasks.length}건)**
${progressTasks.map((t) => `  - [${t.status === "feedback" ? "피드백" : "진행"}] ${t.title} (${t.assignee}, 마감 ${t.dueDate})`).join("\n") || "  - 없음"}

- **다음 주 권장 액션**
  - 피드백 대기 중인 업무 우선 검수 및 요청 상태 업무 착수`;

  return { report, engine: "demo" };
}
