# Noah Martino — personal site

[noahmartino.com](https://noahmartino.com/) · hosted on [GitHub Pages](https://boredhero.github.io/)

A responsive portfolio over an animated ASCII background, drawn on the GPU with plain
WebGL2. No build step, library or JavaScript framework is required.

## Local preview

From the repository root:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## ASCII background

`assets/js/background.js` runs the page; `assets/js/ascii/` holds the renderer and one file per
scene. Each scene is shaded once per character, then drawn as text. `cards.js` places standing
things (plants, Percy the cat) in a scene with depth sorting and exact click detection. Handy while developing:
`?scene=pittsburgh|garden|pillars|plasma`, `?hour=19`, `?month=6.5` (garden season, 0 = January)
`?dream=1` to `3` (how much the backdrop moves), `?sky=2` (pins the sunrise or sunset), `?holiday=halloween|christmas|easter|fourth|newyear|birthday` and `?debug` (shows the frame rate). The garden's beds, crops and holidays are in `assets/js/ascii/garden/`.
When releasing, raise the `?v=` numbers in `index.html` so browsers do not mix old and new files.

## Credits

- Visual style inspired by Unlit Night and other 3D ASCII games. All scenes and code here are original.
- Pittsburgh buildings, rivers and bridges: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.
- IBM Plex Mono (two small subsets): SIL Open Font License 1.1 (`assets/fonts/ibm-plex-mono-LICENSE.txt`).

## License

My modifications to this template are available for free under the [GNU GPLv3](https://www.gnu.org/licenses/gpl-3.0.en.html)

## Copyright notice

Copyright Noah Martino © 2026.
