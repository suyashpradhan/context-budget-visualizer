"use client";

import { motion, AnimatePresence } from "framer-motion";
import { type ContextBlock, type BudgetState, type Model, BLOCK_META } from "@/lib/types";

interface BudgetMeterProps {
  blocks: ContextBlock[];
  budget: BudgetState;
  model: Model;
  reservedOutput: number;
  showAttentionBias: boolean;
}

// Segment colors per block type
const SEGMENT_COLORS: Record<string, string> = {
  system: "#f59e0b",
  user: "#3b82f6",
  assistant: "#8b5cf6",
  doc: "#14b8a6",
  output: "#10b981",
  overflow: "#ef4444",
};

export function BudgetMeter({
  blocks,
  budget,
  model,
  reservedOutput,
  showAttentionBias,
}: BudgetMeterProps) {
  const windowSize = model.window;

  // Active (non-evicted) blocks
  const activeBlocks = blocks.filter((b) => !budget.evictedBlockIds.has(b.id));

  // Clamp all input to window width for rendering
  const clampedInput = Math.min(budget.inputTokens, windowSize);
  const clampedReserved = Math.min(
    reservedOutput,
    Math.max(0, windowSize - clampedInput)
  );
  const freeTokens = Math.max(0, windowSize - clampedInput - clampedReserved);
  const overflowTokens = budget.overflow;

  // Per-block segments as % of window
  const blockSegments = activeBlocks.map((b) => ({
    id: b.id,
    type: b.type,
    tokens: b.tokens,
    pct: (Math.min(b.tokens, windowSize) / windowSize) * 100,
    color: SEGMENT_COLORS[b.type],
  }));

  const reservedPct = (clampedReserved / windowSize) * 100;
  const freePct = (freeTokens / windowSize) * 100;
  const inputPct = (clampedInput / windowSize) * 100;

  return (
    <div className="flex flex-col gap-2">
      {/* Meter + overflow wrapper — overflow clips at the edge of the scrollable container */}
      <div className="relative overflow-visible">
        {/* Main window boundary bar */}
        <div
          className="relative h-10 rounded-xl overflow-hidden border border-slate-700/50 bg-slate-800/80"
        >
          {/* Segments flex row */}
          <div className="absolute inset-0 flex">
            {blockSegments.map((seg, i) => (
              <motion.div
                key={seg.id}
                layout
                initial={false}
                animate={{ width: `${seg.pct}%` }}
                transition={{ type: "spring", stiffness: 180, damping: 26 }}
                className="h-full relative shrink-0 min-w-0"
                style={{ backgroundColor: seg.color, opacity: 0.88 }}
                title={`${BLOCK_META[seg.type].label}: ${seg.tokens.toLocaleString()} tokens`}
              >
                {i < blockSegments.length - 1 && (
                  <div className="absolute right-0 top-0 bottom-0 w-px bg-black/25 z-10" />
                )}
              </motion.div>
            ))}

            {/* Reserved output — hatched green */}
            <motion.div
              initial={false}
              animate={{ width: `${reservedPct}%` }}
              transition={{ type: "spring", stiffness: 180, damping: 26 }}
              className="h-full shrink-0 relative"
              style={{
                backgroundColor: SEGMENT_COLORS.output,
                opacity: 0.8,
                backgroundImage:
                  "repeating-linear-gradient(45deg, transparent, transparent 3px, rgba(0,0,0,0.2) 3px, rgba(0,0,0,0.2) 6px)",
              }}
              title={`Reserved output: ${reservedOutput.toLocaleString()} tokens`}
            />

            {/* Free space */}
            <motion.div
              initial={false}
              animate={{ width: `${freePct}%` }}
              transition={{ type: "spring", stiffness: 180, damping: 26 }}
              className="h-full shrink-0"
            />
          </div>

          {/* Attention bias U-curve overlay (inside clipped bar) */}
          <AnimatePresence>
            {showAttentionBias && inputPct > 0 && (
              <AttentionOverlay inputPct={inputPct} />
            )}
          </AnimatePresence>

          {/* Overflow flash — red right-edge glow when over budget */}
          <AnimatePresence>
            {overflowTokens > 0 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-y-0 right-0 w-3 pointer-events-none"
                style={{
                  background:
                    "linear-gradient(to left, rgba(239,68,68,0.9), transparent)",
                  boxShadow: "4px 0 16px rgba(239,68,68,0.6)",
                }}
              />
            )}
          </AnimatePresence>
        </div>

        {/* Overflow label + bar extending right */}
        <AnimatePresence>
          {overflowTokens > 0 && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: "auto", opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ type: "spring", stiffness: 200, damping: 28 }}
              className="absolute top-0 bottom-0 left-full ml-2 flex items-center overflow-hidden"
            >
              <div
                className="h-full rounded-lg flex items-center px-2 whitespace-nowrap text-[11px] font-mono font-bold text-white"
                style={{
                  backgroundColor: "#ef4444",
                  minWidth: "80px",
                  boxShadow: "0 0 16px rgba(239,68,68,0.5)",
                }}
              >
                +{overflowTokens.toLocaleString()}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {(["system", "user", "assistant", "doc"] as const).map((type) => {
          const count = activeBlocks
            .filter((b) => b.type === type)
            .reduce((s, b) => s + b.tokens, 0);
          if (count === 0) return null;
          return (
            <div key={type} className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <div
                className="w-2.5 h-2.5 rounded-sm shrink-0"
                style={{ backgroundColor: SEGMENT_COLORS[type] }}
              />
              <span>{BLOCK_META[type].label}</span>
              <span className="font-mono text-slate-500">{count.toLocaleString()}</span>
            </div>
          );
        })}
        {reservedOutput > 0 && (
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <div
              className="w-2.5 h-2.5 rounded-sm shrink-0 relative overflow-hidden"
              style={{ backgroundColor: SEGMENT_COLORS.output }}
            >
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  backgroundImage:
                    "repeating-linear-gradient(45deg, transparent, transparent 1px, rgba(0,0,0,0.3) 1px, rgba(0,0,0,0.3) 2.5px)",
                }}
              />
            </div>
            <span>Reserved out</span>
            <span className="font-mono text-slate-500">{reservedOutput.toLocaleString()}</span>
          </div>
        )}
        {budget.evictedBlockIds.size > 0 && (
          <div className="flex items-center gap-1.5 text-[11px] text-amber-400/70">
            <span>✂</span>
            <span>{budget.evictedBlockIds.size} turn{budget.evictedBlockIds.size !== 1 ? "s" : ""} evicted</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Attention bias U-curve overlay ────────────────────────────────────────────

function AttentionOverlay({ inputPct }: { inputPct: number }) {
  // SVG viewBox: 1000 wide × 40 tall (matches bar aspect)
  // The curve spans the input portion of the bar only
  const w = (inputPct / 100) * 1000; // input width in SVG units

  if (w < 10) return null;

  // U-curve: peaks at 0 (y=6) and w (y=6), trough at w/2 (y=34)
  const path = `M 0 6 C ${w * 0.25} 6, ${w * 0.35} 34, ${w * 0.5} 34 S ${w * 0.75} 6, ${w} 6`;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="absolute inset-0 pointer-events-none"
    >
      <svg
        viewBox="0 0 1000 40"
        preserveAspectRatio="none"
        className="w-full h-full"
        aria-hidden
      >
        {/* Darken middle 60% of input region */}
        <rect
          x={w * 0.2}
          y={0}
          width={w * 0.6}
          height={40}
          fill="rgba(0,0,0,0.38)"
        />
        {/* U-curve */}
        <motion.path
          d={path}
          fill="none"
          stroke="rgba(250,204,21,0.95)"
          strokeWidth={2.5}
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.55, ease: "easeOut" }}
        />
        {/* Labels */}
        <text x={8} y={15} fontSize={9} fill="rgba(250,204,21,0.9)" fontFamily="monospace" fontWeight="bold">
          HIGH
        </text>
        <text x={w - 8} y={15} fontSize={9} fill="rgba(250,204,21,0.9)" fontFamily="monospace" textAnchor="end" fontWeight="bold">
          HIGH
        </text>
        <text x={w * 0.5} y={38} fontSize={9} fill="rgba(250,204,21,0.75)" fontFamily="monospace" textAnchor="middle">
          lower reliability
        </text>
      </svg>
    </motion.div>
  );
}
