# Kit page (`/kit`)

An interactive "What's in my bag" page. The page is one standalone HTML file; its content is edited at `/admin/kit`.

| File | What it does |
| --- | --- |
| `/admin/kit` | **Edit names, notes, specs, prices, links and Shoot day here.** No deploy needed. |
| `public/kit/content.json` | The starting content, used until the first save in admin |
| `public/kit/index.html` | The page: styles, layout and 3D |
| `public/kit/three.r128.min.js` | The 3D library. Leave it at r128: the code relies on that version. |
| `public/kit/*.woff2` | IBM Plex Mono |
| `public/kit/share.jpg` | Preview image when the link is shared, 1200 × 630 |
| `app/kit/route.ts` | Puts the content into the HTML and serves it at `/kit` |
| `src/kit` | The admin form, and saving to the `kit` table in Postgres |

Saved content wins over `content.json`. After the first save, editing an existing item in the file changes nothing on the site. Items newly added to the file still appear.

## Preview

Run `npx serve public` from the repo root and add `/kit` to the address. Opening the file directly won't show the 3D.

Pushing to `main` deploys it to mahir.photos/kit.

## Add or remove an item

- **In the list:** use "Add item" at `/admin/kit`.
- **On the desk too:** add it to `content.json` with a new `id` and `"place": "desk"`, then add the same `id` to `LAYOUT` in `index.html` with a 3D shape from `build`, plus `size`, `wide` and `tall`.
- **Remove:** items added in admin can be removed there. Built-in ones can be hidden.

If you switch to affiliate links, say so on the page and add `sponsored` to the links' `rel="noopener"`.

## Move things

Positions are in `LAYOUT` in `index.html`.

- `wide` is the desktop position and `tall` the phone one, as `[x, z, turn]`. Bigger `x` is further right, bigger `z` is further down.
- `day` holds the positions for Shoot day.
- Items in `ROW` (the top row) space themselves, so their `x` is ignored.
- `inside:'sling'` puts an item in the bag, and `slot` is its place there.

## Shoot day

Tick "Show on Shoot day" in admin. The mics, tablet and (on phones) the cable have no Shoot day position, so including one keeps the full layout.

## Parts that attach

`RIG` holds everything that fits onto the camera or phone. `need` is the part it attaches to, `home` is where it sits once fitted, and `rest` is where it floats before that. An item's `rig` list says which parts it takes.

Each visitor's build is saved in their own browser, under `kit-build` and `kit-build-phone`.

## House rules

- The 3D shapes are original illustrations. Don't copy real product designs or logos.
- Wex is the first choice of shop for camera gear.
