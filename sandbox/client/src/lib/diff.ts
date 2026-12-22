export interface DiffLine {
  kind: 'context' | 'del' | 'add';
  text: string;
}

export function unifiedDiff(before: string, after: string): DiffLine[] {
  const left = before.replace(/\n$/, '').split('\n');
  const right = after.replace(/\n$/, '').split('\n');
  const lines: DiffLine[] = [];
  const max = Math.max(left.length, right.length);
  let i = 0;
  let j = 0;
  while (i < left.length || j < right.length) {
    if (i < left.length && j < right.length && left[i] === right[j]) {
      lines.push({ kind: 'context', text: left[i] });
      i += 1;
      j += 1;
      continue;
    }
    if (i < left.length && (j >= right.length || left[i] !== right[j])) {
      const matchLater = right.indexOf(left[i], j);
      if (matchLater === -1) {
        lines.push({ kind: 'del', text: left[i] });
        i += 1;
        continue;
      }
    }
    if (j < right.length) {
      lines.push({ kind: 'add', text: right[j] });
      j += 1;
      continue;
    }
    if (i < left.length) {
      lines.push({ kind: 'del', text: left[i] });
      i += 1;
    }
    if (lines.length > max * 4) break;
  }
  return lines;
}

export function diffStats(lines: DiffLine[]): { removed: number; added: number } {
  return {
    removed: lines.filter((line) => line.kind === 'del').length,
    added: lines.filter((line) => line.kind === 'add').length,
  };
}
