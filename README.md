# Zev Yirmiyahu • Charcoal portfolio

The site uses charcoal `#191A1C`, neon yellow `#F1FF00`, Space Grotesk headings and IBM Plex Sans body text. DM Mono is used for small labels. Fonts are served locally with licenses in `dist/fonts/`. The West Virginia mark is an outline simplified from Census boundary data via us-atlas. It appears inline in the header and in `dist/mark.svg` for the browser tab.

## Run the site

The complete website is in `dist/`. Serve that directory with a local static web server, for example by running `python3 -m http.server 8000 --directory dist` in the folder containing this document. Visit http://localhost:8000/ in a current browser. The 3D views fetch local model files over HTTP.

The website needs no build step, third-party web requests, API keys or database. For your own hosting, copy the contents of `dist/` to the web root. Serve the .dat files as ordinary binary data. They are compressed within the app, so avoid setting Content-Encoding to gzip for the stored files themselves. The review build includes a noindex tag in index.html. Remove the tag when you want search engines to index a public release.

## Interactive objects

- The desk and coffee rotate clockwise, and the tech stack rotates counterclockwise. Each takes 72 seconds per turn. The cave swings through 30° every 10 seconds and reverses. Press and hold to pause, drag to change the view, then release to resume. Reduced motion disables automatic rotation.
- Home opens with the interactive desk. The About me button and the plant both lead to the About section, which includes the biography and expandable experience, education, and resource details.
- The two rats below the About dropdowns blink, sniff, and turn toward the pointer. They pause offscreen and when reduced motion is enabled.
- The desk monitor opens the projects section, the keyboard opens the tech stack, and the books open the bookshelf. Tap the lamp for lighting and the drink for Coffee.
- The cartridges in Selected work rotate once every 72 seconds in alternating directions. Hold one to pause it, drag to turn it, and release to resume. Click or tap a cartridge to bring it forward. On narrow screens, this also reveals its description. Select it again or press Escape to put it back. Each title links to the GitHub repository for the cartridge above it.
- Open the Japanese book to play Japan Town or the mathematics book to launch Surface Explorer. Both activities appear below the practice questions.
- Select any of the 15 technology names or logos to see how Zev uses it. Choosing a name rotates the display to the matching side. Use the arrow keys to move through the list.
- Five taps empty the drink. Tap again to refill, or use the circular refill control at any time. Drag to rotate without sipping.
- Arrow keys rotate a focused model. Home restores its angle. Enter activates the focused scene.
- In Caving, drag to look around the diorama, use + and − to zoom, or open the larger view. Escape closes it. The water stays still when reduced motion is enabled.

## Files to edit

- `dist/index.html` contains the portfolio, navigation, and biography.
- `dist/style.css` controls the responsive layout, colors, and typography.
- The stylesheet and scripts in `dist/index.html` have versioned URLs. When updating those files on a cached host, change the matching `?v=` values so returning visitors get the new files with the HTML.
- `dist/page.js` contains the skill descriptions, book exercises, language quiz, math explorer, and coffee controls.
- `dist/model.js` handles lighting, the cup emblem and glass, liquid movement, picking, and WebGL drawing. `dist/software.js` is the browser fallback.
- `dist/models/` contains ready-to-use compressed mesh data, scene metadata, and the Octocat mark.
- `dist/cave.js` loads the original `dist/models/cave.glb` on approach and adds lighting, water movement and camera controls. It uses a local Three.js r160 bundle with GLTFLoader in `dist/vendor/`. The cave is independent of the Blender export scripts below. Browsers without WebGL 2 show `dist/art/cave-model.webp`, a still rendered from the model.

## Formatting and linting

Run `npm ci` at the repository root to install the development tools. Open this folder in VS Code with the Prettier and ESLint extensions enabled. Prettier formats the site on save. ESLint checks JavaScript and HTML and applies available fixes on explicit saves.

Use `npm run check` to verify the project, `npm run format` to format files, and `npm run lint:fix` to apply lint fixes. Prettier skips the exported files in `dist/models/`.

The HTML settings keep closing tags together for VS Code. The `prettier-ignore` comments preserve the spacing before punctuation next to inline elements.

## Editing the 3D models

Edit the cartridge shell in `source/cartridge.mjs` and run `node source/cartridge.mjs` after `npm ci` to rebuild `dist/models/cartridge.glb`. All three cartridges share the same geometry and renderer. The front labels in `dist/cartridges.js` use local copies of the menu artwork for [Super Mario Survival](https://zevyirmiyahu.github.io/super_mario_survival/), [Dragon Ball Z Fighter](https://zevyirmiyahu.github.io/DragonBallZ-Fighter/), and [Pac-Man](https://zevyirmiyahu.github.io/Pac-Man/). The back uses the [Java logo from Devicon](https://github.com/devicons/devicon/blob/master/icons/java/java-original-wordmark.svg), with its license in `dist/vendor/devicon.LICENSE.txt`.

The cartridge controls in `dist/model.js` work while WebGL loads, in file previews, and when WebGL is unavailable. The CSS fallback uses `dist/art/cartridges.webp`, a strip of four equal-sized renders showing the three front labels in display order followed by the common back.

Edit the rats in `source/rats.mjs` and run `node source/rats.mjs` after `npm ci` to regenerate `dist/models/rats.glb`. Their lighting and motion live in `dist/rats.js`. The static fallback in `dist/art/rats.webp` is a separate render of the pair.

Open `source/study/study.blend`, `source/tech/tech.blend`, or `source/mocha/mocha.blend` in Blender. These are the editable meshes. The browser adds the final material effects, including the Octocat decal, liquid, glass highlights and surface grain. A Blender viewport preview will look different. Preserve object prefixes and material names because the exporter uses them to assign click targets and shaders.

The optional re-export tools target Linux with Blender 4.3, Python 3 with NumPy, g++ with OpenMP, and the Embree 4 runtime (libembree4.so.4). The website itself runs independently of these tools. From the directory containing this README, build the lighting tool once, then run the command for each model you changed.

```sh
bash source/bake/build.sh
bash source/build.sh study
bash source/build.sh tech
bash source/build.sh mocha
```

An export replaces the matching .dat and .json files under `dist/models/`. The bake writes local working files in that model’s source directory. Keep the original ZIP as a clean backup.
