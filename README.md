# Noah Martino — personal site

[noahmartino.com](https://noahmartino.com/) · hosted on [GitHub Pages](https://boredhero.github.io/)

A responsive portfolio over an animated ASCII background, drawn on the GPU with plain
WebGL2. The source runs directly in the browser. GitHub Pages serves a bundled copy.

![Percy, an orange cat, sitting on a brick path at night between flowers and vegetable beds, under a full moon and a swirling blue sky, all drawn in text characters](docs/screenshots/hero.webp)

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/percy.webp" alt="Percy, an orange cat with green eyes, tilting his head on the edge of a raised bed between beets and radishes, drawn in text characters"><br>Percy</td>
    <td width="50%"><img src="docs/screenshots/peppers.webp" alt="Yellow banana peppers and red and orange chilies hanging from leafy plants in a raised bed beside the brick path"><br>Peppers in August</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/halloween.webp" alt="Percy in a purple witch hat on the garden path at dusk, with glowing jack-o'-lanterns and a small white ghost"><br>Halloween</td>
    <td width="50%"><img src="docs/screenshots/christmas.webp" alt="Snow around the shingled cottage at sunset, with two decorated trees, presents, a wreath on the door and Percy in a Santa hat"><br>Christmas</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/storm.webp" alt="A bolt of lightning over the garden at night, with slanting rain, glowing string lights and puddles on the brick path"><br>A thunderstorm</td>
    <td width="50%"><img src="docs/screenshots/rain.webp" alt="Rain on the garden path at night, with the string lights reflected in the puddles and the cottage at the end"><br>Rain</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/blizzard.webp" alt="The cottage in a blizzard, with snow blowing sideways and Percy by the door"><br>A blizzard</td>
    <td width="50%"><img src="docs/screenshots/shelter.webp" alt="Percy sitting on a raised bed in the greenhouse, with rain falling outside the glass"><br>Percy, waiting out the rain</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/pittsburgh.webp" alt="Downtown Pittsburgh at dusk drawn in purple and amber characters, with the fountain at the Point in front"><br>Pittsburgh</td>
    <td width="50%"><img src="docs/screenshots/phone.webp" alt="Three phone screens of the garden app: a summer midday, the calendar open on October, and a snowy winter night, each with the walking pad"><br>The garden on a phone</td>
  </tr>
</table>

## Local preview

From the repository root:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Production build

To preview what GitHub Pages serves, run these commands from the repository root with
Node.js 24 and npm installed.

```bash
npm ci --ignore-scripts
npm test
npm run build
python3 -m http.server 8000 --directory dist
```

Open <http://localhost:8000>. The build recreates `dist/` each time. esbuild bundles the
background and its foliage worker separately and minifies all three JavaScript entry points.
The build trims line comments, indentation and spaces around GLSL punctuation in
shader-only drawing modules and templates marked with `/* glsl */`. It preserves
shader tokens, line numbers, directives and JavaScript substitutions. It also trims whitespace from the
published stylesheet while preserving the original color values.
The build adds a content version to each published script, worker, stylesheet
and font URL. The page and stylesheet share the same font URLs. The build copies
the current images, fonts, résumé, custom domain and redirect page unchanged.
The old background and favicon (`assets/images/old-page-bj.jpg` and
`assets/images/author_image.ico`) stay in the repository and are omitted from Pages.

For the portfolio, sharp also generates smaller WebP files from the originals.
The published page offers the browser several widths for selected images, including the
originals. The plant camera comparison and pool simulator retain full resolution
for the timestamp, condensation and small menu text.
The source preview uses the originals directly. The photo list, widths and layout
hints live in `build/photos.mjs`.

The build resizes photos in parallel and keeps a local copy of each size in
`.cache/photos/`. It verifies the cached bytes and rebuilds a size when its source,
resize code or encoder changes. You can delete this directory to force a fresh
resize. Only `dist/` is published.

GitHub Actions checks the build on pull requests to `master`. A push to `master` or a
manual run of **Publish site** builds and publishes `dist/` to GitHub Pages.
Dependabot checks the npm build dependencies and GitHub Actions for updates monthly.

Leave these URLs unversioned in the source. The build calculates `?v=` from
the final file bytes. A worker-only change updates its URL on the module
script without invalidating the background bundle.

## A local garden benchmark

Open `/?benchmark=1` or `/garden/?benchmark=1` while online. Leave the tab
visible and the scene alone until the panel shows the first frame time and
frame rate. **Preview JSON** shows the report. **Download JSON** saves
`garden-benchmark.json`. If startup stalls, **Save progress** saves the partial
report. Sharing the file is a separate, manual step.

The benchmark runs on the actual scene with the current quality settings and
cache. It records elapsed times, program numbers, frame statistics and broad
graphics categories. It collects no IP address, exact GPU model, browser or
driver string, URL, screenshot, personal identifier or wall-clock timestamp.
The site still makes its normal page requests. Benchmark results stay in the
tab until you save them. No benchmark data is sent anywhere.

Version 2 keeps the previous timing fields and adds detail for partial
reports. All times are elapsed milliseconds. The benchmark adds no GPU
waits between rendering passes.

- `rendererBuild` is the public asset version shared by everyone on the
  same renderer build. Unversioned previews omit it. `initialQuality` and
  `autoQuality` describe the initial level and whether Auto was selected.
- `navigationElapsedMs` runs from navigation until the report stops or is
  saved. `navigationToLinkMs` covers startup before the shader queue.
- `navigationToFirstFrameMs` ends when the GPU signals completion of the first
  draw. This includes page loading and the optional benchmark module.
  `firstDrawMs` splits into `firstDrawSubmitMs` through the return of the
  draw call and `firstDrawWaitMs` through the existing completion check.
  Both measurements can include browser and driver delays.
- `linkQueueMs` covers the program queue. Each program's `submitMs` measures
  time spent on the main thread issuing compile and link calls. `startMs`
  is relative to the start of the queue. `linkMs` measures time from
  submission start until completion is observed. These
  durations can overlap. A program with `cardFamily` uses the corresponding
  drawing family in the garden.
- Without parallel completion queries, individual `linkMs` values stay null.
  Instead, `batches` lists program indices and elapsed time through each
  existing GPU wait. This can narrow a stall to a pair of programs.
  Graphics categories may be `Unknown` when the browser hides them.
- `cardWarmupMs` covers the initial draws of the card programs. When ANGLE
  reports D3D11, the garden waits for each family before drawing the next.
  Only this path adds `warmups` to the report. Each entry has a `cardFamily`
  number, artwork name, `submitMs` through submission and total `elapsedMs`
  through observed completion. A final null duration means that
  family was in progress when the report stopped or was saved.
  `activeWarmupMs` measures that unfinished family alone. It does not
  establish the cause of a context loss. Other backends and browsers
  that hide the renderer keep one batch and one wait for all families.
- `frames` covers about five seconds of actual draws after a second to settle.
  It includes the normal frame cap and adaptive quality. If the level
  changes, `qualityChanges` lists each new level and its offset `atMs`
  from the start of the frames stage, including the settling second. If multiple
  draws share a timestamp, FPS still counts every draw but the frame percentiles
  stay null. Paused animation still yields a startup report.

## Windows garden startup

Run **Windows garden startup** manually in GitHub Actions and select the branch
to test. This workflow builds the selected revision and serves it on the runner.
It has no publishing step. **Publish site** is separate and deploys when run manually.

Chrome and Edge each click the portfolio meadow, load the simpler plasma scene
for comparison and open the standalone garden. Each page has 90 seconds to
reach its first frame. A stuck page fails the check even if the other pages work.

Download the `garden-chrome` and `garden-msedge` artifacts within seven days.
Each includes screenshots and timed logs of browser messages, the renderer,
shader links and GPU waits. Start with the last line before a long pause.
If the browser cannot create a WebGL 2 context, the check retries with
Direct3D WARP, then SwiftShader. Check the renderer line for what actually ran.
A software pass leaves physical GPU and driver issues open.

To repeat the check locally after `npm run build`, run
`node test-support/garden-startup.mjs chrome` or use `msedge` with Edge installed.
Results go in `garden-results/`.

## Percy's Garden, the app

`/garden/` is the garden on its own, for installing on a phone. It has its own manifest,
icons and service worker, and works offline after the first visit. The build makes the page
from `garden/index.html` and the parts of `index.html` marked `garden app`, so it only
exists in `dist/`. Every file that the page, its stylesheet and its manifest name is kept
for offline use. A file that only a script loads has to be named in the page too, like the
foliage worker in `data-foliage` and the recordings in `data-sounds`.
The optional benchmark module is deliberately excluded from offline downloads.

The build names each release after a hash of those files, so there is no version to raise.
On update, the worker reuses saved assets whose bytes match the new release checksums.
For the page and any missing, changed or unreadable assets, it can use fresh files from
the browser's HTTP cache. It checks each download and retries a mismatch once from the
network. If the update fails, the previous offline copy stays available.

When you reopen the garden, the worker gives the network 250 ms to respond before
trying the saved page. On a slow connection you may see the previous release while
the app updates. Without a saved page, the worker keeps waiting for the network.
The worker lives in `/garden/` and cannot control the portfolio.

Both pages name the app's manifest, so Chrome and other Android browsers can install it
straight from the settings, on either page. The row appears once the browser allows it,
which takes a tap and about 30 seconds. On iPhone and iPad the row leads to
`/garden/#install`, which shows the steps for Add to Home Screen.

## ASCII background

The inline ASCII meadow and its “Loading” lettering appear while the first
scene loads. The flower dots cycle from one to three every 1.35 seconds.
Fireflies start moving after half a second. Both stay still for visitors
who prefer reduced motion. The first WebGL frame fades in over the meadow
as soon as it's ready.

A tap on the meadow during startup opens the garden when it's ready,
without picking anything. Scrolling, dragging or leaving the page cancels
the pending tap.

During startup, the renderer submits at most two shader programs at a time
to keep scrolling responsive. With `KHR_parallel_shader_compile` it submits
the next program as soon as either finishes. Otherwise it waits for each
pair with a GPU fence, yielding to the browser between checks.

When ANGLE reports D3D11, the garden compiles the fruiting artwork once per
crop shape. Each program sees a constant shape so the compiler can discard
the other six drawings. Berry plants draw their own clusters, so their
programs can also skip the loop over separate fruit slots, which are
always empty for berries. The shader still writes picking, color and ink in
one pass. Other graphics backends and browsers that hide the renderer keep
the combined program. Benchmark card family numbers identify batches within
a layout and can differ between layouts.

The renderer compiles shaders for other scenes when you first select them.
The current scene stays visible during that first switch. Returning to a
scene reuses its compiled shaders.

When Garden is the initial scene, one short-lived worker prepares plant
density while the browser loads fonts and compiles shaders. If the worker
is unavailable or late, the page computes the same map locally. Changing
the month also uses the local calculation.

On touchscreens, tapping into the garden requests fullscreen where supported.
If the browser declines, play continues in the tab. **Show windows** restores
the portfolio and exits fullscreen if the garden requested it.

Hold an arrow to walk and swipe the garden with another finger to look
around. The camera stops turning when you lift the swiping finger.
Hold two adjacent directions to walk diagonally. Press **Space** or tap
**Jump** with your right thumb to hop onto a raised bed. Walk across it
and step off any edge. You can pick produce even during a jump.

Percy looks up when you jump nearby. He may follow you a little way
or come over to see what you picked. Sometimes he watches a butterfly
from the edge of a bed and tries to reach it with a paw.

With a mouse, the pointer in the game is a chevron of woven vines, from the
`vine-*.png` pictures in `assets/images/garden/`. Touch screens don't load them.

While playing, the settings menu has a field of view slider, from 60° to 110°
along the screen's longer side. It starts at 90°, or up to 110° on very wide
monitors, and the browser remembers your choice.

Walk within 2.5 metres to pick produce, shake a plant, interact with a
holiday decoration or pet Percy. Reach is measured along the ground.
Shake a blooming zinnia, sunflower or marigold to scatter its petals.
Percy can brush them loose as he passes, too. Look for tiny notches at
the petal tips. In autumn, fine strokes trace the veins of tumbling leaves.

On fair days, bees and monarch butterflies visit open flowers. Pick a bloom
and the visitors look for another until it grows back. Each patch checks
the highest flowers first. A resting bee looks up its next flower only
when it needs to face it on screen.

In daylight, look along the side fences for cardinals, bluebirds and sparrows.
Step close to a bird and watch it crouch, take off and find another picket.

In autumn, a red fox rests just beyond the greenhouse. Look for the cream
tufts inside its ears and the dark band before the white tip of its tail.
Its ears flick in the wind. If you or Percy come too close, it bolts along
the cross path.

Select the harvest total to see what you picked. The browser keeps the
harvest when you close the garden. On phones
the list starts folded each time you enter the garden. The total updates
with each pick, and the list refreshes when you open it.

Ultra uses a finer character grid at the same 2× resolution cap as High. It is available
at 1.5× pixel density with a fine pointer (such as a mouse) and at 2× on any device.
At 150% desktop scaling, Ultra fits each character into 4 × 8 pixels instead of 5 × 9.
When the ground is wet, Ultra's puddles also reflect the plants, Percy, the beds, the cottage
and the sky. The other presets keep the simpler puddles.
In mist and rain, Ultra's string lights have soft halos, and a low sun sends beams through the
haze. In clear weather it is only a hint.
Gusts bend the outdoor crops in sequence, turning leaves as they pass.
The greenhouse shelters the plants inside. Reduced motion turns gusts off.
On Ultra, plant shadows also sway with the wind and get softer the farther they fall. The stored
shadows are not redrawn for this; only the place they are looked up moves.
Auto starts each scene at Ultra where available and High elsewhere. It steps
down one level after two consecutive one-second samples below 30 fps. Select Auto
again to retry the highest quality. The setting shows the active preset, whether you
or Auto chose it. On desktop it adds the measured frame rate once a second, such as
`Ultra 55 fps`.

On mobile, enable **Show FPS** in scene settings to see the preset and frame
rate in the upper-left square of the walking pad. This setting is off by default.
The pad uses initials for both automatic and manual presets, such as `H 60` for
High at 60 fps.

While walking in the garden, Medium, High and Ultra target the highest evenly
spaced frame rate up to 120 fps that the browser's refresh timing allows.
At 120 Hz the garden draws every refresh. At 165 Hz and 240 Hz it draws every
other refresh (82.5 and 120 fps respectively). The portfolio background keeps
its usual limiter, and Light always targets 30 fps.

`assets/js/background.js` runs the page; `assets/js/ascii/` holds the renderer and one file per
scene. Each scene is shaded once per character, then drawn as text. The garden estimates
how much of each character is covered by mortar, board seams or fence slats. This
reduces moiré as those details shrink into the distance. The path gradually
emphasizes every second and then every fourth grout line to keep the brick
pattern visible farther down the walk.

On Medium, High and Ultra, the garden caches motion for each flowing stroke
and floating character. In the same pass, each cell gets a 35-bit mask of
nearby strokes that could reach it. This lets every pixel in the cell skip
unrelated strokes in the 7 × 5 neighborhood. Two spare bits describe the
central 3 × 3 area. One flags flowing materials. The other tells pixels
when to check for paint, ordinary strokes, sky or snow. For floating
characters, a pixel skips the shape lookup if the character cannot
reach it even at full drift and rotation. The text pass still draws
edges and resolves overlap at screen resolution.

The three textures use about 12.4 MiB for a 960 × 270 grid. During scene
transitions or if the cache is unavailable, the text pass computes the
motion directly.

`cards.js` places plants and Percy the cat in the scene with depth sorting and
click detection. The garden groups visible cards into distance bands, then
sorts by exact distance within each band. It reuses the sorting buffers
across frames and preserves the original order for ties. The plant table
stores geometry, colors and fruit positions once. Month changes update
growth and shaking in one texel per row. Harvesting also updates the
individual pick time the shader uses to regrow that fruit.

Pick times are saved in 32 groups in `localStorage`, so closing the garden
doesn't regrow anything early. A pick rewrites only its group, after reading
what another tab may have saved there. The harvest totals are stored
separately. When the berries started ripening is kept per tab, so each visit
begins with some at every stage.

The ten plant, decoration and cat families share a placement shader. Each
fragment shader includes the drawing for one family and its shared helpers.
The `drawings` table in `assets/js/ascii/garden/draw/cards.js` lists those
helpers in declaration order. When a drawing borrows a helper from another
file, export the helper and add it to both families in the table. With
`glslangValidator` on the path, `node --test` also checks that all
shader pairs link, including those for plants out of season.

Wildlife uses the same depth and reflection passes. Each visiting family has
its own placement and drawing shaders, compiled on first sight. Its instances
use a small pose array and leave the picking buffer empty where they appear.

When the month changes, the renderer looks up programs by scene and card
family, assembling shader source only for new families. It uploads the
updated plant table in one call. Individual picks still update only the
affected rows.

Viewed from above, Percy and low crops turn toward the viewer. Carrots,
onions and bush beans start to tilt at about 35° above the soil. Each
crop has its own limit, up to 20° for the shortest plants.
Tall plants and climbing vines stay upright.
Walk through a bed and nearby stems part around you, then spring back.
Their roots stay put and their fruit moves with them.

Nearby zinnias have separate stems, leaves and blooms. Marigolds keep
their leafy base together, with a stalk for each pickable flower. Insects
land and petals fall at the same positions. Beyond arm’s reach both plants
return to a single card, which also casts their shadows at every distance.

Sunlight moves across the garden with the visitor's clock. Plants cast
soft shadows from a depth map that refreshes as the sun moves, the season
changes or produce is picked. Percy has a small moving shadow map of his
own. The garden also accounts for shade from the beds, fence, lamp posts
and greenhouse frame.

Passing clouds cast soft patches of shade across the beds. The wind carries
them over the path, dimming the sunbeams as they pass. The patches fade
under heavy cloud cover and turn off with reduced motion.

At night, the moon shares those shadow maps. Its phase, height and
position follow the date and local clock, using the time zone to estimate
location. When the moon is new or below the horizon, dim skylight and
the garden lamps keep the path visible. The greenhouse keeps its warm
lighting throughout the night.

Look closely at the greenhouse walls around dawn or in damp weather.
Drops collect on the glass, join as they run down and leave clear trails
that slowly fog over.

Short contact shadows anchor stems and low fruit to the soil and darken
the seams along the raised beds. Each row has the same columns, so shadows
can find the nearest row and column independently. When the camera is
above the beds, upward rays skip those intersection tests. Percy's
shadow follows his posture and the lift of each paw. These details fade with distance and leave picking
unchanged.

The same light samples give leaf ridges a sheen, warm backlit petals and
move highlights across rounded fruit. Brick stays matte, while the raised
beds catch light along the grain. These effects run once per character.

The garden precomputes lamp light, one bounce of indirect light and sky
visibility. When you change dates, it reuses that lighting only if every
plant's size and the holiday still match. The moon, sky and seasonal colors
update independently. To build the foliage map, the garden copies the fixed
soil pattern into each layer below the bed surface and skips empty layers
above the plants. Within each canopy it calculates density by height and
distance from the stem separately, then combines those values for each cell.

At dawn and dusk, exposed surfaces pick up the sky's colors.
Bright surfaces keep more shading detail as they approach the brightest
character. Greenhouse brick blocks lamp light, glass lets most of it through
and open doorways let it pass freely.

Look up on a clear night for an occasional shooting star. Around the
Perseids in mid-August and the Geminids in mid-December, a handful
may cross the sky together. Reduced motion keeps the sky free of meteors.

The controls include a date (garden only) and a time of day. The date sets the season, the holiday, the moon and the colors of the sunset. Changing the time turns the clock smoothly to the new hour. The garden's weather is made up from the date in `garden/weather.js`, with no outside service, unless one is picked in the menu.

When rain stops, the clouds break up before the bricks dry. Look under
the broad leaves of squash and pumpkin vines for the last drops. Sun and
wind help the puddles recede.

Fresh snow settles on the walk, beds, leaves, fence and cottage roof. Rain washes it
away faster. Today's garden remembers recent snow on this device when storage is
available. Calendar previews have their own temporary cover. Walk through snow and
look back for boot prints. Percy leaves a smaller trail of paws. Both fill in as snow falls.

While you play, rain, thunder and wind follow the weather. Rain drums on the
greenhouse roof. Cicadas call on hot summer days and crickets at night.
In stereo you can follow a bee between flowers, turn toward a bird on the
fence or hear Percy rustling a plant. Picking and footsteps have their own
sounds. Jump onto a wooden bed rim and listen for a hollow knock. Brick
clicks and soft ground gives a quieter thud.

The volume is in the scene settings. `assets/js/sound.js` mixes it with
Web Audio. It makes nothing and fetches nothing until play starts with the volume up, and
fetches each recording when it is first needed. Footsteps start loading when you
begin moving on the brick path. The portfolio itself stays silent.

Handy while developing:
`?scene=pittsburgh|garden|pillars|plasma`, `?hour=19`, `?month=6.5` (garden season, 0 = January), `?weather=storm,0.8,0.5` (kind, strength, wind)
`?phase=0.5` (full moon when above the horizon), `?dream=1` to `3` (how much the backdrop moves), `?sky=2` (pins the sunrise or sunset) and `?holiday=halloween|christmas|easter|fourth|newyear|birthday`. The garden's beds, crops and holidays are in `assets/js/ascii/garden/`.

## Credits

- Visual style inspired by Unlit Night and other 3D ASCII games. All scenes and code here are original.
- Pittsburgh buildings, rivers and bridges: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.
- Garden sounds: public domain recordings by the National Park Service (Rocky Mountain National Park) and CC0 ones by Ylmir, alxl, Wolfgang_ and Fantozzi, listed in [`assets/sounds/README.md`](assets/sounds/README.md).
- IBM Plex Mono (two small subsets): SIL Open Font License 1.1 (`assets/fonts/ibm-plex-mono-LICENSE.txt`).

## License

My modifications to this template are available for free under the [GNU GPLv3](https://www.gnu.org/licenses/gpl-3.0.en.html)

## Copyright notice

Copyright Noah Martino © 2026.
