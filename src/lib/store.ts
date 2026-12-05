import { promises as fs } from "fs";
import os from "os";
import path from "path";
import type {
  ChatMessage,
  Project,
  Task,
  TaskStatus,
  WikiBlock,
  WikiPage,
  WorkspaceState,
} from "@/types/teamweave";
import {
  isSupabaseConfigured,
  loadStateFromSupabase,
  saveStateToSupabase,
} from "./supabase-rest";
import {
  isTablesMode,
  tablesAddMessage,
  tablesAddProject,
  tablesRemoveProject,
  tablesAddTask,
  tablesAddTaskComment,
  tablesAddWikiPage,
  tablesConvertMessageToTask,
  tablesGetMessage,
  tablesGetPublishedWikiBySlug,
  tablesRemoveWikiPage,
  tablesReadWorkspace,
  tablesUpdateTaskStatus,
  tablesUpdateWikiPage,
  tablesWriteWorkspace,
} from "./supabase-tables";

const DATA_FILE = process.env.VERCEL
  ? path.join(os.tmpdir(), ".teamweave-data.json")
  : path.join(process.cwd(), ".teamweave-data.json");

const SEED_STATE: WorkspaceState = {
  workspaceName: "팀위브 스튜디오",
  members: ["김대표", "이서연(PM)", "박민준(개발)", "최유진(디자인)"],
  projects: [
    {
      id: "proj-1",
      name: "신규 SaaS 2.0 런칭",
      description: "2026 Q4 핵심 프로덕트 리뉴얼 및 AI 코파일럿 출시",
      color: "#4f46e5",
    },
    {
      id: "proj-2",
      name: "Q4 B2B 그로스 마케팅",
      description: "초기 100개 스타트업 고객 확보 및 웨비나 캠페인",
      color: "#059669",
    },
  ],
  tasks: [
    {
      id: "t-1",
      projectId: "proj-1",
      keyResultId: "kr-1",
      title: "AI 회의록 → 업무 자동 추출 프롬프트 고도화",
      description: "대화 맥락에서 담당자와 마감일을 JSON으로 정확히 파싱",
      status: "progress",
      assignee: "박민준(개발)",
      dueDate: "2026-12-08",
      comments: [
        {
          id: "c-1",
          author: "이서연(PM)",
          content: "한국어 직함(@이름) 인식률 테스트도 함께 부탁드려요!",
          createdAt: "2026-12-05T09:30:00+09:00",
        },
      ],
      createdAt: "2026-12-04T10:00:00+09:00",
    },
    {
      id: "t-2",
      projectId: "proj-1",
      keyResultId: "kr-1",
      title: "5단계 업무 상태 피드 & 칸반 반응형 UI 검수",
      description: "요청·진행·피드백·완료·보류 컬러 배지 대비 및 모바일 뷰 확인",
      status: "feedback",
      assignee: "최유진(디자인)",
      dueDate: "2026-12-06",
      comments: [],
      createdAt: "2026-12-04T11:20:00+09:00",
    },
    {
      id: "t-3",
      projectId: "proj-1",
      keyResultId: "kr-2",
      title: "Supabase Realtime 채널 채팅 및 읽음 처리",
      description: "메시지 전송 즉시 팀원 화면에 반영되도록 WebSocket 구독",
      status: "done",
      assignee: "박민준(개발)",
      dueDate: "2026-12-05",
      comments: [],
      createdAt: "2026-12-03T14:00:00+09:00",
    },
    {
      id: "t-4",
      projectId: "proj-1",
      keyResultId: "kr-2",
      title: "외부 게스트 초대 권한(RLS) 테스트",
      description: "게스트는 초대된 프로젝트 피드만 열람 가능하도록 검증",
      status: "request",
      assignee: "이서연(PM)",
      dueDate: "2026-12-10",
      comments: [],
      createdAt: "2026-12-05T10:15:00+09:00",
    },
    {
      id: "t-5",
      projectId: "proj-2",
      keyResultId: "kr-3",
      title: "디스콰이엇·요즘IT 런칭 스토리 작성",
      description: "플로우 대비 5인 무료 진입 전략 및 AI 업무 추출 데모 GIF 포함",
      status: "progress",
      assignee: "김대표",
      dueDate: "2026-12-09",
      comments: [],
      createdAt: "2026-12-04T16:00:00+09:00",
    },
    {
      id: "t-6",
      projectId: "proj-2",
      keyResultId: "kr-3",
      title: "초기 베타 고객 10팀 온보딩 인터뷰",
      description: "기존 협업툴 이탈 사유 및 요금제 선호도 조사",
      status: "done",
      assignee: "이서연(PM)",
      dueDate: "2026-12-05",
      comments: [],
      createdAt: "2026-12-02T09:00:00+09:00",
    },
  ],
  messages: [
    {
      id: "m-1",
      projectId: "proj-1",
      sender: "이서연(PM)",
      content: "오늘 오후 4시까지 결제 페이지 약관 동의 체크박스 문구 확정해서 올려주세요!",
      createdAt: "2026-12-05T11:00:00+09:00",
    },
    {
      id: "m-2",
      projectId: "proj-1",
      sender: "박민준(개발)",
      content: "네 확인했습니다. 토스페이먼츠 빌링키 테스트 모드 연동도 금요일까지 마무리할게요.",
      createdAt: "2026-12-05T11:04:00+09:00",
    },
    {
      id: "m-3",
      projectId: "proj-2",
      sender: "김대표",
      content: "웨비나 신청 랜딩페이지에 5인 이하 무료 배너 크게 강조해 주세요.",
      createdAt: "2026-12-05T13:20:00+09:00",
    },
  ],
  wikiPages: [
    {
      id: "w-1",
      parentId: null,
      icon: "📘",
      title: "2026년 연차 및 유연근무 규정",
      category: "사내 규정",
      isPublished: true,
      publicSlug: "teamweave-work-policy",
      content:
        "팀위브 스튜디오는 자율 출퇴근제(코어타임 11:00~16:00)를 운영합니다. 연차는 1시간 단위로 분할 사용 가능하며, 사용 1일 전까지 프로젝트 내 [휴가 신청] 업무 카드를 등록하면 자동 승인됩니다.",
      blocks: [
        {
          id: "b-1",
          type: "callout",
          text: "코어타임(11:00~16:00)을 제외한 시간은 자율 출퇴근이 가능합니다.",
        },
        {
          id: "b-2",
          type: "heading",
          text: "연차 및 반차 신청 방법",
        },
        {
          id: "b-3",
          type: "todo",
          text: "사용 1일 전까지 [휴가 신청] 업무 카드 등록",
          checked: true,
        },
        {
          id: "b-4",
          type: "todo",
          text: "팀 메신저 채널에 부재 일정 공유",
          checked: false,
        },
      ],
      updatedAt: "2026-12-01T10:00:00+09:00",
    },
    {
      id: "w-1-1",
      parentId: "w-1",
      icon: "🏡",
      title: "재택근무 신청 가이드",
      category: "사내 규정",
      content:
        "재택근무는 주 2회(화/목 권장) 자유롭게 선택할 수 있습니다. 오전 10시 전까지 채널에 '오늘 재택근무합니다'를 남겨주세요.",
      blocks: [
        {
          id: "b-11",
          type: "paragraph",
          text: "재택근무는 주 2회(화/목 권장) 자유롭게 선택할 수 있습니다.",
        },
        {
          id: "b-12",
          type: "toggle",
          text: "재택근무 시 필수 체크사항",
          details: "오전 10시 전까지 팀 메신저 채널에 출근 인사 및 당일 목표 공유",
        },
      ],
      updatedAt: "2026-12-02T09:00:00+09:00",
    },
    {
      id: "w-2",
      parentId: null,
      icon: "🚀",
      title: "신규 SaaS 2.0 배포 및 QA 체크리스트",
      category: "개발/운영",
      content:
        "프로덕션 배포 전 반드시 (1) TypeScript 타입 체크(tsc --noEmit), (2) Next.js 프로덕션 빌드, (3) 모바일 뷰포트 반응형 확인, (4) Supabase RLS 권한 테스트를 완료해야 합니다.",
      blocks: [
        {
          id: "b-21",
          type: "heading",
          text: "배포 전 필수 검증",
        },
        {
          id: "b-22",
          type: "code",
          text: "npx tsc --noEmit && npm run build",
        },
        {
          id: "b-23",
          type: "todo",
          text: "모바일 뷰포트 반응형 및 RLS 권한 확인",
          checked: false,
        },
      ],
      updatedAt: "2026-12-04T18:00:00+09:00",
    },
  ],
  objectives: [
    {
      id: "obj-1",
      title: "팀위브 2.0 성공적 정식 런칭",
      quarter: "2026 Q4",
      keyResults: [
        { id: "kr-1", title: "AI 업무 추출·위키 Q&A 핵심 기능 100% 완성" },
        { id: "kr-2", title: "실시간 협업 및 게스트 권한 보안 검증 완료" },
      ],
    },
    {
      id: "obj-2",
      title: "초기 유료 전환 및 B2B 고객 기반 확보",
      quarter: "2026 Q4",
      keyResults: [
        { id: "kr-3", title: "베타 테스트 10팀 온보딩 및 런칭 콘텐츠 발행" },
      ],
    },
  ],
};

