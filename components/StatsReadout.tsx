"use client";

import { motion, useSpring, useTransform, useMotionValue, animate } from "framer-motion";
import { useEffect, useRef } from "react";
import { type BudgetState, type Model } from "@/lib/types";

interface StatsReadoutProps {
  budget: BudgetState;
  model: Model;
  reservedOutput: number;
}

function AnimatedNumber({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  const mv = useMotionValue(value);
  const rounded = useTransform(mv, (v) => Math.round(v).toLocaleString());
  const prevRef = useRef(value);

  useEffect(() => {
    const controls = animate(mv, value, {
      duration: 0.4,
      ease: "easeOut",
    });
    prevRef.current = value;
    return controls.stop;
  }, [value, mv]);

  return <motion.span className={className}>{rounded}</motion.span>;
}

export function StatsReadout({ budget, model, reservedOutput }: StatsReadoutProps) {
  const pctUsed = Math.min((budget.totalUsed / model.window) * 100, 100);
  const isOver = budget.overflow > 0;
  const isTruncated = budget.status === "truncated";

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {/* Input tokens */}
      <StatCell
        label="Input tokens"
        value={budget.inputTokens}
        color="text-slate-200"
        sub={`${((budget.inputTokens / model.window) * 100).toFixed(1)}% of window`}
      />

      {/* Reserved output */}
      <StatCell
        label="Reserved output"
        value={reservedOutput}
        color="text-emerald-300"
        sub={`${((reservedOutput / model.window) * 100).toFixed(1)}% of window`}
      />

      {/* Total used */}
      <StatCell
        label="Total used"
        value={budget.totalUsed}
        color={isOver ? "text-red-400" : "text-slate-200"}
        sub={`${pctUsed.toFixed(1)}% of ${(model.window / 1000).toFixed(0)}K window`}
      />

      {/* Remaining / overflow */}
      {isOver ? (
        <StatCell
          label="Overflow"
          value={budget.overflow}
          color="text-red-400"
          sub="tokens over budget"
          highlight
        />
      ) : (
        <StatCell
          label="Remaining"
          value={budget.remaining}
          color="text-slate-300"
          sub={`${(100 - pctUsed).toFixed(1)}% free`}
        />
      )}

      {/* Status banner */}
      {(isOver || isTruncated) && (
        <div className="col-span-2 sm:col-span-4">
          {isOver && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-900/30 border border-red-500/30 text-red-300 text-xs"
            >
              <span className="text-red-400">⚠</span>
              <span>
                <strong>Budget exceeded by {budget.overflow.toLocaleString()} tokens.</strong>{" "}
                The model will not be able to process this context as-is. Enable auto-truncate
                to see which turns would be evicted.
              </span>
            </motion.div>
          )}
          {isTruncated && !isOver && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-900/20 border border-amber-500/30 text-amber-300 text-xs"
            >
              <span>✂</span>
              <span>
                <strong>{budget.evictedBlockIds.size} turn{budget.evictedBlockIds.size !== 1 ? "s" : ""} evicted</strong>{" "}
                — oldest conversation turns dropped to fit the window. This is how most
                production LLM applications handle context overflow.
              </span>
            </motion.div>
          )}
        </div>
      )}
    </div>
  );
}

function StatCell({
  label,
  value,
  color,
  sub,
  highlight,
}: {
  label: string;
  value: number;
  color: string;
  sub: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`flex flex-col gap-0.5 p-3 rounded-xl bg-slate-800/60 border ${
        highlight ? "border-red-500/40" : "border-slate-700/40"
      }`}
    >
      <div className="text-[10px] text-slate-500 uppercase tracking-widest font-medium">
        {label}
      </div>
      <AnimatedNumber
        value={value}
        className={`font-mono text-xl font-bold tabular-nums ${color}`}
      />
      <div className="text-[10px] text-slate-600">{sub}</div>
    </div>
  );
}
