# Bundled fonts

The app uses **Satoshi** (UI) and **IBM Plex Mono** (data), per PRD Section 7.3.
Fonts are bundled, do not rely on downloadable fonts for core UI.

Drop these files here, then activate the real `FontFamily` blocks in
`ui/theme/Type.kt` (they are commented out so the project compiles before the
binaries are present; until then it falls back to the platform sans/mono).

Expected filenames (all lowercase, `_`-separated, Android resource rules):

```
satoshi_regular.ttf        (400)
satoshi_medium.ttf         (500)
satoshi_semibold.ttf       (600)
ibm_plex_mono_regular.ttf  (400)
ibm_plex_mono_semibold.ttf (600)
```

Licensing note (PRD open question Q4): Satoshi ships under the Fontshare license,
confirm commercial embedding terms before shipping. IBM Plex Mono is SIL OFL
(unrestricted). If Satoshi's terms don't clear, swap to **Inter** (also SIL OFL)
by renaming the files to `inter_*` and updating `Type.kt`.
