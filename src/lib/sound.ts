import { useCallback, useEffect, useState } from "react";

const KEY = "ghelaf:muted";

/** Optional soft UI sounds with a persistent mute switch. */
export function useSound() {
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    setMuted(window.localStorage.getItem(KEY) !== "0");
  }, []);

  const play = useCallback((freq = 660) => {
    try {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
      osc.onended = () => void ctx.close();
    } catch {
      // sound is optional
    }
  }, []);

  const toggle = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      window.localStorage.setItem(KEY, next ? "1" : "0");
      if (!next) play(880);
      return next;
    });
  }, [play]);

  const click = useCallback(() => {
    if (!muted) play();
  }, [muted, play]);

  return { muted, toggle, click };
}
