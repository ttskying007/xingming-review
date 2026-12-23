/**
 * TerrainMap 附加图层渲染（阶段2 W4 瘦身：自 TerrainMap.tsx 原样平移）
 * 禄马贵人 / 黄泉九星 / 案朝山三层 / 元辰随龙水 / 日月堂 / 禽星。
 */

import { offsetCoord, labelHTML, mountainLabelHTML } from './terrain_map_helpers';
import { sectorPolygon, nineStarColor } from './nine_star_sector';   // B4782：扇形几何与 3D 共用
import { simplifyPolyline } from '../../../engine/fengshui/yin/xingjia_sketch';

/** 渲染禄马贵人 + 黄泉九星等附加图层 */
function renderExtraLayers(
  L: any,
  getGroup: (name: string) => any,
  xueCoord: [number, number] | null,
  facingDeg: number | undefined,
  props: {
    luMaGuiRen?: any;
    huangQuan?: any;
    nineStarData?: any[];
    /** B4772 —— 水体列表（按 waterIndex 取路径；不重复传输路径本身） */
    waterFeatures?: Array<{ path?: [number, number][]; flowType?: string; source?: string }>;
    /** B4772 —— 随龙水（走向与主脉平行且贴身） */
    suiLongWater?: { waterIndex: number; kind?: string; minDistM: number; meanDistM: number; lengthM: number; parallelDeg: number; source?: string; judgment: string; note: string };
    /** B4772 —— 元辰水（发源近祖山 + 曲屈随龙 + 水尾入堂） */
    yuanChenWater?: { waterIndex: number; kind?: string; sourceDistM: number; mouthDistM: number; lengthM: number; sinuosity: number; source?: string; reversed: boolean; judgment: string; note: string };
    mountainLayers?: any[];
    mountainLayersBasis?: { facingDeg?: number; fanDeg?: number; missingTypes?: string[] } | null;
    mingTangDetail?: any;
    qinXing?: any;
    /** 坐山（二十四山名），B4733 用于说明黄泉不适用 */
    sitting?: string;
    /** 祖山链（祖山/少祖山/父山，阶段五批3 补齐） */
    ancestorChain?: Array<{ type: string; position: { lat: number; lng: number }; elevation: number; distance: number; inferred?: boolean }>;
  },
) {
  if (!xueCoord) return;

  // === 禄马贵人层 ===
  const lmgLayer = getGroup('禄马贵人');
  if (props.luMaGuiRen) {
    const { lu, ma, gui } = props.luMaGuiRen;
    if (lu) {
      const lineEnd = offsetCoord(xueCoord, lu.angle, 600);
      L.polyline([xueCoord, lineEnd] as any, { color: '#FFD700', weight: 2, dashArray: '8,4', opacity: 0.7 }).addTo(lmgLayer);
      L.marker(lineEnd as any, {
        icon: L.divIcon({ html: labelHTML(`禄(${lu.dir}方)`, '#FFD700'), className: '', iconSize: [70, 20], iconAnchor: [35, 10] }),
        interactive: false,
      }).addTo(lmgLayer);
    }
    if (ma) {
      const lineEnd = offsetCoord(xueCoord, ma.angle, 600);
      L.polyline([xueCoord, lineEnd] as any, { color: '#C0C0C0', weight: 2, dashArray: '8,4', opacity: 0.7 }).addTo(lmgLayer);
      L.marker(lineEnd as any, {
        icon: L.divIcon({ html: labelHTML(`马(${ma.dir}方)`, '#C0C0C0'), className: '', iconSize: [70, 20], iconAnchor: [35, 10] }),
        interactive: false,
      }).addTo(lmgLayer);
    }
    if (gui && gui.length > 0) {
      // 阴贵优先
      const primary = gui[0];
      const lineEnd = offsetCoord(xueCoord, primary.angle, 600);
      L.polyline([xueCoord, lineEnd] as any, { color: '#9C27B0', weight: 2, dashArray: '8,4', opacity: 0.7 }).addTo(lmgLayer);
      L.marker(lineEnd as any, {
        icon: L.divIcon({ html: labelHTML(`贵(${primary.dir}方)`, '#9C27B0'), className: '', iconSize: [70, 20], iconAnchor: [35, 10] }),
        interactive: false,
      }).addTo(lmgLayer);
      // 其余贵人用小圆点
      gui.slice(1).forEach((g: any) => {
        const pos = offsetCoord(xueCoord, g.angle, 400);
        L.circleMarker(pos as any, { radius: 4, color: '#CE93D8', fillColor: '#CE93D8', fillOpacity: 0.8, weight: 1 }).addTo(lmgLayer)
          .bindPopup(`贵人: ${g.dir}方`);
      });
    }
  }

  // === 黄泉九星层 ===
  const hqLayer = getGroup('黄泉九星');
  /**
   * B4733 —— 判据不适用也要说：八煞黄泉只有 8 个坐山有黄泉位（庚丁→坤、乙丙→巽、甲癸→艮、辛壬→乾），
   * 其余 16 个坐山本就没有黄泉位（不是没算）。九星水法八方位见同组扇形（B4771 已产出）。
   */
  if (!props.huangQuan && props.sitting) {
    L.marker(xueCoord as any, {
      icon: L.divIcon({
        html: `<div style="color:#FFB6C1;font-size:10px;font-weight:bold;text-shadow:0 0 3px #000,0 0 6px #000;white-space:nowrap;pointer-events:none">黄泉：坐${props.sitting}不在八煞表（8/24 山有黄泉位）</div>`,
        className: '', iconSize: [250, 14], iconAnchor: [125, -56],
      }),
      interactive: false,
    }).addTo(hqLayer).bindPopup(
      `<b>本坐向无黄泉位</b><br>八煞黄泉仅 8 个坐山成立：庚/丁→坤、乙/丙→巽、甲/癸→艮、辛/壬→乾<br>` +
      `其余坐山不存在黄泉方位（不是未计算）<br>` +
      `<span style="color:#94a3b8;font-size:11px">九星水法八方位见「黄泉九星」图层标注（B4771 已实现）</span>`,
    );
  }
  // 黄泉方位标注
  if (props.huangQuan) {
    const { forbidden, angle } = props.huangQuan;
    const lineEnd = offsetCoord(xueCoord, angle, 500);
    L.polyline([xueCoord, lineEnd] as any, { color: '#FF0000', weight: 2, dashArray: '5,5', opacity: 0.6 }).addTo(hqLayer);
    L.marker(lineEnd as any, {
      icon: L.divIcon({ html: labelHTML(`⚠ 黄泉(${forbidden}方)`, '#FF0000'), className: '', iconSize: [100, 20], iconAnchor: [50, 10] }),
      interactive: false,
    }).addTo(hqLayer);
    // 扇形区域
    const arcPoints: [number, number][] = [xueCoord];
    for (let a = angle - 15; a <= angle + 15; a += 3) {
      arcPoints.push(offsetCoord(xueCoord, a, 350));
    }
    arcPoints.push(xueCoord);
    L.polygon(arcPoints as any, { color: '#FF0000', fillColor: '#FF0000', fillOpacity: 0.08, weight: 1, dashArray: '3,3' }).addTo(hqLayer);
  }
  /**
   * 九星水法八方位（B4771：引擎 `details.nineStarDirections`）。
   *
   * **为什么画扇形而不是 8 个文字标签**：方位点距穴 450m，z14 下八点间距约 37px，
   * 而标签宽 ~40px ⇒ 标签互相压掉（实测 hidden 8 / kept 1，"标注去重"把这一层几乎全吃掉，
   * 见 B4757 的口径：被压掉的标签等于没有）。改画**八瓣扇形**：颜色 = 吉/凶，无文字，
   * 星名进 popup，既不抢其它标签也不互相遮挡。
   */
  if (props.nineStarData && props.nineStarData.length > 0) {
    const R = 520;   // 比黄泉扇形(350m)略外，避免同色叠色
    props.nineStarData.forEach(ns => {
      /**
       * B4782 —— **不再手算扇形**：与 3D（MapLibre）共用 `sectorPolygon`。
       * 原实现是 `for (a = angle-22.5; a <= angle+22.5; a += 2.5)`（18 段）；
       * 3D 侧若另写一份，迟早出现「角度方向/半宽」分叉（B4711 同族）。
       * `steps=18` 与旧实现逐点等价（2.5° 一采）。
       */
      const pts = sectorPolygon(xueCoord, ns.angle, 22.5, R, 18) as [number, number][];
      const color = nineStarColor(ns.luck);
      L.polygon(pts as any, {
        color, fillColor: color, fillOpacity: 0.10, weight: 1, dashArray: '4,4', opacity: 0.55,
      }).addTo(hqLayer).bindPopup(
        `<b>九星水法·${ns.star}</b>（${ns.luck === 'auspicious' ? '吉' : '凶'}方）<br>` +
        `方位：${ns.dir}（${Math.round(ns.angle)}°）<br>` +
        `<span style="color:#94a3b8;font-size:11px">坐山起辅弼，上→中→下→中→上→中→下 变爻翻卦（赖布衣辅星水法）</span>`,
      );
    });
    // B4771 自证面：输入 → 画出（B4689 口径：只报 groupCounts 分不清“没数据”与“没画”）
    try {
      const w = window as unknown as { __yin2dDebug?: Record<string, unknown> };
      if (w.__yin2dDebug) {
        w.__yin2dDebug.nineStarSectors = props.nineStarData.length;
        w.__yin2dDebug.nineStarAus = props.nineStarData.filter(ns => ns.luck === 'auspicious').length;
      }
    } catch { /* 无 window：不影响绘制 */ }
  }

  /**
   * B4772 —— 随龙水 / 元辰水（《疑龙经》《平砂玉尺经》）。
   * **为什么独立成组**：这两项此前是「幽灵键」（面板有说明、引擎无产出），
   * 现按"是哪条水体 + 判定读数"产出，路径从 `waterFeatures[waterIndex]` 取；
   * 独立组让用户能单独开关，也便于自证计数（B4688 口径）。
   */
  {
    const ycLayer = getGroup('元辰随龙');
    const pick = (idx: number) => {
      const list = props.waterFeatures;
      if (!Array.isArray(list) || !Number.isInteger(idx) || idx < 0 || idx >= list.length) return null;
      const w = list[idx];
      return Array.isArray(w?.path) && w.path.length > 1 ? w : null;
    };
    let suiLongDrawn = 0;
    let yuanChenDrawn = 0;
    if (props.suiLongWater) {
      const w = pick(props.suiLongWater.waterIndex);
      if (w?.path) {
        L.polyline(w.path as any, {
          color: '#87CEEB', weight: 4, opacity: 0.75, dashArray: '10,6',
          lineCap: 'round', lineJoin: 'round',
        }).addTo(ycLayer).bindPopup(`<b>随龙水</b><br>${props.suiLongWater.note}`);
        suiLongDrawn = 1;
      }
    }
    if (props.yuanChenWater) {
      const w = pick(props.yuanChenWater.waterIndex);
      if (w?.path) {
        // 元辰水：实线 + 更亮（"到堂聚注"是吉象，与随龙水的虚线区分）
        L.polyline(w.path as any, {
          color: '#00BFFF', weight: 5, opacity: 0.85,
          lineCap: 'round', lineJoin: 'round',
        }).addTo(ycLayer).bindPopup(`<b>元辰水</b><br>${props.yuanChenWater.note}`);
        yuanChenDrawn = 1;
      }
    }
    try {
      const dbg = (window as unknown as { __yin2dDebug?: Record<string, unknown> }).__yin2dDebug;
      if (dbg) {
        dbg.suiLongWaterDrawn = suiLongDrawn;
        dbg.yuanChenWaterDrawn = yuanChenDrawn;
        // 输入 vs 画出自洽：有输入却 0 条 = waterIndex 失效（B4689 口径）
        dbg.suiLongWaterInput = props.suiLongWater ? 1 : 0;
        dbg.yuanChenWaterInput = props.yuanChenWater ? 1 : 0;
      }
    } catch { /* 无 window */ }
  }

  // === 案朝山三层体系 ===
  /**
   * B4730 —— **三档全空也是结论**：平原/朝向不对时 `analyzeMountainLayers` 必然返回 []，
   * 但「朝案山」开关打开后什么都不画 ⇒ 用户以为图层坏了。这里把判定依据（扇区 + 各层门限）
   * 直接写在穴场旁（与 B4729 罗城未成同口径）。
   */
  if ((!props.mountainLayers || props.mountainLayers.length === 0) && props.mountainLayersBasis && xueCoord) {
    const b = props.mountainLayersBasis;
    const missing = Array.isArray(b.missingTypes) && b.missingTypes.length ? b.missingTypes.join('/') : '近案/中案/远朝';
    const caLayer = getGroup('朝案山');
    L.marker(xueCoord as any, {
      icon: L.divIcon({
        html: `<div style="color:#9C27B0;font-size:10px;font-weight:bold;text-shadow:0 0 3px #000,0 0 6px #000;white-space:nowrap;pointer-events:none">朝案山：${missing} 未检出（朝向 ${(Number.isFinite(Number(b.facingDeg)) ? Math.round(Number(b.facingDeg)) : '—')}° ${Number.isFinite(Number(b.fanDeg)) ? `±${Math.round(Number(b.fanDeg))}°` : ''}）</div>`,
        className: '', iconSize: [240, 14], iconAnchor: [120, -28],
      }),
      interactive: false,
    }).addTo(caLayer);
    L.circleMarker(xueCoord as any, { radius: 3, color: '#9C27B0', fillColor: '#9C27B0', fillOpacity: 0.9, weight: 1 }).addTo(caLayer)
      .bindPopup(`<b>朝案山未检出</b><br>朝向 ${(Number.isFinite(Number(b.facingDeg)) ? Math.round(Number(b.facingDeg)) : '—')}°（扇区 ${Number.isFinite(Number(b.fanDeg)) ? `±${Math.round(Number(b.fanDeg))}°` : ''}）<br>门限：近案 50–150m/≥2.5m｜中案 150–500m/≥5m｜远朝 500–1500m/≥15m<br><span style="color:#94a3b8;font-size:11px">平原或朝向不合时三档全空是正常结果</span>`);
    return;
  }
  if (props.mountainLayers && props.mountainLayers.length > 0) {
    const chaoshanLayer = getGroup('朝案山');
    const typeConfig: Record<string, { color: string; label: string }> = {
      'near': { color: '#22c55e', label: '近案' },
      'mid': { color: '#3b82f6', label: '中案' },
      'far': { color: '#9C27B0', label: '远朝' },
    };
    props.mountainLayers.forEach(ml => {
      const cfg = typeConfig[ml.type] || typeConfig['near'];
      L.marker(ml.position as any, {
        icon: L.divIcon({ html: mountainLabelHTML(`${cfg.label}(${ml.distance}m)`, cfg.color), className: '', iconSize: [90, 28], iconAnchor: [45, 14] }),
      }).addTo(chaoshanLayer);
      L.polyline([xueCoord, ml.position] as any, { color: cfg.color, weight: 1.5, dashArray: '4,4', opacity: 0.5 }).addTo(chaoshanLayer);
    });
  }

  // === 祖山链标记（阶段五批3 补齐：祖山/少祖山/父山，低置信推断标注「推断」） ===
  if (props.ancestorChain?.length) {
    const chainLayer = getGroup('祖山链');
    const chainColors: Record<string, string> = { '祖山': '#9333ea', '少祖山': '#c084fc', '父山': '#f0abfc' };
    props.ancestorChain.forEach(node => {
      if (!node?.position) return;
      const color = chainColors[node.type] || '#9333ea';
      const label = `${node.type}${node.inferred ? '(推断)' : ''}`;
      L.marker([node.position.lat, node.position.lng] as any, {
        icon: L.divIcon({ html: mountainLabelHTML(label, color), className: '', iconSize: [90, 28], iconAnchor: [45, 14] }),
      }).addTo(chainLayer);
      L.polyline([xueCoord, [node.position.lat, node.position.lng]] as any, { color, weight: 1.5, dashArray: '4,4', opacity: 0.5 }).addTo(chainLayer);
    });
  }

  // === 日月堂内外分区 ===
  if (props.mingTangDetail && facingDeg !== undefined) {
    const mtLayer = getGroup('明堂');
    if (props.mingTangDetail.innerArea) {
      const innerCenter = props.mingTangDetail.innerCenter || offsetCoord(xueCoord, facingDeg, 80);
      const innerR = Math.sqrt(props.mingTangDetail.innerArea / Math.PI);
      L.circle(innerCenter as any, { radius: innerR, color: '#FFD700', fillColor: '#FFD700', fillOpacity: 0.12, weight: 1.5 }).addTo(mtLayer)
        .bindPopup(`内明堂: ${props.mingTangDetail.innerArea.toFixed(0)}㎡`);
      L.marker(innerCenter as any, {
        icon: L.divIcon({ html: labelHTML('内明堂', '#FFD700', 0.65), className: '', iconSize: [60, 18], iconAnchor: [30, 9] }),
        interactive: false,
      }).addTo(mtLayer);
    }
    if (props.mingTangDetail.outerArea) {
      const outerCenter = props.mingTangDetail.outerCenter || offsetCoord(xueCoord, facingDeg, 250);
      const outerR = Math.sqrt(props.mingTangDetail.outerArea / Math.PI);
      L.circle(outerCenter as any, { radius: outerR, color: '#DAA520', fillColor: '#DAA520', fillOpacity: 0.08, weight: 1.5, dashArray: '5,5' }).addTo(mtLayer)
        .bindPopup(`外明堂: ${props.mingTangDetail.outerArea.toFixed(0)}㎡`);
      L.marker(outerCenter as any, {
        icon: L.divIcon({ html: labelHTML('外明堂', '#DAA520', 0.65), className: '', iconSize: [60, 18], iconAnchor: [30, 9] }),
        interactive: false,
      }).addTo(mtLayer);
    }
  }

  // === 禽星标注 ===
  if (props.qinXing) {
    const waterLayerQ = getGroup('水法');
    L.marker(props.qinXing.position as any, {
      icon: L.divIcon({
        html: `<div style="color:#FFD700;font-size:16px;text-shadow:0 0 4px #000;pointer-events:none">★</div>`,
        className: '', iconSize: [20, 20], iconAnchor: [10, 10],
      }),
    }).addTo(waterLayerQ).bindPopup(`禽星${props.qinXing.name ? ': ' + props.qinXing.name : ''}`);
    L.marker(props.qinXing.position as any, {
      icon: L.divIcon({ html: labelHTML('禽星', '#FFD700'), className: '', iconSize: [50, 18], iconAnchor: [25, -8] }),
      interactive: false,
    }).addTo(waterLayerQ);
  }
}
export { renderExtraLayers };
