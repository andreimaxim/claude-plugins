export interface DocState {
  title: string;
  body: string;
}

export function createDocHelper(
  initial: DocState,
  saveRemote: (doc: DocState) => Promise<void>,
  onBeforeUnload: (guard: () => boolean) => () => void,
  onSaveError?: (err: unknown) => void,
) {
  let current: DocState = { ...initial };
  let savedSnapshot: DocState = { ...initial };
  let revision = 0;
  const past: DocState[] = [];
  const future: DocState[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;
  let dirty = false;

  const unregisterGuard = onBeforeUnload(() => dirty);

  async function flushSave(next: DocState, expectedRev: number): Promise<void> {
    try {
      await saveRemote(next);
      savedSnapshot = { ...next };
      if (revision === expectedRev) {
        dirty = false;
      }
    } catch (err) {
      if (revision === expectedRev) {
        current = { ...savedSnapshot };
        dirty = false;
      }
      onSaveError?.(err);
    }
  }

  function edit(next: DocState): void {
    const previous = { ...current };
    past.push(previous);
    future.length = 0;
    current = { ...next };
    revision += 1;
    dirty = true;
    const rev = revision;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      void flushSave({ ...current }, rev);
    }, 800);
  }

  function undo(): DocState {
    const prev = past.pop();
    if (!prev) return current;
    future.push({ ...current });
    current = prev;
    revision += 1;
    dirty = current.title !== savedSnapshot.title || current.body !== savedSnapshot.body;
    return current;
  }

  function redo(): DocState {
    const next = future.pop();
    if (!next) return current;
    past.push({ ...current });
    current = next;
    revision += 1;
    dirty = current.title !== savedSnapshot.title || current.body !== savedSnapshot.body;
    return current;
  }

  function dispose(): void {
    if (timer) clearTimeout(timer);
    unregisterGuard();
  }

  return {
    get state() {
      return current;
    },
    get isDirty() {
      return dirty;
    },
    edit,
    undo,
    redo,
    dispose,
  };
}
