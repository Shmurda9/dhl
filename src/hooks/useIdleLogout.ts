"use client";

import { useEffect, useRef } from "react";

const THIRTY_MINUTES_MS = 30 * 60 * 1000;

export function useIdleLogout(
enabled: boolean,
onTimeout: () => void | Promise<void>
) {
const onTimeoutRef = useRef(onTimeout);
onTimeoutRef.current = onTimeout;

useEffect(() => {
if (!enabled || typeof window === "undefined") return;

let timerId: ReturnType<typeof setTimeout>;

const resetTimer = () => {
  clearTimeout(timerId);
  timerId = setTimeout(() => {
    void onTimeoutRef.current();
  }, THIRTY_MINUTES_MS);
};

const events: (keyof WindowEventMap)[] = [
  "mousemove",
  "mousedown",
  "keydown",
  "scroll",
  "touchstart",
];

events.forEach((event) =>
  window.addEventListener(event, resetTimer, { passive: true })
);
resetTimer();

return () => {
  clearTimeout(timerId);
  events.forEach((event) => window.removeEventListener(event, resetTimer));
};
}, [enabled]);
}