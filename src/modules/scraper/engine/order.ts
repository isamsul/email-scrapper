const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

/** `<list>[-<n>][.<cc>]` of a file name (`.csv` dropped): the list, its country code and its part number (none = 1). */
const nameKey = (file: string) => {
  const name = file.replace(/\.csv$/i, '');
  const m = /^(.*?)(?:-(\d+))?(\.[a-z]{2})?$/i.exec(name);
  return { list: m?.[1] || name, cc: m?.[3] ?? '', part: m?.[2] ? Number(m[2]) : 1, name };
};

/**
 * Alphabetical order of input lists, as the CLI queues them: case-insensitive with numbers as numbers, and a
 * list's parts right after it in number order (`venues`, `venues-2`, `venues-10`, `venues-chains`).
 */
export function compareInputs(a: string, b: string): number {
  const ka = nameKey(a);
  const kb = nameKey(b);
  return (
    collator.compare(ka.list, kb.list) ||
    collator.compare(ka.cc, kb.cc) ||
    ka.part - kb.part ||
    collator.compare(ka.name, kb.name) ||
    (a < b ? -1 : a > b ? 1 : 0)
  );
}
