---
title: "Painting the Milky Way with Code"
subtitle: "The galaxies on this site are formulas, not photos"
cover: ./images/galaxy_cover.webp
order: 2
---

The Milky Way behind Side A was never photographed. It is a short Python script: a few brightness formulas, some fractal noise and about 38,000 random stars. Fractal noise is also a standard way for games to generate clouds and terrain, so this galaxy is built much like a game world.

## Take it apart

<div data-sim="galaxy"></div>

*A lighter version of the script, running in your browser. Switch off the dust first, then try the view from outside.*

## Two points of view

**From inside**, we sit in the disc, so it wraps around the sky as a bright, dusty band.

![The Milky Way seen from inside, as a mottled band crossed by dark dust.](./images/galaxy_photo.webp)

**From outside and edge-on**, the same kind of galaxy becomes a thin line with a glowing bulge in the middle.

![An edge-on galaxy with a thin disc, a round bulge and scattered globular clusters.](./images/galaxy_sim.webp)

## The recipe

### 1. Light: a disc and a bulge

The edge-on disc fades exponentially along its length, and as sech² above and below its plane. Sech² is the textbook profile for a flat sheet of stars held together by its own gravity.

```python
disk  = 1.5 * exp(-abs(x) / 0.42) / cosh(z / height)**2
bulge = 1.9 * exp(-(r / 0.085)**1.25)
```

### 2. Clouds: fractal noise

Real star fields are patchy. Fractal noise imitates that by adding random grids together, each twice as fine as the last and about half as strong.

### 3. Dust: subtract, and redden

Dust does not simply darken the picture. It absorbs blue light more than red, so whatever shines through looks warmer. One line does it, with a different strength for each colour:

```python
image *= exp(-tau * [0.75, 1.05, 1.40])   # red, green, blue
```

Relative to green, those numbers are close to what is measured for typical Milky Way dust. Switch off "Dust reddens light" above and the lanes only get darker, not warmer.

### 4. Stars

Each star lands at a random position, but is more likely to stay where the band is bright and the dust is thin. Most are faint and a few are bright.

### 5. Exposure

The last step squeezes a huge range of brightness into what a screen can show, so the core glows without burning out to a white blob.

```python
pixel = 1 - exp(-1.5 * image)
```

## What an astronomer would object to

- **The disc is painted, not integrated.** A real edge-on view adds up starlight along each line of sight, which gives a slightly different profile from a plain exponential.
- **The dust sits in front of all the glow.** In a real galaxy, stars and dust are mixed together.
- **The stars are decoration.** Their brightnesses come from a convenient formula, not from a real stellar population.
- **The numbers were tuned by eye.** Nothing here was fitted to data.

It is a painting that borrows from physics, which is also a fair description of most skies in games.
