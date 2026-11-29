# ✋ GestureVerse – Real-Time Hand Gesture Controlled 3D Virtual Environment

**GestureVerse** is a browser-based, markerless AR-inspired 3D interaction experience that allows users to interact with virtual 3D objects using real-time hand gestures through a webcam.

Built using **Three.js** and **MediaPipe Hand Landmarker**, GestureVerse combines computer vision and 3D graphics to create an interactive virtual environment without requiring a VR headset or external tracking hardware.

## 🚀 Features

- **Real-Time Hand Tracking:** Detects hand landmarks using MediaPipe.
- **3D Interactive Environment:** Displays interactive 3D objects using Three.js.
- **Gesture-Based Interaction:** Interact with virtual objects using hand gestures.
- **Object Selection:** Select 3D objects using mouse, touch, or hand tracking.
- **Pinch Controls:** Move and scale selected objects using pinch gestures.
- **Customizable Controls:** Adjust pinch sensitivity and pointer smoothing.
- **Performance Profiles:** Choose performance settings based on your device.
- **Scene Customization:** Switch scene themes and enable or disable gestures.
- **Scene Saving:** Save and reload scene layouts locally on your device.

## 🛠️ Technologies Used

| Technology | Purpose |
|---|---|
| HTML5 | Application structure |
| CSS3 | User interface and styling |
| JavaScript | Application logic |
| Three.js | 3D rendering |
| MediaPipe Hand Landmarker | Real-time hand tracking |
| WebRTC / Webcam API | Camera access |

## 🖐️ Interaction Controls

- Start or stop the webcam and select an available camera through Control Center.
- Adjust pinch sensitivity and pointer smoothing.
- Choose between move-and-scale, move-only, and scale-only pinch modes.
- Click or tap a 3D object to select it.
- Use **Change Selected Object** with hand tracking to point at a target and pinch.
- Configure performance profiles, scene themes, and enabled gestures.
- Save and reload scene layouts on the same device.

### Keyboard Controls

| Key | Action |
|---|---|
| `1` – `3` | Select objects |
| Arrow Keys | Move selected object |
| `+` / `-` | Scale selected object |
| `Esc` | Clear selection |

## 📁 Project Structure

```text
GestureVerse/
│
├── models/
│   └── hand_landmarker.task
│
├── index.html
├── style.css
├── script.js
├── settings.json
└── README.md
```

## 💻 Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/Varsha-CSE493/GestureVerse.git
```

### 2. Open the project folder

```bash
cd GestureVerse
```

### 3. Start a local server

Using Python:

```bash
py -m http.server 8000
```

### 4. Open in your browser

Visit:

```text
http://localhost:8000/
```

**Important:**
- Camera access requires HTTPS or localhost.
- Do not open `index.html` directly as a local file.
- An active internet connection is required to load Three.js and MediaPipe libraries from jsDelivr.

## 🔒 Privacy and Security

- Webcam frames are processed locally in the browser using MediaPipe.
- The application does not send webcam frames to a server.
- Scene layouts are saved locally on the device.
- Camera access can be stopped anytime using the **Stop Camera** control.
- Third-party libraries are loaded from jsDelivr.

## 🔧 Troubleshooting

**Camera not working?**
- Check browser camera permissions.
- Use localhost or an HTTPS-hosted website.
- Close other applications currently using the webcam.

**Hand tracking is slow?**
- Switch to the Power Saver performance profile.
- Ensure sufficient lighting.
- Keep your full hand visible.
- Avoid placing your hand too close to the camera.

## 🔮 Future Enhancements

- Improved multi-hand gesture recognition.
- More interactive 3D objects and environments.
- Enhanced gesture accuracy and responsiveness.
- Additional AR interaction features.

## 👩‍💻 Developer

**Varsha M**  
Computer Science and Engineering

GitHub: [Varsha-CSE493](https://github.com/Varsha-CSE493)

---

⭐ If you find GestureVerse interesting, consider starring the repository!

**GestureVerse – Interact with the Virtual World Through Your Hands.**