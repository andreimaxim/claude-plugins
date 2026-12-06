import { createDocHelper, type DocState } from "./doc_helper.ts";

export function mountEditor(
  initial: DocState,
  saveRemote: (doc: DocState) => Promise<void>,
  onBeforeUnload: (guard: () => boolean) => () => void,
) {
  const helper = createDocHelper(initial, saveRemote, onBeforeUnload);
  return {
    onTitleChange: (title: string) => helper.edit({ ...helper.state, title }),
    onUndoClick: () => helper.undo(),
    onRedoClick: () => helper.redo(),
    unmount: () => helper.dispose(),
  };
}
