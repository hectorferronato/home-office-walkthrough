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

## Garage and door swings

Select **Garage** to stand inside the personnel entry and look toward the parked white crossover. The connecting door is hinged on the storage side, on the garage face of the partition. Its modeled 80° stop clears the outward-swinging storage leaf. The storage door is hinged on the yard-side jamb. Select **Driveway** and **Open overhead door** to start outside. The four sections lift on curved tracks and park under the ceiling. Enter beside the car on your right and continue through the garage entry into the office. Each of the three doors has its own button. The ten-foot driveway apron is an illustrative walkable approach. Swipe the bottom control strip sideways or tab between its buttons.

The retained bay is 10 ft 3 in wide. The front wall is at plan Y = 39 ft, leaving approximately 19 ft 2½ in of clear parking depth beyond the modeled 6 in partition. The 8 × 7 ft overhead door, black walls and ceiling, gray flake epoxy, and white electric crossover are modeled in feet. The original unbadged vehicle approximates a Model Y at 189 in long and 84 in across the mirrors. Side-door offsets, lighting, flat slab and vehicle shape are visual estimates. Edit garage dimensions and parking position in config.json.
