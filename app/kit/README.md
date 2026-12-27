# Kit page

An interactive "What's in my bag" page at `/kit`. Its content is edited at `/admin/kit`.

| File | Purpose |
| --- | --- |
| `public/kit/content.json` | Starting content, used until the first save in admin |
| `public/kit/index.html` | Page styles, desk layout and 3D |
| `public/kit/three.r128.min.js` | Three.js. The page relies on r128, so don't upgrade it on its own |
| `public/kit/still-*.webp` | Shown instead of the 3D when WebGL isn't available |
| `public/kit/share.jpg` | Link preview image, 1200 × 630 |
| `app/kit/route.ts` | Adds the content to the HTML and serves it |
| `src/kit` | Admin form, and the `kit` table in Postgres |

Saved content overrides `content.json`. After the first save, changing an existing item in the file has no effect, but new items added to it still appear.

## Preview

Run `npx serve public` and open `/kit`. This uses `content.json`, not the database.

## Add an item

To add it to the list only, use "Add item" at `/admin/kit`.

To put it on the desk as well:

1. Add it to `content.json` with a new `id` and `"place": "desk"`.
2. Add a 3D model for it to `build` in `index.html`.
3. Add the same `id` to `LAYOUT`, with `model`, `size`, `wide` and `tall`.

## Layout

- `wide` and `tall` are the desktop and phone positions, as `[x, z, turn]`. `x` goes right and `z` goes down.
- `day` is the position for Shoot day.
- Items in `ROW` space themselves, so their `x` is ignored.
- `inside` puts an item in the bag, and `slot` is its place there.
- The mics, the tablet and (on phones) the cable have no `day` position. If one is on Shoot day, the full layout is used.

## Attachable parts

`RIG` lists the parts that attach to the camera and phone. `need` is the part it attaches to, `home` is its attached position and `rest` is where it floats before that. An item's `rig` lists the parts it takes.

Visitors' builds are saved in their browser under `kit-build` and `kit-build-phone`.
