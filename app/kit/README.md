# Kit page (`/kit`)

An interactive "What's in my bag" page. It is one standalone HTML file, separate from the rest of the Next.js app.

| File | What it does |
| --- | --- |
| `public/kit/index.html` | The whole page: content, styles and 3D. **Edit this one.** |
| `public/kit/three.r128.min.js` | The 3D library. Leave it at r128: the code relies on that version. |
| `public/kit/*.woff2` | IBM Plex Mono |
| `public/kit/share.jpg` | Preview image when the link is shared, 1200 × 630 |
| `app/kit/route.ts` | Serves the HTML file at `/kit` |

## Preview

Run `npx serve public` from the repo root and add `/kit` to the address. Opening the file directly won't show the 3D.

Pushing to `main` deploys it to mahir.photos/kit.

## Edit an item

Search `index.html` for `CONTENT: edit this part`. Each line in `KIT` is one item:

- `name`, `role`, `note`: the text. `short` and `tiny` are shorter labels for small screens.
- `spec`: the table, as `{Label:'value'}`. Use `{}` for none.
- `shops`: `shop(['Shop name','£price','https://link'], ...)`. Use `[]` for none. The first one is the main button, and its price shows in the list.
- `checked`: when prices were last checked, for example `'December 2026'`.

If you switch to affiliate links, say so on the page and add `sponsored` to the links' `rel="noopener"`.

## Add or remove an item

- **List only:** add a line with no `model`. It needs at least one shop.
- **On the desk:** it needs a 3D shape in `build`, plus `model`, `size`, `wide` and `tall`.
- **Remove:** delete its line, then take its `id` out of `SETS` and `ROW`.
- `lens`, `battery` (the MagGo) and `tripod` are also camera or phone parts. To remove one, delete it from that item's `rig` list too.

## Move things

- `wide` is the desktop position and `tall` the phone one, as `[x, z, turn]`. Bigger `x` is further right, bigger `z` is further down.
- `day` holds the positions for Shoot day.
- Items in `ROW` (the top row) space themselves, so their `x` is ignored.
- `inside:'sling'` puts an item in the bag, and `slot` is its place there.

## Shoot day

`SETS`, just below `KIT`, lists the item ids that stay on the desk.

## Parts that attach

`RIG` holds everything that fits onto the camera or phone. `need` is the part it attaches to, `home` is where it sits once fitted, and `rest` is where it floats before that. An item's `rig` list says which parts it takes.

Each visitor's build is saved in their own browser, under `kit-build` and `kit-build-phone`.

## House rules

- The 3D shapes are original illustrations. Don't copy real product designs or logos.
- Wex is the first choice of shop for camera gear.