export async function readWorkspace(): Promise<WorkspaceState> {
  if (isTablesMode()) {
    return tablesReadWorkspace(SEED_STATE);
  }
  if (isSupabaseConfigured()) {
    // Throws on HTTP/network errors: never fall through to seed data
    // after a transient Supabase failure.
    const remote = await loadStateFromSupabase();
    if (remote) return remote;
    await saveStateToSupabase(SEED_STATE);
    return SEED_STATE;
  }
  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    return JSON.parse(raw) as WorkspaceState;
  } catch {
    await fs.writeFile(DATA_FILE, JSON.stringify(SEED_STATE, null, 2), "utf-8");
    return SEED_STATE;
  }
}

export async function writeWorkspace(state: WorkspaceState): Promise<void> {
  if (isTablesMode()) {
    await tablesWriteWorkspace(state);
    return;
  }
  if (isSupabaseConfigured()) {
    await saveStateToSupabase(state);
    return;
  }
  await fs.writeFile(DATA_FILE, JSON.stringify(state, null, 2), "utf-8");
}

export async function addTask(input: {
  projectId: string;
  title: string;
  description?: string;
  status?: TaskStatus;
  assignee?: string;
  dueDate?: string;
  keyResultId?: string;
}): Promise<Task> {
  const state = await readWorkspace();
  const task: Task = {
    id: "t-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    projectId: input.projectId,
    keyResultId: input.keyResultId,
    title: input.title,
    description: input.description || "",
    status: input.status || "request",
    assignee: input.assignee || state.members[0] || "미지정",
    dueDate: input.dueDate || "2026-12-12",
    comments: [],
    createdAt: new Date().toISOString(),
  };
  if (isTablesMode()) {
    return tablesAddTask(task);
  }
  state.tasks.unshift(task);
  await writeWorkspace(state);
  return task;
}

