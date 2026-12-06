"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  applyTenMinuteOrderJitter,
  computeInitialLiveState,
  DEFAULT_SSR_LIVE_STATE,
  INITIAL_TAPE_EVENT,
  LIVE_FEED_EVENTS,
  LIVE_ORDERS_TICK_INTERVAL_MS,
  type LiveDirection,
  type LiveFeedEvent,
  type LiveState,
} from "@/lib/live-metrics";

interface LiveMetricsContextValue {
  state: LiveState;
  currentEvent: LiveFeedEvent;
  isSwitching: boolean;
  flashDirection: LiveDirection | null;
  paused: boolean;
  togglePaused: () => void;
}

const LiveMetricsContext = createContext<LiveMetricsContextValue | null>(null);

export function LiveMetricsProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<LiveState>(DEFAULT_SSR_LIVE_STATE);
  const [currentEvent, setCurrentEvent] =
    useState<LiveFeedEvent>(INITIAL_TAPE_EVENT);
  const [isSwitching, setIsSwitching] = useState(false);
  const [flashDirection, setFlashDirection] = useState<LiveDirection | null>(
    null
  );
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const stateRef = useRef<LiveState>(DEFAULT_SSR_LIVE_STATE);
  const eventIndexRef = useRef(0);
  const switchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPendingTimers = useCallback(() => {
    if (switchTimerRef.current !== null) {
      clearTimeout(switchTimerRef.current);
      switchTimerRef.current = null;
    }
    if (flashTimerRef.current !== null) {
      clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const initial = computeInitialLiveState(new Date());
    stateRef.current = initial;
    setState(initial);

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mediaQuery.matches);

    const handleMotionChange = (e: MediaQueryListEvent) => {
      setReducedMotion(e.matches);
    };

    mediaQuery.addEventListener("change", handleMotionChange);
    return () => {
      mediaQuery.removeEventListener("change", handleMotionChange);
    };
  }, []);

  useEffect(() => {
    if (paused || reducedMotion) {
      clearPendingTimers();
      setIsSwitching(false);
      setFlashDirection(null);
      return;
    }

    // Rotate live activity tape every 5s without altering activeOrders count
    const tapeIntervalId = setInterval(() => {
      const nextEvent =
        LIVE_FEED_EVENTS[eventIndexRef.current % LIVE_FEED_EVENTS.length];
      eventIndexRef.current += 1;

      setIsSwitching(true);

      if (switchTimerRef.current !== null) {
        clearTimeout(switchTimerRef.current);
      }
      switchTimerRef.current = setTimeout(() => {
        switchTimerRef.current = null;
        setCurrentEvent(nextEvent);
        setIsSwitching(false);
      }, 240);
    }, 5000);

    // Fluctuate activeOrders randomly by ±1..3 orders around 50 every 10 minutes
    const orderTickIntervalId = setInterval(() => {
      const updated = applyTenMinuteOrderJitter(stateRef.current);
      stateRef.current = updated;
      setState(updated);
      setFlashDirection(updated.lastDirection);

      if (flashTimerRef.current !== null) {
        clearTimeout(flashTimerRef.current);
      }
      flashTimerRef.current = setTimeout(() => {
        flashTimerRef.current = null;
        setFlashDirection(null);
      }, 650);
    }, LIVE_ORDERS_TICK_INTERVAL_MS);

    return () => {
      clearInterval(tapeIntervalId);
      clearInterval(orderTickIntervalId);
      clearPendingTimers();
    };
  }, [paused, reducedMotion, clearPendingTimers]);

  const togglePaused = useCallback(() => {
    clearPendingTimers();
    setIsSwitching(false);
    setFlashDirection(null);
    setPaused((prev) => !prev);
  }, [clearPendingTimers]);

  const value = useMemo(
    () => ({
      state,
      currentEvent,
      isSwitching,
      flashDirection,
      paused,
      togglePaused,
    }),
    [state, currentEvent, isSwitching, flashDirection, paused, togglePaused]
  );

  return (
    <LiveMetricsContext.Provider value={value}>
      {children}
    </LiveMetricsContext.Provider>
  );
}

export function useLiveMetrics(): LiveMetricsContextValue {
  const ctx = useContext(LiveMetricsContext);
  if (!ctx) {
    throw new Error("useLiveMetrics must be used within a LiveMetricsProvider");
  }
  return ctx;
}
