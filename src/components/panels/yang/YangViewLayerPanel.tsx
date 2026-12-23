/**
 * 阳宅「视图·图层」控制面板（板块3-1：从 YangInputPanel 拆出，入驻上边抽屉）
 *
 * 职能：底图视图切换（2D/卫星/3D）+ 地图中心罗盘总开关 + 分层可见性开关。
 * 板块3-2：罗盘层 ↔ 玄空飞星层（九宫）默认互斥，避免中心叠加层混叠；
 * 其余各层独立开关。配色语言：罗盘暖金 / 飞星冷青 / 布煞警红。
 */

import { Map, Layers } from 'lucide-react';
import { LUOPAN, XUANKONG, BAZHAI, LIUNIAN, SHA, JIXIONG } from '../../../engine/fengshui/yang/yang_palette.ts';
import { SCHOOL_NAMES } from '../../../engine/fengshui/constants.ts';
import { YANG_SCHOOLS_PRIMARY, YANG_SCHOOLS_SECONDARY, SCHOOL_DESC } from './yang_constants.ts';
import type { FengshuiSchool } from '../../../engine/fengshui/types.ts';

interface YangViewLayerPanelProps {
  yangViewMode: '2d' | 'satellite' | '3d';
  setYangViewMode: (m: '2d' | 'satellite' | '3d') => void;
  showCenterOverlay: boolean;
  setShowCenterOverlay: (v: boolean) => void;
  yangLayers: Record<string, boolean>;
  setYangLayers: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  /** 选中的风水流派（多选，参与分析计算） */
  selectedSchools: FengshuiSchool[];
  toggleSchool: (s: FengshuiSchool) => void;
}

/** 互斥组：中心叠加中罗盘盘面与九宫飞星格不宜同时铺满，开一关一防混叠 */
const MUTEX_PAIR: [string, string] = ['罗盘层', '玄空飞星层'];

/** 三选一单选组：罗盘 / 玄空飞星 / 八宅游星，只能同时开启一个 */
const THREE_RADIO: string[] = ['罗盘层', '玄空飞星层', '八宅游星层'];

/** 图层配色提示点（收敛后的语义色） */
const LAYER_HINT: Record<string, string> = {
  '罗盘层': LUOPAN.text,
  '玄空飞星层': XUANKONG.text,
  '流年飞星层': XUANKONG.light,
  '流年神煞层': LIUNIAN.text,
  '布杀层': SHA.text,
  '方位吉凶层': JIXIONG.text,
  '八宅游星层': BAZHAI.text,
};

export default function YangViewLayerPanel({
  yangViewMode, setYangViewMode, showCenterOverlay, setShowCenterOverlay,
  yangLayers, setYangLayers, selectedSchools, toggleSchool,
}: YangViewLayerPanelProps) {
  const toggleLayer = (name: string, checked: boolean) => {
    setYangLayers(prev => {
      const next = { ...prev, [name]: checked };
      // 三选一互斥：开启一层时收起同组另两层
      if (checked && THREE_RADIO.includes(name)) {
        THREE_RADIO.filter(other => other !== name).forEach(other => {
          if (next[other] !== undefined) next[other] = false;
        });
      }
      // 保留原有 MUTEX_PAIR 互斥（兼容旧逻辑）
      if (checked) {
        const [a, b] = MUTEX_PAIR;
        if (name === a && next[b] !== undefined) next[b] = false;
        if (name === b && next[a] !== undefined) next[a] = false;
      }
      return next;
    });
  };

  return (
    <div className="flex flex-col gap-3 p-3" style={{ minWidth: 320, maxWidth: 640 }}>
      {/* 底图视图 */}
      <div>
        <div className="flex items-center gap-1.5 mb-1.5 text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
          <Map className="w-3.5 h-3.5 text-emerald-400" /> 底图视图
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {([['2d', '2D地图'], ['satellite', '卫星影像'], ['3d', '3D地形']] as const).map(([mode, label]) => (
            <button
              key={mode}
              onClick={() => setYangViewMode(mode)}
              className={`px-2 py-1.5 rounded-lg text-[11px] cursor-pointer transition-colors border ${
                yangViewMode === mode
                  ? 'bg-emerald-600/40 border-emerald-500/60 text-emerald-200 shadow-[0_0_8px_rgba(16,185,129,0.3)]'
                  : 'border-theme text-slate-400 hover:text-slate-200'
              }`}
              style={yangViewMode === mode ? undefined : { background: 'var(--bg-inset)' }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* 中心罗盘总开关 */}
      <label className="flex items-center gap-2 text-[11px] cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
        <input
          type="checkbox"
          checked={showCenterOverlay}
          onChange={e => setShowCenterOverlay(e.target.checked)}
          className="accent-amber-500"
          style={{ width: 13, height: 13 }}
        />
        <span className="text-amber-500/70">◈</span> 地图中心罗盘 + 神煞叠加
      </label>

      {/* 分层可见性 */}
      <div>
        <div className="flex items-center gap-1.5 mb-1.5 text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
          <Layers className="w-3.5 h-3.5 text-cyan-400" /> 叠加图层
          <span className="text-[11px] text-slate-500">（罗盘 / 九宫互斥防混叠）</span>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1">
          {Object.entries(yangLayers).map(([name, visible]) => (
            <label
              key={name}
              className="flex items-center gap-2 text-[11px] cursor-pointer py-0.5 hover:opacity-100"
              style={{ color: 'var(--text-secondary)' }}
            >
              <input
                type="checkbox"
                checked={visible}
                onChange={e => toggleLayer(name, e.target.checked)}
                className="accent-cyan-500"
                style={{ width: 13, height: 13 }}
              />
              <span style={{ color: LAYER_HINT[name] ?? '#64748b' }}>◈</span>
              {name}
            </label>
          ))}
        </div>
      </div>
      {/* 流派叠加（22 学派多选，与输入设置侧 rail 同步，参与分析计算） */}
      <div>
        <div className="flex items-center gap-1.5 mb-1.5 text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
          <Layers className="w-3.5 h-3.5 text-emerald-400" /> 流派叠加
          <span className="text-[11px] text-slate-500">（主/次流派多选，参与分析）</span>
        </div>
        <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
          {[{ title: '主流派', list: YANG_SCHOOLS_PRIMARY }, { title: '次流派', list: YANG_SCHOOLS_SECONDARY }].map(group => (
            <div key={group.title}>
              <div className="text-[10px] text-slate-500 mb-0.5">{group.title}</div>
              <div className="flex flex-wrap gap-1">
                {group.list.map(school => {
                  const active = selectedSchools.includes(school);
                  return (
                    <button
                      key={school}
                      onClick={() => toggleSchool(school)}
                      title={SCHOOL_DESC[school]}
                      className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] border transition-colors ${
                        active
                          ? 'bg-emerald-900/50 border-emerald-500/50 text-emerald-200'
                          : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:bg-slate-700/60'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                      {SCHOOL_NAMES[school] || school}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