export async function updateTaskStatus(
  taskId: string,
  status: TaskStatus
): Promise<Task | null> {
  if (isTablesMode()) {
    return tablesUpdateTaskStatus(taskId, status);
  }
  const state = await readWorkspace();
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return null;
  task.status = status;
  await writeWorkspace(state);
  return task;
}

export async function addTaskComment(
  taskId: string,
  author: string,
  content: string
): Promise<Task | null> {
  if (isTablesMode()) {
    return tablesAddTaskComment(taskId, {
      id: "c-" + Date.now().toString(36),
      author,
      content,
      createdAt: new Date().toISOString(),
    });
  }
  const state = await readWorkspace();
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return null;
  task.comments.push({
    id: "c-" + Date.now().toString(36),
    author,
    content,
    createdAt: new Date().toISOString(),
  });
  await writeWorkspace(state);
  return task;
}

export async function addMessage(input: {
  projectId: string;
  sender: string;
  content: string;
}): Promise<ChatMessage> {
  const state = await readWorkspace();
  const msg: ChatMessage = {
    id: "m-" + Date.now().toString(36),
    projectId: input.projectId,
    sender: input.sender,
    content: input.content,
    createdAt: new Date().toISOString(),
  };
  if (isTablesMode()) {
    return tablesAddMessage(msg);
  }
  state.messages.push(msg);
  await writeWorkspace(state);
  return msg;
}

export async function convertMessageToTask(
  messageId: string
): Promise<{ message: ChatMessage; task: Task } | null> {
  if (isTablesMode()) {
    const msg = await tablesGetMessage(messageId);
    if (!msg) return null;
    const members = (await tablesReadWorkspace(SEED_STATE)).members;
    const task: Task = {
      id: "t-" + Date.now().toString(36),
      projectId: msg.projectId,
      title: msg.content.slice(0, 60) + (msg.content.length > 60 ? "..." : ""),
      description: `메신저(${msg.sender})에서 전환된 업무:\n"${msg.content}"`,
      status: "request",
      assignee: members[1] || msg.sender,
      dueDate: "2026-12-12",
      comments: [],
      createdAt: new Date().toISOString(),
    };
    await tablesConvertMessageToTask(msg, task);
    return { message: { ...msg, convertedTaskId: task.id }, task };
  }
  const state = await readWorkspace();
  const msg = state.messages.find((m) => m.id === messageId);
  if (!msg) return null;

  const task: Task = {
    id: "t-" + Date.now().toString(36),
    projectId: msg.projectId,
    title: msg.content.slice(0, 60) + (msg.content.length > 60 ? "..." : ""),
    description: `메신저(${msg.sender})에서 전환된 업무:\n"${msg.content}"`,
    status: "request",
    assignee: state.members[1] || msg.sender,
    dueDate: "2026-12-12",
    comments: [],
    createdAt: new Date().toISOString(),
  };
  msg.convertedTaskId = task.id;
  state.tasks.unshift(task);
  await writeWorkspace(state);
  return { message: msg, task };
}

