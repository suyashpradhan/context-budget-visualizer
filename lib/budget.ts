import type { ContextBlock, BudgetState, Model } from "./types";

/**
 * Compute the full budget state from current blocks, model, and settings.
 * When autoTruncate is true, evicts the oldest conversation turns (oldest first,
 * never the system prompt) until the budget fits.
 */
export function computeBudget(
  blocks: ContextBlock[],
  model: Model,
  reservedOutput: number,
  autoTruncate: boolean
): BudgetState {
  const evictedBlockIds = new Set<string>();

  if (!autoTruncate) {
    const inputTokens = blocks.reduce((sum, b) => sum + b.tokens, 0);
    const totalUsed = inputTokens + reservedOutput;
    const overflow = Math.max(0, totalUsed - model.window);
    return {
      inputTokens,
      totalUsed,
      remaining: model.window - totalUsed,
      overflow,
      fits: overflow === 0,
      evictedBlockIds,
      status: overflow > 0 ? "overflow" : "ok",
    };
  }

  // Auto-truncate: evict oldest non-system blocks until it fits.
  // We work on a copy of tokens to simulate eviction without mutating state.
  const activeBlocks = [...blocks];
  let inputTokens = activeBlocks.reduce((sum, b) => sum + b.tokens, 0);

  // Evictable = non-system blocks, from oldest (index 1) onward
  // We treat blocks as ordered: system first, then conversation in order.
  let totalUsed = inputTokens + reservedOutput;

  while (totalUsed > model.window) {
    // Find the oldest evictable block (first non-system block still active)
    const evictIdx = activeBlocks.findIndex(
      (b) => b.type !== "system" && !evictedBlockIds.has(b.id)
    );
    if (evictIdx === -1) break; // nothing left to evict

    const evicted = activeBlocks[evictIdx];
    evictedBlockIds.add(evicted.id);
    inputTokens -= evicted.tokens;
    totalUsed = inputTokens + reservedOutput;
  }

  const overflow = Math.max(0, totalUsed - model.window);
  return {
    inputTokens,
    totalUsed,
    remaining: model.window - totalUsed,
    overflow,
    fits: overflow === 0,
    evictedBlockIds,
    status:
      overflow > 0 ? "overflow" : evictedBlockIds.size > 0 ? "truncated" : "ok",
  };
}

/**
 * For the attention bias overlay: determine which blocks fall in the "middle" region
 * of the input window (between 20% and 80% of input tokens), which the documented
 * "lost in the middle" effect shows receive lower attention reliability.
 */
export function getMiddleRegionBlocks(
  blocks: ContextBlock[],
  evictedBlockIds: Set<string>
): Set<string> {
  const activeBlocks = blocks.filter((b) => !evictedBlockIds.has(b.id));
  const totalInput = activeBlocks.reduce((sum, b) => sum + b.tokens, 0);
  if (totalInput === 0) return new Set();

  const middleStart = totalInput * 0.2;
  const middleEnd = totalInput * 0.8;
  const middle = new Set<string>();

  let cursor = 0;
  for (const block of activeBlocks) {
    const blockStart = cursor;
    const blockEnd = cursor + block.tokens;
    // Block is "in the middle" if it overlaps with [middleStart, middleEnd]
    const overlaps = blockStart < middleEnd && blockEnd > middleStart;
    // But exclude blocks that are mostly at start or end
    const blockCenter = (blockStart + blockEnd) / 2;
    if (overlaps && blockCenter > middleStart && blockCenter < middleEnd) {
      middle.add(block.id);
    }
    cursor = blockEnd;
  }

  return middle;
}
