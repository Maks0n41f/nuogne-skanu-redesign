# Nuognē skanu — homepage redesign concept

An unofficial design concept for the homepage of [nuogneskanu.lt](https://nuogneskanu.lt/), a family dessert bakery in Kretinga. It is not the live site and is not affiliated with the business. Product photos and review texts belong to Nuognē skanu, and the photos are loaded from their website.

## What's inside

- `index.html`: the page, with scroll animations built on GSAP and ScrollTrigger.
- `cake3d.js`: the 3D cake scene and the layer-by-layer scroll story, built on Three.js.
- `cake-model.js`: the procedural cake model. Its textures are generated in the browser, so there are no image files.
- `lab/`: a standalone test page for the cake, with a button for each story step and a free camera.

## Run it locally

The page loads its libraries from a CDN as ES modules, so it has to be served over HTTP. Opening `index.html` directly from disk won't work. From this folder:

```
npx serve .
```

Then open the address it prints. Add `/lab/` to that address for the cake test page.
