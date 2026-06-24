"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BLOCK_META, type ContextBlock, type BlockType } from "@/lib/types";

interface ContextBlockProps {
  block: ContextBlock;
  isEvicted: boolean;
  isMiddle: boolean;
  showAttentionBias: boolean;
  onTextChange: (id: string, text: string) => void;
  onRemove: (id: string) => void;
  onMoveUp: (id: string) => void;
  onMoveDown: (id: string) => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  index: number;
}

const TYPE_ICONS: Record<BlockType, string> = {
  system: "⚙",
  user: "👤",
  assistant: "🤖",
  doc: "📄",
};

export function ContextBlockCard({
  block,
  isEvicted,
  isMiddle,
  showAttentionBias,
  onTextChange,
  onRemove,
  onMoveUp,
  onMoveDown,
  canMoveUp,
  canMoveDown,
}: ContextBlockProps) {
  const meta = BLOCK_META[block.type];
  const [focused, setFocused] = useState(false);

  const showMiddleWarning = showAttentionBias && isMiddle && !isEvicted;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -8 }}
      animate={{
        opacity: isEvicted ? 0.35 : 1,
        y: 0,
        scale: isEvicted ? 0.98 : 1,
      }}
      exit={{ opacity: 0, height: 0, marginBottom: 0, overflow: "hidden" }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className={`
        relative rounded-xl border transition-colors duration-200
        ${meta.bgColor} ${meta.borderColor}
        ${isEvicted ? "opacity-40 grayscale" : ""}
        ${focused ? "ring-1 ring-inset ring-white/10" : ""}
      `}
    >
      {/* Evicted banner */}
      <AnimatePresence>
        {isEvicted && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 flex items-center justify-center z-10 rounded-xl bg-slate-900/70 backdrop-blur-sm"
          >
            <span className="text-xs font-mono text-red-400 bg-red-900/50 px-3 py-1 rounded-full border border-red-500/30">
              EVICTED — oldest turn dropped first
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Middle attention warning */}
      <AnimatePresence>
        {showMiddleWarning && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mx-3 mt-3 px-3 py-1.5 rounded-lg bg-yellow-400/10 border border-yellow-400/20 text-xs text-yellow-300 flex items-center gap-2">
              <span>⚠</span>
              <span>
                <strong>Lower reliability zone</strong> — this block sits in the middle of
                the input where attention is weakest (illustrative effect)
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="p-3 flex items-start gap-3">
        {/* Type badge + reorder */}
        <div className="flex flex-col items-center gap-1 pt-0.5 shrink-0">
          <div className={`text-base leading-none`}>{TYPE_ICONS[block.type]}</div>
          <div
            className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${meta.badgeColor}`}
          >
            {meta.label}
          </div>
          <div className="flex flex-col gap-0.5 mt-1">
            <button
              onClick={() => onMoveUp(block.id)}
              disabled={!canMoveUp}
              className="w-5 h-5 rounded flex items-center justify-center text-slate-500 hover:text-slate-300 disabled:opacity-20 disabled:cursor-not-allowed hover:bg-white/5 transition-colors text-xs"
              title="Move up"
            >
              ▲
            </button>
            <button
              onClick={() => onMoveDown(block.id)}
              disabled={!canMoveDown}
              className="w-5 h-5 rounded flex items-center justify-center text-slate-500 hover:text-slate-300 disabled:opacity-20 disabled:cursor-not-allowed hover:bg-white/5 transition-colors text-xs"
              title="Move down"
            >
              ▼
            </button>
          </div>
        </div>

        {/* Text area */}
        <div className="flex-1 min-w-0">
          <textarea
            value={block.text}
            onChange={(e) => onTextChange(block.id, e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            rows={Math.min(Math.max(block.text.split("\n").length, 2), 8)}
            className="w-full bg-transparent text-sm text-slate-200 placeholder-slate-600 resize-none outline-none font-mono leading-relaxed"
            placeholder={`Enter ${meta.label.toLowerCase()} content…`}
            style={{ fontFamily: "ui-monospace, 'Cascadia Code', 'Fira Mono', monospace" }}
          />
        </div>

        {/* Token count + remove */}
        <div className="flex flex-col items-end gap-2 shrink-0">
          <button
            onClick={() => onRemove(block.id)}
            disabled={block.type === "system"}
            className="w-6 h-6 rounded flex items-center justify-center text-slate-600 hover:text-red-400 disabled:opacity-20 disabled:cursor-not-allowed hover:bg-red-900/20 transition-colors text-sm"
            title={block.type === "system" ? "System prompt cannot be removed" : "Remove block"}
          >
            ✕
          </button>
          <div className="text-right">
            <motion.div
              key={block.tokens}
              initial={{ scale: 1.15, color: "#60a5fa" }}
              animate={{ scale: 1, color: "#94a3b8" }}
              transition={{ duration: 0.3 }}
              className="font-mono text-sm font-semibold tabular-nums"
            >
              {block.tokens.toLocaleString()}
            </motion.div>
            <div className="text-[10px] text-slate-600 uppercase tracking-wider">tok</div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
