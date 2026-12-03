/**
 * Minimal `--key value` parser. Flags named in `opts.booleans` take no value and parse as "true";
 * every other flag requires a value.
 */
export function parseArgs(args: string[], opts: { booleans?: string[] } = {}): Record<string, string> {
  const booleans = new Set(opts.booleans ?? []);
  const out: Record<string, string> = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      if (booleans.has(key)) {
        out[key] = "true";
        continue;
      }
      const v = args[i + 1];
      if (v === undefined || v.startsWith("--")) throw new Error(`Missing value for ${a}`);
      out[key] = v;
      i++;
    }
  }
  return out;
}
