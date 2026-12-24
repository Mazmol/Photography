# Upload to Photo Blog

Apple Shortcut for uploading photos to a self-hosted [EXIF Photo Blog](https://github.com/sambecker/exif-photo-blog).

## Install

1. Delete any earlier copy of **Upload to Photo Blog**, then AirDrop or open `Upload to Photo Blog.shortcut` on iPhone, iPad, or Mac.
2. When Shortcuts asks, enter:
   - Site URL, for example `https://mahir.photos`
   - Admin email (`ADMIN_EMAIL`), with the same capital letters as the site
   - Admin password (`ADMIN_PASSWORD`)
3. Allow Photos and network access.

On iPhone, check that the keyboard did not capitalize the first letter of the email. The site compares the email exactly.

To change those values later, open the shortcut and edit the three Text actions at the top. The admin email is case-sensitive.

## Use

1. Share one or more photos to **Upload to Photo Blog**, or run the shortcut and pick photos. JPEG, PNG, HEIC, and other image files are accepted.
2. Choose visibility: Private, Public, or Hide from feeds.
3. Optionally enter a title and comma-separated tags, for example `street, night`.
4. The shortcut signs in, uploads each file, and shows the photo page URLs. A missing photo id means the site rejected the upload, and the shortcut shows that error instead of a blank `/p/` link.

Leave title or tags blank to let the site fill them from EXIF or AI, when those features are configured.

Every selected photo is converted to JPEG with metadata preserved, including iPhone HEIC shots plus JPEG, PNG, TIFF, and other image types the Shortcuts app can open. The blog accepts JPEG uploads.

## What it calls

The shortcut uses the same admin credentials and import API as `scripts/photo-import.mjs`:

- `GET /api/auth/csrf`
- `POST /api/auth/callback/credentials`
- `GET /api/auth/session`
- `POST /api/import/presign`
- Storage upload: presigned PUT for MinIO, S3, or Cloudflare R2; Vercel Blob client upload when the site uses Blob
- `POST /api/import/add` with `uploadUrl`, optional `title`, optional `tags`, and `visibility`

Uploads default to Private in the menu so you can review them in `/admin` before publishing.

## Rebuild

```sh
python3 shortcuts/build_upload_shortcut.py "shortcuts/Upload to Photo Blog.unsigned.shortcut"
shortcuts sign --mode anyone \
  --input "shortcuts/Upload to Photo Blog.unsigned.shortcut" \
  --output "shortcuts/Upload to Photo Blog.shortcut"
```
