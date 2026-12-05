import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Check,
  Columns3,
  MessageSquare,
  Sparkles,
  Target,
} from "lucide-react";

const PLANS = [
  {
    name: "Free",
    price: "0원",
    period: "/월",
    desc: "최소 인원 제한 없이 시작하는 초기 팀",
    features: [
      "최대 5명 무료 사용",
      "프로젝트 3개 · 위키 20페이지",
      "5단계 업무 피드 & 칸반 보드",
      "AI 업무 추출 · 위키 Q&A 월 50회",
    ],
    cta: "무료로 워크스페이스 열기",
    highlight: false,
  },
  {
    name: "Starter",
    price: "6,900원",
    period: "/인 · 월 (연 결제)",
    desc: "최소 5인 제한 없는 합리적인 팀 요금제",
    features: [
      "프로젝트 · 메신저 · 위키 무제한",
      "AI 코파일럿 인당 월 500회",
      "채팅 → 원클릭 업무 카드 전환",
      "팀원당 20GB 파일 저장소",
    ],
    cta: "Starter 시작하기",
    highlight: true,
  },
  {
    name: "Pro (AI & OKR)",
    price: "11,900원",
    period: "/인 · 월 (연 결제)",
    desc: "OKR 자동 진척과 AI 리포트가 필요한 조직",
    features: [
      "Starter의 모든 기능 포함",
      "업무 ↔ OKR 진척률 자동 집계",
      "AI 주간 리포트 & 위키 RAG Q&A",
      "외부 게스트 무제한 무료 초대",
    ],
    cta: "Pro 도입하기",
    highlight: false,
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2 font-bold text-lg">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <span>팀위브 TeamWeave</span>
          </Link>
          <nav className="flex items-center gap-5 text-sm font-medium">
            <a href="#features" className="text-slate-600 hover:text-slate-900">
              핵심 기능
            </a>
            <a href="#pricing" className="text-slate-600 hover:text-slate-900">
              요금제
            </a>
            <Link
              href="/app"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-700 transition"
            >
              워크스페이스 체험하기
            </Link>
          </nav>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-6 pt-20 pb-16 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700 mb-6">
          <Sparkles className="h-3.5 w-3.5" />
          메신저 · 프로젝트 · 위키 · OKR을 하나로 잇는 AI 협업툴
        </div>
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl leading-tight">
          대화가 곧 업무가 되고,
          <br />
          <span className="text-indigo-600">업무가 자동으로 OKR이 됩니다</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-base sm:text-lg text-slate-600 leading-relaxed">
          채팅, 회의록, 업무 보드, 사내 위키를 따로 쓰지 마세요. 팀위브는
          대화에서 AI가 할 일을 자동으로 추출하고, 완료된 업무를 OKR 진척률과
          주간 리포트로 자동 연결합니다.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/app"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition"
          >
            실시간 워크스페이스 바로 체험하기
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-6xl px-6 py-12">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <Columns3 className="h-6 w-6 text-indigo-600 mb-3" />
            <h3 className="font-bold">5단계 업무 피드 & 칸반</h3>
            <p className="mt-2 text-xs text-slate-600 leading-relaxed">
              요청·진행·피드백·완료·보류 상태로 팀의 모든 업무 흐름을 한눈에
              관리합니다.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <MessageSquare className="h-6 w-6 text-emerald-600 mb-3" />
            <h3 className="font-bold">채팅 → AI 업무 추출</h3>
            <p className="mt-2 text-xs text-slate-600 leading-relaxed">
              메시지 원클릭 전환은 물론 회의록을 넣으면 AI가 담당자·마감일까지
              파싱해 카드를 생성합니다.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <BookOpen className="h-6 w-6 text-amber-600 mb-3" />
            <h3 className="font-bold">팀 위키 & AI Q&A</h3>
            <p className="mt-2 text-xs text-slate-600 leading-relaxed">
              사내 규정과 매뉴얼을 위키에 쌓아두면 팀원 질문에 AI가 문서 근거로
              즉시 답합니다.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <Target className="h-6 w-6 text-rose-600 mb-3" />
            <h3 className="font-bold">OKR 자동 진척 & 리포트</h3>
            <p className="mt-2 text-xs text-slate-600 leading-relaxed">
              연결된 업무 완료율에 따라 OKR이 자동 집계되고 AI 주간 보고서를
              생성합니다.
            </p>
          </div>
        </div>
      </section>

      <section id="pricing" className="mx-auto max-w-6xl px-6 py-16">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold">5인 이하 무료부터 시작하는 요금제</h2>
          <p className="mt-2 text-sm text-slate-600">
            최소 인원 강제 없이 팀 규모에 맞춰 유연하게 구독하세요
          </p>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`rounded-2xl p-7 flex flex-col justify-between ${
                plan.highlight
                  ? "border-2 border-indigo-600 bg-white shadow-md"
                  : "border border-slate-200 bg-white shadow-xs"
              }`}
            >
              <div>
                <h3 className="text-lg font-bold">{plan.name}</h3>
                <p className="mt-1 text-xs text-slate-500">{plan.desc}</p>
                <div className="mt-5 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold">{plan.price}</span>
                  <span className="text-xs text-slate-500">{plan.period}</span>
                </div>
                <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-indigo-600 shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href="/app"
                className={`mt-8 block w-full rounded-xl py-2.5 text-center text-sm font-semibold transition ${
                  plan.highlight
                    ? "bg-indigo-600 text-white hover:bg-indigo-700"
                    : "bg-slate-100 text-slate-800 hover:bg-slate-200"
                }`}
              >
                {plan.cta}
              </Link>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
