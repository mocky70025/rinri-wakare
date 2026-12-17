const $ = (s) => document.querySelector(s);
const phone = $("#phone");
const log = $("#chat-log");
const state = { gender: null, relation: null };
let timers = [];

// On phones, fill the width and let the screen get shorter instead of shrinking the whole frame.
function fit() {
  // The on-screen keyboard shrinks the viewport on some phones; keep the layout while typing.
  if (document.activeElement?.matches("input, textarea") && phone.style.transform) return;
  const { clientWidth: w, clientHeight: h } = $("#stage");
  const mobile = w < 600;
  const s = mobile ? Math.min(w / 393, h / 630) : Math.min(w / 393, h / 852, 1.25);
  const height = mobile ? Math.min(852, h / s) : 852;
  phone.style.height = `${height}px`;
  phone.style.setProperty("--v", height / 852);
  phone.style.transform = `scale(${s})`;
  scrollBottom();
}
// Some in-app launches report a small viewport at first without a later window resize.
new ResizeObserver(fit).observe($("#stage"));
addEventListener("pageshow", fit);
document.addEventListener("focusout", () => setTimeout(() => {
  scrollTo(0, 0);
  fit();
}, 300));
// Nothing here scrolls, and iOS would still drag the page despite overflow: hidden.
document.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });

function show(id) {
  document.querySelectorAll(".screen").forEach((el) => el.classList.toggle("on", el.id === id));
}
const later = (fn, ms) => timers.push(setTimeout(fn, ms));

function pick(groupId, key) {
  $(groupId).addEventListener("click", (e) => {
    const card = e.target.closest(".card");
    if (!card) return;
    $(groupId).querySelectorAll(".card").forEach((c) => c.classList.toggle("sel", c === card));
    state[key] = card.dataset.v;
  });
}
pick("#gender", "gender");
pick("#relation", "relation");

function reject(el) {
  el.classList.remove("shake");
  void el.offsetWidth;
  el.classList.add("shake");
}

document.querySelectorAll(".next").forEach((btn) => {
  btn.addEventListener("click", () => {
    const step = btn.dataset.next;
    if (step === "profile") {
      if (!state.gender) return reject($("#gender"));
      show("s-relation");
    } else if (step === "relation") {
      if (!state.relation) return reject($("#relation"));
      show("s-memory");
    } else {
      startExperience();
    }
  });
});

// ---------- chat ----------
function el(tag, cls, html) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.textContent = html;
  return n;
}

function addMsg(m, avatar) {
  const [side, text, time] = m;
  let row;
  if (side === "d") {
    row = el("div", "msg d");
    row.append(el("div", "pill", text));
  } else if (side === "r") {
    row = el("div", "msg r");
    const img = el("img");
    img.src = avatar;
    img.alt = "";
    row.append(img, el("div", "bub", text), el("span", "tm", time));
  } else {
    row = el("div", "msg s");
    row.append(el("span", "tm", (side === "s" ? "既読 " : "") + time), el("div", "bub", text));
  }
  log.append(row);
  scrollBottom();
}

function scrollBottom() {
  const over = Math.max(0, log.offsetHeight - $("#chat-area").clientHeight);
  log.style.transform = `translateY(${-over}px)`;
}

const AVATARS = { mother: "mother", father: "father", grand: "grand", sibling: "sibling", friend: "friend", lover: "lover" };

function startExperience() {
  // Browsers only allow audio after a user gesture, so unlock it on this tap.
  Sound.unlock();
  timers.forEach(clearTimeout);
  timers = [];
  const key = state.relation;
  const c = CONTACTS[key];
  const avatar = `assets/avatar-${AVATARS[key]}.png`;

  $("#chat-name").textContent = c.name;
  $("#call-name").textContent = c.name;
  $("#call-photo").src = `assets/call-${AVATARS[key]}.png`;
  log.innerHTML = "";
  phone.classList.remove("quake");
  log.style.transition = "none";
  log.style.transform = "translateY(0)";
  void log.offsetWidth;
  log.style.transition = "";

  c.history.forEach((m) => addMsg(m, avatar));
  scrollBottom();
  show("s-chat");

  // History 5s, then one message every 2.5s, then the news push.
  addToday(c, avatar);
}

