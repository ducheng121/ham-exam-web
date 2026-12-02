"use client";

import Link from "next/link";
import { PreviewableImage } from "@/components/common/PreviewableImage";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { loadQuestionsWithVersion, type QuestionBank } from "@/lib/load-questions";
import type { QuestionVersionId } from "@/types/question-bank";
import type { QuestionItem } from "@/types/question";
import { Button } from "@/components/ui/button";
import { ExplanationCard } from "@/components/common/ExplanationCard";
import { createSession, isCorrect, questionId, restoreSession, sessionKey, type LearningSession, type Order } from "@/lib/learning-session";

function PracticeClient() {
  const search = useSearchParams();
  const bank = (["A", "B", "C"].includes(search.get("bank") || "") ? search.get("bank") : "A") as QuestionBank;
  const version = search.get("version") || "default";
  const entry = "practice" as const;
  const key = sessionKey(version, bank, entry);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [session, setSession] = useState<LearningSession | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loadedKey, setLoadedKey] = useState("");

  useEffect(() => {
    let cancelled = false;
    loadQuestionsWithVersion(version === "default" ? undefined : version as QuestionVersionId, bank, { strict: true }).then(qs => {
      if (cancelled) return;
      let saved: LearningSession | null = null;
      try { saved = restoreSession(localStorage.getItem(key), qs); }
      catch { setNotice("浏览器无法读取进度，请允许本地存储。"); }
      setQuestions(qs);
      setSession(saved || createSession(qs));
      setLoadedKey(key);
      setError("");
    }).catch(() => { if (!cancelled) setError("题库加载失败，请刷新重试。"); });
    return () => { cancelled = true; };
  }, [key, version, bank]);

  function update(next: LearningSession) {
    setSession(next);
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { setNotice("进度保存失败，请检查浏览器存储空间。当前仍可继续答题。"); }
  }

  const byId = useMemo(() => new Map(questions.map(q => [questionId(q), q])), [questions]);
  if (error) return <main className="p-6"><p role="alert">{error}</p><Link href="/">返回首页</Link></main>;
  if (!session || loadedKey !== key) return <main className="p-6">加载题库中…</main>;
  const id = session.ids[session.index];
  const question = byId.get(id);
  if (!question) return <main className="p-6">暂无题目。<Link href="/">返回首页</Link></main>;
  const attempt = session.attempts[id] || { selected: [], submitted: false };
  const optionOrder = session.optionOrders[id];
  const label = (original: string) => String.fromCharCode(65 + optionOrder.indexOf(original));
  const correct = isCorrect(attempt.selected, question.answer_keys);
  const answered = Object.values(session.attempts).filter(a => a.submitted).length;
  function changeOrder(order: Order) {
    if (order === session!.order) return;
    if (window.confirm("切换题序将开始一轮新练习，覆盖本轮进度。继续吗？")) update(createSession(questions, order));
  }
  function select(option: string) {
    if (attempt.submitted) return;
    const selected = question!.type === "multiple"
      ? attempt.selected.includes(option) ? attempt.selected.filter(k => k !== option) : [...attempt.selected, option]
      : [option];
    update({ ...session!, attempts: { ...session!.attempts, [id]: { selected, submitted: false } } });
  }
  function submit() {
    if (!attempt.selected.length || attempt.submitted) return;
    update({ ...session!, attempts: { ...session!.attempts, [id]: { ...attempt, submitted: true } } });
  }
  return (
    <main className="container mx-auto max-w-4xl space-y-5 px-4 py-6 pb-12">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div><Link href="/" className="text-sm underline">返回首页</Link><h1 className="mt-2 text-xl font-bold">练习模式 · {bank} 类</h1></div>
        <label className="flex items-center gap-2 text-sm">题目顺序<select aria-label="题目顺序" className="rounded-md border bg-background p-2" value={session.order} onChange={e => changeOrder(e.target.value as Order)}><option value="random">随机</option><option value="sequential">顺序</option></select></label>
      </header>
      {notice && <p role="alert" className="text-sm text-amber-700">{notice}</p>}
      <div className="text-sm text-muted-foreground">第 {session.index + 1} / {session.ids.length} 题 · 已提交 {answered} 题 · 进度自动保存</div>
      <section className="space-y-5 rounded-xl border bg-card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3"><span className="rounded bg-muted px-2 py-1 text-sm">{question.type === "multiple" ? "多选题 · 需全部选对" : "单选题"}</span><span className="text-sm text-muted-foreground">{question.codes.J}</span></div>
        <h2 className="whitespace-pre-line text-lg font-medium leading-8">{question.question}</h2>
        {question.imageUrl && <PreviewableImage src={question.imageUrl} alt="题目附图" />}
        <fieldset className="space-y-3"><legend className="sr-only">请选择答案</legend>{optionOrder.map(original => {
          const option = question.options.find(o => o.key === original)!;
          const right = attempt.submitted && question.answer_keys.includes(original);
          const wrong = attempt.submitted && attempt.selected.includes(original) && !right;
          return <label key={original} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 ${right ? "border-green-600 bg-green-50 text-green-950" : wrong ? "border-red-600 bg-red-50 text-red-950" : attempt.selected.includes(original) ? "border-primary bg-muted" : ""}`}>
            <input className="mt-1" type={question.type === "multiple" ? "checkbox" : "radio"} name={`answer-${id}`} checked={attempt.selected.includes(original)} disabled={attempt.submitted} onChange={() => select(original)} />
            <span className="whitespace-pre-line leading-6"><strong>{label(original)}.</strong> {option.text}{right && <span className="ml-2 text-sm">✓ 正确选项</span>}{wrong && <span className="ml-2 text-sm">✗ 误选</span>}</span>
          </label>;
        })}</fieldset>
        {!attempt.submitted ? <Button onClick={submit} disabled={!attempt.selected.length}>提交答案</Button> : <div role="status" className="space-y-3">
          <p className={`font-semibold ${correct ? "text-green-700" : "text-red-700"}`}>{correct ? "回答正确" : "回答错误"} · 正确答案：{question.answer_keys.map(label).sort().join("、")}</p>
          <p className="text-sm">你的答案：{attempt.selected.map(label).sort().join("、")}</p>
          <Button variant="outline" onClick={() => update({ ...session, attempts: { ...session.attempts, [id]: { selected: [], submitted: false } } })}>重新作答</Button>
        </div>}
      </section>
      {attempt.submitted && <section className="space-y-2">
        <ExplanationCard question={question} />
        {!question.explanation && !question.mnemonic && <p className="rounded-lg border p-4">本题暂未提供解析。</p>}
        <p className="text-xs text-muted-foreground">AI 解析供参考。解析中的字母沿用原题编号：{optionOrder.map(k => `原题 ${k} → 本题 ${label(k)}`).join("；")}。</p>
      </section>}
      {answered === session.ids.length && <p role="status" className="rounded-lg bg-muted p-4">本轮已全部完成，可返回查看答案或重新开始。</p>}
      <nav className="flex flex-wrap justify-between gap-3" aria-label="题目导航">
        <Button variant="secondary" disabled={session.index === 0} onClick={() => update({ ...session, index: session.index - 1 })}>上一题</Button>
        <Button variant="outline" onClick={() => { if (window.confirm("重新开始将覆盖本轮进度，继续吗？")) update(createSession(questions, session.order)); }}>重新开始</Button>
        <Button disabled={session.index === session.ids.length - 1} onClick={() => update({ ...session, index: session.index + 1 })}>下一题</Button>
      </nav>
    </main>
  );
}

export default function PracticePage() {
  return <Suspense fallback={<div className="p-6">加载中…</div>}><PracticeClient /></Suspense>;
}
