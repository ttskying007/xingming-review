/**
 * 阴宅 · 要素清单面板（浮层，所有视图共享）
 *
 * 用户诉求：反复调优无效——我无法看图（视觉模型超时），需要用户能
 * **看到每个识别出来的要素是什么**、**共多少个**，才能准确反馈问题。
 * 本面板列出引擎识别的全部分类要素 + 总数：
 * - 龙脉（每条可独立开关显隐，主#CC3300/支#ff6b6b/砂#ff8a8a 与图上一致）
 * - 寻龙主线（route，可独立开关；2D/卫星3D 生效）
 * - 穴位 / 过峡 / 水要素 / 龙链要素（太祖→结穴）/ 标注（按分类分组）
 * - 朝案山 / 砂体 / 禄马贵人 / 黄泉 / 九星 / 禽星 / 元辰水 / 随龙水 / 明堂
 *
 * 顶部显示「总计 N 个要素」；龙脉行可勾选，其余分类展示条目名/属性
 * 供用户对照图上定位（哪些对应图上哪根线/哪个标记）。
 * 全局「龙脉」图层开关仍生效（面板仅做单脉细化）。
 */
import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, ListTree, X, ChevronDown, ChevronUp } from 'lucide-react';
import { useLayerDisplayStore } from '../../../stores/layerDisplayStore';
import { VEIN_RENDER_COLORS } from '../../../engine/fengshui/yin/vein_contract';

export interface VeinListPanelProps {
  /** 全部龙脉（引擎输出过滤后，与图上一致） */
  dragonVeins: { level?: string; strength?: number; name?: string; path?: unknown[]; lengthMeters?: number }[];
  /** 寻龙主线 route（若有，单独一行展示） */
  route?: { path?: unknown[]; strength?: number; name?: string } | null;
  /** 穴位 */
  xuePoints?: { coordinates: [number, number]; score: number; drainage?: string | null }[];
  /** 过峡（已密度过滤） */
  gorges?: { coord: [number, number]; veinStrength: number }[];
  /** B822 剥换（已密度过滤，剥换图层开关驱动） */
  peels?: { coord: [number, number]; score: number }[];
  /** B822 节点（已密度过滤） */
  nodes?: { coord: [number, number]; score: number }[];
  /** 水要素 */
  waterFeatures?: { direction?: string; flowType?: string; distance?: number; path?: unknown[] }[];
  /** 合并标注（物理环境+卫星标识+扩展） */
  mergedAnnotations?: { category?: string; label?: string; id?: string }[];
  /** 龙要素（dragonFeaturesData） */
  dragonFeatures?: { dragonRoute?: { path?: unknown[]; chain?: { key: string; label: string; pos: [number, number] }[] } } | null;
  /** 四象 */
  fourSymbols?: unknown;
  /** 朝案山 */
  facingMountain?: { shape?: string; distance?: number; height?: number } | null;
  tableMountain?: { shape?: string; distance?: number; height?: number } | null;
  /** 砂体朝向 */
  sandOrientation?: { qinglong?: unknown; baihu?: unknown } | null;
  /** 禄马贵人 */
  luMaGuiRen?: { lu?: unknown; ma?: unknown; gui?: unknown[] } | null;
  /** 黄泉 */
  huangQuan?: { forbidden?: string } | null;
  /** 九星 */
  nineStar?: { dir?: string; star?: string }[] | null;
  /** 禽星（幽灵键裁决：来自 activePoint.dragonFeatures.guanGuiQinYao 中 kind='禽星' 条目） */
  qinXing?: Array<{ position: [number, number]; name?: string; distM?: number; desc?: string }> | null;
  /** 明堂 */
  mingTangDetail?: unknown;
  /** 龙脉重构：标准输出契约（后端唯一出口；存在时消费 rank/strengthScore/剪枝提示） */
  veinStandard?: {
    mainVein: unknown;
    branchVeins: Array<{
      id: string; rank: number; strength: number;
      strengthScore: { total: number; ridge: number; length: number; continuity: number; sinuosityFit: number; gorgePenalty: number; edgePenalty: number };
      attachIdx: number;
    }>;
    sandCount: number;
    meta: { maxDisplayBranches: number; branchCountTotal: number; demQuality: { score: number; warnings: string[] }; warnings: string[] };
    } | null;
}

