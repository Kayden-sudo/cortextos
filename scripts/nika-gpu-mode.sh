#!/usr/bin/env bash
# GPU-MODE LOCK (sam-mandated, ships with the trooper cutover). The 24GB GPU holds ONE model at a time;
# a model swap = ~93s (evict + reload 17-21GB). So a sim that loads Qwen WHILE live-voice serves Gemma
# = a ~90s user FREEZE. This lock makes that IMPOSSIBLE at the launch layer (not relying on Ollama keep_alive,
# which does NOT reliably block eviction). Default mode = voice. A sim MUST acquire 'sim' or FAIL-CLOSED.
#
#   nika-gpu-mode acquire sim   # REFUSES if voice live; else drain voice -> unload Gemma -> load Qwen -> mode=sim
#   nika-gpu-mode release       # unload Qwen -> reload Gemma resident -> mode=voice
#   nika-gpu-mode status
#
# The sim-runner/cron wraps its run: `nika-gpu-mode acquire sim || exit 1` ... run ... `nika-gpu-mode release`.
# Live-voice (the bridge) MUST touch $VOICE_BUSY on each voice turn so the lock sees it (bridge/WS6 integration).
set -euo pipefail
RUN=/run/nika; STATE="$RUN/gpu-mode"; LOCK="$RUN/gpu-mode.lock"; VOICE_BUSY="$RUN/voice-busy"
VOICE_MODEL="${VOICE_MODEL:-gemma3:27b}"
SIM_MODEL="${SIM_MODEL:-hf.co/unsloth/Qwen3-30B-A3B-Instruct-2507-GGUF:Q4_K_M}"
OLLAMA="${OLLAMA:-http://127.0.0.1:11434}"
VOICE_IDLE_S="${VOICE_IDLE_S:-30}"   # voice "live" if a voice turn touched $VOICE_BUSY within this window
sudo_mkdir(){ mkdir -p "$RUN" 2>/dev/null || sudo mkdir -p "$RUN"; }
sudo_mkdir; [ -f "$STATE" ] || echo voice > "$STATE" 2>/dev/null || echo voice | sudo tee "$STATE" >/dev/null

warm(){   curl -s --max-time 130 "$OLLAMA/api/generate" -d "{\"model\":\"$1\",\"prompt\":\"warm\",\"keep_alive\":-1,\"stream\":false}" >/dev/null 2>&1; }
unload(){ curl -s --max-time 20  "$OLLAMA/api/generate" -d "{\"model\":\"$1\",\"prompt\":\"\",\"keep_alive\":0,\"stream\":false}" >/dev/null 2>&1; }
voice_live(){ [ -f "$VOICE_BUSY" ] && [ $(( $(date -u +%s) - $(stat -c %Y "$VOICE_BUSY" 2>/dev/null || echo 0) )) -lt "$VOICE_IDLE_S" ]; }
setmode(){ echo "$1" > "$STATE" 2>/dev/null || echo "$1" | sudo tee "$STATE" >/dev/null; }

cmd="${1:-status}"; arg="${2:-}"
exec 9>"$LOCK" 2>/dev/null || { sudo touch "$LOCK"; exec 9>"$LOCK"; }
flock 9   # serialize all mode changes — no two acquirers race

case "$cmd" in
  acquire)
    [ "$arg" = "sim" ] || { echo "usage: nika-gpu-mode acquire sim"; exit 2; }
    if voice_live; then echo "DENIED: live voice within ${VOICE_IDLE_S}s — sim REFUSED (fail-closed)"; exit 1; fi
    unload "$VOICE_MODEL"; warm "$SIM_MODEL"; setmode sim
    echo "ACQUIRED sim: Qwen loaded, Gemma unloaded, mode=sim"; ;;
  release)
    unload "$SIM_MODEL"; warm "$VOICE_MODEL"; setmode voice
    echo "RELEASED: Qwen unloaded, Gemma resident, mode=voice"; ;;
  status)
    echo "mode=$(cat "$STATE" 2>/dev/null) voice_live=$(voice_live && echo yes || echo no)"; ;;
  *) echo "usage: nika-gpu-mode {acquire sim|release|status}"; exit 2 ;;
esac
