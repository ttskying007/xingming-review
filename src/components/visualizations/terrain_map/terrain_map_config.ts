/**
 * TerrainMap 图层配置与罗盘数据常量（阶段2 W4 瘦身：自 TerrainMap.tsx 原样平移）
 * CSS 注入 / 图层清单 / 二十四山详情 / 120分金 / 黄泉与山向角度映射。
 */

// ===== CSS 注入（确保浮动面板 z-index + 标识样式 + 穴位脉冲动画） =====
function injectMapStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById('fs-map-styles')) return;
  const style = document.createElement('style');
  style.id = 'fs-map-styles';
  style.textContent = `
    :root{--fs-map-font-size:12px;--fs-map-border-w:2px}
    .fs-map-label{background:rgba(0,0,0,.75);color:#fff;padding:3px 8px;border-radius:4px;font-size:var(--fs-map-font-size);font-weight:bold;white-space:nowrap;border:var(--fs-map-border-w) solid;text-shadow:0 0 3px rgba(0,0,0,.5);pointer-events:none}
    .fs-layer-control{position:absolute;top:52px;right:10px;z-index:1000;background:rgba(10,10,30,.88);backdrop-filter:blur(8px);border:1px solid rgba(60,60,120,.4);border-radius:8px;padding:0;display:flex;flex-direction:column;max-height:80vh;overflow-y:auto;min-width:200px}
    .fs-layer-control-header{display:flex;align-items:center;justify-content:space-between;padding:8px 12px;cursor:pointer;user-select:none;border-bottom:1px solid rgba(60,60,120,.3)}
    .fs-layer-control-header:hover{background:rgba(255,255,255,.04)}
    .fs-layer-group-title{font-size:10px;font-weight:bold;color:#d97706;padding:6px 12px 2px;text-transform:uppercase;letter-spacing:1px}
    .fs-layer-item{display:flex;align-items:center;gap:6px;padding:3px 12px;font-size:11px;color:#cbd5e1;cursor:pointer;transition:background .15s}
    .fs-layer-item:hover{background:rgba(255,255,255,.06);color:#f8fafc}
    .fs-layer-item input[type=checkbox]{accent-color:#d97706;width:12px;height:12px;margin:0;flex-shrink:0}
    .fs-layer-item .layer-icon{font-size:13px;width:18px;text-align:center;flex-shrink:0}
    .fs-layer-item .layer-name{flex:1;white-space:nowrap}
    .fs-layer-opacity{width:50px;height:3px;accent-color:#d97706;cursor:pointer;margin:0}
    .fs-layer-btn-row{display:flex;gap:4px;padding:6px 12px;border-top:1px solid rgba(60,60,120,.3)}
    .fs-layer-btn{flex:1;padding:4px 0;font-size:10px;background:rgba(255,255,255,.08);border:1px solid rgba(100,100,160,.3);border-radius:4px;color:#94a3b8;cursor:pointer;text-align:center;transition:all .15s}
    .fs-layer-btn:hover{background:rgba(255,255,255,.15);color:#e2e8f0}
    .fs-toolbar{position:absolute;top:10px;left:50%;transform:translateX(-50%);z-index:1000;display:flex;gap:4px;background:rgba(10,10,30,.85);backdrop-filter:blur(6px);border:1px solid rgba(60,60,120,.4);border-radius:6px;padding:4px 6px}
    .fs-toolbar-btn{padding:4px 8px;font-size:12px;background:transparent;border:1px solid rgba(80,80,140,.3);border-radius:4px;color:#94a3b8;cursor:pointer;white-space:nowrap;transition:all .15s;display:flex;align-items:center;gap:3px}
    .fs-toolbar-btn:hover{background:rgba(255,255,255,.1);color:#e2e8f0}
    .fs-toolbar-btn.active{background:rgba(217,119,6,.2);border-color:rgba(217,119,6,.5);color:#fbbf24}
    .fs-compass{position:absolute;bottom:60px;right:12px;z-index:999;pointer-events:none}
    .fs-scale-bar{position:absolute;bottom:12px;right:12px;z-index:999;pointer-events:none;display:flex;flex-direction:column;align-items:flex-end}
    .fs-measure-label{background:rgba(0,0,0,.85);color:#fbbf24;padding:2px 8px;border-radius:4px;font-size:11px;font-weight:bold;white-space:nowrap;border:1px solid rgba(217,119,6,.5);pointer-events:none}
    .fs-luopan-detail{position:absolute;top:60px;right:10px;z-index:1001;background:rgba(10,10,30,.92);backdrop-filter:blur(8px);border:1px solid rgba(100,100,160,.4);border-radius:8px;padding:12px;max-width:280px;max-height:400px;overflow-y:auto;color:#e2e8f0;font-size:11px}
    .fs-luopan-detail h4{margin:0 0 8px;color:#fbbf24;font-size:13px}
    .fs-luopan-detail table{width:100%;border-collapse:collapse;font-size:10px}
    .fs-luopan-detail td,.fs-luopan-detail th{padding:2px 4px;border-bottom:1px solid rgba(60,60,120,.3);text-align:left}
    .fs-luopan-detail th{color:#94a3b8;font-weight:bold}
    .luopan-overlay{background:transparent!important;border:none!important}
    .mountain-label{font-weight:bold;background:rgba(0,0,0,.7);color:#fff;padding:2px 6px;border-radius:3px;font-size:10px;border:1px solid rgba(255,255,255,.3)}
    .sand-arc-label{font-weight:bold;color:#fff;font-size:10px;text-shadow:0 0 3px #000}
    .dragon-arrow{pointer-events:none}
    .xue-best-marker{position:relative}
    .xue-pulse-ring{position:absolute;top:50%;left:50%;width:40px;height:40px;border-radius:50%;border:2px solid #FFD700;transform:translate(-50%,-50%);animation:xue-pulse 2s ease-out infinite;pointer-events:none}
    @keyframes xue-pulse{0%{width:24px;height:24px;opacity:1}100%{width:60px;height:60px;opacity:0}}
    .water-flow-arrow{animation:water-flow 1.5s linear infinite;pointer-events:none}
    @keyframes water-flow{0%{opacity:0.3}50%{opacity:1}100%{opacity:0.3}}
  `;
  document.head.appendChild(style);
}

