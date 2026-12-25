<h1 align="center">Hi, I’m Zev Yirmiyahu 👋</h1>

<p align="center">
  Software engineer, math educator, and author in West Virginia.<br />
  <strong><a href="https://www.zev-yirmiyahu.life/">Explore my 3D desk</a></strong> ·
  <a href="#run-it-locally">Run it locally</a> ·
  <a href="#behind-the-scenes">Behind the scenes</a>
</p>

<p align="center">
  <a href="https://www.zev-yirmiyahu.life/#about">
    <img src="dist/art/rats.webp" width="300" alt="Low-poly models of my pet rats, Coffee and Poppy" />
  </a>
  <br />
  <em>Coffee is on the left. Poppy is on the right.</em><br />
  <a href="https://www.zev-yirmiyahu.life/#coffee">Looking for the kind of coffee that comes with ice?</a>
</p>

## Take a spin

I built my portfolio around a little 3D desk. Drag it around, then try the lamp. I left it on for you.

| On the desk                                          | Where it takes you                                                                                                                                    |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🪴 [Plant](https://www.zev-yirmiyahu.life/#about)    | Meet Coffee and Poppy below my bio. Hover over each rat to see who’s who.                                                                             |
| ⌨️ [Keyboard](https://www.zev-yirmiyahu.life/#stack) | Pick one of 15 technologies and watch its logo light up.                                                                                              |
| 🖥️ [Monitor](https://www.zev-yirmiyahu.life/#work)   | Pull a game cartridge forward, flip it over to spot the Java logo, or open the repo below it.                                                         |
| 📚 [Books](https://www.zev-yirmiyahu.life/#books)    | Play **Japan Town**, spin a saddle surface in **Surface Explorer**, or try a German word-order puzzle.                                                |
| 🧊 [Cup](https://www.zev-yirmiyahu.life/#coffee)     | Make an iced Americano, latte, mocha, or cappuccino. Add up to four shots, tilt the cup to see the ice, and take five sips. The sixth tap refills it. |

**One more stop** 🦇 [Head underground](https://www.zev-yirmiyahu.life/#cave) and zoom in on the stream beneath the mountain shrine.

<details>
<summary>Mouse, touch, and keyboard controls</summary>

- Hold a spinning model to pause it. Drag to rotate and release to resume. The desk, tech display, cup, and cartridges take 72 seconds per turn. The cave swings through 30° and back. Reduced motion pauses automatic rotation.
- Focus the desk, tech display, or cup. Use **←** and **→** to turn it, **Home** to reset, and **Enter** to open projects, cycle logos, or take a sip.
- Select a cartridge to bring it closer. On small screens this also reveals the project description. Select it again or press **Esc** to put it back.
- In the cave, use the arrow keys to look around and **+** or **−** to zoom. Press **Esc** to close the enlarged view.

</details>

## Run it locally

The whole site lives in [`dist/`](dist/). From the project root, start a static server with Python 3.

```sh
python3 -m http.server 8000 --directory dist
```

Open [localhost:8000](http://localhost:8000/) in a modern browser. The models load over HTTP. The site is ready to run without a build step, database, or npm install.

### Edit and check

| To change                                                              | Open                                                                                     |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Page content, navigation, and layout                                   | [index.html](dist/index.html) and [style.css](dist/style.css)                            |
| Contact links, tech descriptions, book activities, and coffee controls | [page.js](dist/page.js)                                                                  |
| Desk lighting, selected logos, coffee recipes, and model controls      | [model.js](dist/model.js) and [software.js](dist/software.js)                            |
| Rat animations, cartridge labels, or the cave camera                   | [rats.js](dist/rats.js), [cartridges.js](dist/cartridges.js), or [cave.js](dist/cave.js) |
| Analytics and consent                                                  | [analytics.js](dist/analytics.js)                                                        |

Run `npm ci` once to install the development tools, then `npm run check` to check formatting and linting. Use `npm run format` and `npm run lint:fix` to apply fixes. The [VS Code settings](.vscode/settings.json) use the Prettier and ESLint extensions on save.

### Publish on DigitalOcean

Choose **Static Site**, use the repository root as the source, and set the output directory to **`dist`**. Leave the build command blank. The entry point is `index.html`.

- Serve `.dat` files as ordinary binary files. The browser decompresses their contents, so leave the stored files’ `Content-Encoding` unset.
- When updating a versioned script or stylesheet, bump its `?v=` value in the referring file so returning visitors get the new version.
- Google Analytics loads on the production homepage only after opt-in. Localhost and preview hosts stay excluded. Visitors can change their choice under **Privacy** in the footer. Keep [Enhanced measurement](https://support.google.com/analytics/answer/9216061) off to avoid automatic interaction tracking. View reports in [Google Analytics](https://analytics.google.com/).

## Behind the scenes

The browser loads each scene as it approaches the viewport. The desk, tech display, and cup use WebGL with a software fallback. The rats, cartridges, and cave use the local Three.js bundle. If WebGL 2 is unavailable, the [art folder](dist/art/) supplies their fallback images.

<details>
<summary>Rebuild the rats, cartridges, or coffee ingredients</summary>

After `npm ci`, run just the command for the model you changed. Each script writes its output to [`dist/models/`](dist/models/).

| Command                       | What it makes                                                   |
| ----------------------------- | --------------------------------------------------------------- |
| `node source/rats.mjs`        | Coffee and Poppy in `rats.glb`                                  |
| `node source/cartridge.mjs`   | The shared shell in `cartridge.glb`                             |
| `node source/ingredients.mjs` | Ice cubes, cold foam, and chocolate ribbon in `ingredients.dat` |

The browser combines the extra ingredients with `mocha.dat` and wraps the [GITBUCKS COFFEE decal](dist/models/gitbucks.png) around the cup. The fallback images are separate renders, so update them separately if the models change.

</details>

<details>
<summary>Rebuild the Blender scenes</summary>

Edit [the desk](source/study/study.blend), [tech display](source/tech/tech.blend), or [coffee cup](source/mocha/mocha.blend) in Blender. Preserve object prefixes and material names so the exporter can assign click targets and shaders. The browser adds effects such as moving liquid and glass highlights.

The export tools target Linux with Blender 4.3, Python 3 with NumPy, g++ with OpenMP, and the Embree 4 runtime (`libembree4.so.4`). Build the lighting tool once, then export only the scenes you changed.

```sh
bash source/bake/build.sh
bash source/build.sh study
bash source/build.sh tech
bash source/build.sh mocha
```

Exports replace the matching `.dat` and `.json` files in `dist/models/` and write intermediate files in the scene’s source folder. The [cave model](dist/models/cave.glb) loads directly and has its own lighting and water effects in [cave.js](dist/cave.js).

</details>

<details>
<summary>Colors, artwork, and credits</summary>

- Charcoal `#191A1C` and neon yellow `#F1FF00` pair with Space Grotesk, IBM Plex Sans, and DM Mono. The [fonts and their licenses](dist/fonts/) are served locally.
- The [West Virginia outline](dist/mark.svg) uses simplified Census boundary data from us-atlas.
- The cartridges use menu art from [Super Mario Survival](https://zevyirmiyahu.github.io/super_mario_survival/), [Dragon Ball Z Fighter](https://zevyirmiyahu.github.io/DragonBallZ-Fighter/), and [Pac-Man](https://zevyirmiyahu.github.io/Pac-Man/). The [Java logo](https://github.com/devicons/devicon/blob/master/icons/java/java-original-wordmark.svg) comes from Devicon.
- The [Devicon](dist/vendor/devicon.LICENSE.txt) and [Three.js](dist/vendor/three.LICENSE.txt) licenses live alongside the local vendor files.

</details>
