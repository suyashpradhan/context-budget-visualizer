// ── Model presets ─────────────────────────────────────────────────────────────

export interface Model {
  name: string;
  /** Total context window in tokens (input + output combined) */
  window: number;
  /** Hard cap on model output tokens */
  maxOutput: number;
  description: string;
}

export const MODELS: Model[] = [
  {
    name: "GPT-4o (128K)",
    window: 128_000,
    maxOutput: 16_384,
    description: "128K window · 16K max output",
  },
  {
    name: "Claude 3.5 Sonnet (200K)",
    window: 200_000,
    maxOutput: 64_000,
    description: "200K window · 64K max output",
  },
  {
    name: "Gemini 1.5 Pro (1M)",
    window: 1_000_000,
    maxOutput: 128_000,
    description: "1M window · 128K max output",
  },
];

// ── Block types ───────────────────────────────────────────────────────────────

export type BlockType = "system" | "user" | "assistant" | "doc";

export interface ContextBlock {
  id: string;
  type: BlockType;
  label: string;
  text: string;
  /** Live token count, updated via debounced tokenizer */
  tokens: number;
}

// ── Derived budget state ──────────────────────────────────────────────────────

export type BudgetStatus = "ok" | "overflow" | "truncated";

export interface BudgetState {
  inputTokens: number;
  totalUsed: number; // inputTokens + reservedOutput
  remaining: number; // model.window - totalUsed (can be negative)
  overflow: number; // max(0, totalUsed - model.window)
  fits: boolean;
  evictedBlockIds: Set<string>;
  status: BudgetStatus;
}

// ── Block type metadata ───────────────────────────────────────────────────────

export const BLOCK_META: Record<
  BlockType,
  { label: string; color: string; bgColor: string; borderColor: string; badgeColor: string }
> = {
  system: {
    label: "System",
    color: "text-amber-400",
    bgColor: "bg-amber-400/10",
    borderColor: "border-amber-400/30",
    badgeColor: "bg-amber-400/20 text-amber-300",
  },
  user: {
    label: "User",
    color: "text-blue-400",
    bgColor: "bg-blue-400/10",
    borderColor: "border-blue-400/30",
    badgeColor: "bg-blue-400/20 text-blue-300",
  },
  assistant: {
    label: "Assistant",
    color: "text-violet-400",
    bgColor: "bg-violet-400/10",
    borderColor: "border-violet-400/30",
    badgeColor: "bg-violet-400/20 text-violet-300",
  },
  doc: {
    label: "Document",
    color: "text-teal-400",
    bgColor: "bg-teal-400/10",
    borderColor: "border-teal-400/30",
    badgeColor: "bg-teal-400/20 text-teal-300",
  },
};

// ── Default scenario ──────────────────────────────────────────────────────────

export function defaultBlocks(): ContextBlock[] {
  return [
    {
      id: "sys-1",
      type: "system",
      label: "System prompt",
      text: `You are a senior software engineer at a fintech company. You help teammates debug complex distributed systems problems. You are concise, precise, and always ask clarifying questions before proposing solutions. You have deep knowledge of Kubernetes, Go, and PostgreSQL. When reviewing code, focus on correctness, then performance, then style.`,
      tokens: 0,
    },
    {
      id: "user-1",
      type: "user",
      label: "User turn 1",
      text: "We're seeing intermittent connection timeouts between our API gateway and the PostgreSQL primary. It's happening about 3–5 times per hour and lasts 2–8 seconds. We've already ruled out network partitions and disk I/O saturation.",
      tokens: 0,
    },
    {
      id: "asst-1",
      type: "assistant",
      label: "Assistant turn 1",
      text: "Before I dig in — a few questions:\n1. What's your connection pool configuration? (max connections, idle timeout, max lifetime)\n2. Are the timeouts correlated with any scheduled jobs or vacuum runs?\n3. What does `pg_stat_activity` show during an incident — any long-running transactions or locks?\n4. Is this hitting a specific query or all queries?",
      tokens: 0,
    },
    {
      id: "user-2",
      type: "user",
      label: "User turn 2",
      text: "Pool is PgBouncer in transaction mode, max 100 connections. We do have a nightly VACUUM ANALYZE at 2am but we've seen it at all hours. pg_stat_activity shows nothing unusual during the timeouts — no long locks. It seems to hit all queries equally.",
      tokens: 0,
    },
    {
      id: "doc-1",
      type: "doc",
      label: "PgBouncer config",
      text: `[databases]
app_db = host=pg-primary port=5432 dbname=appdb

[pgbouncer]
pool_mode = transaction
max_client_conn = 500
default_pool_size = 100
min_pool_size = 10
reserve_pool_size = 5
reserve_pool_timeout = 3
server_idle_timeout = 600
server_lifetime = 3600
server_connect_timeout = 5
query_timeout = 0
client_idle_timeout = 0
log_connections = 0
log_disconnections = 0
log_pooler_errors = 1
stats_period = 60
listen_port = 5432
listen_addr = *
auth_type = md5`,
      tokens: 0,
    },
    {
      id: "asst-2",
      type: "assistant",
      label: "Assistant turn 2",
      text: "I see the issue. Your `server_connect_timeout = 5` is very short, and `reserve_pool_size = 5` with `reserve_pool_timeout = 3` is likely the culprit. When the primary is briefly busy (checkpoint flush, autovacuum, network jitter), PgBouncer exhausts the reserve pool and starts timing out new connections before they can be established.\n\nTry: increase `reserve_pool_size` to 20, `reserve_pool_timeout` to 10, and `server_connect_timeout` to 15. Also consider enabling `server_reset_query_always = 1` in transaction mode.",
      tokens: 0,
    },
    {
      id: "user-3",
      type: "user",
      label: "User turn 3",
      text: "That makes sense. Can you also look at whether the server_lifetime setting could be contributing? We're wondering if connection churn during peak hours when all 100 slots are being recycled simultaneously could cause a thundering herd.",
      tokens: 0,
    },
  ];
}
