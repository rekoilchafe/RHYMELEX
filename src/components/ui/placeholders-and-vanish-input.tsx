// Aceternity UI — Placeholders And Vanish Input (https://ui.aceternity.com/components/placeholders-and-vanish-input)
// Restyled for RHYMELEX's dark search card; logic unchanged apart from a forwarded `lang`.
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export function PlaceholdersAndVanishInput({
  placeholders,
  onChange,
  onSubmit,
  lang,
}: {
  placeholders: string[];
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSubmit: (value: string) => void;
  lang?: string;
}) {
  const [currentPlaceholder, setCurrentPlaceholder] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setCurrentPlaceholder(0);
    const start = () => {
      intervalRef.current = setInterval(() => setCurrentPlaceholder((p) => (p + 1) % placeholders.length), 3000);
    };
    const onVisibility = () => {
      if (document.visibilityState !== "visible" && intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      } else if (document.visibilityState === "visible" && !intervalRef.current) start();
    };
    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = null;
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [placeholders]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const newDataRef = useRef<{ x: number; y: number; r: number; color: string }[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [animating, setAnimating] = useState(false);

  const draw = useCallback(() => {
    if (!inputRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { willReadFrequently: true });
    if (!canvas || !ctx) return;
    canvas.width = 800;
    canvas.height = 800;
    ctx.clearRect(0, 0, 800, 800);
    const cs = getComputedStyle(inputRef.current);
    const fontSize = parseFloat(cs.getPropertyValue("font-size"));
    ctx.font = `${fontSize * 2}px ${cs.fontFamily}`;
    ctx.fillStyle = "#FFF";
    ctx.fillText(value, 16, 40);
    const px = ctx.getImageData(0, 0, 800, 800).data;
    const out: { x: number; y: number; r: number; color: string }[] = [];
    for (let t = 0; t < 800; t++) {
      const i = 4 * t * 800;
      for (let n = 0; n < 800; n++) {
        const e = i + 4 * n;
        if (px[e] !== 0 && px[e + 1] !== 0 && px[e + 2] !== 0) {
          out.push({ x: n, y: t, r: 1, color: `rgba(${px[e]}, ${px[e + 1]}, ${px[e + 2]}, ${px[e + 3]})` });
        }
      }
    }
    newDataRef.current = out;
  }, [value]);

  useEffect(() => {
    draw();
  }, [value, draw]);

  const animate = (start: number) => {
    const frame = (pos = 0) => {
      requestAnimationFrame(() => {
        const next = [];
        for (const cur of newDataRef.current) {
          if (cur.x < pos) next.push(cur);
          else {
            if (cur.r <= 0) continue;
            cur.x += Math.random() > 0.5 ? 1 : -1;
            cur.y += Math.random() > 0.5 ? 1 : -1;
            cur.r -= 0.05 * Math.random();
            next.push(cur);
          }
        }
        newDataRef.current = next;
        const ctx = canvasRef.current?.getContext("2d");
        if (ctx) {
          ctx.clearRect(pos, 0, 800, 800);
          for (const { x, y, r, color } of newDataRef.current) {
            if (x > pos) {
              ctx.beginPath();
              ctx.rect(x, y, r, r);
              ctx.fillStyle = color;
              ctx.strokeStyle = color;
              ctx.stroke();
            }
          }
        }
        if (newDataRef.current.length > 0) frame(pos - 8);
        else {
          setValue("");
          setAnimating(false);
        }
      });
    };
    frame(start);
  };

  const vanishAndSubmit = () => {
    const v = inputRef.current?.value || "";
    if (!v.trim() || animating) return;
    setAnimating(true);
    draw();
    const maxX = newDataRef.current.reduce((p, c) => (c.x > p ? c.x : p), 0);
    animate(maxX);
    onSubmit(v.trim());
  };

  return (
    <form
      className={cn(
        "relative w-full h-14 rounded-full overflow-hidden bg-white/[0.06] ring-1 ring-white/10 transition duration-200 focus-within:ring-white/30",
        value && "bg-white/[0.09]"
      )}
      onSubmit={(e) => {
        e.preventDefault();
        vanishAndSubmit();
      }}
    >
      <canvas
        className={cn(
          "absolute pointer-events-none text-base transform scale-50 top-[22%] left-5 origin-top-left pr-20",
          !animating ? "opacity-0" : "opacity-100"
        )}
        ref={canvasRef}
      />
      <input
        lang={lang}
        aria-label="Word or phrase to rhyme"
        onChange={(e) => {
          if (!animating) {
            setValue(e.target.value);
            onChange(e);
          }
        }}
        ref={inputRef}
        value={value}
        type="text"
        autoComplete="off"
        spellCheck={false}
        className={cn(
          "relative z-50 w-full h-full bg-transparent border-none rounded-full pl-5 pr-16 text-base text-white font-medium focus:outline-none",
          animating && "text-transparent"
        )}
      />
      <button
        disabled={!value}
        type="submit"
        aria-label="Search"
        className="absolute right-2 top-1/2 z-50 -translate-y-1/2 h-10 w-10 rounded-full bg-coral disabled:bg-white/10 transition duration-200 flex items-center justify-center"
      >
        <motion.svg
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-white h-4 w-4"
        >
          <path stroke="none" d="M0 0h24v24H0z" fill="none" />
          <motion.path
            d="M5 12l14 0"
            initial={{ strokeDasharray: "50%", strokeDashoffset: "50%" }}
            animate={{ strokeDashoffset: value ? 0 : "50%" }}
            transition={{ duration: 0.3, ease: "linear" }}
          />
          <path d="M13 18l6 -6" />
          <path d="M13 6l6 6" />
        </motion.svg>
      </button>
      <div className="absolute inset-0 flex items-center rounded-full pointer-events-none">
        <AnimatePresence mode="wait">
          {!value && (
            <motion.p
              key={`ph-${currentPlaceholder}-${placeholders[currentPlaceholder]}`}
              initial={{ y: 5, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -15, opacity: 0 }}
              transition={{ duration: 0.3, ease: "linear" }}
              className="pl-5 text-base text-white/40 text-left w-[calc(100%-4rem)] truncate"
            >
              {placeholders[currentPlaceholder]}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </form>
  );
}
