#!/usr/bin/env bash
# Empacota o motor do Atlas 3D (three.js + carregador glTF + meshopt) em app/public/atlas/atlas3d.js.
# Uso: bash scripts/build_atlas.sh   (precisa de Node; instala three e esbuild em app/src/atlas/node_modules)
set -euo pipefail
cd "$(dirname "$0")/../app/src/atlas"
[ -d node_modules/three ] || npm install --no-audit --no-fund
npx esbuild motor.js --bundle --format=iife --minify --target=es2019 --legal-comments=none \
  --banner:js="/* VetCamp Atlas 3D. Inclui three.js 0.160.0 (MIT, (c) 2010-2023 three.js authors) e meshoptimizer (MIT, (c) 2016-2023 Arseny Kapoulkine). */" \
  --outfile=../../public/atlas/atlas3d.js
ls -la ../../public/atlas/atlas3d.js
