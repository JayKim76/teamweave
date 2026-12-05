"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Columns3,
  FolderKanban,
  List,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Target,
} from "lucide-react";
import {
  TASK_STATUS_META,
  type Task,
  type TaskStatus,
  type WorkspaceState,
} from "@/types/teamweave";

type ActiveTab = "tasks" | "chat" | "wiki" | "okr";
const STATUS_ORDER: TaskStatus[] = ["request", "progress", "feedback", "done", "hold"];

export default function WorkspaceAppPage() {
  const [state, setState] = useState<WorkspaceState | null>(null);
  const [activeProjectId, setActiveProjectId] = useState<string>("proj-1");
  const [activeTab, setActiveTab] = useState<ActiveTab>("tasks");
  const [taskViewMode, setTaskViewMode] = useState<"feed" | "kanban">("feed");

  // New task form
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskAssignee, setNewTaskAssignee] = useState("");
  const [newTaskDue, setNewTaskDue] = useState("2026-12-12");

  // AI extract tasks
  const [meetingText, setMeetingText] = useState("");
  const [extracting, setExtracting] = useState(false);

  // Chat
  const [chatInput, setChatInput] = useState("");
  const [chatSender, setChatSender] = useState("김대표");

  // Wiki + AI Q&A
  const [wikiTitle, setWikiTitle] = useState("");
  const [wikiCategory, setWikiCategory] = useState("일반");
  const [wikiContent, setWikiContent] = useState("");
  const [wikiQuestion, setWikiQuestion] = useState("");
  const [wikiAnswer, setWikiAnswer] = useState<string | null>(null);
  const [askingWiki, setAskingWiki] = useState(false);

  // OKR Weekly Report
  const [weeklyReport, setWeeklyReport] = useState<string | null>(null);
  const [generatingReport, setGeneratingReport] = useState(false);

  const loadWorkspace = async () => {
    const res = await fetch("/api/workspace");
    const data = (await res.json()) as WorkspaceState;
    setState(data);
    if (!newTaskAssignee && data.members[0]) {
      setNewTaskAssignee(data.members[0]);
    }
  };

  useEffect(() => {
    loadWorkspace();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeProject = useMemo(
    () => state?.projects.find((p) => p.id === activeProjectId) || state?.projects[0],
    [state, activeProjectId]
  );

  const projectTasks = useMemo(
    () => (state?.tasks || []).filter((t) => t.projectId === activeProjectId),
    [state, activeProjectId]
  );

  const projectMessages = useMemo(
    () => (state?.messages || []).filter((m) => m.projectId === activeProjectId),
    [state, activeProjectId]
  );

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId: activeProjectId,
        title: newTaskTitle.trim(),
        assignee: newTaskAssignee,
        dueDate: newTaskDue,
        status: "request",
      }),
    });
    setNewTaskTitle("");
    await loadWorkspace();
  };

  const handleStatusChange = async (taskId: string, status: TaskStatus) => {
    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskId, status }),
    });
    await loadWorkspace();
  };

  const handleExtractTasks = async () => {
    if (!meetingText.trim()) return;
    setExtracting(true);
    try {
      await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "extract_tasks",
          projectId: activeProjectId,
          text: meetingText,
        }),
      });
      setMeetingText("");
      await loadWorkspace();
    } finally {
      setExtracting(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId: activeProjectId,
        sender: chatSender,
        content: chatInput.trim(),
      }),
    });
    setChatInput("");
    await loadWorkspace();
  };

  const handleConvertMsgToTask = async (messageId: string) => {
    await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "convert", messageId }),
    });
    await loadWorkspace();
  };

  const handleCreateWiki = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wikiTitle.trim() || !wikiContent.trim()) return;
    await fetch("/api/wiki", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: wikiTitle.trim(),
        category: wikiCategory,
        content: wikiContent.trim(),
      }),
    });
    setWikiTitle("");
    setWikiContent("");
    await loadWorkspace();
  };

  const handleAskWiki = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wikiQuestion.trim()) return;
    setAskingWiki(true);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "ask_wiki", question: wikiQuestion }),
      });
      const data = await res.json();
      setWikiAnswer(data.answer);
    } finally {
      setAskingWiki(false);
    }
  };

  const handleGenerateReport = async () => {
    setGeneratingReport(true);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "weekly_report" }),
      });
      const data = await res.json();
      setWeeklyReport(data.report);
    } finally {
      setGeneratingReport(false);
    }
  };

  if (!state) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        워크스페이스를 불러오는 중입니다...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Sidebar */}
      <aside className="w-64 shrink-0 border-r border-slate-200 bg-white flex flex-col justify-between p-4">
        <div className="space-y-6">
          <Link href="/" className="flex items-center gap-2 font-bold text-base px-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <span>{state.workspaceName}</span>
          </Link>

          <div>
            <div className="px-2 mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              메뉴
            </div>
            <nav className="space-y-1 text-sm">
              {[
                { id: "tasks" as const, label: "업무 피드 · 칸반", icon: Columns3 },
                { id: "chat" as const, label: "팀 메신저", icon: MessageSquare },
                { id: "wiki" as const, label: "팀 위키 · AI Q&A", icon: BookOpen },
                { id: "okr" as const, label: "OKR · 주간 리포트", icon: Target },
              ].map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 font-medium transition ${
                      active
                        ? "bg-indigo-50 text-indigo-700"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div>
            <div className="px-2 mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              프로젝트
            </div>
            <div className="space-y-1">
              {state.projects.map((proj) => (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => setActiveProjectId(proj.id)}
                  className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-left transition ${
                    proj.id === activeProjectId
                      ? "bg-slate-900 text-white font-semibold"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <FolderKanban className="h-4 w-4 shrink-0" />
                  <span className="truncate">{proj.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600">
          <div className="font-semibold text-slate-800">Free 플랜 (4 / 5명)</div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            5인 이하 무료 · 최소 인원 제한 없음
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-6 lg:p-8 space-y-6 overflow-y-auto">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {activeProject?.name}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {activeProject?.description}
            </p>
          </div>
          {activeTab === "tasks" && (
            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 text-xs">
              <button
                type="button"
                onClick={() => setTaskViewMode("feed")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium ${
                  taskViewMode === "feed"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                피드
              </button>
              <button
                type="button"
                onClick={() => setTaskViewMode("kanban")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium ${
                  taskViewMode === "kanban"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600"
                }`}
              >
                <Columns3 className="h-3.5 w-3.5" />
                칸반
              </button>
            </div>
          )}
        </header>

        {/* TAB 1: TASKS */}
        {activeTab === "tasks" && (
          <div className="space-y-6">
            {/* Quick Add + AI Extract */}
            <div className="grid gap-4 lg:grid-cols-2">
              <form
                onSubmit={handleCreateTask}
                className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
              >
                <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Plus className="h-4 w-4 text-indigo-600" />새 업무 등록
                </div>
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="예: 랜딩페이지 모바일 반응형 수정"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={newTaskAssignee}
                    onChange={(e) => setNewTaskAssignee(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    {state.members.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={newTaskDue}
                    onChange={(e) => setNewTaskDue(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    className="ml-auto rounded-xl bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    등록
                  </button>
                </div>
              </form>

              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
                <div className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-indigo-600" />
                  AI 회의록 · 대화 업무 자동 추출
                </div>
                <textarea
                  rows={2}
                  value={meetingText}
                  onChange={(e) => setMeetingText(e.target.value)}
                  placeholder="회의 메모를 붙여넣으세요. 예: 박민준 개발자님은 내일까지 API 점검하고, 최유진 디자이너님은 배너 시안 공유 부탁드려요."
                  className="w-full rounded-xl border border-indigo-200 bg-white p-2.5 text-xs"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleExtractTasks}
                    disabled={extracting}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {extracting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    AI로 업무 자동 생성
                  </button>
                </div>
              </div>
            </div>

            {taskViewMode === "feed" ? (
              <div className="space-y-3">
                {projectTasks.map((task: Task) => (
                  <div
                    key={task.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                            TASK_STATUS_META[task.status].badgeCls
                          }`}
                        >
                          {TASK_STATUS_META[task.status].label}
                        </span>
                        <h3 className="font-bold text-sm text-slate-900">
                          {task.title}
                        </h3>
                      </div>
                      <div className="text-xs text-slate-500">
                        담당: <strong className="text-slate-700">{task.assignee}</strong> ·
                        마감 {task.dueDate}
                      </div>
                    </div>
                    {task.description && (
                      <p className="text-xs text-slate-600 whitespace-pre-line">
                        {task.description}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                      <span className="text-[11px] text-slate-400 mr-1">상태 변경:</span>
                      {STATUS_ORDER.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleStatusChange(task.id, st)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                            task.status === st
                              ? TASK_STATUS_META[st].badgeCls + " border"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }`}
                        >
                          {TASK_STATUS_META[st].label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-5">
                {STATUS_ORDER.map((st) => {
                  const colTasks = projectTasks.filter((t) => t.status === st);
                  return (
                    <div
                      key={st}
                      className="rounded-2xl border border-slate-200 bg-slate-100/70 p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between px-1">
                        <span className="text-xs font-bold flex items-center gap-1.5">
                          <span
                            className={`h-2 w-2 rounded-full ${TASK_STATUS_META[st].dotCls}`}
                          />
                          {TASK_STATUS_META[st].label}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {colTasks.length}
                        </span>
                      </div>
                      {colTasks.map((t) => (
                        <div
                          key={t.id}
                          className="rounded-xl border border-slate-200 bg-white p-3 space-y-2 shadow-xs"
                        >
                          <div className="text-xs font-bold text-slate-900">
                            {t.title}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {t.assignee} · {t.dueDate}
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: CHAT */}
        {activeTab === "chat" && (
          <div className="rounded-2xl border border-slate-200 bg-white flex flex-col h-[620px]">
            <div className="border-b border-slate-200 px-5 py-3 flex items-center justify-between">
              <span className="text-sm font-bold">
                # {activeProject?.name} 채널
              </span>
              <span className="text-xs text-slate-500">
                메시지 우측의 &ldquo;업무로 등록&rdquo; 버튼으로 즉시 태스크화할 수 있습니다
              </span>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {projectMessages.map((msg) => (
                <div
                  key={msg.id}
                  className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 flex items-start justify-between gap-4"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-800">
                      {msg.sender}{" "}
                      <span className="font-normal text-slate-400 ml-1">
                        {new Date(msg.createdAt).toLocaleTimeString("ko-KR", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-700">{msg.content}</p>
                  </div>
                  {msg.convertedTaskId ? (
                    <span className="shrink-0 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                      업무 등록됨
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleConvertMsgToTask(msg.id)}
                      className="shrink-0 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50"
                    >
                      + 업무로 등록
                    </button>
                  )}
                </div>
              ))}
            </div>
            <form
              onSubmit={handleSendMessage}
              className="border-t border-slate-200 p-3 flex items-center gap-2"
            >
              <select
                value={chatSender}
                onChange={(e) => setChatSender(e.target.value)}
                className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
              >
                {state.members.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="팀원에게 메시지를 보내세요..."
                className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <Send className="h-4 w-4" />
                전송
              </button>
            </form>
          </div>
        )}

        {/* TAB 3: WIKI + AI Q&A */}
        {activeTab === "wiki" && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-4">
              <form
                onSubmit={handleCreateWiki}
                className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
              >
                <div className="text-sm font-bold">새 위키 문서 작성</div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={wikiTitle}
                    onChange={(e) => setWikiTitle(e.target.value)}
                    placeholder="문서 제목 (예: 법인카드 사용 가이드)"
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    value={wikiCategory}
                    onChange={(e) => setWikiCategory(e.target.value)}
                    placeholder="카테고리"
                    className="w-28 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <textarea
                  rows={3}
                  value={wikiContent}
                  onChange={(e) => setWikiContent(e.target.value)}
                  placeholder="팀원들과 공유할 규정, 회의록, 매뉴얼 내용을 입력하세요..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
                  >
                    위키 저장
                  </button>
                </div>
              </form>

              {state.wikiPages.map((w) => (
                <div
                  key={w.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm">{w.title}</h3>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                      {w.category}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                    {w.content}
                  </p>
                </div>
              ))}
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-indigo-200 bg-white p-5 space-y-4">
                <div className="flex items-center gap-2 font-bold text-sm text-indigo-900">
                  <Sparkles className="h-4 w-4 text-indigo-600" />
                  AI 위키 Q&A 어시스턴트
                </div>
                <p className="text-xs text-slate-500">
                  저장된 팀 위키 문서를 기반으로 질문에 즉시 답변합니다.
                </p>
                <form onSubmit={handleAskWiki} className="flex gap-2">
                  <input
                    type="text"
                    value={wikiQuestion}
                    onChange={(e) => setWikiQuestion(e.target.value)}
                    placeholder="예: 연차나 재택근무 규정이 어떻게 되나요?"
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={askingWiki}
                    className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    {askingWiki ? "검색 중..." : "질문"}
                  </button>
                </form>
                {wikiAnswer && (
                  <div className="rounded-xl bg-indigo-50/60 border border-indigo-100 p-4 text-xs text-slate-800 whitespace-pre-line leading-relaxed">
                    {wikiAnswer}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: OKR & WEEKLY REPORT */}
        {activeTab === "okr" && (
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              {state.objectives.map((obj) => (
                <div
                  key={obj.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm">{obj.title}</h3>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                      {obj.quarter}
                    </span>
                  </div>
                  <div className="space-y-3">
                    {obj.keyResults.map((kr) => {
                      const linked = state.tasks.filter(
                        (t) => t.keyResultId === kr.id
                      );
                      const doneCount = linked.filter(
                        (t) => t.status === "done"
                      ).length;
                      const pct = linked.length
                        ? Math.round((doneCount / linked.length) * 100)
                        : 0;
                      return (
                        <div key={kr.id} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-700">
                              {kr.title}
                            </span>
                            <span className="font-bold text-indigo-700">
                              {pct}% ({doneCount}/{linked.length})
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full bg-indigo-600 transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm">AI 주간 업무 리포트 자동 생성</h3>
                  <p className="text-xs text-slate-500">
                    완료·진행 중인 업무 현황을 모아 주간 보고서 초안을 만듭니다.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateReport}
                  disabled={generatingReport}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  {generatingReport ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  주간 리포트 생성
                </button>
              </div>
              {weeklyReport && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-800 whitespace-pre-line leading-relaxed">
                  {weeklyReport}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
