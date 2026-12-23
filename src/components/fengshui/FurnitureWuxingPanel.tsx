/**
 * G51 家具五行归类面板（需求 5.1）
 *
 * 布局图/家具五行按五行分组（金木水火土 5 卡）：
 * - 每家具标注催动目标（财/官/文昌/健康/人缘徽章）
 * - 每家具标注与所在宫位五行的生克标记（相生/相克/比和，tooltip 含方向性详情）
 * 输入与 ResidentialEditor 解耦：传入户型宽高与家具条目即可（九宫定位同构）。
 */

import React, { useMemo } from 'react';
import {
  FIVE_ELEMENTS, ELEMENT_COLORS, classifyFurniture, groupFurnitureByWuxing,
  type CuiGoal, type WuxingRelation,
} from '../../engine/fengshui/yang/furniture_wuxing';

export interface FurnitureWuxingPanelProps {
  /** 家具条目（EditorItem 兼容子集：id/name/kind/materialId/x/y） */
  items: Array<{ id: string; name: string; kind: string; materialId?: string; x: number; y: number }>;
  /** 户型宽度（画布像素） */
  width: number;
  /** 户型高度（画布像素） */
  height: number;
}

const RELATION_STYLE: Record<WuxingRelation, string> = {
  相生: 'text-emerald-300 border-emerald-500/50 bg-emerald-950/50',
  相克: 'text-red-300 border-red-500/50 bg-red-950/50',
  比和: 'text-slate-300 border-slate-500/50 bg-slate-900/50',
};

const GOAL_STYLE: Record<CuiGoal, string> = {
  财: 'text-amber-300 border-amber-500/50 bg-amber-950/40',
  官: 'text-purple-300 border-purple-500/50 bg-purple-950/40',
  文昌: 'text-sky-300 border-sky-500/50 bg-sky-950/40',
  健康: 'text-emerald-300 border-emerald-500/50 bg-emerald-950/40',
  人缘: 'text-pink-300 border-pink-500/50 bg-pink-950/40',
};

const FurnitureWuxingPanel: React.FC<FurnitureWuxingPanelProps> = ({ items, width, height }) => {
  const entries = useMemo(
    () => items.map(i => classifyFurniture(i, width, height)),
    [items, width, height],
  );
  const groups = useMemo(() => groupFurnitureByWuxing(entries), [entries]);

  return (
    <div className="space-y-2">
      {/* 分布摘要 */}
      <div className="flex items-center gap-3 text-[10px] text-slate-400 flex-wrap">
        <span className="font-medium text-slate-300">☯ 五行分布</span>
        {FIVE_ELEMENTS.map(el => {
          const n = groups.find(g => g.element === el)?.items.length ?? 0;
          return (
            <span key={el} className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full inline-block" style={{ background: ELEMENT_COLORS[el] }} />
              {el}×{n}
            </span>
          );
        })}
        <span className="text-slate-500">
          生克图例：<span className="text-emerald-300">相生</span> / <span className="text-red-300">相克</span> / <span className="text-slate-300">比和</span>
        </span>
      </div>

      {/* 五行 5 卡 */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-2">
        {groups.map(g => (
          <div key={g.element} className="rounded-lg border border-theme/60 bg-theme-inset/50 p-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-200">
              <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: ELEMENT_COLORS[g.element] }} />
              {g.element}行
              <span className="text-slate-500 font-normal">({g.items.length})</span>
            </div>
            {g.items.length === 0 ? (
              <div className="text-[10px] text-slate-600 mt-1">暂无{g.element}行家具</div>
            ) : (
              <div className="space-y-1.5 mt-1.5">
                {g.items.map(e => (
                  <div key={e.id} className="rounded border border-theme/40 bg-[#0d1326]/60 px-2 py-1 text-[10px] text-slate-300">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-medium">{e.name}</span>
                      <span className="text-slate-500">{e.palace}宫{e.palaceElement}</span>
                      <span
                        className={`px-1 rounded border cursor-help ${RELATION_STYLE[e.relation]}`}
                        title={`${e.detail}（家具${e.element} vs 宫位${e.palaceElement}）`}
                      >
                        {e.relation}
                      </span>
                    </div>
                    {e.goals.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {e.goals.map(g2 => (
                          <span key={g2} className={`px-1 rounded border ${GOAL_STYLE[g2]}`}>催{g2}</span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default FurnitureWuxingPanel;
