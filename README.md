# GestureVerse

GestureVerse is a browser-based 3D interaction demo using Three.js, MediaPipe Hand Landmarker, and a webcam.

## Run locally

Camera access requires a secure context. Use `localhost` for local development or host the site over HTTPS; opening `index.html` directly may prevent camera access.

From this folder, run:

```powershell
py -m http.server 8000
```

Then open `http://localhost:8000/`. The app uses `models/hand_landmarker.task` as its hand model; this is the model file referenced by `script.js`. The other model variants in `models/` are not currently loaded. Three.js and MediaPipe are downloaded from jsDelivr, so an internet connection is needed on first load.

## Controls

- Start/stop the camera and select an available webcam in Control Center.
- Tune pinch sensitivity and pointer smoothing; select move-and-scale, move-only, or scale-only pinch behavior.
- Choose a performance profile, scene theme, and enabled gestures. Settings are stored in this browser.
- Click or tap a 3D object to select it. With hand tracking, use **Change Selected Object**, point at the target, and pinch.
- Keyboard: `1`–`3` select objects, arrow keys move the selected object, `+`/`-` scale it, and `Esc` clears selection.
- Save and reload a scene layout on this device. Saved layouts are not uploaded.

## Privacy and troubleshooting

Camera frames are processed in the browser by MediaPipe; this app does not send webcam frames to a server. The third-party libraries are downloaded from jsDelivr. Camera access is controlled by the browser and can be stopped at any time using **Stop Camera**.

For best tracking, use even lighting, keep the full hand visible, and avoid placing the hand too close to the camera. If tracking is slow, use the Power Saver profile. If the camera is unavailable, check browser permission settings and close other apps using it.
