# Seamless Instagram carousel maker

Turn a batch of photos into a white-bordered Instagram carousel, where some photos run across from one slide to the next.

**Live:** https://galenhu.github.io/ig-carousel/

Everything runs in the browser. Photos are never uploaded anywhere.

## Features

- Lays all your photos out as one long collage, then cuts it into 1080 × 1440 (3:4) slides. 4:5 and 1:1 are also available.
- Every slide edge gets a full white margin, or a photo that clearly crosses it, so you never get a thin sliver of a photo on the next slide.
- Photo sizes: **Small** (3 stacked), **Medium** (2 stacked), **Large** (full height) and **Full page** (fills one slide on its own).
- Option to stop photos crossing between slides.
- Drag thumbnails to reorder, or drag inside a photo to reframe it.
- Border width and colour.
- Caps at 20 slides, Instagram's carousel limit.
- **One photo per slide** mode for simple bordered posts.
- Exports `slide_01.jpg`, `slide_02.jpg`, … in one ZIP.

## Files

| File | What it is |
| --- | --- |
| `index.html`, `style.css`, `app.js` | The separated version (the one served at the live link) |
| `standalone.html` | Everything in one file. Download it and open it offline, no server needed |

Libraries: [JSZip](https://stuk.github.io/jszip/) from cdnjs for the ZIP export, and the Archivo font from Google Fonts. There's no framework and no build step.

## Run locally

Open `standalone.html` in a browser, or serve this folder:

```sh
python3 -m http.server
```
