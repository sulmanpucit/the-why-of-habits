#!/usr/bin/env bash
# Samples system used memory (MB) every 2s into bench/mem.log until killed (A10).
mkdir -p bench
while true; do free -m | awk '/^Mem:/ {print $3}' >> bench/mem.log; sleep 2; done
