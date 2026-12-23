/**
 * R1 罗盘精调环 — 当前度数大字 + ±0.1°/±1°/±15° 按钮组 + 直接输入度数框
 *
 * 复用点：YangInputPanel（阳宅立向）、ManualEditControls（阴宅坐向修正）。
 * 只负责角度 UI，坐山换算由父组件（degreeToMountain 等）自理。
 */

import React, { useState, useEffect } from 'react';
import { normalizeDegree } from '../../hooks/useLuopanRotation';

interface LuopanFineTuneBarProps {
  degree: number;
  /** 度数变化（步进按钮/输入确认） */
  onChange: (deg: number) => void;
  /** 调整结束（用于坐山联动，可与 onChange 相同） */
  onCommit?: (deg: number) => void;
  /** 附加显示的山向文字（如「坐子向午」） */
  mountainLabel?: string;
}

const STEPS: Array<{ label: string; value: number }> = [
  { label: '-15°', value: -15 },
  { label: '-1°', value: -1 },
  { label: '-0.1°', value: -0.1 },
  { label: '+0.1°', value: 0.1 },
  { label: '+1°', value: 1 },
  { label: '+15°', value: 15 },
];

export default function LuopanFineTuneBar({ degree, onChange, onCommit, mountainLabel }: LuopanFineTuneBarProps) {
  const [inputVal, setInputVal] = useState('');
  const [editing, setEditing] = useState(false);

  // 非编辑态跟随外部 degree
  useEffect(() => {
    if (!editing) setInputVal(degree.toFixed(1));
  }, [degree, editing]);

  const applyStep = (step: number) => {
    const next = normalizeDegree(Math.round((degree + step) * 10) / 10);
    onChange(next);
    onCommit?.(next);
  };

  const commitInput = () => {
    setEditing(false);
    const n = Number(inputVal);
    if (Number.isFinite(n)) {
      const next = normalizeDegree(n);
      onChange(next);
      onCommit?.(next);
    } else {
      setInputVal(degree.toFixed(1));
    }
  };

  return (
    <div className="rounded-lg border border-[#2a2a4e] bg-[#12122a]/80 px-2 py-1.5">
      <div className="flex items-center justify-center gap-2 mb-1">
        <input
          type="text"
          inputMode="decimal"
          value={inputVal}
          onFocus={() => setEditing(true)}
          onChange={e => setInputVal(e.target.value)}
          onBlur={commitInput}
          onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
          className="w-16 bg-transparent text-center text-lg font-bold text-amber-300 outline-none border-b border-transparent focus:border-amber-500/60"
          title="直接输入度数，回车确认"
        />
        <span className="text-xs text-amber-500/70">°</span>
        {mountainLabel && <span className="text-[10px] text-slate-400">{mountainLabel}</span>}
      </div>
      <div className="grid grid-cols-6 gap-0.5">
        {STEPS.map(s => (
          <button
            key={s.label}
            onClick={() => applyStep(s.value)}
            className="px-0.5 py-0.5 rounded text-[11px] text-slate-300 bg-[#1a1a2e] border border-[#2a2a4e] hover:border-amber-500/50 hover:text-amber-300 cursor-pointer transition-colors"
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}
