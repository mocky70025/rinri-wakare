// MP3s are from 効果音ラボ (soundeffect-lab.info); the earthquake alert is synthesized.
const Sound = (() => {
  let ctx;
  let ring;
  const buffers = {};

  function tone(freq, at, length, volume = 0.2, type = "sine") {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + at;
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, start + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + length);
    return osc;
  }

  function unlock() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ctx ??= new Ctx();
    ctx.resume();
    for (const name of ["notify", "ringback"]) {
      if (buffers[name]) continue;
      fetch(`assets/sound/${name}.mp3`)
        .then((r) => r.arrayBuffer())
        .then((data) => ctx.decodeAudioData(data))
        .then((buffer) => (buffers[name] = buffer));
    }
  }

  function play(name, loop = false) {
    if (!buffers[name]) return;
    const source = ctx.createBufferSource();
    source.buffer = buffers[name];
    source.loop = loop;
    source.connect(ctx.destination);
    source.start();
    return source;
  }

  const notify = () => play("notify");

  function alert() {
    if (!ctx) return;
    for (let i = 0; i < 3; i++) {
      tone(880, i * 0.5, 0.2, 0.12, "square");
      tone(660, i * 0.5 + 0.22, 0.2, 0.12, "square");
    }
  }

  function ringStart() {
    ringStop();
    ring = play("ringback", true);
  }

  function ringStop() {
    ring?.stop();
    ring = undefined;
  }

  return { unlock, notify, alert, ringStart, ringStop };
})();