// ===== 图层名列表（12个图层） =====
const LAYER_NAMES = ['龙脉', '穴位', '寻龙', '四象', '水法', '砂手', '朝案山', '明堂', '罗城', '河流', '标注', '罗盘', '禄马贵人', '黄泉九星'] as const;

// ===== 图层配置（图标+分组） =====
type MeasureMode = 'off' | 'distance' | 'area' | 'angle';

interface LayerConfig { key: string; icon: string; group: string }
const LAYER_CONFIGS: LayerConfig[] = [
  // 基础层
  { key: '龙脉', icon: '🐉', group: '基础层' },
  { key: '穴位', icon: '📍', group: '基础层' },
  { key: '河流', icon: '🌊', group: '基础层' },
  { key: '罗盘', icon: '🧭', group: '基础层' },
  // 分析层
  { key: '寻龙', icon: '🔍', group: '分析层' },
  { key: '四象', icon: '🐲', group: '分析层' },
  { key: '水法', icon: '💧', group: '分析层' },
  { key: '砂手', icon: '🏔️', group: '分析层' },
  { key: '朝案山', icon: '⛰️', group: '分析层' },
  { key: '明堂', icon: '☀️', group: '分析层' },
  { key: '罗城', icon: '🏯', group: '分析层' },
  // 标注层
  { key: '标注', icon: '🏷️', group: '标注层' },
  { key: '禄马贵人', icon: '⭐', group: '标注层' },
  { key: '黄泉九星', icon: '💀', group: '标注层' },
  // OSM 道路（b_viz 审查断链修复：原 '道路' 开关幽灵，TerrainMap 未注册）
  { key: '道路', icon: '🛣️', group: '标注层' },
  // B3290：人工地物 2D 图层（与 YinToolbar LAYER_GROUPS 同名契约）
  { key: '铁路', icon: '🚄', group: '标注层' },
  { key: '塔类', icon: '🗼', group: '标注层' },
  { key: '高建筑', icon: '🏢', group: '标注层' },
  // B3302：影像识别结果（建筑框/道路线/水缘点）
  { key: '影像建筑', icon: '🟪', group: '标注层' },
  { key: '影像道路', icon: '🟨', group: '标注层' },
  { key: '影像水缘', icon: '🔵', group: '标注层' },
];
const LAYER_GROUPS_ORDER = ['基础层', '分析层', '标注层'];

