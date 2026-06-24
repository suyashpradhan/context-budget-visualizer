"use client";

import { motion } from "framer-motion";
import { type Model } from "@/lib/types";

interface OutputReserveProps {
  value: number;
  model: Model;
  onChange: (value: number) => void;
}

export function OutputReserve({ value, model, onChange }: OutputReserveProps) {
  const pct = ((value / model.maxOutput) * 100).toFixed(0);

  return (
    <div className="flex flex-col gap-3 p-4 rounded-xl bg-emerald-400/5 border border-emerald-400/20">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs font-medium text-slate-400 uppercase tracking-widest">
            Reserved Output
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            Tokens held back for the model's reply — draws from the same budget
          </div>
        </div>
        <div className="text-right">
          <motion.div
            key={value}
            initial={{ scale: 1.1, color: "#34d399" }}
            animate={{ scale: 1, color: "#6ee7b7" }}
            transition={{ duration: 0.25 }}
            className="font-mono text-lg font-bold tabular-nums text-emerald-300"
          >
            {value.toLocaleString()}
          </motion.div>
          <div className="text-[10px] text-slate-500">
            {pct}% of {model.maxOutput.toLocaleString()} max
          </div>
        </div>
      </div>

      <div className="relative">
        <input
          type="range"
          min={256}
          max={model.maxOutput}
          step={256}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full h-2 rounded-full appearance-none cursor-pointer
            bg-slate-700 accent-emerald-400"
          style={{
            background: `linear-gradient(to right, #10b981 0%, #10b981 ${pct}%, #334155 ${pct}%, #334155 100%)`,
          }}
        />
        <div className="flex justify-between text-[10px] text-slate-600 mt-1">
          <span>256</span>
          <span>{model.maxOutput.toLocaleString()}</span>
        </div>
      </div>
    </div>
  );
}
