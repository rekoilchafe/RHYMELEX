// Aceternity UI — Text Generate Effect (https://ui.aceternity.com/components/text-generate-effect)
// Re-runs whenever `words` changes.
import { useEffect } from "react";
import { motion, stagger, useAnimate } from "motion/react";
import { cn } from "@/lib/utils";

export const TextGenerateEffect = ({
  words,
  className,
  filter = true,
  duration = 0.5,
  step = 0.06,
}: {
  words: string;
  className?: string;
  filter?: boolean;
  duration?: number;
  step?: number;
}) => {
  const [scope, animate] = useAnimate();
  const wordsArray = words.split(" ");

  useEffect(() => {
    animate(
      "span",
      { opacity: 1, filter: filter ? "blur(0px)" : "none" },
      { duration, delay: stagger(step) }
    );
  }, [words]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <motion.div ref={scope} className={cn(className)} key={words}>
      {wordsArray.map((word, idx) => (
        <motion.span key={word + idx} className="opacity-0" style={{ filter: filter ? "blur(10px)" : "none" }}>
          {word}{" "}
        </motion.span>
      ))}
    </motion.div>
  );
};
