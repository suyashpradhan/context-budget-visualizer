"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { countTokens } from "@/lib/tokenizer";
import { computeBudget, getMiddleRegionBlocks } from "@/lib/budget";
import { defaultBlocks, MODELS, type ContextBlock, type BlockType, type Model } from "@/lib/types";
import { ModelSelect } from "@/components/ModelSelect";
import { BlockList } from "@/components/BlockList";
import { AddBlockBar } from "@/components/AddBlockBar";
import { OutputReserve } from "@/components/OutputReserve";
import { BudgetMeter } from "@/components/BudgetMeter";
import { StatsReadout } from "@/components/StatsReadout";

// ── State management ──────────────────────────────────────────────────────────

interface AppState {
  model: Model;
  blocks: ContextBlock[];
  reservedOutput: number;
  autoTruncate: boolean;
  showAttentionBias: boolean;
}

type AppAction =
  | { type: "SET_MODEL"; model: Model }
  | { type: "SET_BLOCK_TEXT"; id: string; text: string }
  | { type: "SET_BLOCK_TOKENS"; id: string; tokens: number }
  | { type: "ADD_BLOCK"; blockType: BlockType }
  | { type: "REMOVE_BLOCK"; id: string }
  | { type: "MOVE_BLOCK_UP"; id: string }
  | { type: "MOVE_BLOCK_DOWN"; id: string }
  | { type: "SET_RESERVED_OUTPUT"; value: number }
  | { type: "SET_AUTO_TRUNCATE"; value: boolean }
  | { type: "SET_SHOW_ATTENTION_BIAS"; value: boolean };

let _idCounter = 0;
function newId(prefix: string) {
  return `${prefix}-${++_idCounter}-${Date.now()}`;
}

const LABEL_DEFAULTS: Record<BlockType, string> = {
  system: "System prompt",
  user: "User turn",
  assistant: "Assistant turn",
  doc: "Document",
};

const TEXT_PLACEHOLDERS: Record<BlockType, string> = {
  system: "You are a helpful assistant.",
  user: "What would you like to know?",
  assistant: "Here is my response…",
  doc: "Paste document content here…",
};

function reducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case "SET_MODEL":
      return {
        ...state,
        model: action.model,
        reservedOutput: Math.min(state.reservedOutput, action.model.maxOutput),
      };

    case "SET_BLOCK_TEXT":
      return {
        ...state,
        blocks: state.blocks.map((b) =>
          b.id === action.id ? { ...b, text: action.text } : b
        ),
      };

    case "SET_BLOCK_TOKENS":
      return {
        ...state,
        blocks: state.blocks.map((b) =>
          b.id === action.id ? { ...b, tokens: action.tokens } : b
        ),
      };

    case "ADD_BLOCK":
      return {
        ...state,
        blocks: [
          ...state.blocks,
          {
            id: newId(action.blockType),
            type: action.blockType,
            label: LABEL_DEFAULTS[action.blockType],
            text: TEXT_PLACEHOLDERS[action.blockType],
            tokens: 0,
          },
        ],
      };

    case "REMOVE_BLOCK":
      // Never allow removing the system prompt
      return {
        ...state,
        blocks: state.blocks.filter(
          (b) => b.id !== action.id || b.type === "system"
        ),
      };

    case "MOVE_BLOCK_UP": {
      const idx = state.blocks.findIndex((b) => b.id === action.id);
      if (idx <= 0) return state;
      const blocks = [...state.blocks];
      [blocks[idx - 1], blocks[idx]] = [blocks[idx], blocks[idx - 1]];
      return { ...state, blocks };
    }

    case "MOVE_BLOCK_DOWN": {
      const idx = state.blocks.findIndex((b) => b.id === action.id);
      if (idx < 0 || idx >= state.blocks.length - 1) return state;
      const blocks = [...state.blocks];
      [blocks[idx], blocks[idx + 1]] = [blocks[idx + 1], blocks[idx]];
      return { ...state, blocks };
    }

    case "SET_RESERVED_OUTPUT":
      return { ...state, reservedOutput: Math.min(action.value, state.model.maxOutput) };

    case "SET_AUTO_TRUNCATE":
      return { ...state, autoTruncate: action.value };

    case "SET_SHOW_ATTENTION_BIAS":
      return { ...state, showAttentionBias: action.value };

    default:
      return state;
  }
}

