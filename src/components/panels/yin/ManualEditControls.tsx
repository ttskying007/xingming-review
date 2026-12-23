/**
 * 阴宅手动干预录入控件（阶段1-6）
 *
 * 左侧工具栏内嵌的编辑模式控制区：
 * - 编辑模式开关 + 点选目标选择（穴位/水口/朝案乐鬼/四象砂体/龙脉节点）；
 * - 坐向表单三路径（度数→山名 / 直接选山对宫联动 / 自动值兜底），仿阳宅面板先例；
 * - 来去水二十四山下拉、明堂尺度表单；
 * - 已覆盖清单（单条还原）、JSON 导出/导入、纯手工建盘入口。
 *
 * 点选类录入的实际写入发生在 FengshuiYinPanel.handleMapClick 编辑分支，
 * 本组件只负责切换 editMode/editTarget 与表单类直接写 store。
 */

import React, { useState } from 'react';
import { Pencil, X, Download, Upload } from 'lucide-react';
import { Button } from '../../ui/button.tsx';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../ui/select.tsx';
import { useYinOverrideStore, type YinOverrideKey } from '../../../stores/yinOverrideStore';
import { mountainCenterDegree } from '../../../engine/fengshui/yin/manual_merge';
import { degreeToMountain } from '../../../engine/fengshui/yin/terrain';
import { TWENTY_FOUR_MOUNTAINS } from '../../../engine/fengshui/constants';
import LuopanFineTuneBar from '../../visualizations/LuopanFineTuneBar';
import { localDateOnly } from '../../../utils/local_time';   // B5100

/** 要素键 → 中文名（徽标/清单/按钮共用的唯一来源：utils/yin_content_labels） */
import { YIN_OVERRIDE_LABELS as OVERRIDE_KEY_LABELS, formatOverrideKey } from '../../../utils/yin_content_labels';
export { OVERRIDE_KEY_LABELS };

/** 地图点选类目标（点击地图写坐标） */
const POINT_TARGETS: YinOverrideKey[] = [
  'xuePosition', 'waterGate', 'tableMountain', 'facingMountain', 'leShan', 'guiShan',
  'sand:qinglong', 'sand:baihu', 'sand:zhuque', 'sand:xuanwu',
  'gorge', 'extSand:guanxing', 'extSand:guixing', 'extSand:qinxing', 'extSand:yaoxing',
];

/** 入首龙五式（dragon_classify 同名口径，横龙入首暂无条文 token 仅记录） */
const RUSHOU_TYPES = ['直龙入首', '回龙入首', '飞龙入首', '潜龙入首', '横龙入首'];
/** 穴星九星形体（撼龙经九星） */
const XUE_STAR_SHAPES = ['贪狼', '巨门', '武曲', '左辅', '右弼', '廉贞', '破军', '禄存', '文曲'];

/** shadcn Select「清除/回自动」哨兵值（不可能与二十四山名或布尔串冲突） */
const AUTO_SENTINEL = '__auto__';

interface ManualEditControlsProps {
  /** 原始自动报告是否存在（决定"纯手工建盘"入口显隐） */
  hasReport: boolean;
  /** 自动分析的朝向度数（覆盖时备份为 autoValue） */
  autoFacing?: number;
  /** 自动来水/去水（二十四山名） */
  autoEntry?: string;
  autoExit?: string;
  /** 纯手工建盘（无自动分析时构造 report 骨架） */
  onCreateSkeleton: () => void;
}

