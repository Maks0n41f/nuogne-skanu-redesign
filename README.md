# Nuognē skanu — website redesign concept

An unofficial design concept for [nuogneskanu.lt](https://nuogneskanu.lt/), a family dessert bakery in Kretinga. It is not the live site and is not affiliated with the business. Product photos, texts and prices belong to Nuognē skanu, and the photos are loaded from their website.

The cart and the order form are demonstrations only. The cart is stored in the visitor's own browser, and the form sends nothing anywhere.

## What's inside

- `index.html`: the homepage, with scroll animations built on GSAP and ScrollTrigger.
- `cake3d.js`: the 3D cake scene and the layer-by-layer scroll story, built on Three.js.
- `cake-model.js`: the procedural cake model. Its textures are generated in the browser, so there are no image files.
- `kategorija/`, `produktas/`, `sventes/`, `vestuves/`, `verslui/`, `kontaktai/`, `uzsakymas/`, `krepselis/`, `privatumas/`: the inner pages. These are generated, so don't edit them by hand.
- `css/site.css`: the shared styles. `css/pages.css`: the inner-page styles.
- `js/site.js`: inner-page behaviour (menu, animations, cart, filters, gallery, order form).
- `data/`: the product list and page texts the inner pages are built from.
- `tools/build.js`: generates the inner pages. `tools/check-links.js`: checks that every link resolves.
- `lab/`: a standalone test page for the cake, with a button for each story step and a free camera.

## Rebuild the inner pages

After changing `data/` or `tools/build.js`, run:

```
node tools/build.js
node tools/check-links.js
```

## Run it locally

The pages load their libraries from a CDN, so they have to be served over HTTP. Opening `index.html` directly from disk won't work. From this folder:

```
npx serve .
```

Then open the address it prints. Add `/lab/` to that address for the cake test page.
