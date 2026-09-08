# kit

`cover-editorial.js` renders the cover. `cover-check.js` gates it. `fetch-fonts.sh` vendors
the faces.

Both JS files expect a host repo that exposes `./lib` with `ROOT`, `bookDir`, `loadBook`,
`ensureDir` and `which`, and a `books/<slug>/book.yaml` layout. Adapt those two imports and
the rest is portable.

    ./fetch-fonts.sh assets/fonts
    node cover-editorial.js <slug> [--art path] [--variant inscriptional|warm|technical|literary]
    node cover-check.js [slug]

Proven on a 12 book Amazon KDP catalogue: every cover passes the 160px thumbnail gate and
epubcheck.