/** 二十四山详细属性（用于罗盘交互） */
const MOUNTAIN_DETAILS: Record<string, { yinyang: string; wuxing: string; yuanlong: string }> = {
  '壬': { yinyang: '阳', wuxing: '水', yuanlong: '地元龙' },
  '子': { yinyang: '阳', wuxing: '水', yuanlong: '天元龙' },
  '癸': { yinyang: '阴', wuxing: '水', yuanlong: '人元龙' },
  '丑': { yinyang: '阴', wuxing: '土', yuanlong: '地元龙' },
  '艮': { yinyang: '阳', wuxing: '土', yuanlong: '天元龙' },
  '寅': { yinyang: '阳', wuxing: '木', yuanlong: '人元龙' },
  '甲': { yinyang: '阳', wuxing: '木', yuanlong: '地元龙' },
  '卯': { yinyang: '阴', wuxing: '木', yuanlong: '天元龙' },
  '乙': { yinyang: '阴', wuxing: '木', yuanlong: '人元龙' },
  '辰': { yinyang: '阴', wuxing: '土', yuanlong: '地元龙' },
  '巽': { yinyang: '阳', wuxing: '木', yuanlong: '天元龙' },
  '巳': { yinyang: '阳', wuxing: '火', yuanlong: '人元龙' },
  '丙': { yinyang: '阳', wuxing: '火', yuanlong: '地元龙' },
  '午': { yinyang: '阴', wuxing: '火', yuanlong: '天元龙' },
  '丁': { yinyang: '阴', wuxing: '火', yuanlong: '人元龙' },
  '未': { yinyang: '阴', wuxing: '土', yuanlong: '地元龙' },
  '坤': { yinyang: '阴', wuxing: '土', yuanlong: '天元龙' },
  '申': { yinyang: '阳', wuxing: '金', yuanlong: '人元龙' },
  '庚': { yinyang: '阳', wuxing: '金', yuanlong: '地元龙' },
  '酉': { yinyang: '阴', wuxing: '金', yuanlong: '天元龙' },
  '辛': { yinyang: '阴', wuxing: '金', yuanlong: '人元龙' },
  '戌': { yinyang: '阴', wuxing: '土', yuanlong: '地元龙' },
  '乾': { yinyang: '阳', wuxing: '金', yuanlong: '天元龙' },
  '亥': { yinyang: '阳', wuxing: '水', yuanlong: '人元龙' },
};

/** 120分金详细列表（每个山10个分金） */
function build120FenjinData(): Array<{ index: number; degree: string; ganzhi: string; nayin: string; luck: string }> {
  const STEMS = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
  const BRANCHES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
  const NAYIN_60 = [
    '海中金','海中金','炉中火','炉中火','大林木','大林木','路旁土','路旁土','剑锋金','剑锋金',
    '山头火','山头火','涧下水','涧下水','城头土','城头土','白蜡金','白蜡金','杨柳木','杨柳木',
    '泉中水','泉中水','屋上土','屋上土','霹雳火','霹雳火','松柏木','松柏木','长流水','长流水',
    '砂中金','砂中金','山下火','山下火','平地木','平地木','壁上土','壁上土','金箔金','金箔金',
    '覆灯火','覆灯火','天河水','天河水','大驿土','大驿土','钗钏金','钗钏金','桑柘木','桑柘木',
    '大溪水','大溪水','砂中土','砂中土','天上火','天上火','石榴木','石榴木','大海水','大海水',
  ];
  const result: Array<{ index: number; degree: string; ganzhi: string; nayin: string; luck: string }> = [];
  for (let i = 0; i < 120; i++) {
    const ganzhi = STEMS[i % 10] + BRANCHES[Math.floor(i / 10) % 12];
    const nayinIdx = i % 60;
    const luckOptions = ['正线(吉)', '空亡(凶)', '差错(凶)', '正线(吉)', '正线(吉)'];
    result.push({
      index: i + 1,
      degree: `${(i * 3).toFixed(1)}°–${((i + 1) * 3).toFixed(1)}°`,
      ganzhi,
      nayin: NAYIN_60[nayinIdx],
      luck: luckOptions[i % 5],
    });
  }
  return result;
}

// ===== 黄泉水法映射表 =====
const HUANG_QUAN_MAP: Record<string, string> = {
  '庚': '坤', '丁': '坤', '乙': '巽', '丙': '巽',
  '甲': '艮', '癸': '艮', '辛': '乾', '壬': '乾',
};

// ===== 二十四山 → 角度 =====
const MOUNTAIN_ANGLES: Record<string, number> = {
  '壬': 345, '子': 0, '癸': 15, '丑': 30, '艮': 45, '寅': 60,
  '甲': 75, '卯': 90, '乙': 105, '辰': 120, '巽': 135, '巳': 150,
  '丙': 165, '午': 180, '丁': 195, '未': 210, '坤': 225, '申': 240,
  '庚': 255, '酉': 270, '辛': 285, '戌': 300, '乾': 315, '亥': 330,
};

// ── 统一导出 ──
export {
  injectMapStyles,
  LAYER_NAMES,
  LAYER_CONFIGS,
  LAYER_GROUPS_ORDER,
  MOUNTAIN_DETAILS,
  build120FenjinData,
  HUANG_QUAN_MAP,
  MOUNTAIN_ANGLES,
};
export type { MeasureMode, LayerConfig };