function blocksToPlainText(blocks: WikiBlock[]): string {
  return blocks
    .map((b) => [b.text, b.details].filter(Boolean).join(" "))
    .filter(Boolean)
    .join("\n");
}

export async function addWikiPage(input: {
  parentId?: string | null;
  projectId?: string | null;
  icon?: string;
  title: string;
  category: string;
  content?: string;
  blocks?: WikiBlock[];
}): Promise<WikiPage> {
  const state = await readWorkspace();
  const blocks: WikiBlock[] =
    input.blocks && input.blocks.length > 0
      ? input.blocks
      : [
          {
            id: "b-" + Date.now().toString(36),
            type: "paragraph",
            text: input.content || "",
          },
        ];

  const page: WikiPage = {
    id: "w-" + Date.now().toString(36),
    parentId: input.parentId ?? null,
    projectId: input.projectId ?? null,
    icon: input.icon || "📄",
    title: input.title,
    category: input.category || "일반",
    content: input.content || blocksToPlainText(blocks),
    blocks,
    updatedAt: new Date().toISOString(),
  };
  if (isTablesMode()) {
    return tablesAddWikiPage(page);
  }
  state.wikiPages.push(page);
  await writeWorkspace(state);
  return page;
}

export async function updateWikiPage(input: {
  id: string;
  projectId?: string | null;
  title?: string;
  icon?: string;
  category?: string;
  blocks?: WikiBlock[];
  isPublished?: boolean;
}): Promise<WikiPage | null> {
  const state = await readWorkspace();
  const page = state.wikiPages.find((w) => w.id === input.id);
  if (!page) return null;
  if (input.projectId !== undefined) page.projectId = input.projectId;
  if (input.title !== undefined) page.title = input.title;
  if (input.icon !== undefined) page.icon = input.icon;
  if (input.category !== undefined) page.category = input.category;
  if (input.blocks !== undefined) {
    page.blocks = input.blocks;
    page.content = blocksToPlainText(input.blocks);
  }
  if (input.isPublished !== undefined) {
    page.isPublished = input.isPublished;
    if (input.isPublished && !page.publicSlug) {
      page.publicSlug = "p-" + page.id + "-" + Date.now().toString(36).slice(-4);
    }
  }
  page.updatedAt = new Date().toISOString();
  if (isTablesMode()) {
    return tablesUpdateWikiPage(page);
  }
  await writeWorkspace(state);
  return page;
}

export async function removeWikiPage(id: string): Promise<boolean> {
  if (isTablesMode()) {
    return tablesRemoveWikiPage(id);
  }
  const state = await readWorkspace();
  if (!state.wikiPages.some((w) => w.id === id)) return false;
  const toDelete = new Set<string>([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const w of state.wikiPages) {
      if (w.parentId && toDelete.has(w.parentId) && !toDelete.has(w.id)) {
        toDelete.add(w.id);
        grew = true;
      }
    }
  }
  state.wikiPages = state.wikiPages.filter((w) => !toDelete.has(w.id));
  await writeWorkspace(state);
  return true;
}

export async function addProject(input: {
  name: string;
  description?: string;
  color?: string;
}): Promise<Project> {
  const project: Project = {
    id:
      "proj-" +
      Date.now().toString(36) +
      Math.random().toString(36).slice(2, 5),
    name: input.name,
    description: input.description || "",
    color: input.color || "#4f46e5",
  };
  if (isTablesMode()) {
    return tablesAddProject(project);
  }
  const state = await readWorkspace();
  state.projects.push(project);
  await writeWorkspace(state);
  return project;
}

export async function removeProject(id: string): Promise<boolean> {
  if (isTablesMode()) {
    return tablesRemoveProject(id);
  }
  const state = await readWorkspace();
  if (!state.projects.some((p) => p.id === id)) return false;
  state.projects = state.projects.filter((p) => p.id !== id);
  state.tasks = state.tasks.filter((t) => t.projectId !== id);
  state.messages = state.messages.filter((m) => m.projectId !== id);
  await writeWorkspace(state);
  return true;
}

export async function getPublishedWikiBySlug(
  slug: string
): Promise<WikiPage | null> {
  if (isTablesMode()) {
    return tablesGetPublishedWikiBySlug(slug);
  }
  const state = await readWorkspace();
  return (
    state.wikiPages.find((w) => w.isPublished && w.publicSlug === slug) ?? null
  );
}
