import { useEffect, useState } from "react";
import type { ContextEvent, ContextTag } from "./data";

export type AlertActionRecord = {
  alertId: string;
  patientId: string;
  action: "acknowledged" | "dismissed";
  reason: "مفيد" | "إنذار كاذب" | "سياق معروف" | "أخرى";
  at: string;
};

interface DemoState {
  contexts: ContextEvent[];
  actions: AlertActionRecord[];
}

const STORAGE_KEY = "medtwin-demo-state-v1";
const EMPTY_STATE: DemoState = { contexts: [], actions: [] };

function readState(): DemoState {
  if (typeof window === "undefined") return EMPTY_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_STATE;
    const parsed = JSON.parse(raw) as Partial<DemoState>;
    return {
      contexts: Array.isArray(parsed.contexts) ? parsed.contexts : [],
      actions: Array.isArray(parsed.actions) ? parsed.actions : [],
    };
  } catch {
    return EMPTY_STATE;
  }
}

function persist(state: DemoState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // The demo remains usable if browser storage is disabled.
  }
}

export function useDemoState() {
  const [state, setState] = useState<DemoState>(EMPTY_STATE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setState(readState());
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) persist(state);
  }, [ready, state]);

  function addContext(patientId: string, tag: ContextTag, note: string) {
    const event: ContextEvent = {
      id: `ctx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      patientId,
      at: new Date().toISOString(),
      tag,
      note: note.trim() || undefined,
    };
    setState((current) => ({ ...current, contexts: [event, ...current.contexts] }));
  }

  function recordAlertAction(
    patientId: string,
    alertId: string,
    action: AlertActionRecord["action"],
    reason: AlertActionRecord["reason"],
  ) {
    const record: AlertActionRecord = { patientId, alertId, action, reason, at: new Date().toISOString() };
    setState((current) => ({
      ...current,
      actions: [record, ...current.actions.filter((item) => item.alertId !== alertId)],
    }));
  }

  function resetDemo() {
    setState(EMPTY_STATE);
    try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  }

  return { ...state, addContext, recordAlertAction, resetDemo };
}
