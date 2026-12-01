#!/usr/bin/env node
// Collects benchmark numbers for one render into bench/benchmark-<cut>-c<conc>.json
import { readFileSync, writeFileSync, statSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const cut = process.env.CUT, conc = process.env.CONCURRENCY;
const mp4 = `out/${cut}.mp4`;
const time = readFileSync(`bench/time-${cut}-c${conc}.txt`, "utf8");
const wallStr = /Elapsed \(wall clock\) time \(h:mm:ss or m:ss\): (.+)/.exec(time)?.[1] ?? "0:00";
const parts = wallStr.trim().split(":").map(Number);
const wallS = parts.reduce((a, p) => a * 60 + p, 0);
const rssKb = Number(/Maximum resident set size \(kbytes\): (\d+)/.exec(time)?.[1] ?? 0);
let peakUsedMb = 0;
if (existsSync("bench/mem.log")) {
  peakUsedMb = Math.max(0, ...readFileSync("bench/mem.log", "utf8").split("\n").filter(Boolean).map(Number));
}
const sh = (c) => execSync(c, { encoding: "utf8" }).trim();
const probe = (e, extra = "") => sh(`ffprobe -v error ${extra} -show_entries ${e} -of default=nw=1:nk=1 ${mp4}`);
const durationS = Number(probe("format=duration"));
const frames = Number(probe("stream=nb_frames", "-select_streams v:0"));
const totalMb = Number(sh("free -m | awk '/^Mem:/ {print $2}'"));
const out = {
  cut, concurrency: Number(conc), wallS, renderFps: wallS ? +(frames / wallS).toFixed(2) : null,
  peakRssKb: rssKb, peakSystemUsedMb: peakUsedMb, totalMemMb: totalMb, memPct: +(100 * peakUsedMb / totalMb).toFixed(1),
  nproc: Number(sh("nproc")), mp4Bytes: statSync(mp4).size, durationS, frames,
  runId: process.env.GITHUB_RUN_ID, runnerOs: process.env.RUNNER_OS, ttsSmoke: process.env.TTS_SMOKE_RESULT,
};
writeFileSync(`bench/benchmark-${cut}-c${conc}.json`, JSON.stringify(out, null, 2));
console.log(JSON.stringify(out));
