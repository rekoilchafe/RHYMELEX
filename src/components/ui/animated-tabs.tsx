// Aceternity UI — Tabs (https://ui.aceternity.com/components/tabs)
// Uses the tab bar with its spring "layoutId" pill; the stacked-content part isn't needed here.
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export type TabItem<T extends string> = { title: React.ReactNode; value: T; disabled?: boolean };

export function AnimatedTabs<T extends string>({
  tabs,
  value,
  onChange,
  id,
  containerClassName,
  activeTabClassName,
  tabClassName,
  activeTextClassName,
}: {
  tabs: TabItem<T>[];
  value: T;
  onChange: (v: T) => void;
  id: string;
  containerClassName?: string;
  activeTabClassName?: string;
  tabClassName?: string;
  activeTextClassName?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn(
        "flex flex-row items-center [perspective:1000px] relative overflow-auto no-visible-scrollbar max-w-full",
        containerClassName
      )}
    >
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            role="tab"
            aria-selected={active}
            disabled={tab.disabled}
            onClick={() => onChange(tab.value)}
            className={cn(
              "relative px-4 py-2 rounded-full whitespace-nowrap transition-opacity disabled:opacity-30 disabled:cursor-not-allowed",
              tabClassName
            )}
            style={{ transformStyle: "preserve-3d" }}
          >
            {active && (
              <motion.div
                layoutId={`tab-pill-${id}`}
                transition={{ type: "spring", bounce: 0.3, duration: 0.6 }}
                className={cn("absolute inset-0 rounded-full", activeTabClassName)}
              />
            )}
            <span className={cn("relative block transition-colors duration-300", active && activeTextClassName)}>
              {tab.title}
            </span>
          </button>
        );
      })}
    </div>
  );
}
