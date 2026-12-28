// SPDX-License-Identifier: AGPL-3.0-only
import { useEffect, useRef } from "react";

type Spring = { x: number; v: number; t: number; k: number; c: number };
type DigitColumn = {
  col: HTMLSpanElement;
  strip: HTMLSpanElement;
  y: Spring;
  w: Spring;
  o: Spring;
};

type PricingMotionProps = {
  annual: boolean;
  onChangeAnnual: (annual: boolean) => void;
  price: number;
  formattedPrice: string;
  currencyPrefix: string;
  currencySuffix: string;
  unit: string;
  monthlyLabel: string;
  annualLabel: string;
  savingsLabel: string;
  billingNote: string;
  billingLabel: string;
};

const DIGIT_HEIGHT = 56;
const MAX_DIGITS = 6;
const DIGIT_WIDTH_EM = 0.62;

const createSpring = (x: number, k = 400, c = 30): Spring => ({ x, v: 0, t: x, k, c });
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function PricingMotion({
  annual,
  onChangeAnnual,
  price,
  formattedPrice,
  currencyPrefix,
  currencySuffix,
  unit,
  monthlyLabel,
  annualLabel,
  savingsLabel,
  billingNote,
  billingLabel,
}: PricingMotionProps) {
  const highlightRef = useRef<HTMLSpanElement>(null);
  const monthlyRef = useRef<HTMLButtonElement>(null);
  const annualRef = useRef<HTMLButtonElement>(null);
  const savingsRef = useRef<HTMLSpanElement>(null);
  const numberRef = useRef<HTMLSpanElement>(null);
  const billingRef = useRef<HTMLSpanElement>(null);
  const initialValues = useRef({ annual, price, billingNote });
  const engineRef = useRef<{
    setMode: (annual: boolean) => void;
    setPrice: (price: number) => void;
    setBilling: (text: string) => void;
    setSavings: (text: string, visible: boolean) => void;
    sync: () => void;
  } | null>(null);

  useEffect(() => {
    const highlight = highlightRef.current;
    const monthly = monthlyRef.current;
    const yearly = annualRef.current;
    const savings = savingsRef.current;
    const number = numberRef.current;
    const billing = billingRef.current;
    if (!highlight || !monthly || !yearly || !savings || !number || !billing) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tune = (spring: Spring, stiffness: number, damping: number) => {
      spring.k = stiffness;
      spring.c = reducedMotion ? 2 * Math.sqrt(stiffness) : damping;
    };
    const step = (spring: Spring, dt: number) => {
      const acceleration = -spring.k * (spring.x - spring.t) - spring.c * spring.v;
      spring.v += acceleration * dt;
      spring.x += spring.v * dt;
    };

    const initial = initialValues.current.annual ? yearly : monthly;
    const left = createSpring(initial.offsetLeft, 480, 28);
    const right = createSpring(initial.offsetLeft + initial.offsetWidth, 320, 26);
    const savingsSpring = createSpring(initialValues.current.annual ? 1 : 0, 520, 22);
    const billingSpring = createSpring(1, 520, 16);
    tune(left, 480, 28);
    tune(right, 320, 26);
    tune(savingsSpring, 520, 22);
    tune(billingSpring, 520, 16);

    number.replaceChildren();
    const digits: DigitColumn[] = Array.from({ length: MAX_DIGITS }, () => {
      const col = document.createElement("span");
      col.className = "pricing-digit-column";
      const strip = document.createElement("span");
      strip.className = "pricing-digit-strip";
      for (let digit = 0; digit < 10; digit += 1) {
        const item = document.createElement("i");
        item.textContent = String(digit);
        strip.appendChild(item);
      }
      col.appendChild(strip);
      number.appendChild(col);
      return {
        col,
        strip,
        y: createSpring(0, 340, 26),
        w: createSpring(DIGIT_WIDTH_EM, 340, 26),
        o: createSpring(1, 340, 26),
      };
    });
    digits.forEach(({ y, w, o }) => {
      tune(y, 340, 26);
      tune(w, 340, 26);
      tune(o, 340, 26);
    });

    const setPrice = (value: number, immediate = false) => {
      const text = String(Math.max(0, Math.floor(value)));
      const padding = Math.max(0, MAX_DIGITS - text.length);
      digits.forEach((column, index) => {
        if (index < padding) {
          column.w.t = 0;
          column.o.t = 0;
          if (immediate) {
            column.w.x = 0;
            column.o.x = 0;
          }
          return;
        }
        const digit = Number(text[index - padding]) || 0;
        column.w.t = DIGIT_WIDTH_EM;
        column.o.t = 1;
        column.y.t = -digit * DIGIT_HEIGHT;
        if (immediate) {
          column.w.x = DIGIT_WIDTH_EM;
          column.o.x = 1;
          column.y.x = column.y.t;
        }
      });
    };
    setPrice(initialValues.current.price, true);

    billing.replaceChildren();
    let currentBill = document.createElement("span");
    currentBill.textContent = initialValues.current.billingNote;
    billing.appendChild(currentBill);
    let outgoingBill: HTMLSpanElement | null = null;
    let previousBill = initialValues.current.billingNote;
    let currentAnnual = initialValues.current.annual;

    const setMode = (isAnnual: boolean) => {
      currentAnnual = isAnnual;
      const button = isAnnual ? yearly : monthly;
      const targetLeft = button.offsetLeft;
      const targetRight = targetLeft + button.offsetWidth;
      if (targetLeft > left.t) {
        tune(right, 480, 28);
        tune(left, 320, 26);
      } else {
        tune(left, 480, 28);
        tune(right, 320, 26);
      }
      left.t = targetLeft;
      right.t = targetRight;
      savingsSpring.t = isAnnual ? 1 : 0;
    };
    const setBilling = (text: string) => {
      if (text === previousBill) return;
      previousBill = text;
      if (outgoingBill?.parentNode === billing) billing.removeChild(outgoingBill);
      outgoingBill = currentBill;
      currentBill = document.createElement("span");
      currentBill.textContent = text;
      billing.appendChild(currentBill);
      billingSpring.x = 0;
      billingSpring.v = 0;
      billingSpring.t = 1;
    };
    const setSavings = (text: string, visible: boolean) => {
      savings.textContent = text;
      savingsSpring.t = visible ? 1 : 0;
    };
    const sync = () => {
      const button = currentAnnual ? yearly : monthly;
      left.x = left.t = button.offsetLeft;
      right.x = right.t = button.offsetLeft + button.offsetWidth;
    };

    engineRef.current = {
      setMode,
      setPrice: (value) => setPrice(value),
      setBilling,
      setSavings,
      sync,
    };

    const render = () => {
      highlight.style.transform = `translateX(${left.x.toFixed(2)}px)`;
      highlight.style.width = `${Math.max(0, right.x - left.x).toFixed(2)}px`;
      const savingsValue = clamp(savingsSpring.x, 0, 1);
      savings.style.opacity = String(savingsValue);
      savings.style.transform = `scale(${(0.75 + 0.25 * savingsValue).toFixed(4)})`;
      digits.forEach(({ col, strip, y, w, o }) => {
        col.style.width = `${Math.max(0, w.x).toFixed(4)}em`;
        col.style.opacity = String(clamp(o.x, 0, 1));
        strip.style.transform = `translateY(${y.x.toFixed(2)}px)`;
      });
      const billingValue = clamp(billingSpring.x, 0, 1);
      if (outgoingBill) {
        outgoingBill.style.opacity = String(clamp(1 - billingValue * 1.4, 0, 1));
        outgoingBill.style.transform = `translateY(${(-billingValue * 18).toFixed(2)}px)`;
        if (billingValue >= 0.999 && outgoingBill.parentNode === billing) {
          billing.removeChild(outgoingBill);
          outgoingBill = null;
        }
      }
      currentBill.style.opacity = String(clamp(billingValue * 1.2, 0, 1));
      currentBill.style.transform = `translateY(${((1 - billingValue) * 18).toFixed(2)}px)`;
    };
    let frameId = 0;
    let last = performance.now();
    let disposed = false;
    const animate = (now: number) => {
      if (disposed) return;
      const delta = Math.min(0.05, Math.max(0, (now - last) / 1000)) / 4;
      last = now;
      for (let substep = 0; substep < 4; substep += 1) {
        step(left, delta);
        step(right, delta);
        step(savingsSpring, delta);
        step(billingSpring, delta);
        digits.forEach(({ y, w, o }) => {
          step(y, delta);
          step(w, delta);
          step(o, delta);
        });
      }
      render();
      frameId = requestAnimationFrame(animate);
    };
    const onResize = () => sync();
    window.addEventListener("resize", onResize);
    render();
    frameId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      engineRef.current = null;
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  useEffect(() => engineRef.current?.setMode(annual), [annual]);
  useEffect(() => engineRef.current?.setPrice(price), [price]);
  useEffect(() => engineRef.current?.setBilling(billingNote), [billingNote]);
  useEffect(() => engineRef.current?.setSavings(savingsLabel, annual), [annual, savingsLabel]);
  useEffect(() => engineRef.current?.sync(), [monthlyLabel, annualLabel]);

  return (
    <>
      <div
        className="pricing-motion-selector"
        role="group"
        aria-label={billingLabel}
        data-annual={annual ? "true" : "false"}
      >
        <span ref={highlightRef} className="pricing-motion-highlight" aria-hidden="true" />
        <button
          ref={monthlyRef}
          type="button"
          aria-pressed={!annual}
          onClick={() => onChangeAnnual(false)}
        >
          {monthlyLabel}
        </button>
        <button
          ref={annualRef}
          type="button"
          aria-pressed={annual}
          onClick={() => onChangeAnnual(true)}
        >
          {annualLabel}
        </button>
      </div>
      <div className="mt-8 flex flex-wrap items-baseline gap-x-3 gap-y-2">
        <span className="pricing-motion-price" aria-live="polite" aria-label={formattedPrice}>
          {currencyPrefix}
          <span ref={numberRef} className="pricing-motion-number" aria-hidden="true" />
          <span className="pricing-motion-number pricing-motion-number-fallback" aria-hidden="true">
            {Math.max(0, Math.floor(price))}
          </span>
          {currencySuffix}
        </span>
        <span className="pb-1.5 text-navy-muted">{unit}</span>
        <span ref={savingsRef} className="pricing-motion-savings" aria-hidden={!annual}>
          {savingsLabel}
        </span>
      </div>
      <div className="pricing-motion-billing mt-1 text-xs text-navy-muted" aria-live="polite">
        <span ref={billingRef} className="pricing-motion-billing-track" />
        <span className="pricing-motion-billing-fallback">{billingNote}</span>
      </div>
    </>
  );
}
