# Junyi Zhao — personal homepage

Static site, no build step. Open with any static server:

```
python -m http.server 5178 --directory junyi-homepage
```

## Pages

| File | What it holds |
| --- | --- |
| `index.html` | Hero montage · Currently · Research focus (4 panels) · Publications · Path (education / research / industry / teaching & service) · Awards · Contact (end of page) |
| `projects.html` | The 12 projects from the CV appendix (title, one line, role, years) |
| `contact.html` | Email, CV, ORCID, address over a B&W video |
| `css/style.css` | All styles. Design tokens at the top (`--gold`, fonts, `--bw` video filter). |
| `js/main.js` | Shared by all pages: montage cuts, research panels, sound control, cursor, smooth scroll, menu. Each block checks its elements exist. |
| `js/sound.js` | All sound is synthesised live with Web Audio (clicks, telemetry beeps, cut thunks, deep-space drone, slow pulse). No audio files. |
| `assets/CV_Junyi_Zhao.pdf` | Linked from Experience and Contact. |

## Editing

- **Hero lines** — each `<video class="clip">` in the hero has `data-id` (file name in `assets/video/`), `data-line` (the phrase under the title) and `data-stat` (small text, bottom right). Reorder or reword there; also put the first phrase, in capitals, into `#hero-line`. Cuts happen every 3.6 s.
- **Publications / Path / Awards** — all three use the same row format (`.pgroup` → `.plist` → `li.p`). Copy a `<li>` to add an entry and update the count in the group heading's `<b>`. In author lists, wrap your own name in `<b>`. Status tags (Preprint, Under review …) go in `<em>` inside `.p__j`.
- **Research panels** — each `<article class="field">` in `#fields`: the video (`data-id`), title, lead paragraph (`.field__lead`) and points (`.field__points`). `style="--pos: x% y%"` moves the video framing inside a narrow panel.
- **Projects** — plain list in `projects.html`; copy a `<li>` to add one.

## Hero line history

The phrase under "Ions in motion", per clip (flight · orbit · deep space · bench · cortex). To roll back, copy a set into the five `data-line` attributes in `index.html` (the same list is kept as a comment above the hero clips).

| Version | Lines |
| --- | --- |
| v3 — current (Dec 2026) | Energy for flight · Energy for orbit · Energy for deep space · Data in minutes · The mind |
| v2 | Powering flight · Powering orbit · Powering deep space · Mapped in minutes · Carrying thought |
| v1 — first draft | Energy for flight · Energy for orbit · Energy for deep space · Energy for discovery · Energy for the mind |

## Research panels — behaviour

- Hover widens a panel. While the strip is on screen and the mouse is elsewhere, panels are highlighted one after another (gold progress bar, 4.2 s each) — they never open by themselves.
- Click opens a panel to full width; the others shrink to slivers that switch panel on click.
- Close with the **Close ×** button, **Esc**, or by scrolling away. **← / →** switch panels while one is open.
- On phones the panels stack; the open one expands in place.

## Sound

On by default. The page tries to start it on load (some browsers allow that, e.g. after earlier visits); most block audio until the visitor interacts, so it then starts on the first click, tap or key press (the bottom-left control shows "Click anywhere for sound" until then). The same control mutes it; the choice is remembered in `localStorage` (`jz-snd`).

Scrolling cannot start sound: phones (all iPhone browsers) only accept a touch that didn't move, and computers ignore wheel and trackpad scrolling. A first-swipe workaround was tried and removed (Dec 2026): iPhones judge whether the finger moved, not whether the page scrolled.

## Footage

Self-hosted in `assets/video/` as `{id}-720.mp4` and `{id}-360.mp4`. Computers always get 720p, however narrow the window. Phones (touch screens ≤ 768 px wide): research panels 720p, hero and contact the portrait cut below, anything else 360p (in practice the projects-page header). Full-screen clips (hero, contact) also have `{id}-portrait.mp4`: the centre 480×720 of the 720p file, first 12 s, used on upright screens (aspect ≤ 3:4). An upright phone only shows that middle strip anyway, so this keeps the framing and gives about 3× the detail of the 360p file. Make one with:

