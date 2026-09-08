#!/usr/bin/env bash
# Vendor the six OFL faces plus their licences into ./assets/fonts.
# OFL permits commercial use and embedding. A cover is a raster, so these are
# rasterised rather than embedded, which keeps the licensing question trivial.
set -euo pipefail
DEST="${1:-assets/fonts}"
mkdir -p "$DEST"
fetch() { curl -fsSL -o "$DEST/$2" "https://raw.githubusercontent.com/google/fonts/main/ofl/$1"; }
fetch "cinzel/Cinzel%5Bwght%5D.ttf"                                  Cinzel.ttf
fetch "cormorantgaramond/CormorantGaramond%5Bwght%5D.ttf"            CormorantGaramond.ttf
fetch "fraunces/Fraunces%5BSOFT%2CWONK%2Copsz%2Cwght%5D.ttf"         Fraunces.ttf
fetch "instrumentserif/InstrumentSerif-Regular.ttf"                  InstrumentSerif.ttf
fetch "newsreader/Newsreader%5Bopsz%2Cwght%5D.ttf"                   Newsreader.ttf
fetch "archivo/Archivo%5Bwdth%2Cwght%5D.ttf"                         Archivo.ttf
for d in cinzel cormorantgaramond fraunces instrumentserif newsreader archivo; do
  curl -fsSL -o "$DEST/OFL-$d.txt" "https://raw.githubusercontent.com/google/fonts/main/ofl/$d/OFL.txt"
done
echo "Vendored $(ls "$DEST"/*.ttf | wc -l | tr -d ' ') faces into $DEST"
