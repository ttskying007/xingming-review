/**
 * 缺角缺卦九宫可视化（MissingCornerGrid）
 * 3×3 后天八卦宫位网格：缺角红高亮 / 凸出琥珀 / 齐整中性；含家人类象与覆盖率。
 * 数据源：missing_corner.detectMissingCorners（几何检测 + 传统通则，诚实化标注）。
 */
import React from 'react';
import { AlertTriangle, Info } from 'lucide-react';
import type { MissingCornerReport, PalaceCorner } from '../../engine/fengshui/yang/missing_corner';

function cellStyle(p: PalaceCorner): { border: string; bg: string; text: string } {
  switch (p.status) {
    case 'severe_missing':
      return { border: 'border-red-500/70', bg: 'bg-red-950/40', text: 'text-red-300' };
    case 'missing':
      return { border: 'border-orange-500/60', bg: 'bg-orange-950/30', text: 'text-orange-300' };
    case 'protruding':
      return { border: 'border-amber-400/60', bg: 'bg-amber-950/20', text: 'text-amber-300' };
    case 'center':
      return { border: 'border-slate-700/50', bg: 'bg-slate-900/40', text: 'text-slate-500' };
    default:
      return { border: 'border-emerald-800/40', bg: 'bg-emerald-950/10', text: 'text-slate-300' };
  }
}

const MissingCornerGrid: React.FC<{ report: MissingCornerReport }> = ({ report }) => {
  if (report.palaces.length === 0) {
    return (
      <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
        <Info className="w-3.5 h-3.5" /> {report.summary}
      </div>
    );
  }
  // 行优先还原 3×3（palaces 由引擎按行 0..2 × 列 0..2 生成）
  const grid: PalaceCorner[][] = [0, 1, 2].map(r => report.palaces.slice(r * 3, r * 3 + 3));

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-1">
        {grid.flat().map((p, i) => {
          const st = cellStyle(p);
          const isCenter = p.status === 'center';
          return (
            <div key={i} className={`p-1.5 rounded border text-center ${st.border} ${st.bg}`}>
              <div className="text-[11px] text-slate-500">{p.direction}</div>
              {isCenter ? (
                <div className="text-xs text-slate-500">中宫</div>
              ) : (
                <>
                  <div className={`text-sm font-bold ${st.text}`}>{p.gua}</div>
                  <div className="text-[11px] text-slate-500">{Math.round(p.coverage * 100)}%</div>
                  {(p.status === 'missing' || p.status === 'severe_missing') && (
                    <div className="text-[11px] text-red-400 leading-tight mt-0.5">
                      {p.severity === 'severe' ? '严重缺角' : '缺角'}·{p.family}
                    </div>
                  )}
                  {p.status === 'protruding' && <div className="text-[11px] text-amber-400 leading-tight mt-0.5">凸出</div>}
                </>
              )}
            </div>
          );
        })}
      </div>
      <div className="p-2 rounded-lg bg-slate-900/40 border border-theme">
        <p className="text-[11px] text-slate-300 leading-relaxed">{report.summary}</p>
      </div>
      {report.recommendations.length > 0 && (
        <div className="space-y-1">
          {report.recommendations.map((rec, i) => (
            <div key={i} className="flex items-start gap-1.5 text-[10px] text-slate-400 leading-relaxed">
              <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0 text-amber-500" />
              <span>{rec}</span>
            </div>
          ))}
        </div>
      )}
      <p className="text-[11px] text-slate-600">
        缺角判定：宫位实占面积 &lt;60%（严重 &lt;35%）、凸出 &gt;115%；方位已按户型朝向旋转。几何检测 + 后天八卦类象通则，非古籍评分规则。
      </p>
    </div>
  );
};

export default MissingCornerGrid;
