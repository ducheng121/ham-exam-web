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
import { createSession, isCorrect, questionId, restoreSession, sessionKey, addToCollection, collectionKey, contains, readCollection, removeFromCollection, type Collection, type Entry, type LearningSession, type Order } from "@/lib/learning-session";

function PracticeClient() {
  const search = useSearchParams();
  const bank = (["A", "B", "C"].includes(search.get("bank") || "") ? search.get("bank") : "A") as QuestionBank;
  const version = search.get("version") || "default";
  const entry: Entry = search.get("entry") === "mistakes" ? "mistakes" : search.get("entry") === "favorites" ? "favorites" : "practice";
  const title = entry === "mistakes" ? "错题本" : entry === "favorites" ? "收藏夹" : "练习模式";
  const key = sessionKey(version, bank, entry);
  const [favorites, setFavorites] = useState<Collection>({});
  const [mistakes, setMistakes] = useState<Collection>({});
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [session, setSession] = useState<LearningSession | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loadedKey, setLoadedKey] = useState("");
  const [startedKey, setStartedKey] = useState("");
  const [chosenOrder, setChosenOrder] = useState<Order | null>(null);
  const [hasSavedSession, setHasSavedSession] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadQuestionsWithVersion(version === "default" ? undefined : version as QuestionVersionId, bank, { strict: true }).then(qs => {
      if (cancelled) return;
      let wrong: Collection = {};
      try { wrong = readCollection(localStorage.getItem(collectionKey(version, bank, "mistakes"))); }
      catch { setNotice("错题本读取失败，请检查浏览器本地存储。"); }
      setMistakes(wrong);
      let starred: Collection = {};
      try { starred = readCollection(localStorage.getItem(collectionKey(version, bank, "favorites"))); }
      catch { setNotice("收藏夹读取失败，请检查浏览器本地存储。"); }
      setFavorites(starred);
      const pool = entry === "mistakes" ? qs.filter(q => contains(wrong, q)) : entry === "favorites" ? qs.filter(q => contains(starred, q)) : qs;
      let saved: LearningSession | null = null;
      try { saved = restoreSession(localStorage.getItem(key), pool, entry !== "practice"); }
      catch { setNotice("浏览器无法读取进度，请允许本地存储。"); }
      setQuestions(pool);
      setSession(saved || createSession(pool, "sequential"));
      setHasSavedSession(!!saved);
      setChosenOrder(null);
      setStartedKey(entry === "practice" ? "" : key);
      setLoadedKey(key);
      setError("");
    }).catch(() => { if (!cancelled) setError("题库加载失败，请刷新重试。"); });
    return () => { cancelled = true; };
  }, [key, version, bank, entry]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      if (event.key !== "Enter" && event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.closest('select, textarea, [contenteditable]:not([contenteditable="false"]), [role="combobox"], [role="listbox"], [role="menu"]')) return;
      if (target instanceof HTMLInputElement && !["radio", "checkbox"].includes(target.type)) return;
      const page = document.querySelector('[data-practice-page]');
      if (!page) return;
      if (event.key === "Enter" && target?.closest('button, a') && !target.closest('[data-submit-answer]')) return;
      const button = page.querySelector<HTMLButtonElement>(event.key === "Enter" ? '[data-submit-answer]' : event.key === "ArrowUp" ? '[data-prev-question]' : '[data-next-question]');
      event.preventDefault();
      if (button && !button.disabled) button.click();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function update(next: LearningSession) {
    setSession(next);
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { setNotice("进度保存失败，请检查浏览器存储空间。当前仍可继续答题。"); }
  }

  const byId = useMemo(() => new Map(questions.map(q => [questionId(q), q])), [questions]);
  if (error) return <main className="p-6"><p role="alert">{error}</p><Link href="/">返回首页</Link></main>;
  if (!session || loadedKey !== key) return <main className="p-6">加载题库中…</main>;
  if (entry === "practice" && startedKey !== key) return (
    <main className="container mx-auto max-w-2xl space-y-6 px-4 py-8">
      <Link href="/" className="text-sm underline">返回首页</Link>
      <section className="space-y-5 rounded-xl border bg-card p-6">
        <h1 className="text-xl font-bold">开始练习 · {bank} 类</h1>
        <fieldset className="space-y-2">
          <legend className="mb-3 font-medium">请选择练习顺序</legend>
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-4">
            <input className="mt-1" type="radio" name="practice-order" value="sequential" checked={chosenOrder === "sequential"} onChange={() => setChosenOrder("sequential")} />
            <span><strong>顺序练习</strong><span className="mt-1 block text-sm text-muted-foreground">按题库顺序逐题练习</span></span>
          </label>
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-4">
            <input className="mt-1" type="radio" name="practice-order" value="random" checked={chosenOrder === "random"} onChange={() => setChosenOrder("random")} />
            <span><strong>随机练习</strong><span className="mt-1 block text-sm text-muted-foreground">打乱题目顺序，选项保持原题顺序</span></span>
          </label>
        </fieldset>
        <Button disabled={!chosenOrder} onClick={() => {
          if (!chosenOrder) return;
          if (hasSavedSession && !window.confirm("开始新练习将覆盖上次练习进度，继续吗？")) return;
          update(createSession(questions, chosenOrder));
          setStartedKey(key);
        }}>开始新练习</Button>
      </section>
      {hasSavedSession && <section className="space-y-3 rounded-xl border p-6">
        <h2 className="font-semibold">上次练习</h2>
        <p className="text-sm text-muted-foreground">{session.order === "sequential" ? "顺序练习" : "随机练习"} · 第 {session.index + 1} / {session.ids.length} 题 · 已提交 {Object.values(session.attempts).filter(a => a.submitted).length} 题</p>
        <Button variant="outline" onClick={() => setStartedKey(key)}>继续上次练习</Button>
      </section>}
      {notice && <p role="alert" className="text-sm text-amber-700">{notice}</p>}
    </main>
  );
  const id = session.ids[session.index];
  const question = byId.get(id);
  if (!question) return <main className="p-6">{entry === "mistakes" ? "错题本还没有题目，答错的题会自动收录。" : entry === "favorites" ? "收藏夹还没有题目，练习时点击收藏即可添加。" : "暂无题目。"}<Link href="/">返回首页</Link></main>;
  const attempt = session.attempts[id] || { selected: [], submitted: false };
  const optionOrder = question.options.map(option => option.key);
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
    if (!isCorrect(attempt.selected, question!.answer_keys)) {
      try {
        const storageKey = collectionKey(version, bank, "mistakes");
        const next = addToCollection(readCollection(localStorage.getItem(storageKey)), question!);
        localStorage.setItem(storageKey, JSON.stringify(next));
        setMistakes(next);
      } catch { setNotice("错题保存失败，请检查浏览器本地存储。"); }
    }
    update({ ...session!, attempts: { ...session!.attempts, [id]: { ...attempt, submitted: true } } });
  }
  function removeCurrentFromSession() {
    const pool = questions.filter(q => questionId(q) !== id);
    const fresh = createSession(pool, session!.order);
    fresh.ids = session!.ids.filter(k => k !== id);
    fresh.optionOrders = Object.fromEntries(fresh.ids.map(k => [k, session!.optionOrders[k]]));
    fresh.attempts = Object.fromEntries(Object.entries(session!.attempts).filter(([k]) => k !== id));
    fresh.index = Math.max(0, Math.min(session!.index, pool.length - 1));
    setQuestions(pool);
    update(fresh);
  }
  function toggleFavorite() {
    const removing = contains(favorites, question!);
    if (removing && entry === "favorites" && !window.confirm("将这道题移出收藏夹？")) return;
    try {
      const storageKey = collectionKey(version, bank, "favorites");
      const current = readCollection(localStorage.getItem(storageKey));
      const next = removing ? removeFromCollection(current, question!) : addToCollection(current, question!);
      localStorage.setItem(storageKey, JSON.stringify(next));
      setFavorites(next);
      if (removing && entry === "favorites") removeCurrentFromSession();
    } catch { setNotice("收藏保存失败，请检查浏览器本地存储。"); }
  }
  function removeMistake() {
    if (!window.confirm("将这道题移出错题本？之后答错仍会自动收录。")) return;
    try {
      const storageKey = collectionKey(version, bank, "mistakes");
      const next = removeFromCollection(readCollection(localStorage.getItem(storageKey)), question!);
      localStorage.setItem(storageKey, JSON.stringify(next));
      setMistakes(next);
      if (entry === "mistakes") removeCurrentFromSession();
    } catch { setNotice("移除失败，请检查浏览器本地存储。"); }
  }
  return (
    <main data-practice-page className="container mx-auto max-w-4xl space-y-3 px-4 py-3 pb-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div><Link href="/" className="block text-sm underline">返回首页</Link><h1 className="mt-2 text-xl font-bold">{title} · {bank} 类</h1></div>
        <label className="flex items-center gap-2 text-sm">题目顺序<select aria-label="题目顺序" className="rounded-md border bg-background p-2" value={session.order} onChange={e => changeOrder(e.target.value as Order)}><option value="random">随机</option><option value="sequential">顺序</option></select></label>
      </header>
      {notice && <p role="alert" className="text-sm text-amber-700">{notice}</p>}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button variant="outline" size="sm" aria-pressed={contains(favorites, question)} onClick={toggleFavorite}><span aria-hidden="true" style={contains(favorites, question) ? { color: "#d99a00" } : undefined}>{contains(favorites, question) ? "★" : "☆"}</span>{contains(favorites, question) ? "取消收藏" : "收藏本题"}</Button>
        <span className="text-sm text-muted-foreground">已完成 {answered} / {session.ids.length} 题</span>
        {entry === "mistakes" && contains(mistakes, question) && <Button variant="outline" size="sm" onClick={removeMistake}>移出错题本</Button>}
        <span className="ml-auto text-xs text-muted-foreground">当前第 {session.index + 1} 题 · 自动保存</span>
      </div>
      {entry === "mistakes" && <p className="text-xs text-muted-foreground">答对后仍保留，掌握后可手动移除。</p>}
      <div role="progressbar" aria-label="答题进度" aria-valuemin={0} aria-valuemax={session.ids.length} aria-valuenow={answered} aria-valuetext={`已完成 ${answered} / ${session.ids.length} 题`} className="h-1.5 overflow-hidden rounded-full bg-primary/15">
        <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${answered / session.ids.length * 100}%` }} />
      </div>
      <section className="space-y-4 rounded-xl border bg-card p-5">
        <div className="flex items-center justify-between gap-3"><span className="rounded bg-muted px-2 py-1 text-sm">{question.type === "multiple" ? "多选题 · 需全部选对" : "单选题"}</span><span className="text-sm text-muted-foreground">{question.codes.J}</span></div>
        <h2 className="whitespace-pre-line text-lg font-medium leading-8">{question.question}</h2>
        {question.imageUrl && <PreviewableImage src={question.imageUrl} alt="题目附图" />}
        <fieldset className="grid gap-3"><legend className="sr-only">请选择答案</legend>{optionOrder.map(original => {
          const option = question.options.find(o => o.key === original)!;
          const right = attempt.submitted && question.answer_keys.includes(original);
          const wrong = attempt.submitted && attempt.selected.includes(original) && !right;
          return <label key={original} style={{ paddingTop: 14, paddingBottom: 14 }} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 ${right ? "border-green-600 bg-green-50 text-green-950" : wrong ? "border-red-600 bg-red-50 text-red-950" : attempt.selected.includes(original) ? "border-primary bg-muted" : ""}`}>
            <input className="mt-1" type={question.type === "multiple" ? "checkbox" : "radio"} name={`answer-${id}`} checked={attempt.selected.includes(original)} disabled={attempt.submitted} onChange={() => select(original)} />
            <span className="whitespace-pre-line leading-6"><strong>{label(original)}.</strong> {option.text}{right && <span className="ml-2 text-sm">✓ 正确选项</span>}{wrong && <span className="ml-2 text-sm">✗ 误选</span>}</span>
          </label>;
        })}</fieldset>
        {!attempt.submitted ? <div className="flex justify-end"><Button data-submit-answer aria-keyshortcuts="Enter" title="Enter 提交答案" onClick={submit} disabled={!attempt.selected.length}>提交答案</Button></div> : <div role="status" className="space-y-3">
          <p className={`font-semibold ${correct ? "text-green-700" : "text-red-700"}`}>{correct ? "回答正确" : "回答错误"} · 正确答案：{question.answer_keys.map(label).sort().join("、")}</p>
          <p className="text-sm">你的答案：{attempt.selected.map(label).sort().join("、")}</p>
        </div>}
      </section>
      <nav className="flex flex-wrap justify-between gap-3" aria-label="题目导航">
        <Button data-prev-question aria-keyshortcuts="ArrowUp" title="↑ 上一题" variant="secondary" disabled={session.index === 0} onClick={() => update({ ...session, index: session.index - 1 })}>上一题</Button>
        <Button variant="outline" onClick={() => { if (window.confirm("重新开始将覆盖本轮进度，继续吗？")) update(createSession(questions, session.order)); }}>重新开始</Button>
        <Button data-next-question aria-keyshortcuts="ArrowDown" title="↓ 下一题" disabled={session.index === session.ids.length - 1} onClick={() => update({ ...session, index: session.index + 1 })}>下一题</Button>
      </nav>
      {attempt.submitted && <section className="space-y-2">
        <ExplanationCard question={question} />
        {!question.explanation && !question.mnemonic && <p className="rounded-lg border p-4">本题暂未提供解析。</p>}
        <p className="text-xs text-muted-foreground">AI 解析供参考。</p>
      </section>}
      {answered === session.ids.length && <p role="status" className="rounded-lg bg-muted p-4">本轮已全部完成，可返回查看答案或重新开始。</p>}

    </main>
  );
}

export default function PracticePage() {
  return <Suspense fallback={<div className="p-6">加载中…</div>}><PracticeClient /></Suspense>;
}
