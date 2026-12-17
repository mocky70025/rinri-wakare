const $ = (s) => document.querySelector(s);
const video = $("#video");
let play;

const room = localStorage.getItem("room") || Math.random().toString(36).slice(2, 10);
localStorage.setItem("room", room);
const link = $("#link");
link.href = link.textContent = new URL(`index.html?room=${room}`, location.href).href;
const qr = qrcode(0, "M");
qr.addData(link.href);
qr.make();
$("#qr").innerHTML = qr.createSvgTag({ cellSize: 6, margin: 16 });
$("#warn").hidden = Sync.ready;
// Hidden text does not fetch its font, and the message is only up for a second.
document.fonts.load('500 1em "Zen Kaku Gothic New"', $("#look").textContent);

$("#file").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  video.src = URL.createObjectURL(file);
  $("#ready").disabled = !Sync.ready;
});

// The click is what lets the browser play with sound later.
$("#ready").addEventListener("click", () => {
  document.documentElement.requestFullscreen?.().catch(() => {});
  $("#setup").classList.add("waiting");
  Sync.watch(room, "play", (msg) => {
    if (msg.run === play?.run || Date.now() - msg.at > msg.ttl) return;
    play = msg;
    video.currentTime = 0;
    video.classList.add("on");
    video.play().then(started, finished);
  });
});

function started() {
  const duration = Number.isFinite(video.duration) ? video.duration : 600;
  // Keep other phones waiting until this video is over.
  Sync.write(room, "play", { ttl: Date.now() - play.at + (duration + 5) * 1000 }, "PATCH");
  Sync.write(room, "status", { run: play.run, type: "started", duration });
}

async function finished() {
  video.classList.remove("on");
  $("#look").classList.add("on");
  setTimeout(() => $("#look").classList.remove("on"), 1000);
  await Sync.write(room, "status", { run: play.run, type: "ended" });
  Sync.write(room, "play", null, "DELETE");
}

video.addEventListener("ended", finished);
