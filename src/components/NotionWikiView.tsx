"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Code2,
  ExternalLink,
  FilePlus2,
  FolderPlus,
  Globe,
  Heading2,
  Info,
  Link2,
  ListCollapse,
  Minus,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Type,
} from "lucide-react";
import Link from "next/link";
import type {
  Project,
  WikiBlock,
  WikiBlockType,
  WikiPage,
} from "@/types/teamweave";

interface NotionWikiViewProps {
  wikiPages: WikiPage[];
  onReload: () => Promise<void>;
  projects: Project[];
  activeProjectId: string;
}

const TEMPLATES: {
  label: string;
  icon: string;
  category: string;
  title: string;
  blocks: Omit<WikiBlock, "id">[];
}[] = [
  {
    label: "주간 회의록",
    icon: "📋",
    category: "회의록",
    title: "주간 스프린트 회의록",
    blocks: [
      {
        type: "callout",
        text: "일시: 2026-12-05 · 참석자: 김대표, 이서연(PM), 박민준(개발), 최유진(디자인)",
      },
      { type: "heading", text: "핵심 안건 및 결정사항" },
      { type: "paragraph", text: "1. 노션형 블록 에디터 MVP 범위 확정" },
      { type: "heading", text: "액션 아이템" },
      { type: "todo", text: "블록 에디터 QA 및 배포", checked: false },
    ],
  },
  {
    label: "PRD 기획서",
    icon: "📐",
    category: "기획",
    title: "신규 기능 PRD (요구사항 정의서)",
    blocks: [
      { type: "heading", text: "1. 배경 및 목표" },
      { type: "paragraph", text: "이 기능을 통해 해결하려는 핵심 고객 페인 포인트를 작성하세요." },
      { type: "heading", text: "2. 핵심 요구사항" },
      { type: "todo", text: "사용자 시나리오 및 와이어프레임 확정", checked: false },
      {
        type: "toggle",
        text: "예외 케이스 및 기술 고려사항",
        details: "모바일 뷰포트 대응 및 권한(RLS) 검증 포함",
      },
    ],
  },
  {
    label: "온보딩 가이드",
    icon: "👋",
    category: "온보딩",
    title: "신규 팀원 첫 주 온보딩 체크리스트",
    blocks: [
      { type: "callout", text: "팀위브 스튜디오에 오신 것을 환영합니다!" },
      { type: "todo", text: "팀 메신저 채널 입장 및 자기소개 남기기", checked: false },
      { type: "todo", text: "연차 및 유연근무 규정 위키 정독하기", checked: false },
      { type: "todo", text: "개발/디자인 환경 세팅 완료하기", checked: false },
    ],
  },
];

const SLASH_OPTIONS: {
  type: WikiBlockType;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { type: "heading", label: "제목 (H2)", desc: "섹션 구분용 큰 제목", icon: Heading2 },
  { type: "paragraph", label: "본문 텍스트", desc: "일반 문단 블록", icon: Type },
  { type: "todo", label: "할 일 체크리스트", desc: "완료 체크 가능한 항목", icon: CheckSquare },
  { type: "toggle", label: "토글 접기/펼치기", desc: "세부 내용을 접어두는 블록", icon: ListCollapse },
  { type: "callout", label: "콜아웃 강조 박스", desc: "핵심 공지·참고사항 강조", icon: Info },
  { type: "code", label: "코드 블록", desc: "명령어·코드 스니펫", icon: Code2 },
  { type: "divider", label: "구분선", desc: "수평선으로 영역 분리", icon: Minus },
];

