"use client";

import { MODELS, type Model } from "@/lib/types";

interface ModelSelectProps {
  value: Model;
  onChange: (model: Model) => void;
}

export function ModelSelect({ value, onChange }: ModelSelectProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-medium text-slate-400 uppercase tracking-widest">
        Model
      </label>
      <div className="flex flex-wrap gap-2">
        {MODELS.map((m) => (
          <button
            key={m.name}
            onClick={() => onChange(m)}
            className={`
              px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 border
              ${
                value.name === m.name
                  ? "bg-indigo-500/20 border-indigo-400/60 text-indigo-300"
                  : "bg-slate-800/60 border-slate-700/60 text-slate-400 hover:border-slate-500 hover:text-slate-300"
              }
            `}
          >
            <span className="font-semibold">{m.name}</span>
            <span className="ml-2 text-xs opacity-70">{m.description}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
