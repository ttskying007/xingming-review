/**
 * 阴宅龙脉人工校正层（dragon-vein-overhaul 阶段五 · 半自动校正闭环）
 *
 * 交互：选择补丁类型 → 在地图上点击取坐标 → 草稿就绪 → 应用并重算
 * （remoteYinCorrection 回流引擎，服务端持久化补丁供下次自动应用）。
 * 纯前端不重算几何——只产生 CorrectionPatch 交给后端。
 */
import { useState } from 'react';
import type { YinHouseInput, FengshuiReport } from '../../../engine/fengshui/types';
import { remoteYinCorrection } from '../../../services/analysis_gateway';
import { softErrorMessage } from '../../../utils/error_fingerprint.ts'; // B3725：中文引导原样显示，异常原文走指纹

type DraftType = 'moveXue' | 'moveNode' | 'rerouteSegment';

const DRAFT_LABELS: Record<DraftType, string> = {
  moveXue: '穴位',
  moveNode: '节点',
  rerouteSegment: '主脉走向',
};

interface CorrectionDraft {
  type: DraftType;
  coord: [number, number] | null;
}

interface CorrectionLayerProps {
  input: YinHouseInput;
  dem?: unknown;
  /** 地图最近点击坐标（父级 onMapClick 透传；null = 尚未取点） */
  lastClickCoord: [number, number] | null;
  onCorrected?: (report: FengshuiReport) => void;
}

export default function YinCorrectionLayer({ input, dem, lastClickCoord, onCorrected }: CorrectionLayerProps) {
  const [drafts, setDrafts] = useState<CorrectionDraft[]>([]);
  const [pendingType, setPendingType] = useState<DraftType | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  // 地图点击时若处于"待取点"状态则落草稿（由父级 effect 监听 lastClickCoord 变化触发 consumeClick）
  const consumeClick = () => {
    if (!pendingType || !lastClickCoord) return;
    setDrafts(v => [...v, { type: pendingType, coord: lastClickCoord }]);
    setPendingType(null);
  };

  const applyCorrections = async () => {
    const ready = drafts.filter(d => d.coord != null);
    if (ready.length === 0 || busy) return;
    setBusy(true);
    setError(null);
    try {
      const corrections = ready.map(d => ({
        type: d.type,
        payload:
          d.type === 'moveXue'
            ? { coord: d.coord }
            : d.type === 'moveNode'
              ? { kind: 'xia', coord: d.coord }
              : { waypoints: [d.coord] },
        note: `人工校正：${DRAFT_LABELS[d.type]} @ ${d.coord?.[0].toFixed(5)},${d.coord?.[1].toFixed(5)}`,
        appliedAt: new Date().toISOString(),
        manual: true as const,
      }));
      const report = await remoteYinCorrection(input, corrections, dem as never);
      setDoneMsg('校正已应用：新报告已生成；补丁已存档，下次分析同地块自动应用。');
      setDrafts([]);
      onCorrected?.(report);
    } catch (e) {
      setError(softErrorMessage("阴宅校正", e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      data-yin-correction-layer
      className="absolute bottom-3 left-3 z-[600] rounded-lg border border-amber-700/40 bg-black/75 backdrop-blur px-3 py-2 text-[11px] text-slate-200 shadow-xl w-64"
      onClick={consumeClick}
    >
      <div className="font-bold text-amber-400 mb-1">人工校正（半自动）</div>
      {doneMsg ? (
        <div>
          <div className="text-emerald-400 mb-1">✓ {doneMsg}</div>
          <button className="underline text-slate-400" onClick={() => setDoneMsg(null)}>继续校正</button>
        </div>
      ) : (
        <>
          {!pendingType && drafts.length === 0 && (
            <div className="flex gap-1 mb-1">
              {(Object.keys(DRAFT_LABELS) as DraftType[]).map(t => (
                <button
                  key={t}
                  data-correction-type={t}
                  className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-white/10"
                  onClick={() => setPendingType(t)}
                >+ {DRAFT_LABELS[t]}</button>
              ))}
            </div>
          )}
          {pendingType && (
            <div className="text-amber-300 mb-1">请在地图上点击「{DRAFT_LABELS[pendingType]}」的新位置…</div>
          )}
          {drafts.length > 0 && (
            <ul className="mb-1.5 space-y-0.5 max-h-20 overflow-y-auto">
              {drafts.map((d, i) => (
                <li key={i} className="flex items-center justify-between gap-2">
                  <span>{d.coord ? `${DRAFT_LABELS[d.type]} @ ${d.coord[0].toFixed(4)},${d.coord[1].toFixed(4)}` : `${DRAFT_LABELS[d.type]}（未取点）`}</span>
                  <button className="text-red-400 hover:text-red-300 shrink-0" onClick={() => setDrafts(v => v.filter((_, j) => j !== i))}>✕</button>
                </li>
              ))}
            </ul>
          )}
          {error && <div className="text-red-400 mb-1">错误：{error}</div>}
          <div className="flex items-center justify-between">
            <span className="text-slate-500">{drafts.filter(d => d.coord).length} 项草稿</span>
            <button
              disabled={drafts.filter(d => d.coord).length === 0 || busy}
              onClick={applyCorrections}
              className={`px-2 py-0.5 rounded font-bold ${drafts.filter(d => d.coord).length === 0 || busy ? 'bg-slate-800 text-slate-500 cursor-not-allowed' : 'bg-amber-600 hover:bg-amber-500 text-black cursor-pointer'}`}
            >
              {busy ? '重算中…' : '应用并重算'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
