"use client";

import { AnimatePresence, LayoutGroup } from "framer-motion";
import { type ContextBlock } from "@/lib/types";
import { ContextBlockCard } from "./ContextBlock";

interface BlockListProps {
  blocks: ContextBlock[];
  evictedBlockIds: Set<string>;
  middleBlockIds: Set<string>;
  showAttentionBias: boolean;
  onTextChange: (id: string, text: string) => void;
  onRemove: (id: string) => void;
  onMoveUp: (id: string) => void;
  onMoveDown: (id: string) => void;
}

export function BlockList({
  blocks,
  evictedBlockIds,
  middleBlockIds,
  showAttentionBias,
  onTextChange,
  onRemove,
  onMoveUp,
  onMoveDown,
}: BlockListProps) {
  return (
    <LayoutGroup>
      <div className="flex flex-col gap-2">
        <AnimatePresence mode="popLayout">
          {blocks.map((block, index) => (
            <ContextBlockCard
              key={block.id}
              block={block}
              index={index}
              isEvicted={evictedBlockIds.has(block.id)}
              isMiddle={middleBlockIds.has(block.id)}
              showAttentionBias={showAttentionBias}
              onTextChange={onTextChange}
              onRemove={onRemove}
              onMoveUp={onMoveUp}
              onMoveDown={onMoveDown}
              canMoveUp={index > 0}
              canMoveDown={index < blocks.length - 1}
            />
          ))}
        </AnimatePresence>
      </div>
    </LayoutGroup>
  );
}