// 颜色单源（阶段三 4.1-1）：契约渲染色表，原 2D '#CC3300' 随单源化统一
const VEIN_COLORS: Record<string, string> = {
  main: VEIN_RENDER_COLORS.main,
  branch: VEIN_RENDER_COLORS.branch,
  sand: VEIN_RENDER_COLORS.sand,
};

/** 标注分类中文名 */
const ANN_CAT_LABELS: Record<string, string> = {
  'luantou': '峦头形势', 'four-symbols': '四象', 'physical': '物理环境',
  'water': '水法', 'dragon': '龙脉', 'axis': '坐向轴', 'mingtang': '明堂',
  'shensha': '神煞', 'auspicious': '吉位', 'inauspicious': '凶位',
  'flying-star': '玄空飞星', 'bazhai': '八宅', 'annual-sha': '流年煞',
  'sitting-sha': '坐向煞', 'ziwei-star': '紫白九星',
};

interface Section {
  key: string;
  label: string;
  icon: string;
  items: { label: string; sub?: string }[];
  /** 可独立开关（龙脉用 veinHidden，其余暂只读清单） */
  toggleKey?: string; // 传入则渲染 checkbox
}

export default function VeinListPanel(props: VeinListPanelProps) {
  const {
    dragonVeins = [], route, xuePoints = [], gorges = [], peels = [], nodes = [], waterFeatures = [],
    mergedAnnotations = [], dragonFeatures, facingMountain, tableMountain,
    veinStandard = null,
    sandOrientation, luMaGuiRen, huangQuan, nineStar, qinXing,
    mingTangDetail,
  } = props;
  const veinHidden = useLayerDisplayStore((s) => s.veinHidden);
  const toggleVein = useLayerDisplayStore((s) => s.toggleVein);
  const showAllVeins = useLayerDisplayStore((s) => s.showAllVeins);
  // B3314：展开状态上收 store（与结果面板互斥，避免右上两浮层重叠）
  const veinListOpen = useLayerDisplayStore((s) => s.veinListOpen);
  const setVeinListOpen = useLayerDisplayStore((s) => s.setVeinListOpen);
  const collapsed = !veinListOpen;
  const setCollapsed = (v: boolean) => setVeinListOpen(!v);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({ 龙脉: true });

  const sections = useMemo<Section[]>(() => {
    const list: Section[] = [];

    // ── 龙脉（可开关；契约模式下展示 rank 与六因子明细、剪枝统计） ──
    const veinItems: Section['items'] = [];
    if (route && route.path && route.path.length > 1) {
      veinItems.push({ label: route.name || '寻龙主线', sub: `★ 强度${route.strength ?? 0} · ${route.path.length}点` });
    }
    if (veinStandard) {
      // 契约模式：主脉 + 已剪枝排序的支脉（rank 前缀 + 六因子可解释明细）
      for (const b of veinStandard.branchVeins) {
        const sc = b.strengthScore;
        veinItems.push({
          label: `#${b.rank} ${b.id.replace('branch-', '支脉')}`,
          sub: `总${sc.total}=脊${sc.ridge}+长${sc.length}+连${sc.continuity}+蜿${sc.sinuosityFit}−峡${sc.gorgePenalty}−边${sc.edgePenalty}`,
        });
      }
      list.push({
        key: '龙脉', label: '龙脉',
        icon: '🐉',
        items: [
          { label: '主脉×1', sub: '唯一连续脊线' },
          ...veinItems,
          { label: `已剪枝 ${Math.max(0, veinStandard.meta.branchCountTotal - veinStandard.branchVeins.length)} 条`,
            sub: `自动展示上限 ${veinStandard.meta.maxDisplayBranches}·砂脉 ${veinStandard.sandCount} 条可手动开启` },
          // B1882：引擎诚实化披露（剪枝/防过少/DEM 质量提示）直透 UI
          ...(veinStandard.meta.warnings ?? []).slice(0, 4).map((w) => ({
            label: '⚠ 披露', sub: w.length > 42 ? w.slice(0, 42) + '…' : w,
          })),
        ],
        toggleKey: '龙脉',
      });
    } else {
      // 旧报告兼容：按 level 平铺
      dragonVeins.forEach((v, i) => {
        const level = v.level || 'branch';
        veinItems.push({
          label: v.name || `${level === 'main' ? '主脉' : level === 'branch' ? '支脉' : '砂脉'}${i + 1}`,
          // B1586：脉长以米制 lengthMeters 为主（点数口径无用户语义）；缺省回退点数
          sub: `${level === 'main' ? '主' : level === 'branch' ? '支' : '砂'}${v.strength ?? 0}分·${
            typeof v.lengthMeters === 'number' && v.lengthMeters > 0
              ? `脉长≈${(v.lengthMeters / 1000).toFixed(1)}km`
              : `${v.path?.length ?? 0}点`
          }`,
        });
      });
      if (veinItems.length) list.push({ key: '龙脉', label: '龙脉', icon: '🐉', items: veinItems, toggleKey: '龙脉' });
    }

    // ── 穴位 ──
    if (xuePoints.length) list.push({
      key: '穴位', label: '穴位', icon: '📍',
      items: xuePoints.map((x, i) => ({ label: `穴${i + 1}`, sub: `${Math.round(x.score)}分${(x as { drainage?: string | null }).drainage ? `·${(x as { drainage?: string | null }).drainage}` : ''}` })),
    });

    // ── 过峡 ──
    if (gorges.length) list.push({
      key: '过峡', label: '过峡', icon: '✕',
      items: gorges.map((g, i) => ({ label: `过峡${i + 1}`, sub: `强度${Math.round(g.veinStrength)}` })),
    });

    // ── 龙链要素（太祖→结穴） ──
    // B822 剥换/节点段（密度过滤结果透出，与过峡同型展示）
    if (peels.length) list.push({
      key: '剥换', label: '剥换', icon: '⤵',
      items: peels.map((p, i) => ({ label: `剥换${i + 1}`, sub: `强度${Math.round(p.score)}，(${p.coord[0].toFixed(4)},${p.coord[1].toFixed(4)})` })),
    });
    if (nodes.length) list.push({
      key: '节点', label: '龙脉节点', icon: '◦',
      items: nodes.map((n, i) => ({ label: `节点${i + 1}`, sub: `评分${Math.round(n.score)}，(${n.coord[0].toFixed(4)},${n.coord[1].toFixed(4)})` })),
    });

    const chain = dragonFeatures?.dragonRoute?.chain ?? [];
    if (chain.length) list.push({
      key: '龙链', label: '龙链要素', icon: '⛓️',
      items: chain.map(c => ({ label: c.label, sub: `(${c.pos[0].toFixed(4)},${c.pos[1].toFixed(4)})` })),
    });

    // ── 水要素 ──
    if (waterFeatures.length) list.push({
      key: '水法', label: '水要素', icon: '💧',
      items: waterFeatures.map((w, i) => ({
        label: w.flowType || w.direction || `水${i + 1}`,
        sub: w.distance ? `${Math.round(w.distance)}m` : undefined,
      })),
    });

    // ── 四象 ──
    if (props.fourSymbols) list.push({ key: '四象', label: '四象', icon: '🈁', items: [{ label: '青龙/白虎/朱雀/玄武' }] });

    // ── 朝案山 ──
    const mtnItems: Section['items'] = [];
    if (facingMountain) mtnItems.push({ label: '朝山', sub: `${facingMountain.shape || ''}${facingMountain.distance ? ` ${Math.round(facingMountain.distance)}m` : ''}` });
    if (tableMountain) mtnItems.push({ label: '案山', sub: `${tableMountain.shape || ''}${tableMountain.distance ? ` ${Math.round(tableMountain.distance)}m` : ''}` });
    if (mtnItems.length) list.push({ key: '朝案山', label: '朝案山', icon: '⛰️', items: mtnItems });

    // ── 砂体 ──
    if (sandOrientation) {
      const sItems: Section['items'] = [];
      const ql = sandOrientation.qinglong as { type?: string; delta?: number } | undefined;
      const bh = sandOrientation.baihu as { type?: string; delta?: number } | undefined;
      if (ql) sItems.push({ label: '青龙砂', sub: `${ql.type || ''} ${ql.delta != null ? `${ql.delta}°` : ''}` });
      if (bh) sItems.push({ label: '白虎砂', sub: `${bh.type || ''} ${bh.delta != null ? `${bh.delta}°` : ''}` });
      if (sItems.length) list.push({ key: '砂体', label: '砂体朝向', icon: '🏔️', items: sItems });
    }

    // ── 禄马贵人 ──
    if (luMaGuiRen) {
      const lItems: Section['items'] = [];
      const lu = luMaGuiRen.lu as { dir?: string } | undefined;
      const ma = luMaGuiRen.ma as { dir?: string } | undefined;
      if (lu?.dir) lItems.push({ label: '禄', sub: lu.dir });
      if (ma?.dir) lItems.push({ label: '马', sub: ma.dir });
      (luMaGuiRen.gui ?? []).forEach((g: any, i) => lItems.push({ label: `贵人${i + 1}`, sub: typeof g === 'string' ? g : g?.dir || g?.direction || '' }));
      if (lItems.length) list.push({ key: '禄马贵人', label: '禄马贵人', icon: '🧭', items: lItems });
    }

    // ── 黄泉 ──
    if (huangQuan?.forbidden) list.push({ key: '黄泉', label: '黄泉', icon: '⚠️', items: [{ label: '煞方', sub: huangQuan.forbidden }] });

    // ── 九星 ──
    if (nineStar?.length) list.push({
      key: '九星', label: '九星水法', icon: '🌟',
      items: nineStar.map(n => ({ label: `${n.dir || ''}`, sub: n.star || '' })),
    });

    // ── 禽星（R15-T1.7 官鬼禽曜产出链；desc 含形态依据与距穴距离）──
    if (qinXing?.length) list.push({ key: '禽星', label: '禽星', icon: '🦢', items: qinXing.map((q, i) => ({ label: `禽星${i + 1}`, sub: q.distM !== undefined ? `${q.desc || q.name || ''} · ${Math.round(q.distM)}m` : (q.desc || q.name || '') })) });

    // ── 明堂 ──
    if (mingTangDetail) list.push({ key: '明堂', label: '明堂', icon: '🕋', items: [{ label: '明堂信息' }] });

    // ── 标注（按分类分组，合并为一节显示计数） ──
    if (mergedAnnotations.length) {
      const byCat = new Map<string, number>();
      for (const a of mergedAnnotations) {
        const c = a.category || 'other';
        byCat.set(c, (byCat.get(c) ?? 0) + 1);
      }
      list.push({
        key: '标注', label: '标注', icon: '🏷️',
        items: [...byCat.entries()].map(([c, n]) => ({
          label: ANN_CAT_LABELS[c] || c,
          sub: `${n}个`,
        })),
      });
    }

    return list;
  }, [dragonVeins, route, xuePoints, gorges, peels, nodes, waterFeatures, mergedAnnotations, dragonFeatures,
    facingMountain, tableMountain, sandOrientation, luMaGuiRen, huangQuan, nineStar,
    qinXing, mingTangDetail, props.fourSymbols]);

  const total = useMemo(() => sections.reduce((acc, s) => acc + s.items.length, 0), [sections]);

  if (collapsed) {
    return (
      <div className="absolute top-24 right-[516px] z-[1100] flex flex-col items-end gap-1">
        <button
          onClick={() => setCollapsed(false)}
          className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#0b1120]/90 border border-amber-500/40 text-amber-300 text-[11px] hover:bg-[#131c33] shadow-lg"
          title="打开要素清单"
        >
          <ListTree className="w-3.5 h-3.5" />
          要素清单
          <span className="text-slate-400 text-[10px]">共{total}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="absolute top-2 right-2 z-[1100] w-64 max-h-[78vh] overflow-hidden flex flex-col rounded-lg bg-[#0b1120]/92 border border-amber-500/30 shadow-2xl backdrop-blur-sm">
      <div className="flex items-center gap-1.5 px-2 py-1.5 border-b border-slate-700/60 bg-[#101a30]">
        <ListTree className="w-3.5 h-3.5 text-amber-400" />
        <span className="text-xs text-slate-200 font-medium flex-1">要素清单</span>
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 tabular-nums" title="全部识别要素总数">
          共{total}
        </span>
        {dragonVeins.length > 0 && (
          <button
            onClick={showAllVeins}
            className="text-[10px] px-1.5 py-0.5 rounded border border-slate-600 text-slate-300 hover:border-amber-500 hover:text-amber-300"
            title="龙脉全部显示"
          >
            全显龙脉
          </button>
        )}
        <button onClick={() => setCollapsed(true)} className="text-slate-400 hover:text-amber-300" title="收起">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="overflow-y-auto flex-1 p-1.5 space-y-1">
        {sections.length === 0 && (
          <div className="text-[11px] text-slate-500 px-2 py-3 text-center">未检测到要素</div>
        )}
        {sections.map((sec) => {
          const isOpen = openSections[sec.key] !== false;
          return (
            <div key={sec.key} className="rounded border border-slate-700/40 bg-slate-900/40 overflow-hidden">
              <button
                onClick={() => setOpenSections(s => ({ ...s, [sec.key]: !s[sec.key] }))}
                className="w-full flex items-center gap-1.5 px-1.5 py-1 text-[11px] text-slate-300 hover:bg-slate-800/60"
              >
                <span>{sec.icon}</span>
                <span className="flex-1 text-left">{sec.label}</span>
                <span className="text-[11px] text-slate-500 tabular-nums">{sec.items.length}</span>
                {isOpen ? <ChevronUp className="w-3 h-3 text-slate-500" /> : <ChevronDown className="w-3 h-3 text-slate-500" />}
              </button>
              {isOpen && (
                <div className="px-1 pb-1 space-y-0.5">
                  {sec.items.map((it, i) => {
                    // 龙脉节：每条带 checkbox（key=龙脉:idx 或 route）
                    let hidden = false;
                    let isToggle = false;
                    if (sec.toggleKey === '龙脉') {
                      if (i === 0 && route && route.path && route.path.length > 1) {
                        hidden = !!veinHidden['route'];
                        isToggle = true;
                      } else {
                        const vIdx = (route && route.path && route.path.length > 1) ? i - 1 : i;
                        hidden = !!veinHidden[`龙脉:${vIdx}`];
                        isToggle = true;
                      }
                    }
                    return (
                      <label
                        key={`${sec.key}-${i}`}
                        className={`flex items-center gap-1.5 px-1.5 py-0.5 rounded cursor-pointer text-[11px] hover:bg-slate-800/60 ${hidden ? 'opacity-45' : ''}`}
                      >
                        {isToggle && (
                          <input
                            type="checkbox"
                            checked={!hidden}
                            onChange={() => {
                              if (i === 0 && route && route.path && route.path.length > 1) toggleVein('route');
                              else {
                                const vIdx = (route && route.path && route.path.length > 1) ? i - 1 : i;
                                toggleVein(`龙脉:${vIdx}`);
                              }
                            }}
                            className="accent-amber-500"
                          />
                        )}
                        {sec.toggleKey === '龙脉' && (
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{
                              background: i === 0 && route && route.path && route.path.length > 1
                                ? '#ffd700'
                                : VEIN_COLORS[(dragonVeins[(route && route.path && route.path.length > 1) ? i - 1 : i] as any)?.level] ?? '#888',
                              boxShadow: '0 0 3px rgba(0,0,0,.6)',
                            }}
                          />
                        )}
                        <span className="text-slate-200 truncate flex-1">{it.label}</span>
                        {it.sub && <span className="text-[11px] text-slate-500 tabular-nums shrink-0">{it.sub}</span>}
                        {isToggle && (hidden ? <EyeOff className="w-3 h-3 text-slate-500 shrink-0" /> : <Eye className="w-3 h-3 text-slate-400 shrink-0" />)}
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="px-2 py-1 border-t border-slate-700/60 text-[10px] text-slate-500">
        ⓘ 龙脉可独立开关；重新分析后索引可能变化，异常时点「全显龙脉」；全局图层开关仍生效
      </div>
    </div>
  );
}
