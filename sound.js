// ringback: 効果音ラボ (soundeffect-lab.info). vibrate: OtoLogic (otologic.jp), CC BY 4.0, trimmed.
const Sound = (() => {
  let ctx;
  let ring;
  const buffers = {};

  function unlock() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ctx ??= new Ctx();
    ctx.resume();
    for (const name of ["vibrate", "ringback"]) {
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

  const notify = () => play("vibrate");

  function ringStart() {
    ringStop();
    ring = play("ringback", true);
  }

  function ringStop() {
    ring?.stop();
    ring = undefined;
  }

  return { unlock, notify, ringStart, ringStop };
})();
