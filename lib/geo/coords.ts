/** Best-effort geolocation; resolves to {} if denied/unavailable/slow. */
export function getCoords(): Promise<{ lat?: number; lng?: number }> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation)
      return resolve({});
    const done = (v: { lat?: number; lng?: number }) => resolve(v);
    const t = setTimeout(() => done({}), 6000);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(t);
        done({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        clearTimeout(t);
        done({});
      },
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 },
    );
  });
}
