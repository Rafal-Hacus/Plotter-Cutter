# Plotter Cutter

Print-and-cut sheet builder for a Skycut plotter with SignCut-style registration marks: nested sticker sheets with
kiss and die (easy-peel) cut lines, business cards, vouchers, card decks, Morgana CardXtra, guillotine sheets,
vinyl and pen cutting, SVG to PLT, and a PLT modifier.

Everything runs in the browser; the page loads nothing from other sites. Only what you choose to keep (saved
settings, the background library, your fonts) is stored on the app's own server.

## Running in Portainer

The image is published to `ghcr.io/rafal-hacus/plotter-cutter` by GitHub Actions (for normal PCs/servers and for
ARM boards like a Raspberry Pi or many NAS boxes) on every push to the default branch once all checks pass, so Portainer only pulls it.

1. **Stacks → Add stack**, name it e.g. `plotter-cutter`.
2. **Repository**: URL `https://github.com/Rafal-Hacus/Plotter-Cutter`, reference `refs/heads/main`, compose path
   `docker-compose.yml` (Portainer's default). Optionally switch on GitOps updates with **Re-pull image**, so every
   push to `main` redeploys. (Or **Web editor**: paste the contents of [`docker-compose.yml`](docker-compose.yml).)
3. **Deploy the stack**. No variables are needed (optional: `HOST_PORT` if 8080 is taken).
4. Open `http://<server>:8080`. The first visit shows **Set up the login**: enter the setup code from the
   container log (**Containers → …plotter-cutter… → Logs**), then choose a user name and password. The login is
   stored (hashed) in the data volume.
5. **Use HTTPS for the AI**: browsers only let a page use the graphics card and more than one processor core when
   it is opened over HTTPS (or as `localhost`). Over `http://<server-ip>:8080` the AI works, but on one core. Put
   the app behind your HTTPS reverse proxy or tunnel, set `COOKIE_SECURE=true` and `TRUST_PROXY=true`, and make
   sure the proxy passes the app's `Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy` headers through.
   The app shows a note when either is missing.

Instead of the setup page you can fix the login in the stack's **Environment variables**: `AUTH_USERNAME` and
`AUTH_PASSWORD` (8+ characters, avoid the `$` sign) or `AUTH_PASSWORD_HASH`; these always win. To make a hash, open
the running container (**Console → Connect**, `/bin/sh`) and run `node server/hash-password.js`.
Forgot the password? Set `AUTH_PASSWORD` in the stack, or in the container console run `rm /data/auth.json` and
restart the container to get the setup page (with a new code in the log) again.

- **Updating**: in the stack, **Update the stack** with **Re-pull image** switched on. Saved settings are in the
  `plotter-data` volume and stay. To update only when you choose, set `IMAGE` to a version tag
  (e.g. `ghcr.io/rafal-hacus/plotter-cutter:0.3.0`, published from git tags `v0.3.0`).
- **If the image can't be pulled** (`denied` or `unauthorized`): images of a private repository are private on
  GitHub. Either make the package public (GitHub → your profile → Packages → plotter-cutter → Package settings →
  Change visibility; the image contains no secrets), or add the registry in Portainer: **Registries → Add registry →
  Custom**, URL `ghcr.io`, your GitHub user name and a personal access token with the `read:packages` scope.
- The stack is for a normal Docker environment in Portainer (not Swarm). Images exist for amd64 (PCs, servers),
  arm64 (Raspberry Pi 4/5 with a 64-bit OS, most NAS) and arm/v7 (32-bit Raspberry Pi OS).

## Running with Docker Compose

```bash
cp .env.example .env
```

Edit `.env` if you want to fix the login there (otherwise the first visit shows the setup page; the setup code
is in `docker compose logs`). Then:

```bash
docker compose up -d
```

That pulls the published image. To build it from this checkout instead:

```bash
docker compose -f docker-compose.yml -f compose.build.yaml up -d --build
```

Open http://localhost:8080 (or the computer's address on your network) and sign in.

- Saved settings (`/data/presets.json`), the background library (`backgrounds.json`, `backgrounds/`), your fonts
  (`fonts.json`, `fonts/`) and the login (`auth.json`) live in the `plotter-data` Docker volume, so they survive
  updates and restarts. Back up the whole folder with:

  ```bash
  docker compose cp plotter-cutter:/data ./plotter-data-backup
  ```

- Changing the password signs everyone out. Wrong passwords lock an address out for 15 minutes after 5 tries.
- Over the internet, put it behind a reverse proxy with HTTPS (Caddy, Traefik, nginx) and set
  `COOKIE_SECURE=true` and `TRUST_PROXY=true`.
- The container runs as a normal user on a read-only filesystem with no extra privileges; only `/data` is writable.

### Settings

| Variable | Default | |
| --- | --- | --- |
| `AUTH_USERNAME` | `admin` | user name for signing in |
| `AUTH_PASSWORD` / `AUTH_PASSWORD_FILE` / `AUTH_PASSWORD_HASH` | (setup page) | the password, a file holding it (Docker secrets), or its hash from `node server/hash-password.js` |
| `HOST_PORT` | `8080` | port on the host (compose) |
| `IMAGE` | `ghcr.io/rafal-hacus/plotter-cutter:latest` | image to run (compose) |
| `PORT` | `8080` | port inside the container |
| `SESSION_DAYS` | `30` | how long a sign-in lasts |
| `COOKIE_SECURE` | `false` | `true` behind HTTPS |
| `TRUST_PROXY` | `false` | `true` behind a reverse proxy that sets `X-Forwarded-For`: the lockout then counts the address the proxy saw (the last one in the header), the cookie is HTTPS-only when `X-Forwarded-Proto` says `https`, and a proxy that rewrites `Host` is fine when it sends `X-Forwarded-Host` |
| `SESSION_SECRET` | generated into `/data` | key for signing sessions |
| `AUTH_DISABLED` | `false` | local development only: no login at all |

## Perforated die cut (business cards, winietki)

**Perforated die cut (no cutting mat)** under Business cards cuts every cut line in pieces with small uncut
bridges (default: 6 mm cuts, 0.8 mm bridges). The sheet stays in one piece while it feeds through the plotter
without a mat; afterwards the cards pop out by hand. Bridges sit only on straight edges and every corner (square or
rounded) is cut through, so the cards come out with clean corners; the small waste pieces between cards keep a
bridge too, so nothing falls into the plotter. **Bridges** chooses where they go: **along the edges** (spread evenly, corners cut through) or **near the
corners** (one bridge a set distance from each corner, default 2 mm, and the edges cut all the way through).
Works with straight lines across the sheet and with a rectangle
(or rounded rectangle) around each card. Set the die cut force to go all the way through the card.

## Edit a picture for print (Print sheets)

In **Print sheets**, every picture has **Edit picture (fit, rotate, AI)**. The editor shows the chosen format
with its bleed (red line = cut, shaded edge = bleed):

- **Fit inside / Fill / Stretch**, rotate by 90°, straighten, resize (slider or scroll), move (drag), and stretch
  the height separately. **Safe margin** (green dashed line) keeps Fit and Stretch that far inside the cut.
- Stretch first, the way you want it; filling the bleed and the margin always comes last, on **Make the page**.
- **Empty parts of the page**: **AI** continues the picture into the bleed and wherever the picture doesn't reach
  (e.g. a square ChatGPT image on an A5 flyer), or **white**. The picture itself is never changed.
- **AI upscale** (×2 or ×4) when the print resolution is low. Scaled back down, the result matches the original,
  so it only adds sharpness and never changes what's in the picture (text included).
- **Make the page** shows the finished page at 300 dpi; **Use it** puts it on the sheet with its crop marks. The
  original and the settings are kept, so **Edit** again starts from them.

The same editor is in **Business cards, Vouchers, Guillotine, Card deck and Morgana CardXtra** (**Edit picture** next
to each picture, on the card size plus the bleed setting; **Undo the edit** goes back to the original and the
scaling settings) and for the **Winietki** background (**Edit the background**, on the winietka plus 2 mm bleed).

### The AI

It runs in a background thread, so the page stays responsive while it works, and it shows what it's doing
(downloading the model with progress, then tiles done). Without a graphics card it uses several processor cores:
the server sends the cross-origin isolation headers that this needs.

Everything runs in the browser, on the computer's graphics card (WebGPU) when it has one, else on the processor;
nothing is uploaded. The models come with the app (about 85 MB, downloaded once and kept in the browser, also over
reloads; over plain `http://<ip>` browsers don't allow that):

- **MI-GAN** (Picsart AI Research, MIT licence) for filling. It works on 512 px tiles at full resolution, growing
  the picture outwards 64 px at a time next to the real picture, so the fill keeps the picture's sharpness and
  texture. Each tile runs three times (as is and mirrored both ways) and keeps the middle value per pixel, which drops
  the odd stray bits the model makes up; near the picture, plain backgrounds stay plain and the fill only uses colours
  found next to it.
- **ESRGAN thick ×2 / ×4** (UpscalerJS, MIT licence) for upscaling, followed by back-projection so the result
  stays true to the original.



In **Winietki**, set **Cards from** to **A list of names** and type or paste the names, one per line. Each name
becomes a card of the size you set (flat, before folding).

- **Background library** (with the server): backgrounds you uploaded once, e.g. birthday or wedding designs, each
  stored with its card settings (size, font, text size and colour, name position, fold). Click one, paste the
  names, export. To add one: load the background, set the card up, then **Add current background…**; **Save card
  settings to it** updates a stored one.
- **Move the name**: shift the name from the middle of its half (+ right, + down), e.g. to clear a design element.
- **Background graphic** (image or PDF, shared by all cards): it fills each card plus **2 mm bleed** on every side.
  Without a background the cards are plain white with no bleed.
- **Font**: Montserrat, Playfair Display or Great Vibes (all with Polish letters), or load your own TTF/OTF.
  Long names are set smaller so they fit.
- **Fold**: turn on the dashed fold line for a standing card. With a horizontal fold the name sits in the middle
  of the lower half, and upside down in the upper half when **Name on both halves** is on, so it reads from both
  sides. The fold perforation has its own cut and gap settings, separate from the perforated die cut.
- Cut like business cards: straight lines or a (rounded) rectangle per card, optionally as a **perforated die cut**.
- The names stay as real text in the print PDF.
- **Line up the cut by → Start dot, no sensor (like vinyl)**: the print gets a cross-hair dot at the bottom right
  instead of registration marks, and the PLT has no mark reading. Put the sheet in, move the knife tip onto the
  centre of the dot, set the origin there and send the PLT (the file name ends in `-nosensor`). Because the dot is
  printed with the cards, printer margins don't matter. If every sheet is off by the same amount, correct it with
  **Cut shift X / Y**. Use this when the sensor skews the lines: the PLT lines themselves are checked to be exactly
  straight (every piece of a line on the same coordinate) by the tests.

## Saved settings

The panel at the top of the side panel saves the current mode and every setting (cut lines, forces and speeds,
sheet, layout, card sizes, bleed, CardXtra size, back-side shift, …) on the server under a name. Picking one from
the list switches to its mode and applies everything. **Make default** loads it when the app opens. After an edit,
the panel shows *changed*; **Update** saves the edit into the selected one. Loaded files (SVGs, PDFs, images) are
not part of saved settings.

## Getting started (development)

Needs Node.js 22 or newer.

```bash
npm install
```

```bash
npm run dev
```

Open the address it prints (http://localhost:5173). Saved settings need the server too: run
`AUTH_DISABLED=true npm start` in a second terminal and start the dev server with `PC_SERVER=http://localhost:8080 npm run dev`.

For a version to keep or host anywhere:

```bash
npm run build
```

The finished app is in `dist/`; serve that folder with any static web server (it works from a subfolder too).
It needs to be served, not opened as a file, because the browser won't load modules from `file://`.
`npm run preview` serves the build locally.

## Checks

| Command | What it does |
| --- | --- |
| `npm run lint` | ESLint, including undefined names across modules |
| `npm test` | Unit tests (Vitest) for the geometry, PLT, zip, sanitizer, image and marks code, and the server (login, lockout, sessions, file access, saved-settings API) |
| `npm run test:e2e` | Browser tests (Playwright) against the production build |
| `npm run check` | All of the above plus the build |

The browser tests check what reaches the plotter: the easy-peel line sits the set margin outside the kiss line
(±0.06 mm), stickers keep their spacing, the PLT traces the cut SVG to 1/40 mm, the PLT modifier keeps every outline,
cards from images find their bleed per side, Morgana fills its 20 slots, a hostile SVG runs nothing, no mode
throws errors or makes outside requests, and signing in, saving, picking, updating, defaulting and deleting saved
settings works against the real server.

`tests/golden/` holds exported cut files (SVG and PLT) for fixed inputs, compared byte for byte. If one changes on
purpose, look at the difference first, then refresh them:

```bash
UPDATE_GOLDEN=1 npm run test:e2e -- golden
```

CI (GitHub Actions, on every push and pull request) runs all checks and starts the stack from `docker-compose.yml` (built from that commit) and smoke-tests it. Only when all of that passes on the default branch (or a `v*` tag) does it publish the image to GitHub's container registry (`publish.yml`, which can also be run by hand for any branch).

## Notes on the cut paths

- The easy-peel (die) line is the kiss outline grown by the margin. Notches narrower than "join cut lines closer
  than" are filled in and rounded; set it to 0 to follow every notch.
- PLT: 40 units per mm, origin at the centre of the bottom-right registration mark, X up the sheet, Y to the left.
  With a blade offset set, the blade tip stays within 0.07 mm of the line. Set the cutter's own blade offset to 0,
  otherwise corners are compensated twice.
- Each PLT starts with a short V cut along the printed start arrow (outside the marks) to set the blade direction.

## Pieczątki (rubber stamps, xTool P2 laser)

**Pieczątki** makes rubber stamps as an xTool Studio project (`.xs`) that opens with everything set. Add a stamp by
typing it in the editor (bold, italic, underline, a size in pt and an alignment per line; the text either fits the
stamp (the pt sizes set the proportions, the stamp shows the size the letters came out at) or is set as typed in pt;
when a long line fills the width first, the lines spread over the height; fonts: Arial-like Liberation Sans,
Times-like Tinos, Courier-like Cousine, Roboto, Open Sans, Montserrat, Playfair, Great Vibes, or **your own font
files**, kept on the server under **Your fonts**; a family without bold or italic gets a made-up one) or from an SVG
(filled shapes and stroked lines; text in the SVG has to be converted to outlines). **Client proof PDF** prints every
stamp at its real size on A4 (as it stamps, with its size, copies and a 50 mm check line). Sizes:
Wagraf B1s 28 × 12, B2 39 × 15, B3 48 × 19, B4 59 × 25 mm, or your own. Each stamp, built like the stamp made by
hand in xTool Studio:

- the text is fitted to the size with its proportions kept, 2.3 mm from the cut at the sides and 0.8 mm at the top
  and bottom (each stamp can have its own distances), and mirrored;
- **black** (cut, 80 % power, speed 20, 2 passes): around the text with straight edges and sharp corners, straight
  along the top and the bottom, and always exactly the stamp size (e.g. 48 × 19 mm for B3, also when the text is
  limited by the height) (or a rectangle / rounded rectangle of the size);
- **blue** (fill engraving, 55 %, speed 400, 300 lines/inch, 1 pass): the stamp less the letters;
- **red** (fill engraving, 35 %, speed 300, 200 lines/inch, 5 passes): the stamp grown 0.8 mm past the cut less the
  letters grown 0.2 mm (a shoulder under them).

All stamps (with copies) are laid out on the P2's 600 × 308 mm bed, each one a group, and saved as one project for
the P2 (processing order blue, red, black, as in the original file).

## Stickers from PDFs

A PDF page added in Stickers is a sticker with its page as the artwork. **Kiss cut** for it:

- **Cut line from file** (picked when the PDF has one): the closed line drawn in the PDF, stroked and not filled
  (the usual cut line), at its own size in the PDF to start with. Drawn in a spot colour named like CutContour, Cut,
  Kiss, Wykrój or Cięcie, or on a layer of its own named so, it is left out of the print. Drawn as a plain thin
  stroke in any colour (up to 0.7 mm wide, as most design programs draw it), it is left out of the print as well,
  as long as the kiss cut runs along it; a thicker stroke along the same outline stays (it is usually the bleed: the
  background drawn on past the cut). With **Trace artwork** or **Circle** the page prints as it is. A line inside a
  form (a placed PDF) still prints with the page.
- **Trace artwork**: traced around the artwork with the border set under Cut lines, as for SVGs.
- **Circle** (round stickers): a circle found on the page, or set by hand.

## Roll (signs, labels, banners)

**Roll** packs print-and-cut PDFs of any size across a roll of the width you set, as short as possible, with SignCut
registration marks. Each PDF page is a piece: its trim box is the cut size and up to the set bleed around it is
printed. Copies come from the file name (`…_3szt.pdf`, `… 4 pcs.pdf`) and can be changed per file, as can the corner
radius. **Cut** per file: the trim size with rounded corners, or **the outermost line in the file** (for example the
outline of a road sign; offered when the file has a closed line about the size of the trim). Pieces are turned when
that fits more. The plotter loses accuracy over a long cut, so **Cut in sections of at most** splits the job into
sections, each with its own registration marks, PLT and SVG: the marks are read again for every section. The
sections are printed one after another on one long page (10 mm of blank roll between them, section 1 at the top,
each labelled "Section n / N" under its bottom marks), or a page each. Exports: the print PDF, the PLT for the Skycut
(zip, one per section) and the cut SVG.

## Cards from images

Business cards, vouchers, guillotine, card deck and Morgana CardXtra accept PNG/JPG/WebP images as well as PDFs
(first image = front, second = back). **Size** offers A3, A4, A5, A6, DL, 10 × 15 cm and the business card sizes. Scaling: 100 % (size from the image's dpi), fit to the card keeping
proportions, or stretch to the card (optionally inside a **safe margin**). The picture is placed first and the
bleed (and margin) is filled last, by AI or by repeating the edge. With 100 % and fit, whatever reaches past the card size is used as bleed per side, so a
file with bleed only on the top and bottom works; sides without bleed can be filled by repeating the edge pixels.
In Morgana mode the cut size always comes from the CardXtra setting, and the CardXtra template values are the
calibrated originals.

See [ARCHITECTURE.md](ARCHITECTURE.md) for how the code is organised.
