"use client";

import { type BlockType, BLOCK_META } from "@/lib/types";

interface AddBlockBarProps {
  onAdd: (type: BlockType) => void;
}

const ADDABLE_TYPES: BlockType[] = ["user", "assistant", "doc"];

export function AddBlockBar({ onAdd }: AddBlockBarProps) {
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <span className="text-xs text-slate-500 uppercase tracking-widest font-medium">
        Add block
      </span>
      {ADDABLE_TYPES.map((type) => {
        const meta = BLOCK_META[type];
        return (
          <button
            key={type}
            onClick={() => onAdd(type)}
            className={`
              flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold
              border transition-all duration-150
              ${meta.badgeColor} ${meta.borderColor}
              hover:brightness-125
            `}
          >
            <span>+</span>
            <span>{meta.label}</span>
          </button>
        );
      })}
    </div>
  );
}
