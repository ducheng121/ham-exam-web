// Reviewed, bank-scoped corrections. Fail if upstream text changes instead of
// silently applying an old review to a different question or explanation.
export function createExplanationCorrections(document) {
  if (document.schemaVersion !== 1 || document.bank !== "A" || !Array.isArray(document.corrections)) {
    throw new Error("Invalid A-bank explanation corrections");
  }
  const records = new Map();
  const applied = new Set();
  for (const record of document.corrections) {
    if (!record.code || records.has(record.code) || typeof record.question !== "string" ||
        typeof record.before?.explanation !== "string" || typeof record.before?.mnemonic !== "string" ||
        typeof record.after?.explanation !== "string" || !record.after.explanation.trim() ||
        typeof record.after?.mnemonic !== "string") {
      throw new Error(`Invalid or duplicate explanation correction: ${record.code}`);
    }
    records.set(record.code, record);
  }
  return {
    apply(bank, code, question, original) {
      if (bank !== document.bank || !records.has(code)) return original;
      const record = records.get(code);
      if (record.question !== question || record.before.explanation !== (original.explanation || "") ||
          record.before.mnemonic !== (original.mnemonic || "")) {
        throw new Error(`Upstream content changed; re-review required: ${bank}/${code}`);
      }
      applied.add(code);
      return { ...original, explanation: record.after.explanation, mnemonic: record.after.mnemonic };
    },
    assertAllApplied() {
      const missing = [...records.keys()].filter(code => !applied.has(code));
      if (missing.length) throw new Error(`Unmatched explanation corrections: ${missing.join(", ")}`);
      return applied.size;
    },
  };
}