function initialState(): AppState {
  const blocks = defaultBlocks();
  return {
    model: MODELS[0],
    blocks,
    reservedOutput: 4096,
    autoTruncate: false,
    showAttentionBias: false,
  };
}

// ── Debounced token counting ──────────────────────────────────────────────────

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

// ── Main component ────────────────────────────────────────────────────────────

export function BudgetStudio() {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const [tokenizerReady, setTokenizerReady] = useState(false);

  // Initialize token counts on mount
  useEffect(() => {
    // Count tokens for all default blocks
    const updated = state.blocks.map((b) => ({
      ...b,
      tokens: countTokens(b.text),
    }));
    updated.forEach((b) => {
      dispatch({ type: "SET_BLOCK_TOKENS", id: b.id, tokens: b.tokens });
    });
    setTokenizerReady(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Track pending text changes for debounced counting
  const pendingCounts = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const handleTextChange = useCallback((id: string, text: string) => {
    dispatch({ type: "SET_BLOCK_TEXT", id, text });
    // Debounce token counting ~150ms
    const existing = pendingCounts.current.get(id);
    if (existing) clearTimeout(existing);
    const timer = setTimeout(() => {
      const tokens = countTokens(text);
      dispatch({ type: "SET_BLOCK_TOKENS", id, tokens });
      pendingCounts.current.delete(id);
    }, 150);
    pendingCounts.current.set(id, timer);
  }, []);

  const handleRemove = useCallback((id: string) => {
    dispatch({ type: "REMOVE_BLOCK", id });
  }, []);

  const handleMoveUp = useCallback((id: string) => {
    dispatch({ type: "MOVE_BLOCK_UP", id });
  }, []);

  const handleMoveDown = useCallback((id: string) => {
    dispatch({ type: "MOVE_BLOCK_DOWN", id });
  }, []);

  const handleAddBlock = useCallback((blockType: BlockType) => {
    dispatch({ type: "ADD_BLOCK", blockType });
    // Token count the placeholder text
    setTimeout(() => {
      // Will be handled by the useEffect on new blocks
    }, 0);
  }, []);

  // Recount tokens for newly added blocks (placeholder text)
  const prevBlockCount = useRef(state.blocks.length);
  useEffect(() => {
    if (state.blocks.length > prevBlockCount.current) {
      // New blocks added — count their placeholder tokens
      const newBlocks = state.blocks.slice(prevBlockCount.current);
      newBlocks.forEach((b) => {
        const tokens = countTokens(b.text);
        if (tokens > 0) {
          dispatch({ type: "SET_BLOCK_TOKENS", id: b.id, tokens });
        }
      });
    }
    prevBlockCount.current = state.blocks.length;
  }, [state.blocks.length]);

  // Derive budget state
  const budget = computeBudget(
    state.blocks,
    state.model,
    state.reservedOutput,
    state.autoTruncate
  );

  const middleBlockIds = state.showAttentionBias
    ? getMiddleRegionBlocks(state.blocks, budget.evictedBlockIds)
    : new Set<string>();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200">
      {/* Sticky header with meter */}
      <div className="sticky top-0 z-40 bg-slate-950/95 backdrop-blur-md border-b border-slate-800/60">
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-col gap-3">
          {/* Title row */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-2 h-6 rounded-full bg-indigo-400" />
              <div>
                <h1 className="text-sm font-bold text-slate-100 tracking-tight">
                  Context Budget Visualizer
                </h1>
                <p className="text-[11px] text-slate-500">
                  All blocks draw from one shared token pool
                </p>
              </div>
            </div>
            {/* Controls */}
            <div className="flex items-center gap-3">
              <Toggle
                label="Auto-truncate"
                value={state.autoTruncate}
                onChange={(v) => dispatch({ type: "SET_AUTO_TRUNCATE", value: v })}
                activeColor="bg-amber-500"
              />
              <Toggle
                label="Attention bias"
                value={state.showAttentionBias}
                onChange={(v) => dispatch({ type: "SET_SHOW_ATTENTION_BIAS", value: v })}
                activeColor="bg-yellow-500"
              />
            </div>
          </div>

          {/* Budget meter */}
          {tokenizerReady && (
            <BudgetMeter
              blocks={state.blocks}
              budget={budget}
              model={state.model}
              reservedOutput={state.reservedOutput}
              showAttentionBias={state.showAttentionBias}
            />
          )}

          {/* Meter labels */}
          <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
            <span>0</span>
            <span className="text-slate-400 font-medium">
              {state.model.name} · {(state.model.window / 1000).toFixed(0)}K window
            </span>
            <span>{state.model.window.toLocaleString()}</span>
          </div>

          {/* Attention bias caption */}
          <AnimatePresence>
            {state.showAttentionBias && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <p className="text-[10px] text-yellow-400/60 italic text-center">
                  Illustrative model of the documented "lost in the middle" effect — not a live metric
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Main content */}
      <div className="max-w-5xl mx-auto px-4 py-6 flex flex-col gap-6">
        {/* Stats */}
        {tokenizerReady && (
          <StatsReadout
            budget={budget}
            model={state.model}
            reservedOutput={state.reservedOutput}
          />
        )}

        {/* Two-column layout: settings + blocks */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left column: controls */}
          <div className="lg:col-span-1 flex flex-col gap-4">
            <Section title="Model">
              <ModelSelect
                value={state.model}
                onChange={(m) => dispatch({ type: "SET_MODEL", model: m })}
              />
            </Section>

            <Section title="Output Reserve">
              <OutputReserve
                value={state.reservedOutput}
                model={state.model}
                onChange={(v) => dispatch({ type: "SET_RESERVED_OUTPUT", value: v })}
              />
            </Section>

            {/* Concept explainers */}
            <ConceptCards />
          </div>

          {/* Right column: block list */}
          <div className="lg:col-span-2 flex flex-col gap-4">
            <Section title="Context Blocks" subtitle="Ordered input — edit any block to see token counts update live">
              <BlockList
                blocks={state.blocks}
                evictedBlockIds={budget.evictedBlockIds}
                middleBlockIds={middleBlockIds}
                showAttentionBias={state.showAttentionBias}
                onTextChange={handleTextChange}
                onRemove={handleRemove}
                onMoveUp={handleMoveUp}
                onMoveDown={handleMoveDown}
              />
              <div className="mt-3">
                <AddBlockBar onAdd={handleAddBlock} />
              </div>
            </Section>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Small helpers ──────────────────────────────────────────────────────────────

function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div>
        <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-widest">
          {title}
        </h2>
        {subtitle && (
          <p className="text-[11px] text-slate-600 mt-0.5">{subtitle}</p>
        )}
      </div>
      {children}
    </div>
  );
}

function Toggle({
  label,
  value,
  onChange,
  activeColor = "bg-indigo-500",
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  activeColor?: string;
}) {
  return (
    <button
      onClick={() => onChange(!value)}
      className="flex items-center gap-2 group"
      role="switch"
      aria-checked={value}
    >
      <div
        className={`relative w-8 h-4.5 rounded-full transition-colors duration-200 ${
          value ? activeColor : "bg-slate-700"
        }`}
        style={{ height: "18px", width: "32px" }}
      >
        <motion.div
          animate={{ x: value ? 14 : 2 }}
          transition={{ type: "spring", stiffness: 500, damping: 30 }}
          className="absolute top-0.5 w-3.5 h-3.5 bg-white rounded-full shadow"
          style={{ width: "14px", height: "14px" }}
        />
      </div>
      <span className="text-[11px] text-slate-400 group-hover:text-slate-300 transition-colors select-none">
        {label}
      </span>
    </button>
  );
}

function ConceptCards() {
  const concepts = [
    {
      icon: "🪣",
      title: "Shared budget",
      text: "System prompt, conversation history, documents, and reserved output all draw from the same fixed pool. There's no separate allocation per type.",
    },
    {
      icon: "✂",
      title: "Oldest-first eviction",
      text: "When the budget overflows in production, the most common strategy is to drop the oldest conversation turns first, keeping the system prompt intact.",
    },
    {
      icon: "📍",
      title: "Lost in the middle",
      text: "Research shows models attend more reliably to content at the start and end of the input. Content buried deep in a long context gets less attention.",
    },
  ];

  return (
    <div className="flex flex-col gap-2">
      {concepts.map((c) => (
        <div
          key={c.title}
          className="p-3 rounded-xl bg-slate-800/40 border border-slate-700/40"
        >
          <div className="flex items-start gap-2">
            <span className="text-base leading-none mt-0.5">{c.icon}</span>
            <div>
              <div className="text-xs font-semibold text-slate-300 mb-1">
                {c.title}
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">{c.text}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
