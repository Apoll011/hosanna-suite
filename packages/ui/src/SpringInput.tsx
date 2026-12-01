"use client";

import { AlertCircle, Check } from "lucide-react";
import React, {
  forwardRef,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { createSpring, prefersReducedMotion, stepSpring } from "./motion";

export interface SpringInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  icon?: React.ReactNode;
  /** Shows a quiet success mark when the current value is acceptable. */
  valid?: boolean;
}

type CharEntry = {
  id: number;
  char: string;
  enter?: boolean;
  delay?: number;
};

type GhostEntry = CharEntry & { left: number };

let nextCharId = 0;

function makeChars(value: string): CharEntry[] {
  return [...value].map((char) => ({ id: nextCharId++, char }));
}

function glyph(char: string) {
  return char === " " ? "\u00a0" : char;
}

export const SpringInput = forwardRef<HTMLInputElement, SpringInputProps>(function SpringInput(
  {
    label,
    error,
    helperText,
    icon,
    valid = false,
    className = "",
    id,
    value,
    defaultValue,
    onChange,
    onFocus,
    onBlur,
    onSelect,
    onScroll,
    disabled,
    ...props
  },
  forwardedRef,
) {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);
  const errorId = error && inputId ? `${inputId}-error` : undefined;
  const helperId = helperText && !error && inputId ? `${inputId}-helper` : undefined;

  const controlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(() => String(defaultValue ?? ""));
  const currentValue = controlled ? String(value ?? "") : internalValue;

  const inputRef = useRef<HTMLInputElement | null>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const caretRef = useRef<HTMLSpanElement>(null);
  const spanRefs = useRef(new Map<number, HTMLSpanElement>());
  const charsRef = useRef<CharEntry[]>(makeChars(currentValue));
  const prevValueRef = useRef(currentValue);
  const scrollRef = useRef(0);
  const caretSpring = useRef(createSpring(0, 700, 32));
  const caretTargetRef = useRef(0);
  const focusRef = useRef(false);
  const idleTimer = useRef<number | null>(null);
  const ghostTimers = useRef<number[]>([]);
  const previousErrorRef = useRef(error);

  const [chars, setChars] = useState<CharEntry[]>(charsRef.current);
  const [ghosts, setGhosts] = useState<GhostEntry[]>([]);
  const [focused, setFocused] = useState(false);
  const [scrollX, setScrollX] = useState(0);
  const [caretIdle, setCaretIdle] = useState(true);
  const [nope, setNope] = useState(false);

  const setInputRef = useCallback(
    (node: HTMLInputElement | null) => {
      inputRef.current = node;
      if (typeof forwardedRef === "function") forwardedRef(node);
      else if (forwardedRef) forwardedRef.current = node;
    },
    [forwardedRef],
  );

  const syncValue = useCallback((next: string) => {
    const previous = prevValueRef.current;
    if (next === previous) return;
    const current = charsRef.current;

    let prefix = 0;
    while (
      prefix < previous.length &&
      prefix < next.length &&
      previous[prefix] === next[prefix]
    ) {
      prefix += 1;
    }
    let suffix = 0;
    while (
      suffix < previous.length - prefix &&
      suffix < next.length - prefix &&
      previous[previous.length - 1 - suffix] === next[next.length - 1 - suffix]
    ) {
      suffix += 1;
    }

    const removed = current.slice(prefix, current.length - suffix);
    if (removed.length > 0) {
      const measured: GhostEntry[] = removed.map((entry) => ({
        ...entry,
        left: spanRefs.current.get(entry.id)?.offsetLeft ?? 0,
      }));
      setGhosts((existing) => [...existing, ...measured]);
      const timer = window.setTimeout(() => {
        setGhosts((existing) =>
          existing.filter((entry) => !measured.some((gone) => gone.id === entry.id)),
        );
      }, 380);
      ghostTimers.current.push(timer);
    }

    const inserted = [...next.slice(prefix, next.length - suffix)].map((char, index) => ({
      id: nextCharId++,
      char,
      enter: true,
      delay: Math.min(index, 24) * 18,
    }));

    const updated = [
      ...current.slice(0, prefix),
      ...inserted,
      ...current.slice(current.length - suffix),
    ];
    charsRef.current = updated;
    setChars(updated);
    prevValueRef.current = next;
  }, []);

  useEffect(() => {
    syncValue(currentValue);
  }, [currentValue, syncValue]);

  useEffect(
    () => () => {
      ghostTimers.current.forEach((timer) => window.clearTimeout(timer));
      if (idleTimer.current) window.clearTimeout(idleTimer.current);
    },
    [],
  );

  const measureCaret = useCallback(() => {
    const input = inputRef.current;
    if (!input) return;
    const index = input.selectionStart ?? 0;
    const live = charsRef.current;
    if (live.length === 0) {
      caretTargetRef.current = 0;
    } else if (index < live.length) {
      const element = spanRefs.current.get(live[index].id);
      caretTargetRef.current = element?.offsetLeft ?? 0;
    } else {
      const last = spanRefs.current.get(live[live.length - 1].id);
      caretTargetRef.current = last ? last.offsetLeft + last.offsetWidth : 0;
    }
    scrollRef.current = input.scrollLeft;
    setScrollX(input.scrollLeft);
  }, []);

  useLayoutEffect(() => {
    measureCaret();
  }, [chars, currentValue, focused, measureCaret]);

  useEffect(() => {
    if (!focused) {
      if (caretRef.current) caretRef.current.style.opacity = "0";
      return;
    }
    const reduced = prefersReducedMotion();
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const delta = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      const spring = caretSpring.current;
      spring.t = caretTargetRef.current;
      if (reduced) {
        spring.x = spring.t;
        spring.v = 0;
      } else {
        stepSpring(spring, delta);
      }
      const caret = caretRef.current;
      if (caret) {
        const stretch = Math.min(Math.abs(spring.v) / 80, 7);
        caret.style.width = `${2 + stretch}px`;
        caret.style.transform = `translateX(${spring.x - scrollRef.current}px)`;
        caret.style.opacity = "1";
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      if (caretRef.current) caretRef.current.style.opacity = "0";
    };
  }, [focused]);

  useEffect(() => {
    if (!error || error === previousErrorRef.current) {
      previousErrorRef.current = error;
      return;
    }
    previousErrorRef.current = error;
    setNope(true);
    const timer = window.setTimeout(() => setNope(false), 480);
    if (!prefersReducedMotion()) {
      fieldRef.current?.animate(
        [
          { transform: "translateX(0)" },
          { transform: "translateX(-4px)" },
          { transform: "translateX(4px)" },
          { transform: "translateX(-2px)" },
          { transform: "translateX(0)" },
        ],
        { duration: 340, easing: "ease-in-out" },
      );
    }
    return () => window.clearTimeout(timer);
  }, [error]);

  const markMoving = useCallback(() => {
    setCaretIdle(false);
    if (idleTimer.current) window.clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => setCaretIdle(true), 620);
  }, []);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!controlled) {
      setInternalValue(event.target.value);
    }
    markMoving();
    syncValue(event.target.value);
    scrollRef.current = event.target.scrollLeft;
    setScrollX(event.target.scrollLeft);
    onChange?.(event);
  };

  const handleSelect = (event: React.SyntheticEvent<HTMLInputElement>) => {
    markMoving();
    measureCaret();
    onSelect?.(event as React.SyntheticEvent<HTMLInputElement>);
  };

  const handleFocus = (event: React.FocusEvent<HTMLInputElement>) => {
    focusRef.current = true;
    setFocused(true);
    markMoving();
    onFocus?.(event);
  };

  const handleBlur = (event: React.FocusEvent<HTMLInputElement>) => {
    focusRef.current = false;
    setFocused(false);
    onBlur?.(event);
  };

  const handleScroll = (event: React.UIEvent<HTMLInputElement>) => {
    scrollRef.current = event.currentTarget.scrollLeft;
    setScrollX(event.currentTarget.scrollLeft);
    onScroll?.(event);
  };

  const hasTrailing = Boolean(valid || error);
  const leftPad = icon ? "2.5rem" : "0.875rem";
  const rightPad = hasTrailing ? "2.5rem" : "0.875rem";
  const stateClass = error
    ? "border-m3-danger/50 focus-within:border-m3-danger focus-within:ring-m3-danger/20"
    : valid
      ? "border-m3-success/40 focus-within:border-m3-success/60 focus-within:ring-m3-success/15"
      : "border-m3-border hover:border-m3-primary/40 focus-within:border-m3-primary focus-within:ring-m3-primary/25";

  return (
    <div className={`w-full flex flex-col gap-1.5 ${className}`}>
      {label ? (
        <label htmlFor={inputId} className="text-label ml-0.5">
          {label}
        </label>
      ) : null}
      <div
        ref={fieldRef}
        className={`hosanna-spring-field relative flex min-h-10 items-center rounded-md border bg-m3-card transition-colors focus-within:ring-2 ${
          disabled ? "cursor-not-allowed opacity-60" : ""
        } ${stateClass}`}
      >
        {icon ? (
          <span
            className="pointer-events-none absolute left-3 text-m3-secondary transition-colors"
            aria-hidden="true"
          >
            {icon}
          </span>
        ) : null}
        <input
          {...props}
          id={inputId}
          ref={setInputRef}
          value={currentValue}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId || helperId}
          className="hosanna-spring-native relative z-10 w-full bg-transparent text-sm outline-none"
          style={{ paddingLeft: leftPad, paddingRight: rightPad }}
          onChange={handleChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onSelect={handleSelect}
          onScroll={handleScroll}
        />
        <div
          className="pointer-events-none absolute inset-0 z-0 flex items-center overflow-hidden"
          aria-hidden="true"
          style={{ paddingLeft: leftPad, paddingRight: rightPad }}
        >
          <span className="hosanna-spring-line" style={{ transform: `translateX(${-scrollX}px)` }}>
            {chars.map((entry, index) => (
              <span
                key={entry.id}
                ref={(node) => {
                  if (node) spanRefs.current.set(entry.id, node);
                  else spanRefs.current.delete(entry.id);
                }}
                className={`hosanna-spring-char ${entry.enter ? "is-enter" : ""} ${
                  nope ? "is-nope" : ""
                }`}
                style={
                  {
                    "--i": index,
                    "--d": `${entry.delay ?? 0}ms`,
                  } as React.CSSProperties
                }
              >
                {glyph(entry.char)}
              </span>
            ))}
            {ghosts.map((entry) => (
              <span
                key={`ghost-${entry.id}`}
                className="hosanna-spring-char is-leaving"
                style={{ left: entry.left }}
              >
                {glyph(entry.char)}
              </span>
            ))}
          </span>
          <span
            ref={caretRef}
            className={`hosanna-spring-caret ${focused ? "is-visible" : ""} ${
              caretIdle && focused ? "is-blinking" : ""
            }`}
            style={{ left: leftPad }}
          />
        </div>
        {error ? (
          <AlertCircle
            className="pointer-events-none absolute right-3 h-4 w-4 text-m3-danger"
            aria-hidden="true"
          />
        ) : valid ? (
          <Check
            className="hosanna-spring-valid pointer-events-none absolute right-3 h-4 w-4 text-m3-success"
            aria-hidden="true"
          />
        ) : null}
      </div>
      {error ? (
        <span id={errorId} className="text-xs font-medium text-m3-danger" role="alert">
          {error}
        </span>
      ) : helperText ? (
        <span id={helperId} className="text-caption">
          {helperText}
        </span>
      ) : null}
    </div>
  );
});

SpringInput.displayName = "SpringInput";
