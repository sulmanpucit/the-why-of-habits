"""edge-tts helper: reads a JSON request on stdin, writes mp3 + word boundaries JSON.

Request: {"text", "voice", "rate", "mp3", "json"}
Output json: [{"text", "offsetTicks", "durationTicks"}]  (100ns ticks)
"""
import asyncio
import json
import sys

import edge_tts


async def main() -> int:
    req = json.load(sys.stdin)
    # D-06: WordBoundary must be requested explicitly (default is SentenceBoundary).
    comm = edge_tts.Communicate(
        req["text"], req["voice"], rate=req["rate"], boundary="WordBoundary"
    )
    words = []
    size = 0
    with open(req["mp3"], "wb") as f:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
                size += len(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                words.append(
                    {
                        "text": chunk["text"],
                        "offsetTicks": chunk["offset"],
                        "durationTicks": chunk["duration"],
                    }
                )
    if size == 0:
        print("edge-tts produced 0 bytes of audio", file=sys.stderr)
        return 2
    if not words:
        print("edge-tts produced 0 WordBoundary events", file=sys.stderr)
        return 3
    with open(req["json"], "w") as f:
        json.dump(words, f)
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
