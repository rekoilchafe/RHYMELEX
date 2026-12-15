// Based on Aceternity UI — Animated Tooltip (https://ui.aceternity.com/components/animated-tooltip):
// the same springy pop-in that tilts and slides with the cursor, used for word meanings.
import { useRef } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from "motion/react";

export function useTooltipMotion() {
  const x = useMotionValue(0);
  const springConfig = { stiffness: 100, damping: 15 };
  const rotate = useSpring(useTransform(x, [-100, 100], [-12, 12]), springConfig);
  const translateX = useSpring(useTransform(x, [-100, 100], [-24, 24]), springConfig);
  const frame = useRef<number | null>(null);
  const onMouseMove = (event: React.MouseEvent<HTMLElement>) => {
    if (frame.current) cancelAnimationFrame(frame.current);
    const target = event.currentTarget;
    const offsetX = event.nativeEvent.offsetX;
    frame.current = requestAnimationFrame(() => x.set(offsetX - target.offsetWidth / 2));
  };
  return { rotate, translateX, onMouseMove };
}

export function WordTooltip({
  open,
  rotate,
  translateX,
  align = "center",
  children,
}: {
  align?: "left" | "center" | "right";
  open: boolean;
  rotate: ReturnType<typeof useSpring>;
  translateX: ReturnType<typeof useSpring>;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.6 }}
          animate={{ opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 260, damping: 12 } }}
          exit={{ opacity: 0, y: 14, scale: 0.6, transition: { duration: 0.12 } }}
          style={{ translateX, rotate }}
          className={`pointer-events-none absolute bottom-full z-50 mb-3 w-[260px] ${align === "left" ? "left-0" : align === "right" ? "right-0" : "left-1/2 -ml-[130px]"} rounded-2xl bg-ink px-4 py-3 text-left shadow-2xl ring-1 ring-white/10`}
        >
          <div className="absolute inset-x-12 -bottom-px z-30 h-px w-[30%] bg-gradient-to-r from-transparent via-coral to-transparent" />
          <div className="absolute -bottom-px left-16 z-30 h-px w-[40%] bg-gradient-to-r from-transparent via-periwinkle to-transparent" />
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
