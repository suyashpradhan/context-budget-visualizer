"use client";

import { getEncoding } from "js-tiktoken";

// Lazy singleton — cl100k_base works for GPT-3.5/4 family and is a reasonable proxy
// for all the models we're teaching about. Token counts are for illustration.
let _enc: ReturnType<typeof getEncoding> | null = null;

function getEncoder() {
  if (!_enc) {
    _enc = getEncoding("cl100k_base");
  }
  return _enc;
}

/** Count BPE tokens in a string using cl100k_base. Returns 0 for empty/whitespace. */
export function countTokens(text: string): number {
  if (!text || !text.trim()) return 0;
  try {
    return getEncoder().encode(text).length;
  } catch {
    return 0;
  }
}
