# BuildTech Constructions — website

Static site, no build step. Serve the folder with any static server:

```bash
python3 -m http.server 5180
```

## Structure

```
index.html              every section, in page order
assets/css/tokens.css   design tokens: colour, type, space, radius, depth, materials, motion, layers
assets/css/main.css     components and layout, built only from tokens
assets/js/main.js       loader, nav, menu, reveals, construction scroller, Vasthu compass, gallery rail, form
assets/img/             photography (two sizes each: name.jpg 1600w and name-sm.jpg 800w)
```

Libraries: GSAP 3.13 and ScrollTrigger (CDN, pinned). Everything else is hand-written.

## Design system

| Tokens | Use |
| --- | --- |
| `--ink`, `--paper`, `--white` | The three surfaces. Each section owns one. |
| `--accent` (laterite `#b4441c`) | Brand colour: primary buttons, eyebrows, numbers, active states. `--accent-light` on dark surfaces. |
| `--text-2`, `--text-3`, `--on-dark-2`, `--on-dark-3` | Secondary and meta text. Every pair passes WCAG AA (ratios in the comments). |
| `--fs-*` / `--lh-*` / `--tr-*` | Size, leading and tracking travel together. Large type is tight; body text is near zero. |
| `--s-1` … `--s-13` | 4pt spacing scale in rem, so it scales with the user's text size. |
| `--r-*`, `--shadow-*`, `--mat-*` | Radius, depth and translucent materials (nav, dock, glass buttons). |
| `--ease-*`, `--d-*` | Motion curves and durations. Curves approximate a critically damped spring. |

The brand is the name: the **BuildTech** wordmark is bold, **Constructions** is regular at reduced opacity. There is no logo.

## Motion map

1. **Loader** (first visit per session only): the wordmark rises out of a mask, a level line fills with real load progress, then the wordmark flies into the navigation (FLIP) while the dark surface wipes upward to reveal the hero.
2. **Hero:** the photo settles from 1.14× scale, the headline rises line by line, and the page scroll parallaxes the photo.
3. **Statement:** words light up as they are read.
4. **Construction:** the photo beside the list follows the building type being read. It wipes in from the direction you are scrolling.
5. **Vasthu compass:** tapping a zone springs the needle the shortest way round. The spring is interruptible and keeps its velocity.
6. **Approvals:** the step line draws with scroll.
7. **Gallery:** 1:1 drag with pointer capture, velocity handoff, momentum projection (Apple's `0.998` decay), rubber-banded edges and spring settle. Also works with the arrow keys, the buttons and a horizontal trackpad.
8. **Footer:** the wordmark rises from the floor.

Press feedback fires on pointer-down. Reduced motion swaps travel for cross-fades. Reduced transparency and increased contrast are honoured too.

## Before launch: replace placeholders

- [ ] Phone `+91 98765 43210`: in `index.html` (several `tel:` links, `wa.me` link, JSON-LD) and `WHATSAPP` in `assets/js/main.js`.
- [ ] Email `hello@buildtechconstructions.in`: in `index.html`.
- [ ] Address: the site says only "Tamil Nadu, India". Add the office address in the footer and JSON-LD.
- [ ] `og:image`: change to the full `https://` URL once the domain is live, and add `<link rel="canonical">`.
- [ ] Photos: all are free-licence Unsplash stock (unsplash.com/license). Replace the gallery ("What good work looks like") with BuildTech's own project photos as soon as possible.
- [ ] Office hours and the "reply within one working day" promise: confirm both with the client.
