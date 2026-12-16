// Phone <-> monitor signalling through Firebase Realtime Database (REST). Only play/started/ended flags are sent.
const DB_URL = "https://rinri-wakare-default-rtdb.asia-southeast1.firebasedatabase.app";
const Sync = (() => {
  const url = (room, key) => `${DB_URL}/rooms/${room}/${key}.json`;
  return {
    ready: Boolean(DB_URL),
    watch(room, key, onValue) {
      const source = new EventSource(url(room, key));
      source.addEventListener("put", (e) => {
        const { path, data } = JSON.parse(e.data);
        if (path === "/" && data) onValue(data);
      });
      return () => source.close();
    },
    write(room, key, value, method = "PUT") {
      return fetch(url(room, key), { method, body: value && JSON.stringify(value) });
    },
  };
})();
