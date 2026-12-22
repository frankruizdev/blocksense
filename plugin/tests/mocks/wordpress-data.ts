export const replaceBlock = vi.fn();

export const editorBlocks = [
  { clientId: 'a', name: 'core/heading' },
  { clientId: 'b', name: 'core/image' },
];

export function useSelect(map: (select: (store: string) => { getBlocks: () => typeof editorBlocks }) => unknown) {
  return map(() => ({ getBlocks: () => editorBlocks }));
}

export function useDispatch() {
  return { replaceBlock };
}
