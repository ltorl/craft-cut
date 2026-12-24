<div align="center">

<img width="1000" height="270" alt="CraftCut" src="assets/banner.svg" />

<br>
<br>

**A full video editor in one browser tab. No install, no account.**

Cut video, layer text and shapes, keyframe almost anything, grade colour and export MP4,
all on your own machine.

![Browser](https://img.shields.io/badge/RUNS_IN-THE_BROWSER-8f7cff?style=for-the-badge)
![No build](https://img.shields.io/badge/BUILD_STEP-NONE-c46fd6?style=for-the-badge)
![Dependencies](https://img.shields.io/badge/DEPENDENCIES-0-ff5ca8?style=for-the-badge)
![License](https://img.shields.io/badge/LICENSE-GPL--3.0-ff8a1f?style=for-the-badge)

</div>

<br>
<br>
<br>

## Open it

#### https://ltorl.github.io/craft-cut/

Or run it from a clone. There's nothing to build: open `index.html` straight from the folder.

```bash
git clone https://github.com/ltorl/craft-cut
open craft-cut/index.html
```

Works best in Chrome. Export records MP4 where the browser can, otherwise WebM.

<br>
<br>

## Structure

```
craft-cut/
├── index.html              Page markup: top bar, library, viewer, inspector, timeline, dialogs
├── css/style.css           All the styling
├── assets/                 Icons, the banner above and the screenshot below
└── js/                     Plain scripts, loaded in this order and sharing one global scope
    ├── 01-fonts-utils.js       Font list, small helpers, GPU-friendly pixel tricks
    ├── 02-effects.js           Picture effects and audio effects
    ├── 03-transitions.js       Built-in transitions and ones made in the Transition maker
    ├── 04-state.js             Project state, clip settings, keyframes, speed, fades, paints, parts, undo
    ├── 05-media.js             Importing and decoding video, images and audio
    ├── 06-text.js              Text layout and drawing, words drawn on their own
    ├── 07-render.js            Shapes, clip layers, colour grade, glow, shadows, transitions, the frame
    ├── 08-viewer.js            Preview, on-canvas handles, snapping, picking words
    ├── 09-playback.js          The playback loop
    ├── 10-timeline.js          Tracks, clips, trimming, waveforms, grouped clips
    ├── 11-actions.js           Adding, splitting, copying, pasting and deleting
    ├── 12-objects.js           Separate object: lift something out of a picture onto its own layer
    ├── 13-inspector.js         The inspector and its tabs
    ├── 14-library.js           Media bin, pickers, previews, text presets, right-click menus
    ├── 15-export.js            Export to video
    ├── 16-wiring.js            Buttons and keyboard shortcuts
    ├── 17-projects.js          Projects, Global media, custom fonts
    ├── 18-maker.js             Get clips tab and Transition maker tab
    └── 19-transcribe.js        Auto transcribe to captions
```

Projects save automatically in your browser. Media files go in IndexedDB, everything else in localStorage.

<br>
<br>

## Features

<img width="1500" alt="CraftCut editor" src="assets/screenshot.png" />

* **Timeline:** video, image, audio, text and shape clips on as many tracks as you like. Split,
  trim, duplicate, group, snap, change speed or reverse, fade in and out, crossfade audio, and see
  real waveforms.
* **Keyframes:** nearly every setting keyframes, with smooth, linear, ease in, ease out, overshoot
  and bounce easing. Save a clip's movement as a **motion preset** and load it onto any text, video, image or
  shape clip, scaled to its length, looped, or played once.
* **Text:** 43 fonts plus your own uploads. Size, weight, rounding, letter width and height,
  outlines, gradient fills, justify, Highlight a word, Word appearing, Cutout and Mask, and presets.
  **Separate words** (at the bottom of the Text tab) lets you click one word and give it its own font, transform, crop,
  colours, shadow, glow and effects.
* **Shapes:** rectangles, circles, rings, polygons, stars and more, or your own with curved
  points that morph between keyframes. Cutout and Mask work on shapes too.
* **Look:** position, zoom, rotation, stretch, perspective, shift and warp. Crop with blur and
  rounded corners, Mirror tile, up to 8 shadows, glow, and HSL and colour-wheel grading.
* **Effects:** 20 picture effects (Blur, Monochrome, Sepia, Vivid Pop, Dream Blur, Hue Cycle,
  Invert Colors, High Exposure, Chromatic, VHS Tape, Glitch, Vignette, Analog Grain, Film Grain,
  Pixelate, Camera Shake, Random Move, Sway, Mirror, Text Jitter) and 13 audio effects (Sped Up,
  Echo, Reverb, Muffle, Low Cut, Telephone, Equalizer, Distortion, Tremolo, Robot, Chorus, Lo-fi,
  Pan).
* **Transitions:** 53 built in, plus a **Transition maker** for building your own.
* **Tools:** Separate object, Auto transcribe (Whisper, running in the browser), Get clips (cut one
  file into several), Copy current frame, and splitting a clip into parts.
* **Output:** 16:9, 9:16, 1:1, 4:5, 720p or 4K, at 24 to 60 fps, exported as MP4 or WebM.

<br>
<br>

<details>
<summary>
<h2>How it works</h2>
</summary>

```
                 ┌────────────────────────────┐
  you  ───────▶  │ Editor UI        index.html │   timeline, inspector, preview
                 └─────────────┬──────────────┘
                               │ every frame
                 ┌─────────────▼──────────────┐
                 │ Renderer          <canvas> │   each clip on its own layer: transform,
                 └─────────────┬──────────────┘   perspective, effects, grade, glow, shadows
                               │
                 ┌─────────────▼──────────────┐
                 │ Export       MediaRecorder │   canvas + Web Audio mix → MP4 / WebM
                 └────────────────────────────┘
```

Clips are drawn from the bottom track up, and transitions blend layers together. Colour grading
and perspective run on WebGL. Nothing leaves your computer. The only downloads are Google Fonts
and, the first time you transcribe, the Whisper model.

</details>

<br>
<br>

## License

GPL-3.0. See [LICENSE](LICENSE).
