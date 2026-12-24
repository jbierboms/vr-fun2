#!/bin/bash
# Baut das Spiel, startet einen Testserver und fuehrt die Szenarien parallel aus (hoechstens J gleichzeitig, Standard 2; mehr macht das Software-Rendering zu langsam).
# tests/run.sh                -> alle      tests/run.sh statue:a hand ... -> nur diese
cd "$(dirname "$0")/.." && mkdir -p .shots/log
npx tsc --noEmit || exit 1; npx vite build --logLevel error || exit 1
npx vite preview --port 5300 --strictPort >/dev/null 2>&1 & S=$!; trap 'kill $S 2>/dev/null' EXIT
for i in $(seq 50); do curl -sf -o /dev/null localhost:5300 && break; sleep .1; done
L=("$@"); [ ${#L[@]} = 0 ] && L=($(cat tests/all.txt))
printf '%s\n' "${L[@]}" | xargs -P ${J:-2} -I{} bash -c 't={}; n=${t%%:*}; a=${t#*:}; [ "$a" = "$t" ] && a=a; timeout 120 node tests/$n.mjs $a > .shots/log/$t.log 2>&1; r=$?; echo "=== $t exit=$r"; if [ $r = 0 ]; then grep -c ^OK .shots/log/$t.log; else head -40 .shots/log/$t.log; fi'
