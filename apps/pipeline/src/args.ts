/** Minimal `--key value` parser. */
export function parseArgs(args: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith("--")) {
      const v = args[i + 1];
      if (v === undefined || v.startsWith("--")) throw new Error(`Missing value for ${a}`);
      out[a.slice(2)] = v;
      i++;
    }
  }
  return out;
}
