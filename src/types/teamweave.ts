export type TaskStatus = "request" | "progress" | "feedback" | "done" | "hold";

export const TASK_STATUS_META: Record<
  TaskStatus,
  { label: string; badgeCls: string; dotCls: string }
> = {
  request: {
    label: "요청",
    badgeCls: "bg-sky-100 text-sky-800 border-sky-200",
    dotCls: "bg-sky-500",
  },
  progress: {
    label: "진행",
    badgeCls: "bg-emerald-100 text-emerald-800 border-emerald-200",
    dotCls: "bg-emerald-500",
  },
  feedback: {
    label: "피드백",
    badgeCls: "bg-amber-100 text-amber-800 border-amber-200",
    dotCls: "bg-amber-500",
  },
  done: {
    label: "완료",
    badgeCls: "bg-indigo-100 text-indigo-800 border-indigo-200",
    dotCls: "bg-indigo-600",
  },
  hold: {
    label: "보류",
    badgeCls: "bg-slate-200 text-slate-700 border-slate-300",
    dotCls: "bg-slate-500",
  },
};

export interface Project {
  id: string;
  name: string;
  description: string;
  color: string;
}

export interface TaskComment {
  id: string;
  author: string;
  content: string;
  createdAt: string;
}

export interface Task {
  id: string;
  projectId: string;
  keyResultId?: string;
  title: string;
  description: string;
  status: TaskStatus;
  assignee: string;
  dueDate: string;
  comments: TaskComment[];
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  projectId: string;
  sender: string;
  content: string;
  convertedTaskId?: string;
  createdAt: string;
}

export type WikiBlockType =
  | "heading"
  | "paragraph"
  | "todo"
  | "toggle"
  | "callout"
  | "code"
  | "divider";

export interface WikiBlock {
  id: string;
  type: WikiBlockType;
  text: string;
  checked?: boolean;
  details?: string;
}

export interface WikiPage {
  id: string;
  parentId?: string | null;
  /** Owning workspace project. null/undefined = common document. */
  projectId?: string | null;
  icon?: string;
  title: string;
  category: string;
  content: string;
  blocks?: WikiBlock[];
  isPublished?: boolean;
  publicSlug?: string;
  updatedAt: string;
}

export interface KeyResult {
  id: string;
  title: string;
}

export interface Objective {
  id: string;
  title: string;
  quarter: string;
  keyResults: KeyResult[];
}

export interface WorkspaceState {
  workspaceName: string;
  members: string[];
  projects: Project[];
  tasks: Task[];
  messages: ChatMessage[];
  wikiPages: WikiPage[];
  objectives: Objective[];
}