function addToday(c, avatar) {
  let t = 5000;
  c.today.forEach((m, i) => {
    later(() => {
      if (i === 0) addMsg(["d", "今日"], avatar);
      addMsg(m, avatar);
    }, t);
    t += 2500;
  });
  later(quake, t);
  later(() => showPush(avatar), t + 4000);
}

// The visitor feels a weak tremor first; iPhones ignore vibrate, so the screen carries it.
function quake() {
  phone.classList.add("quake");
  navigator.vibrate?.([400, 100, 300, 100, 600, 200, 300]);
  later(() => phone.classList.remove("quake"), 3200);
}

// ---------- news push -> video on the monitor -> messages -> call ----------
const room = new URLSearchParams(location.search).get("room");
// Opened without the monitor's QR code: the video plays on the phone itself.
const clip = $("#clip");
if (!room) {
  clip.preload = "auto";
  clip.src = "assets/video/news.mp4";
}

function playOnPhone(avatar) {
  clip.classList.add("on");
  const finish = () => {
    clip.onended = clip.onerror = null;
    clip.classList.remove("on");
    afterVideo(avatar);
  };
  clip.onended = clip.onerror = finish;
  clip.currentTime = 0;
  // Called straight from the tap, so iOS allows sound.
  clip.play().catch(finish);
}

function showPush(avatar) {
  Sound.notify();
  $("#push").classList.add("on");
  $("#push").onclick = () => {
    $("#push").classList.remove("on");
    playVideo(avatar);
  };
}

function playVideo(avatar) {
  if (!room) return playOnPhone(avatar);
  if (!Sync.ready) return afterVideo(avatar);
  const run = Math.floor(Math.random() * 1e12);
  const watch = $("#watch");
  let done = false;
  // Never strand the visitor: move on if the monitor does not answer.
  let fallback = setTimeout(finish, 180000);
  const fallbackIn = (ms) => {
    clearTimeout(fallback);
    fallback = setTimeout(finish, ms);
  };
  watch.textContent = "モニターをご覧ください";
  watch.classList.add("on");

  const close = Sync.watch(room, "status", (msg) => {
    if (msg.run !== run) return;
    if (msg.type === "started") fallbackIn((msg.duration + 15) * 1000);
    if (msg.type === "ended") finish();
  });
  request();

  async function request() {
    if (done) return;
    const res = await Sync.write(room, "play", { run, at: { ".sv": "timestamp" }, ttl: 20000 }).catch(() => null);
    if (res?.ok) {
      watch.textContent = "モニターをご覧ください";
      fallbackIn(10000);
    } else if (res?.status === 401) {
      // The database rules refuse the write while another visitor's video is playing.
      watch.textContent = "順番をお待ちください…";
      later(request, 2000);
    } else {
      finish();
    }
  }

  function finish() {
    if (done) return;
    done = true;
    close();
    clearTimeout(fallback);
    watch.classList.remove("on");
    afterVideo(avatar);
  }
}

function afterVideo(avatar) {
  BEFORE_CALL.forEach((m, i) => later(() => addMsg(m, avatar), 800 + i * 1200));
  later(() => readyToCall(avatar), 800 + BEFORE_CALL.length * 1200);
}

function readyToCall(avatar) {
  const btn = $("#call-btn");
  btn.classList.add("ready");
  btn.onclick = () => {
    btn.onclick = null;
    btn.classList.remove("ready");
    startCall(avatar);
  };
}

function startCall(avatar) {
  const state_ = $("#call-state");
  state_.textContent = "発信中…";
  show("s-call");
  later(() => {
    state_.textContent = "呼び出し中…";
    Sound.ringStart();
  }, 1000);
  later(() => {
    Sound.ringStop();
    AFTER.forEach((m) => addMsg(m, avatar));
    show("s-chat");
    later(() => show("s-end"), 12000);
  }, 8000);
}

show("s-profile");
