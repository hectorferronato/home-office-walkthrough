# Home office walkthrough

An editable Three.js walkthrough of a home office, play area, gym and storage room. Open the entry, desk, webcam, yoga mat or overhead view. Use WASD or the arrows to walk and drag to look around.

## Run locally

From this repository folder, run:

    python3 -m http.server 8277 --bind 127.0.0.1

Open http://127.0.0.1:8277/ in a browser with WebGL 2.

## Edit the room

Edit furniture, storage bounds and light positions in `layout.json`. Dimensions are in feet unless labeled otherwise. The origin is the inside rear-left corner. X increases to the right and plan Y increases toward the garage. Edit paint colors, openings and camera presets in `config.json`. Save your edits and refresh the local page to see them.

## Publish with GitHub Pages

Push this repository to GitHub. In **Settings → Pages**, choose **Deploy from a branch**, select **main** and **/(root)**, then save. GitHub supplies a site URL and publishes later commits pushed to main at the same URL. Edit this repository for future published revisions. The HTML, JavaScript, textures and Three.js library are served directly from the repository.

## Licenses

The project uses the MIT license in LICENSE. Three.js and its bundled helpers use the license in vendor/THREE-LICENSE.txt. Image credits are in assets/PHOTO-CREDITS.md.