```
ffmpeg -t 12 -i assets/video/ID-720.mp4 -vf crop=480:720:400:0 -an -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 20 -preset slow -movflags +faststart assets/video/ID-portrait.mp4
```

Its fallback loop is `assets/loop/{id}-portrait.webp` (made from the portrait file, same WebP command as below).

| id | Used for | Source / licence |
| --- | --- | --- |
| 11303, 45033, 14151, 47783, 5839 | Hero montage (45033 also Contact) | Mixkit — Mixkit Stock Video Free License, no attribution required |
| 47783 | Projects header | Mixkit |
| 105 | Research · Electrolyte transport | Mixkit |
| lab | Research · Autonomous characterisation | Pexels — Pexels License, no attribution required. Three shots by Usman AbdulrasheedGambo (Pexels 32386633, 32386599, 32386600: automated dispensing heads and gripper close-ups), cut into one 19 s loop at 0.65× speed. |
| 29184317 | Research · Neurotechnology | Pexels — Pexels License, no attribution required |
| nasa-joby | Research · Li-metal for eVTOL | NASA, "NASA and Joby Complete Air Taxi Testing" (NHQ20210915ARMD01), public domain. Two hover shots of the Joby S4 eVTOL, cropped clear of on-screen captions. NASA material may not be used to imply NASA endorsement. |

Panel clips were re-encoded (H.264, no audio, faststart) to keep each under ~4 MB.

### When a phone refuses to autoplay

Normal phone browsers autoplay muted video. Some refuse (iPhone Low Power Mode, some in-app browsers) and would only play after a tap, in a player with a pause button. The site then swaps every video for a looping animated WebP of the same clip, `assets/loop/{id}.webp` (`useLoops` in `js/main.js`): images need no permission and show no controls. It switches when `play()` is refused, or when the first hero clip is still stopped after 4 s. The loops are downloaded only in that case.

The first tap anywhere (the same tap that turns sound on) brings the real videos back (`leaveLoops`). A tap is the permission these browsers want, but it only counts for videos asked to play during it, so the tap asks every video once; the one on screen gets its file and keeps playing, and the others load as they come into view, as usual. Each loop image stays on top until its video is playing, so there is no black gap. A touch that scrolled is not a tap and is ignored. If video is still refused, the loops stay and the next tap tries again; if it is refused again after coming back, the loops stay for the rest of the visit.

Every video also has a poster, `assets/poster/{id}.jpg` (its first frame), shown until the video or loop arrives. When adding a clip, make both:

```
ffmpeg -i assets/video/ID-720.mp4 -frames:v 1 -vf scale=960:-2 -q:v 6 assets/poster/ID.jpg
ffmpeg -t 4 -i assets/video/ID-360.mp4 -vf fps=20,scale=640:-2 -an -c:v libwebp_anim -q:v 80 -compression_level 4 -loop 0 assets/loop/ID.webp
```

(Hero loops are 4 s, research-panel loops 5 s.)

## Deploy

Live at **https://junyi80.github.io** (GitHub Pages, public). Source: the `main` branch of `JUNYI80/junyi80.github.io`; this folder is that repository. A repository named `<account>.github.io` is published at that address automatically, from the root of its default branch. `.nojekyll` makes GitHub serve the files as they are.

To update the site, commit and push; it goes live within a minute or two:

```
git add -A
git commit -m "Describe the change"
git push
```

Any other static host also works (Netlify, Cloudflare Pages). A custom domain can be added later under the repository's Settings → Pages.

## Accessibility / fallbacks

- Respects `prefers-reduced-motion` (no montage cuts, no scramble, no auto-highlight, text shown in full).
- Works without GSAP/Lenis (content stays visible, just no scroll choreography). Without JavaScript, the research panels stack with their details shown.
- Research panels are real buttons with `aria-expanded`; focus moves to Close when a panel opens and back when it closes.