export function NotionWikiView({
  wikiPages,
  onReload,
  projects,
  activeProjectId,
}: NotionWikiViewProps) {
  const activeProject = projects.find((p) => p.id === activeProjectId);

  // Pages are scoped by their root page's project: a page is visible when
  // its root belongs to the active project or is a common document.
  const visiblePages = useMemo(() => {
    const byId = new Map(wikiPages.map((w) => [w.id, w]));
    const rootOf = (w: WikiPage): WikiPage => {
      let cur = w;
      const seen = new Set<string>();
      while (cur.parentId && byId.has(cur.parentId) && !seen.has(cur.id)) {
        seen.add(cur.id);
        cur = byId.get(cur.parentId)!;
      }
      return cur;
    };
    return wikiPages.filter((w) => {
      const pid = rootOf(w).projectId ?? null;
      return pid === null || pid === activeProjectId;
    });
  }, [wikiPages, activeProjectId]);
  const [selectedId, setSelectedId] = useState<string>(wikiPages[0]?.id || "");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [openToggles, setOpenToggles] = useState<Record<string, boolean>>({});

  // Editable state for selected page
  const selectedPage = useMemo(
    () =>
      wikiPages.find((w) => w.id === selectedId) ||
      visiblePages[0] ||
      wikiPages[0],
    [wikiPages, visiblePages, selectedId]
  );

  const [editTitle, setEditTitle] = useState("");
  const [editIcon, setEditIcon] = useState("📄");
  const [editBlocks, setEditBlocks] = useState<WikiBlock[]>([]);
  const [slashBlockId, setSlashBlockId] = useState<string | null>(null);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [createForm, setCreateForm] = useState<{
    parentId: string | null;
    kind: "page" | "project";
    title: string;
    projectId: string;
  } | null>(null);
  const [templateAsSub, setTemplateAsSub] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // AI Q&A
  const [wikiQuestion, setWikiQuestion] = useState("");
  const [wikiAnswer, setWikiAnswer] = useState<string | null>(null);
  const [askingWiki, setAskingWiki] = useState(false);

  useEffect(() => {
    if (!selectedPage) return;
    setEditTitle(selectedPage.title);
    setEditIcon(selectedPage.icon || "📄");
    setEditBlocks(
      selectedPage.blocks && selectedPage.blocks.length > 0
        ? selectedPage.blocks
        : [
            {
              id: "b-init-" + selectedPage.id,
              type: "paragraph",
              text: selectedPage.content || "",
            },
          ]
    );
    setSlashBlockId(null);
    setConfirmDelete(false);
  }, [selectedPage]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !(prev[id] ?? true) }));
  };

  const openCreateForm = (
    parentId: string | null,
    kind: "page" | "project" = "page"
  ) => {
    const parent = parentId
      ? wikiPages.find((w) => w.id === parentId)
      : undefined;
    setCreateForm({
      parentId,
      kind,
      title: "",
      projectId: parent ? (parent.projectId ?? "") : activeProjectId,
    });
  };

  const submitCreateForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm) return;
    const isProject = createForm.kind === "project";
    const title =
      createForm.title.trim() ||
      (isProject
        ? "새 프로젝트"
        : createForm.parentId
          ? "새 하위 페이지"
          : "제목 없는 페이지");
    const res = await fetch("/api/wiki", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        parentId: createForm.parentId,
        projectId: createForm.projectId || null,
        icon: isProject ? "🗂️" : createForm.parentId ? "📝" : "📄",
        title,
        category: isProject ? "프로젝트" : "문서",
        blocks: [
          {
            id: "b-" + Date.now().toString(36),
            type: "paragraph",
            text: isProject
              ? "이 프로젝트의 목표와 범위를 적고, 아래에 하위 페이지를 추가해 보세요."
              : "여기에 내용을 입력하거나 '/'를 눌러 블록을 추가하세요.",
          },
        ],
      }),
    });
    const data = await res.json();
    if (createForm.parentId) {
      setExpandedIds((prev) => ({ ...prev, [createForm.parentId!]: true }));
    }
    setCreateForm(null);
    await onReload();
    if (data.page?.id) setSelectedId(data.page.id);
  };

  const handleChangePageProject = async (value: string) => {
    if (!selectedPage) return;
    await fetch("/api/wiki", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: selectedPage.id,
        projectId: value || null,
      }),
    });
    await onReload();
  };

  const handleDeletePage = async () => {
    if (!selectedPage) return;
    await fetch(`/api/wiki?id=${encodeURIComponent(selectedPage.id)}`, {
      method: "DELETE",
    });
    setSelectedId("");
    setConfirmDelete(false);
    await onReload();
  };

  const handleCreateFromTemplate = async (tpl: (typeof TEMPLATES)[number]) => {
    const blocks: WikiBlock[] = tpl.blocks.map((b, i) => ({
      ...b,
      id: "bt-" + Date.now().toString(36) + "-" + i,
    }));
    const parentId =
      templateAsSub && selectedPage ? selectedPage.id : null;
    const tplProjectId =
      parentId && selectedPage
        ? (selectedPage.projectId ?? null)
        : activeProjectId;
    const res = await fetch("/api/wiki", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        parentId,
        projectId: tplProjectId,
        icon: tpl.icon,
        title: tpl.title,
        category: tpl.category,
        blocks,
      }),
    });
    const data = await res.json();
    if (parentId) {
      setExpandedIds((prev) => ({ ...prev, [parentId]: true }));
    }
    await onReload();
    if (data.page?.id) setSelectedId(data.page.id);
  };

  const handleSavePage = async () => {
    if (!selectedPage) return;
    setSaving(true);
    try {
      await fetch("/api/wiki", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedPage.id,
          title: editTitle,
          icon: editIcon,
          blocks: editBlocks,
        }),
      });
      await onReload();
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async () => {
    if (!selectedPage) return;
    await fetch("/api/wiki", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: selectedPage.id,
        isPublished: !selectedPage.isPublished,
      }),
    });
    await onReload();
  };

  const backlinks = useMemo(() => {
    if (!selectedPage) return [];
    const titleLower = selectedPage.title.trim().toLowerCase();
    if (!titleLower) return [];
    return wikiPages.filter(
      (w) =>
        w.id !== selectedPage.id &&
        (w.content.toLowerCase().includes(titleLower) ||
          w.content.toLowerCase().includes(`[[${titleLower}]]`))
    );
  }, [wikiPages, selectedPage]);

  const addBlock = (type: WikiBlockType) => {
    const newBlock: WikiBlock = {
      id: "b-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4),
      type,
      text: type === "divider" ? "" : "",
      ...(type === "todo" ? { checked: false } : {}),
      ...(type === "toggle" ? { details: "" } : {}),
    };
    setEditBlocks((prev) => [...prev, newBlock]);
    setShowAddMenu(false);
  };

  const updateBlock = (id: string, patch: Partial<WikiBlock>) => {
    setEditBlocks((prev) =>
      prev.map((b) => (b.id === id ? { ...b, ...patch } : b))
    );
  };

  const convertBlockType = (id: string, type: WikiBlockType) => {
    setEditBlocks((prev) =>
      prev.map((b) =>
        b.id === id
          ? {
              ...b,
              type,
              text: b.text.startsWith("/") ? b.text.slice(1) : b.text,
              ...(type === "todo" ? { checked: false } : {}),
              ...(type === "toggle" ? { details: b.details || "" } : {}),
            }
          : b
      )
    );
    setSlashBlockId(null);
  };

  const removeBlock = (id: string) => {
    setEditBlocks((prev) => (prev.length > 1 ? prev.filter((b) => b.id !== id) : prev));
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

  const renderTree = (parentId: string | null = null, depth = 0) => {
    const children = visiblePages.filter((w) => (w.parentId ?? null) === parentId);
    return children.map((node) => {
      const hasChildren = visiblePages.some((w) => (w.parentId ?? null) === node.id);
      const isExpanded = expandedIds[node.id] ?? true;
      const isSelected = selectedPage?.id === node.id;
      return (
        <div key={node.id}>
          <div
            className={`group flex items-center justify-between rounded-lg px-2 py-1.5 text-xs cursor-pointer transition ${
              isSelected
                ? "bg-indigo-50 text-indigo-700 font-semibold"
                : "text-slate-700 hover:bg-slate-100"
            }`}
            style={{ paddingLeft: `${depth * 14 + 8}px` }}
            onClick={() => setSelectedId(node.id)}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              {hasChildren ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleExpand(node.id);
                  }}
                  className="text-slate-400 hover:text-slate-700"
                >
                  {isExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </button>
              ) : (
                <span className="w-3.5 shrink-0" />
              )}
              <span className="shrink-0">{node.icon || "📄"}</span>
              <span className="truncate">{node.title}</span>
              {node.category === "프로젝트" && (
                <span className="shrink-0 rounded-full bg-indigo-100 px-1.5 py-px text-[9px] font-bold text-indigo-700">
                  프로젝트
                </span>
              )}
            </div>
            <button
              type="button"
              title="하위 페이지 추가"
              onClick={(e) => {
                e.stopPropagation();
                openCreateForm(node.id);
              }}
              className="shrink-0 text-slate-300 hover:text-indigo-600 p-0.5"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          {hasChildren && isExpanded && renderTree(node.id, depth + 1)}
        </div>
      );
    });
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* Left: Hierarchical Tree + One-Click Templates */}
      <div className="lg:col-span-3 space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="space-y-2">
            <span className="text-xs font-bold text-slate-700">위키 페이지 트리</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => openCreateForm(null, "project")}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-indigo-600 px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-700"
              >
                <FolderPlus className="h-3 w-3" />새 프로젝트
              </button>
              <button
                type="button"
                onClick={() => openCreateForm(null)}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-slate-100 px-2 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
              >
                <FilePlus2 className="h-3 w-3" />새 페이지
              </button>
            </div>
          </div>
          {createForm && (
            <form
              onSubmit={submitCreateForm}
              className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-2.5 space-y-2"
            >
              <div className="text-[11px] font-bold text-indigo-900">
                {createForm.kind === "project"
                  ? "새 프로젝트 만들기"
                  : createForm.parentId
                    ? "하위 페이지 만들기"
                    : "새 페이지 만들기"}
              </div>
              <input
                autoFocus
                type="text"
                value={createForm.title}
                onChange={(e) =>
                  setCreateForm({ ...createForm, title: e.target.value })
                }
                placeholder={
                  createForm.kind === "project"
                    ? "프로젝트 이름 (예: 2027 리브랜딩)"
                    : "페이지 제목"
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <select
                value={createForm.projectId}
                onChange={(e) =>
                  setCreateForm({ ...createForm, projectId: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} 프로젝트 문서
                  </option>
                ))}
                <option value="">공통 문서 (모든 프로젝트)</option>
              </select>
              <div className="flex items-center gap-1.5">
                <button
                  type="submit"
                  className="flex-1 rounded-lg bg-indigo-600 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-700"
                >
                  추가
                </button>
                <button
                  type="button"
                  onClick={() => setCreateForm(null)}
                  className="flex-1 rounded-lg bg-white border border-slate-200 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                >
                  취소
                </button>
              </div>
            </form>
          )}
          <p className="text-[11px] text-slate-400">
            {activeProject
              ? `'${activeProject.name}' 문서와 공통 문서가 표시됩니다`
              : "공통 문서가 표시됩니다"}
          </p>
          {visiblePages.length === 0 ? (
            <p className="px-1 py-2 text-[11px] leading-relaxed text-slate-400">
              이 프로젝트에 연결된 문서가 아직 없습니다. 새 페이지나 새
              프로젝트를 만들어 보세요.
            </p>
          ) : (
            <div className="space-y-0.5">{renderTree(null, 0)}</div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold text-slate-700">원클릭 템플릿</div>
            <label className="flex items-center gap-1 text-[11px] text-slate-500 cursor-pointer">
              <input
                type="checkbox"
                checked={templateAsSub}
                onChange={(e) => setTemplateAsSub(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
              />
              현재 페이지 아래에 추가
            </label>
          </div>
          <div className="space-y-1.5">
            {TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => handleCreateFromTemplate(tpl)}
                className="w-full flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40 transition"
              >
                <span>{tpl.icon}</span>
                <span>{tpl.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Center: Notion-style Block (/) Editor */}
      <div className="lg:col-span-6">
        {selectedPage ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 shadow-xs">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <input
                  type="text"
                  value={editIcon}
                  onChange={(e) => setEditIcon(e.target.value)}
                  className="w-9 text-center text-xl rounded-lg border border-transparent hover:border-slate-200 focus:border-indigo-300 focus:outline-none"
                />
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="flex-1 text-lg font-extrabold text-slate-900 focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <select
                  value={selectedPage.projectId ?? ""}
                  onChange={(e) => handleChangePageProject(e.target.value)}
                  title="소속 프로젝트"
                  className="rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-600"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                  <option value="">공통 문서</option>
                </select>
                <button
                  type="button"
                  onClick={() => openCreateForm(selectedPage.id)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  하위 페이지
                </button>
                {confirmDelete ? (
                  <>
                    <button
                      type="button"
                      onClick={handleDeletePage}
                      className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      정말 삭제 (하위 페이지 포함)
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      취소
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    삭제
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleTogglePublish}
                  className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    selectedPage.isPublished
                      ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" />
                  {selectedPage.isPublished ? "게시됨" : "웹에 게시"}
                </button>
                {selectedPage.isPublished && selectedPage.publicSlug && (
                  <Link
                    href={`/p/${selectedPage.publicSlug}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    보기
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleSavePage}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savedNotice ? "저장됨!" : saving ? "저장 중..." : "저장"}
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {editBlocks.map((block) => (
                <div key={block.id} className="group relative flex items-start gap-2">
                  <div className="flex-1 min-w-0">
                    {block.type === "heading" && (
                      <input
                        type="text"
                        value={block.text}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateBlock(block.id, { text: val });
                          setSlashBlockId(val === "/" ? block.id : null);
                        }}
                        placeholder="제목 입력 (또는 '/'로 블록 변환)"
                        className="w-full text-base font-bold text-slate-900 focus:outline-none py-1"
                      />
                    )}

                    {block.type === "paragraph" && (
                      <textarea
                        rows={2}
                        value={block.text}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateBlock(block.id, { text: val });
                          setSlashBlockId(val === "/" ? block.id : null);
                        }}
                        placeholder="내용 입력 ('/'를 입력하면 블록 메뉴가 열립니다)"
                        className="w-full resize-none text-sm text-slate-700 leading-relaxed focus:outline-none py-1"
                      />
                    )}

                    {block.type === "todo" && (
                      <div className="flex items-center gap-2 py-1">
                        <input
                          type="checkbox"
                          checked={!!block.checked}
                          onChange={(e) =>
                            updateBlock(block.id, { checked: e.target.checked })
                          }
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                        />
                        <input
                          type="text"
                          value={block.text}
                          onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                          placeholder="할 일 내용..."
                          className={`flex-1 text-sm focus:outline-none ${
                            block.checked
                              ? "line-through text-slate-400"
                              : "text-slate-800"
                          }`}
                        />
                      </div>
                    )}

                    {block.type === "toggle" && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenToggles((p) => ({
                                ...p,
                                [block.id]: !(p[block.id] ?? true),
                              }))
                            }
                            className="text-slate-500"
                          >
                            {(openToggles[block.id] ?? true) ? (
                              <ChevronDown className="h-4 w-4" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                          </button>
                          <input
                            type="text"
                            value={block.text}
                            onChange={(e) =>
                              updateBlock(block.id, { text: e.target.value })
                            }
                            placeholder="토글 제목..."
                            className="flex-1 bg-transparent text-sm font-semibold text-slate-800 focus:outline-none"
                          />
                        </div>
                        {(openToggles[block.id] ?? true) && (
                          <textarea
                            rows={2}
                            value={block.details || ""}
                            onChange={(e) =>
                              updateBlock(block.id, { details: e.target.value })
                            }
                            placeholder="토글 안의 세부 내용을 입력하세요..."
                            className="w-full resize-none bg-transparent pl-5 text-xs text-slate-600 focus:outline-none"
                          />
                        )}
                      </div>
                    )}

                    {block.type === "callout" && (
                      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                        <span className="text-base">💡</span>
                        <textarea
                          rows={2}
                          value={block.text}
                          onChange={(e) =>
                            updateBlock(block.id, { text: e.target.value })
                          }
                          placeholder="강조할 핵심 안내 문구..."
                          className="flex-1 resize-none bg-transparent text-xs font-medium text-amber-950 focus:outline-none"
                        />
                      </div>
                    )}

                    {block.type === "code" && (
                      <div className="rounded-xl bg-slate-900 p-3">
                        <textarea
                          rows={2}
                          value={block.text}
                          onChange={(e) =>
                            updateBlock(block.id, { text: e.target.value })
                          }
                          placeholder="// 코드 또는 터미널 명령어"
                          className="w-full resize-none bg-transparent font-mono text-xs text-emerald-300 focus:outline-none"
                        />
                      </div>
                    )}

                    {block.type === "divider" && (
                      <hr className="my-2 border-slate-200" />
                    )}

                    {/* Inline Slash Menu */}
                    {slashBlockId === block.id && (
                      <div className="mt-1 rounded-xl border border-slate-200 bg-white p-2 shadow-lg z-20 space-y-1">
                        <div className="px-2 py-1 text-[10px] font-bold uppercase text-slate-400">
                          블록 타입 선택 (/)
                        </div>
                        {SLASH_OPTIONS.map((opt) => {
                          const Icon = opt.icon;
                          return (
                            <button
                              key={opt.type}
                              type="button"
                              onClick={() => convertBlockType(block.id, opt.type)}
                              className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-indigo-50"
                            >
                              <Icon className="h-4 w-4 text-indigo-600 shrink-0" />
                              <div>
                                <div className="font-semibold text-slate-800">
                                  {opt.label}
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  {opt.desc}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => removeBlock(block.id)}
                    className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-rose-500 p-1"
                    title="블록 삭제"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* + 블록 추가 (/) */}
            <div className="relative pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAddMenu((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-indigo-400 hover:text-indigo-600"
              >
                <Plus className="h-3.5 w-3.5" />
                블록 추가 (/)
              </button>

              {showAddMenu && (
                <div className="mt-2 grid gap-1.5 sm:grid-cols-2 rounded-xl border border-slate-200 bg-white p-2.5 shadow-md">
                  {SLASH_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.type}
                        type="button"
                        onClick={() => addBlock(opt.type)}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-indigo-50"
                      >
                        <Icon className="h-4 w-4 text-indigo-600 shrink-0" />
                        <span className="font-medium text-slate-800">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Backlinks */}
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400">
                <Link2 className="h-3.5 w-3.5" />
                <span>백링크 (이 문서를 참조하는 페이지 {backlinks.length}개)</span>
              </div>
              {backlinks.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {backlinks.map((bl) => (
                    <button
                      key={bl.id}
                      type="button"
                      onClick={() => setSelectedId(bl.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                    >
                      <span>{bl.icon || "📄"}</span>
                      <span>{bl.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>

      {/* Right: AI Wiki Q&A */}
      <div className="lg:col-span-3">
        <div className="rounded-2xl border border-indigo-200 bg-white p-5 space-y-4">
          <div className="flex items-center gap-2 font-bold text-sm text-indigo-900">
            <Sparkles className="h-4 w-4 text-indigo-600" />
            AI 위키 Q&A
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            계층형 위키 페이지와 모든 블록 내용을 검색해 즉시 답변합니다.
          </p>
          <form onSubmit={handleAskWiki} className="space-y-2">
            <input
              type="text"
              value={wikiQuestion}
              onChange={(e) => setWikiQuestion(e.target.value)}
              placeholder="예: 재택근무 규정이 어떻게 되나요?"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={askingWiki}
              className="w-full rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              {askingWiki ? "검색 중..." : "AI에게 질문하기"}
            </button>
          </form>
          {wikiAnswer && (
            <div className="rounded-xl bg-indigo-50/60 border border-indigo-100 p-3.5 text-xs text-slate-800 whitespace-pre-line leading-relaxed">
              {wikiAnswer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