const ManualEditControls: React.FC<ManualEditControlsProps> = ({
  hasReport, autoFacing, autoEntry, autoExit, onCreateSkeleton,
}) => {
  const editMode = useYinOverrideStore(s => s.editMode);
  const editTarget = useYinOverrideStore(s => s.editTarget);
  const overrides = useYinOverrideStore(s => s.overrides);
  const setEditMode = useYinOverrideStore(s => s.setEditMode);
  const setEditTarget = useYinOverrideStore(s => s.setEditTarget);
  const setOverride = useYinOverrideStore(s => s.setOverride);
  const clearOverride = useYinOverrideStore(s => s.clearOverride);
  const exportJSON = useYinOverrideStore(s => s.exportJSON);
  const importJSON = useYinOverrideStore(s => s.importJSON);
  const undo = useYinOverrideStore(s => s.undo);
  const redo = useYinOverrideStore(s => s.redo);

  // 4.3 手工模式强化：Ctrl+Z / Ctrl+Y 撤销重做（编辑模式内生效）
  React.useEffect(() => {
    if (!editMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      else if (e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editMode, undo, redo]);

  // 坐向表单：度数输入路径（受控字符串，允许中间态）
  const [degreeInput, setDegreeInput] = useState('');
  const overriddenKeys = Object.keys(overrides) as YinOverrideKey[];

  const applyFacingDegree = () => {
    const deg = Number(degreeInput);
    if (!Number.isFinite(deg)) return;
    const normalized = ((deg % 360) + 360) % 360;
    setOverride('facing', normalized, autoFacing);
  };

  const applyFacingMountain = (m: string) => {
    if (!m) return;
    setOverride('facing', mountainCenterDegree(m), autoFacing);
  };

  const handleImport = () => {
    const json = window.prompt('粘贴覆盖记录 JSON：');
    if (!json) return;
    if (!importJSON(json)) window.alert('JSON 格式不合法，导入失败');
  };

  const handleExport = () => {
    const blob = new Blob([exportJSON()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `阴宅手动修正_${localDateOnly()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const facingOverride = overrides.facing?.value as number | undefined;
  const effectiveFacing = facingOverride ?? autoFacing;
  const facingMountainName = effectiveFacing !== undefined ? degreeToMountain(effectiveFacing) : '—';
  const sittingMountainName = effectiveFacing !== undefined ? degreeToMountain((effectiveFacing + 180) % 360) : '—';

  return (
    <div className="border-t border-[#2a2a4e] pt-2">
      {/* 编辑模式开关 */}
      <Button
        variant="outline"
        onClick={() => setEditMode(!editMode)}
        className={`w-full flex items-center justify-center gap-1 px-2 py-1.5 h-auto rounded-lg border text-[10px] transition-colors ${
          editMode
            ? 'border-sky-500/60 bg-sky-600/20 text-sky-300 hover:border-sky-500/60 hover:bg-sky-600/20 hover:text-sky-300'
            : 'border-[#2a2a4e] text-slate-400 hover:text-sky-300 hover:border-sky-500/40 hover:bg-transparent'
        }`}
      >
        <Pencil className="w-3 h-3" />
        {editMode ? '退出手动修正模式' : '手动修正模式'}
      </Button>

      {!hasReport && (
        <Button
          variant="outline"
          onClick={onCreateSkeleton}
          className="w-full mt-1.5 px-2 py-1 h-auto rounded-lg border border-amber-500/30 text-amber-300 text-[10px] hover:bg-amber-600/10 hover:border-amber-500/30 hover:text-amber-300"
          title="不做自动分析，从空白骨架开始逐项录入龙穴砂水"
        >
          🛠 纯手工建盘
        </Button>
      )}

      {editMode && (
        <div className="mt-2 space-y-2">
          {/* 点选目标选择 */}
          <div>
            <label className="text-[10px] text-slate-400 block mb-1">点选录入（选中后点击地图）</label>
            <div className="grid grid-cols-3 gap-1">
              {POINT_TARGETS.map(k => (
                <Button
                  key={k}
                  variant="outline"
                  onClick={() => setEditTarget(editTarget === k ? null : k)}
                  className={`px-1 py-1 h-auto rounded text-[11px] border transition-colors ${
                    editTarget === k
                      ? 'border-sky-400 bg-sky-500/25 text-sky-200 hover:border-sky-400 hover:bg-sky-500/25 hover:text-sky-200'
                      : 'border-[#2a2a4e] text-slate-400 hover:border-sky-500/40 hover:text-slate-300 hover:bg-transparent'
                  }`}
                >
                  {OVERRIDE_KEY_LABELS[k]}
                </Button>
              ))}
              <Button
                variant="outline"
                onClick={() => setEditTarget(editTarget === 'dragonVein' ? null : 'dragonVein')}
                className={`px-1 py-1 h-auto rounded text-[11px] border transition-colors ${
                  editTarget === 'dragonVein'
                    ? 'border-sky-400 bg-sky-500/25 text-sky-200 hover:border-sky-400 hover:bg-sky-500/25 hover:text-sky-200'
                    : 'border-[#2a2a4e] text-slate-400 hover:border-sky-500/40 hover:text-slate-300 hover:bg-transparent'
                }`}
                title="连续点击地图追加路径点"
              >
                龙脉节点
              </Button>
            </div>
            {editTarget === 'dragonVein' && (
              <div className="flex items-center justify-between mt-1 text-[11px] text-slate-500">
                <span>已录 {((overrides.dragonVein?.value as unknown[]) ?? []).length} 点（连点追加）</span>
                <Button variant="ghost" onClick={() => clearOverride('dragonVein')} className="h-auto p-0 text-[11px] text-slate-400 hover:text-red-400 hover:bg-transparent">清空重画</Button>
              </div>
            )}
            <div className="text-[11px] text-slate-600 mt-1">
              形峦线稿自动跟随：微调穴位/龙脉/水口/曜星后，线稿（手绘风/矢量风）自动更新
            </div>
          </div>

          {/* 坐向表单：三路径（度数 / 直接选山 / 对宫联动展示） */}
          <div>
            <label className="text-[10px] text-slate-400 block mb-1">
              坐向修正（当前：坐{sittingMountainName}向{facingMountainName}）
            </label>
            <div className="flex gap-1">
              <input
                type="number"
                value={degreeInput}
                onChange={e => setDegreeInput(e.target.value)}
                placeholder={effectiveFacing !== undefined ? `朝向 ${Math.round(effectiveFacing)}°` : '朝向度数'}
                className="flex-1 min-w-0 bg-[#1a1a2e] border border-[#2a2a4e] rounded px-1.5 py-1 text-[10px] text-slate-200 outline-none focus:border-sky-500/50"
              />
              <Button
                variant="outline"
                onClick={applyFacingDegree}
                className="px-2 py-1 h-auto rounded border border-sky-500/40 text-sky-300 text-[11px] hover:bg-sky-600/10 hover:border-sky-500/40 hover:text-sky-300"
              >
                应用
              </Button>
            </div>
            {degreeInput !== '' && Number.isFinite(Number(degreeInput)) && (
              <div className="text-[11px] text-slate-500 mt-0.5">
                → 向{degreeToMountain(((Number(degreeInput) % 360) + 360) % 360)}
                （坐{degreeToMountain(((Number(degreeInput) + 180) % 360 + 360) % 360)}）
              </div>
            )}
            <Select onValueChange={applyFacingMountain}>
              <SelectTrigger size="sm" className="w-full mt-1 bg-[#1a1a2e] border-[#2a2a4e] text-slate-200 text-[10px] rounded">
                <SelectValue placeholder="直接选朝向山（对宫自动联动坐山）" />
              </SelectTrigger>
              <SelectContent>
                {TWENTY_FOUR_MOUNTAINS.map(m => (
                  <SelectItem key={m} value={m}>向{m}（坐{TWENTY_FOUR_MOUNTAINS[(TWENTY_FOUR_MOUNTAINS.indexOf(m) + 12) % 24]}）</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {/* R1 精调环：±0.1/±1/±15 步进 + 直接输入，直写 facing override */}
            <div className="mt-1">
              <LuopanFineTuneBar
                degree={effectiveFacing ?? 0}
                onChange={d => setOverride('facing', d, autoFacing)}
                mountainLabel={effectiveFacing !== undefined ? `坐${sittingMountainName}向${facingMountainName}` : undefined}
              />
            </div>
          </div>

          {/* 来去水 */}
          <div className="grid grid-cols-2 gap-1">
            <div>
              <label className="text-[10px] text-slate-400 block mb-0.5">来水方位</label>
              <Select
                value={(overrides.waterEntry?.value as string) ?? ''}
                onValueChange={v => v === AUTO_SENTINEL ? clearOverride('waterEntry') : setOverride('waterEntry', v, autoEntry)}
              >
                <SelectTrigger size="sm" className="w-full bg-[#1a1a2e] border-[#2a2a4e] text-slate-200 text-[10px] rounded">
                  <SelectValue placeholder={autoEntry ? `自动: ${autoEntry}` : '未指定'} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={AUTO_SENTINEL}>{autoEntry ? `自动: ${autoEntry}` : '未指定'}</SelectItem>
                  {TWENTY_FOUR_MOUNTAINS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-[10px] text-slate-400 block mb-0.5">去水方位</label>
              <Select
                value={(overrides.waterExit?.value as string) ?? ''}
                onValueChange={v => v === AUTO_SENTINEL ? clearOverride('waterExit') : setOverride('waterExit', v, autoExit)}
              >
                <SelectTrigger size="sm" className="w-full bg-[#1a1a2e] border-[#2a2a4e] text-slate-200 text-[10px] rounded">
                  <SelectValue placeholder={autoExit ? `自动: ${autoExit}` : '未指定'} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={AUTO_SENTINEL}>{autoExit ? `自动: ${autoExit}` : '未指定'}</SelectItem>
                  {TWENTY_FOUR_MOUNTAINS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* 明堂尺度 */}
          <div className="grid grid-cols-2 gap-1">
            <div>
              <label className="text-[10px] text-slate-400 block mb-0.5">明堂开阔度</label>
              <input
                type="number" min={0} max={100}
                value={(overrides.mingTang?.value as { openness?: number } | undefined)?.openness ?? ''}
                onChange={e => {
                  const raw = e.target.value;
                  const prev = (overrides.mingTang?.value as Record<string, unknown>) ?? {};
                  if (raw === '') {
                    // 清空即清除覆盖（若另一字段仍有效则保留该字段）
                    const { openness: _omit, ...rest } = prev;
                    if (Object.keys(rest).length === 0) clearOverride('mingTang');
                    else setOverride('mingTang', rest);
                    return;
                  }
                  const v = Number(raw);
                  if (!Number.isFinite(v)) return;
                  setOverride('mingTang', { ...prev, openness: Math.max(0, Math.min(100, v)) });
                }}
                placeholder="0-100"
                className="w-full bg-[#1a1a2e] border border-[#2a2a4e] rounded px-1 py-1 text-[10px] text-slate-200 outline-none"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 block mb-0.5">明堂面积(㎡)</label>
              <input
                type="number" min={0}
                value={(overrides.mingTang?.value as { area?: number } | undefined)?.area ?? ''}
                onChange={e => {
                  const raw = e.target.value;
                  const prev = (overrides.mingTang?.value as Record<string, unknown>) ?? {};
                  if (raw === '') {
                    // 清空即清除覆盖（若另一字段仍有效则保留该字段）
                    const { area: _omit, ...rest } = prev;
                    if (Object.keys(rest).length === 0) clearOverride('mingTang');
                    else setOverride('mingTang', rest);
                    return;
                  }
                  const v = Number(raw);
                  if (!Number.isFinite(v)) return;
                  setOverride('mingTang', { ...prev, area: Math.max(0, v) });
                }}
                placeholder="面积"
                className="w-full bg-[#1a1a2e] border border-[#2a2a4e] rounded px-1 py-1 text-[10px] text-slate-200 outline-none"
              />
            </div>
          </div>

          {/* F11 扩展要素表单：入首龙 / 穴星形体 / 水口关锁 */}
          <div className="grid grid-cols-2 gap-1">
            <div>
              <label className="text-[10px] text-slate-400 block mb-0.5">入首龙格式</label>
              <Select
                value={(overrides.rushouType?.value as string) ?? ''}
                onValueChange={v => v === AUTO_SENTINEL ? clearOverride('rushouType') : setOverride('rushouType', v)}
              >
                <SelectTrigger size="sm" className="w-full bg-[#1a1a2e] border-[#2a2a4e] text-slate-200 text-[10px] rounded">
                  <SelectValue placeholder="未指定" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={AUTO_SENTINEL}>未指定</SelectItem>
                  {RUSHOU_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-[10px] text-slate-400 block mb-0.5">穴星形体</label>
              <Select
                value={(overrides.xueStarShape?.value as string) ?? ''}
                onValueChange={v => v === AUTO_SENTINEL ? clearOverride('xueStarShape') : setOverride('xueStarShape', v)}
              >
                <SelectTrigger size="sm" className="w-full bg-[#1a1a2e] border-[#2a2a4e] text-slate-200 text-[10px] rounded">
                  <SelectValue placeholder="未指定" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={AUTO_SENTINEL}>未指定</SelectItem>
                  {XUE_STAR_SHAPES.map(s => <SelectItem key={s} value={s}>{s}星</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <label className="text-[10px] text-slate-400 block mb-0.5">罗城水口关锁</label>
            <Select
              value={overrides.waterGateLock ? String(overrides.waterGateLock.value) : ''}
              onValueChange={v => v === AUTO_SENTINEL ? clearOverride('waterGateLock') : setOverride('waterGateLock', v === 'true')}
            >
              <SelectTrigger size="sm" className="w-full bg-[#1a1a2e] border-[#2a2a4e] text-slate-200 text-[10px] rounded">
                <SelectValue placeholder="未指定（按自动判定）" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={AUTO_SENTINEL}>未指定（按自动判定）</SelectItem>
                <SelectItem value="true">关锁（气聚财藏）</SelectItem>
                <SelectItem value="false">未锁（气散宜补救）</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* 已覆盖清单（单条还原） */}
          {overriddenKeys.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] text-slate-400">已修正要素（点 × 单条还原）</label>
                {/* 4.3 撤销/重做按钮（Ctrl+Z / Ctrl+Y 亦可） */}
                <div className="flex gap-1">
                  <Button
                    variant="outline"
                    onClick={undo}
                    className="px-1.5 py-0.5 h-auto rounded border border-[#2a2a4e] text-slate-400 text-[11px] hover:border-sky-500/40 hover:text-sky-300"
                    title="撤销（Ctrl+Z）"
                  >
                    ↶ 撤销
                  </Button>
                  <Button
                    variant="outline"
                    onClick={redo}
                    className="px-1.5 py-0.5 h-auto rounded border border-[#2a2a4e] text-slate-400 text-[11px] hover:border-sky-500/40 hover:text-sky-300"
                    title="重做（Ctrl+Y）"
                  >
                    ↷ 重做
                  </Button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1">
                {overriddenKeys.map(k => (
                  <span
                    key={k}
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-300 text-[11px]"
                  >
                    {formatOverrideKey(k)}
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => clearOverride(k)}
                      className="h-auto w-auto p-0 text-inherit hover:text-red-400 hover:bg-transparent"
                    >
                      <X className="w-3 h-3" />
                    </Button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 导入/导出 */}
          <div className="flex gap-1">
            <Button
              variant="outline"
              onClick={handleExport}
              disabled={overriddenKeys.length === 0}
              className="flex-1 flex items-center justify-center gap-1 px-1.5 py-1 h-auto rounded border border-[#2a2a4e] text-slate-400 text-[11px] hover:text-sky-300 hover:border-slate-600 hover:bg-transparent disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Download className="w-3 h-3" /> 导出JSON
            </Button>
            <Button
              variant="outline"
              onClick={handleImport}
              className="flex-1 flex items-center justify-center gap-1 px-1.5 py-1 h-auto rounded border border-[#2a2a4e] text-slate-400 text-[11px] hover:text-sky-300 hover:border-slate-600 hover:bg-transparent"
            >
              <Upload className="w-3 h-3" /> 导入JSON
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManualEditControls;
