import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckSquare, Globe, Sparkles, Square } from "lucide-react";
import { getPublishedWikiBySlug } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function PublicWikiPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = await getPublishedWikiBySlug(slug);

  if (!page) {
    notFound();
  }

  const blocks =
    page.blocks && page.blocks.length > 0
      ? page.blocks
      : [{ id: "plain", type: "paragraph" as const, text: page.content }];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-3.5 text-xs">
          <div className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
            <Globe className="h-3.5 w-3.5" />
            공개된 팀위브 문서
          </div>
          <Link
            href="/app"
            className="font-medium text-indigo-600 hover:underline"
          >
            팀위브 워크스페이스로 이동 →
          </Link>
        </div>
      </header>

      <article className="mx-auto max-w-3xl px-6 py-12 space-y-6">
        <div className="space-y-2 border-b border-slate-200 pb-6">
          <div className="text-4xl">{page.icon || "📄"}</div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            {page.title}
          </h1>
          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span className="rounded-full bg-slate-200/70 px-2.5 py-0.5 font-medium text-slate-700">
              {page.category}
            </span>
            <span>
              최종 수정: {new Date(page.updatedAt).toLocaleDateString("ko-KR")}
            </span>
          </div>
        </div>

        <div className="space-y-4">
          {blocks.map((block) => {
            if (block.type === "heading") {
              return (
                <h2
                  key={block.id}
                  className="text-xl font-bold text-slate-900 pt-2"
                >
                  {block.text}
                </h2>
              );
            }
            if (block.type === "todo") {
              return (
                <div key={block.id} className="flex items-center gap-2 text-sm">
                  {block.checked ? (
                    <CheckSquare className="h-4 w-4 text-indigo-600 shrink-0" />
                  ) : (
                    <Square className="h-4 w-4 text-slate-400 shrink-0" />
                  )}
                  <span
                    className={
                      block.checked
                        ? "line-through text-slate-400"
                        : "text-slate-800"
                    }
                  >
                    {block.text}
                  </span>
                </div>
              );
            }
            if (block.type === "toggle") {
              return (
                <details
                  key={block.id}
                  open
                  className="rounded-xl border border-slate-200 bg-white p-4"
                >
                  <summary className="cursor-pointer font-semibold text-sm text-slate-900">
                    {block.text}
                  </summary>
                  {block.details && (
                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                      {block.details}
                    </p>
                  )}
                </details>
              );
            }
            if (block.type === "callout") {
              return (
                <div
                  key={block.id}
                  className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
                >
                  <span>💡</span>
                  <span>{block.text}</span>
                </div>
              );
            }
            if (block.type === "code") {
              return (
                <pre
                  key={block.id}
                  className="rounded-xl bg-slate-900 p-4 font-mono text-xs text-emerald-300 overflow-x-auto"
                >
                  {block.text}
                </pre>
              );
            }
            if (block.type === "divider") {
              return <hr key={block.id} className="border-slate-200 my-4" />;
            }
            return (
              <p
                key={block.id}
                className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line"
              >
                {block.text}
              </p>
            );
          })}
        </div>

        <footer className="pt-10 border-t border-slate-200 text-center text-xs text-slate-400 flex items-center justify-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
          <span>Published with 팀위브 (TeamWeave)</span>
        </footer>
      </article>
    </div>
  );
}
