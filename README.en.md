# RANGER XR · Interstellar in 360°

[简体中文](README.md) · **English**

Take Cooper’s seat for a five-minute flight through a black hole. Turn your head to look out the window, check the instruments or see what’s behind you. Open the experience in your headset browser. You don’t need an app or a PC.

**[Play on PICO](https://ranger-xr.vercel.app/pico?lang=en)** · **[Play on Apple Vision Pro](https://ranger-xr.vercel.app/vision-pro?lang=en)** · [Preview on desktop or mobile](https://ranger-xr.vercel.app/?lang=en)

RANGER XR is an unofficial WebXR adaptation of [RANGER 2](https://interstellar.lovegpt.me/) by [paulwei (@coolish)](https://x.com/coolish).

## Start watching

1. Open the link for your headset in PICO Browser or Safari on Vision Pro. Start with **4K · H.264**.
2. Sit facing the direction you want to use as forward. Select **Enter VR** and allow immersive access when prompted. For bare-hand controls on PICO, enable hand tracking in system settings and grant browser access if prompted.
3. Turn your head to look around. To check the picture before going immersive, select **360° Preview**, then **Enter VR** in the bottom bar.

The video is **monoscopic 360°**. Both eyes see the same panorama. Turning your head changes the view, but leaning sideways won’t reveal what’s behind an object. The 2K, 4K, 5.7K and 8K labels describe the entire packed frame. Each eye sees only part of it.

The language button in the upper right switches the player and VR controls between English and Chinese. The browser remembers your choice. To share a specific language, append `?lang=en` or `?lang=zh` to the player URL. The soundtrack stays the same.

## VR controls

| Input | Open the panel | Select an action |
| --- | --- | --- |
| PICO hand tracking | Hold your hand in view, spread your thumb and index finger, then pinch. | Release, aim the white dot by turning your head, then pinch again. |
| Vision Pro | Pinch your thumb and index finger together. | Look at the target and pinch. The player uses the direction you were looking when the pinch began. |
| PICO controller | Press the trigger. | Point at the target and press the trigger again. Squeeze the grip to recenter. |
| Head movement only | Look down about 45° for one second. | Hold the white dot over a button for 1.5 seconds, or 2 seconds for **Exit VR**. Look away to cancel. |

**The first pinch opens the panel and keeps the video playing.** Tap the timeline to seek, skip 10 seconds in either direction, pause, resume or recenter. Tap outside the panel or wait eight seconds to dismiss it. If you opened the panel by looking down, look up to dismiss it.

**Exit VR** pauses playback and returns you to the quality selector. You can change quality and resume, or choose **Start over**. Closing or reloading the page clears your position.

## Troubleshooting

| Symptom | What to try |
| --- | --- |
| PICO doesn’t recognize a pinch | Open the [PICO player](https://ranger-xr.vercel.app/pico?lang=en) and check hand tracking and browser permissions. If the browser provides neither hand joints nor selection events, use the head-only controls. |
| Audio plays but the screen is black | Start **360° Preview**, wait for a picture, then enter VR. If needed, try [2K compatibility mode](https://ranger-xr.vercel.app/?lang=en&compat=1) or [native HLS](https://ranger-xr.vercel.app/?lang=en&native=1). |
| 5.7K or 8K stutters or fails to start | These streams require HEVC Main 10 decoding and sufficient bandwidth. Switch to 4K or 2K H.264. |
| **Enter VR** is unavailable | Open the HTTPS link directly in a headset browser. Immersive playback requires WebGL 2 and WebXR `immersive-vr` support. |
| A white cross appears on blue, then VR closes | You opened the diagnostic test. Use a playback link at the top of this page. |

<details>
<summary>Diagnose a black screen on Vision Pro</summary>

Open the [display test](https://ranger-xr.vercel.app/?lang=en&diagnose=1). Start **360° Preview**, then enter VR. Watch for a white cross on blue, a still frame from the preview and live video, in that order. After about 12 seconds, the page returns automatically and reports frame counts, head poses, texture uploads and WebGL errors.

When [reporting an issue](https://github.com/0xyuxi2000/ranger-xr/issues/new), include your headset model, OS and browser versions, player URL, quality setting, steps to reproduce and which stages you could see. A screenshot of the diagnostic results helps.

</details>

## Run locally

You need Python 3 and an internet connection. No frontend build or API keys are required.

```sh
git clone https://github.com/0xyuxi2000/ranger-xr.git
cd ranger-xr
python server.py --desktop
```

Open the [local preview](http://127.0.0.1:8765/?lang=en). The local server listens only on the loopback interface and serves the player at `/`. It does not apply Vercel’s device-specific rewrites.

**Optional PICO USB testing** — Install Android SDK Platform Tools, put `adb` on your PATH and connect one PICO headset with USB debugging authorized. Run `python server.py` or double-click [Start_PICO.cmd](Start_PICO.cmd) on Windows. The launcher forwards port 8765 using `adb reverse` and opens the headset browser. Keep the USB cable connected during the test.

## Deploy as a static site

On Vercel, import the repository, keep the repository root as the project root, choose **Other** and leave the build command empty. [vercel.json](vercel.json) sets the output directory to `web` and internally rewrites `/pico` and `/vision-pro` to `/index.html`.

On another static host, publish the four files in [web/](web/) over HTTPS and configure the same rewrites. Keep the device path in the address bar. The player uses it to select a rendering profile. The root URL selects a profile automatically.

| File | Purpose |
| --- | --- |
| [index.html](web/index.html) | Landing page, quality selector and preview controls |
| [player.js](web/player.js) | HLS playback, camera timing, WebXR sessions, per-eye rendering and PICO pinch detection |
| [controls.js](web/controls.js) | Floating panel, pointer targeting and dwell timers |
| [atlas.frag](web/atlas.frag) | Reconstructs the panorama from the forward camera, horizon strip and polar regions |

### Media and dependencies

The browser fetches the cover image, camera data, [hls.js](https://github.com/video-dev/hls.js), playlists and media segments directly from the [original site](https://interstellar.lovegpt.me/). The player host serves only static files. Playback requires the original site to remain reachable and allow cross-origin requests, even when you run the player locally.

- The player prefers hls.js and can fall back to native HLS. If the upstream script changes and the browser reports an integrity error, review the new version before updating the SHA-384 hash in `index.html`.
- The shader adapts the projection algorithm in [project.mjs](https://interstellar.lovegpt.me/project.mjs). It depends on this video’s frame layout and camera data. A standard equirectangular video would need different projection logic.
- This repository contains the player adaptation only. It does not include the film, the original site’s backend or its production files. Rights to the original work and media remain with their respective owners.

## Test the player

Keep the local server running and open a second terminal in the repository.

```sh
python -m pip install playwright
python -m playwright install chromium
python test.py
python test_xr.py
```

[test.py](test.py) plays the live stream, prints the playback time and resolution, and saves a preview screenshot. [test_xr.py](test_xr.py) simulates WebXR poses and input to check playback, seeking, exit and re-entry.

To check language switching and both published headset routes, run these commands in PowerShell.

```powershell
$env:XR_URL = 'https://ranger-xr.vercel.app/'
python test_language.py
$env:XR_URL = 'https://ranger-xr.vercel.app/pico?lang=en'
python test_xr.py
$env:XR_URL = 'https://ranger-xr.vercel.app/vision-pro?lang=en'
$env:XR_WARM = '1'
python test_xr.py
Remove-Item Env:XR_URL, Env:XR_WARM
```

[test_language.py](test_language.py) checks language switching, saved preferences and layout at several screen sizes. The PICO test also simulates fingertip pinches and duplicate selection events. `XR_WARM=1` starts in preview before entering VR. Use a real headset to evaluate hand tracking, decoding performance, audio sync and comfort.

[WebKit’s guide to natural input](https://webkit.org/blog/15162/introducing-natural-input-for-webxr-in-apple-vision-pro/) · [PICO WebXR documentation](https://developer.picoxr.com/document/web/webxr/overview/)

## Credits

Thank you to [paulwei (@coolish)](https://x.com/coolish) for creating [RANGER 2](https://interstellar.lovegpt.me/) and bringing the journey through the black hole to life from Cooper’s perspective. RANGER XR builds on that panorama and projection work with immersive headset playback, head tracking and gesture controls.

[Read the original announcement on X · December 17, 2026](https://x.com/coolish/status/2133449115992506742)
