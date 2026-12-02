import { useEffect } from "react";
export type QuestionShortcutsOptions = {
  onPrev: () => void;
  onNext: () => void;
  onSelectDigit?: (
    n: number,
    detail?: { shiftKey: boolean; metaKey: boolean },
  ) => void;
  enableVerticalNavigation?: boolean;
  enableEnterSearch?: boolean;
  onEnterSearch?: () => void;
  isTypingTarget?: (el: EventTarget | null) => boolean;
};

function defaultIsTypingTarget(el: EventTarget | null): boolean {
  const node = el as unknown as HTMLElement | null;
  if (!node) return false;
  const tag = node.tagName?.toLowerCase();
  return tag === "input" || tag === "textarea" || (node as HTMLElement).isContentEditable === true;
}

export function useQuestionShortcuts(opts: QuestionShortcutsOptions): void {
  const { onPrev, onNext, onSelectDigit, enableVerticalNavigation, enableEnterSearch, onEnterSearch, isTypingTarget } = opts;

  useEffect(() => {
    if (typeof window === "undefined") return;
    function onKeyDown(e: KeyboardEvent) {
      if (enableVerticalNavigation && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        if (e.defaultPrevented || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
        if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
        const target = e.target instanceof HTMLElement ? e.target : null;
        if (target?.closest('select, textarea, [contenteditable]:not([contenteditable="false"]), [role="combobox"], [role="listbox"], [role="menu"]')) return;
        if (target instanceof HTMLInputElement && !["radio", "checkbox"].includes(target.type)) return;
        e.preventDefault();
        if (e.key === "ArrowUp") onPrev();
        else onNext();
        return;
      }
      const typingTarget = (isTypingTarget ?? defaultIsTypingTarget)(e.target);
      if (typingTarget) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        onPrev();
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        onNext();
        return;
      }
      if (enableEnterSearch && e.key === "Enter") {
        e.preventDefault();
        onEnterSearch?.();
        return;
      }
      if (/^[1-9]$/.test(e.key)) {
        const n = Number(e.key);
        onSelectDigit?.(n, { shiftKey: e.shiftKey === true, metaKey: e.metaKey === true });
        return;
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onPrev, onNext, onSelectDigit, enableVerticalNavigation, enableEnterSearch, onEnterSearch, isTypingTarget]);
}
