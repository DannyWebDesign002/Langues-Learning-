#!/bin/zsh -i
# Double-click to start Lingua Tutor. Close the window to stop it.
cd "${0:A:h}" || exit 1
if curl -s -o /dev/null http://localhost:4321/; then open http://localhost:4321; exit; fi
(sleep 1.5; open http://localhost:4321) &
node server.mjs
