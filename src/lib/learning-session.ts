import type { QuestionItem } from "@/types/question";

export type Order = "random" | "sequential";
export type Entry = "practice" | "mistakes" | "favorites";
export type Attempt = { selected: string[]; submitted: boolean };
export type LearningSession = {
  schema: 1;
  fingerprint: string;
  signatures: Record<string, string>;
  order: Order;
  ids: string[];
  optionOrders: Record<string, string[]>;
  index: number;
  attempts: Record<string, Attempt>;
};

export function questionId(q: QuestionItem): string {
  return q.id || `${q.codes.J}:${q.question}`;
}

export function shuffled<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function fingerprint(questions: QuestionItem[]): string {
  // Invalidate saved answers when question text, options or correct answers change.
  const text = JSON.stringify(questions.map(q => [questionId(q), q.question, q.options, q.answer_keys]));
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(16);
}

export function createSession(questions: QuestionItem[], order: Order = "random"): LearningSession {
  const ids = questions.map(questionId);
  return {
    schema: 1, fingerprint: fingerprint(questions), order,
    signatures: Object.fromEntries(questions.map(q => [questionId(q), fingerprint([q])])),
    ids: order === "random" ? shuffled(ids) : ids,
    optionOrders: Object.fromEntries(questions.map(q => [questionId(q), q.options.map(o => o.key)])),
    index: 0, attempts: {},
  };
}

export function isCorrect(selected: string[], correct: string[]): boolean {
  return selected.length > 0 && selected.length === correct.length && new Set(selected).size === selected.length && selected.every(key => correct.includes(key));
}

export function restoreSession(raw: string | null, questions: QuestionItem[], reconcileMembership = false): LearningSession | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as LearningSession;
    if (s.schema !== 1 || !["random", "sequential"].includes(s.order)) return null;
    if (s.fingerprint !== fingerprint(questions)) {
      if (!reconcileMembership || !s.signatures || !Array.isArray(s.ids)) return null;
      const fresh = createSession(questions, s.order);
      const retained = s.ids.filter(id => fresh.signatures[id] && fresh.signatures[id] === s.signatures[id]);
      if (new Set(retained).size !== retained.length) return null;
      fresh.ids = s.order === "sequential" ? fresh.ids : [...retained, ...fresh.ids.filter(id => !retained.includes(id))];
      fresh.index = Math.max(0, fresh.ids.indexOf(s.ids[s.index]));
      for (const id of retained) {
        fresh.optionOrders[id] = s.optionOrders[id];
        if (s.attempts[id]) fresh.attempts[id] = s.attempts[id];
      }
      return restoreSession(JSON.stringify(fresh), questions);
    }
    const byId = new Map(questions.map(q => [questionId(q), q]));
    if (!Array.isArray(s.ids) || s.ids.length !== questions.length || new Set(s.ids).size !== s.ids.length || s.ids.some(id => !byId.has(id))) return null;
    if (!Number.isInteger(s.index) || s.index < 0 || s.index >= Math.max(1, s.ids.length) || !s.attempts || !s.optionOrders) return null;
    for (const id of s.ids) {
      const keys = byId.get(id)!.options.map(o => o.key);
      const order = s.optionOrders[id];
      if (!Array.isArray(order) || order.length !== keys.length || new Set(order).size !== keys.length || order.some(k => !keys.includes(k))) return null;
      const a = s.attempts[id];
      if (a && (!Array.isArray(a.selected) || typeof a.submitted !== "boolean" || new Set(a.selected).size !== a.selected.length || a.selected.some(k => !keys.includes(k)) || (a.submitted && !a.selected.length))) return null;
    }
    // Older saves shuffled options, but selections already use original keys.
    // Restore original order without discarding answers or question progress.
    s.optionOrders = Object.fromEntries(questions.map(q => [questionId(q), q.options.map(o => o.key)]));
    return s;
  } catch { return null; }
}

export function sessionKey(version: string, bank: string, entry: Entry): string {
  return `ham:learning:v1:${version}:${bank}:${entry}`;
}

export type Collection = Record<string, string>;
export type CollectionKind = "mistakes" | "favorites";
export function collectionKey(version: string, bank: string, kind: CollectionKind): string {
  return `ham:collection:v1:${version}:${bank}:${kind}`;
}
export function readCollection(raw: string | null): Collection {
  if (!raw) return {};
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || Object.values(parsed).some(v => typeof v !== "string")) throw new Error("Invalid collection");
  return parsed as Collection;
}
export function contains(collection: Collection, q: QuestionItem): boolean {
  return collection[questionId(q)] === fingerprint([q]);
}
export function addToCollection(collection: Collection, q: QuestionItem): Collection {
  return { ...collection, [questionId(q)]: fingerprint([q]) };
}
export function removeFromCollection(collection: Collection, q: QuestionItem): Collection {
  const next = { ...collection };
  delete next[questionId(q)];
  return next;
}
