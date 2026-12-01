import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const commandsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "commands");

async function main(): Promise<void> {
  const name = process.argv[2];
  if (!name || !/^[a-z0-9-]+$/.test(name)) {
    console.error(`Usage: pipeline <command> [args]. Invalid command: ${name ?? "(none)"}`);
    process.exit(2);
  }
  const file = path.join(commandsDir, `${name}.ts`);
  if (path.dirname(file) !== commandsDir) {
    console.error("Invalid command path");
    process.exit(2);
  }
  let mod: { run?: (args: string[]) => Promise<void> };
  try {
    mod = await import(pathToFileURL(file).href);
  } catch (e) {
    console.error(`Unknown command: ${name}`, e instanceof Error ? e.message : e);
    process.exit(2);
  }
  if (typeof mod.run !== "function") {
    console.error(`Command ${name} has no run()`);
    process.exit(2);
  }
  await mod.run(process.argv.slice(3));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
