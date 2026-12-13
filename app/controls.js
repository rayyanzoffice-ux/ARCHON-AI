// Camera processing is opt-in. Only the previous 64x48 frame is kept.
import { camera, move, zoom } from "./view.js";
export function mountInputs(dialog) {
  const speak = dialog.querySelector("#speak"),
    motion = dialog.querySelector("#motion"),
    info = dialog.querySelector("#inputStatus");
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition;
  speak.onclick = () => {
    try {
      if (!Speech || !("processLocally" in Speech.prototype)) throw Error();
      recognition = new Speech();
      recognition.processLocally = true;
      recognition.lang = "en-US";
      recognition.onresult = (e) => {
        if (dialog.open && info.isConnected) {
          dialog.querySelector("#query").value = e.results[0][0].transcript;
          info.textContent = "Check the transcript and press Run.";
        }
      };
      recognition.onerror = () =>
        (info.textContent =
          "Local speech unavailable. Check your installed language pack or type instead.");
      recognition.start();
      info.textContent = "Listening on device…";
    } catch {
      info.textContent =
        "This browser does not support local speech. Type the command instead.";
    }
  };
  dialog.addEventListener("close", () => recognition?.abort(), { once: true });
  motion.onclick = async () => {
    motion.disabled = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240 },
        audio: false,
      });
      const stop = () => stream.getTracks().forEach((track) => track.stop());
      if (!dialog.open || !info.isConnected) {
        stop();
        return;
      }
      const video = document.createElement("video");
      video.muted = true;
      video.srcObject = stream;
      const bar = document.createElement("button");
      bar.id = "motionStop";
      bar.textContent =
        "Camera on · Swipe sideways to orbit, up/down to zoom · Stop";
      const surface = document.createElement("canvas");
      surface.width = 64;
      surface.height = 48;
      let timer;
      function end() {
        clearInterval(timer);
        stop();
        video.srcObject = null;
        bar.remove();
        window.removeEventListener("pagehide", end);
        document.removeEventListener("visibilitychange", end);
      }
      bar.onclick = end;
      window.addEventListener("pagehide", end);
      document.addEventListener("visibilitychange", end);
      try {
        await video.play();
      } catch {
        end();
        throw Error();
      }
      if (!dialog.open || !info.isConnected || document.hidden) {
        end();
        return;
      }
      dialog.close();
      document.body.append(bar);
      const ctx = surface.getContext("2d", { willReadFrequently: true });
      let prior,
        start,
        until = 0;
      timer = setInterval(() => {
        if (!stream.active || document.querySelector("dialog[open]"))
          return end();
        ctx.drawImage(video, 0, 0, 64, 48);
        const pixels = ctx.getImageData(0, 0, 64, 48).data;
        let n = 0,
          x = 0,
          y = 0;
        if (prior)
          for (let i = 0; i < pixels.length; i += 4) {
            if (Math.abs(prior[i + 1] - pixels[i + 1]) > 32) {
              n++;
              x += 63 - ((i / 4) % 64);
              y += Math.floor(i / 256);
            }
          }
        prior = pixels;
        const t = performance.now();
        if (n < 25 || n > 1400 || t < until) return;
        x /= n;
        y /= n;
        if (!start || t - start.t > 660) {
          start = { x, y, t };
          return;
        }
        const dx = x - start.x,
          dy = y - start.y;
        if (Math.hypot(dx, dy) < 12) return;
        if (Math.abs(dy) > Math.abs(dx)) zoom(dy < 0 ? 0.82 : 1.2);
        else {
          const [eye, center] = camera(),
            a = Math.sign(dx) * 0.32,
            X = eye[0] - center[0],
            Z = eye[2] - center[2];
          move([
            [
              center[0] + X * Math.cos(a) - Z * Math.sin(a),
              eye[1],
              center[2] + X * Math.sin(a) + Z * Math.cos(a),
            ],
            center,
          ]);
        }
        start = null;
        until = t + 480;
      }, 80);
    } catch {
      info.textContent =
        "Camera unavailable. Drag the model to orbit or use the zoom controls.";
      motion.disabled = false;
    }
  };
}
