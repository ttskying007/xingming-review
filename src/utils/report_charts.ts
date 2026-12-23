/**
 * 报告可视化图表原子（八大板块深化 T0-3）
 *
 * 报告导出是 HTML 字符串管线（report_section_content.ts / report_html.ts），
 * 不能挂 React 组件，故所有图表以纯函数返回内联 SVG 字符串，零第三方依赖。
 *
 * 约束：
 *  - SVG 内联样式不吃外部 CSS 变量（导出/打印场景 DOM 脱离页面），一律自带十六进制色值；
 *    色值取自 index.css 的 --score-high/mid/low 与 accent 暗色档默认值。
 *  - 全部文本经 escapeHtml 转义，防注入。
 *  - viewBox + width:100% 自适应容器（配合 index.css 打印段 svg 规则）。
 */

import { escapeHtml } from './escape_html';

const esc = escapeHtml;

// 与 index.css :root 暗色档一致的固定色值（SVG 内联需硬编码）
const C = {
  high: '#4ade80',
  mid: '#fbbf24',
  low: '#f87171',
  accent: '#f59e0b',
  accentAlt: '#6366f1',
  grid: 'rgba(148,163,184,0.35)',
  text: '#334155',
  textMuted: '#64748b',
  track: 'rgba(148,163,184,0.18)',
};

/**
 * B5647 —— 数值护栏（审计 SIG-05 同类清扫的"可视化面"）。
 * 这些 SVG 生成器直接 `toFixed()` 到路径/宽度里：任何一个 NaN/Infinity
 * 都会产出 `width="NaN"` / `d="M NaN ..."` 的**无效图形**（导出 PDF 时通常整块空白，
 * 且不报错）。这里统一在入口把非有限数折成 0，并让"值缺失"至少在文字上可见。
 */
const num = (v: unknown, fallback = 0): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

/** 按 0-100 分值取高/中/低色 */
function scoreColor(value: number, max = 100): string {
  const pct = max > 0 ? (value / max) * 100 : 0;
  if (pct >= 70) return C.high;
  if (pct >= 45) return C.mid;
  return C.low;
}

/**
 * 横向评分条：单指标 0-max 进度条 + 数值标签
 */
export function svgScoreBar(label: string, value: number, max = 100): string {
  const w = 320, h = 30, barX = 96, barW = w - barX - 44;
  const valid = typeof value === 'number' && Number.isFinite(value);
  const v = valid ? Math.max(0, Math.min(value, max)) : 0;
  const fillW = valid && max > 0 ? (v / max) * barW : 0;
  const col = scoreColor(v, max);
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-width:${w}px;font-family:inherit;margin:4px 0;">
<text x="0" y="${h / 2 + 4}" font-size="12" fill="${C.text}">${esc(label)}</text>
<rect x="${barX}" y="${h / 2 - 7}" width="${barW}" height="14" rx="7" fill="${C.track}"/>
<rect x="${barX}" y="${h / 2 - 7}" width="${fillW.toFixed(1)}" height="14" rx="7" fill="${col}"/>
<text x="${w - 4}" y="${h / 2 + 4}" font-size="12" font-weight="bold" fill="${col}" text-anchor="end">${valid ? Math.round(v) : '—'}${max === 100 ? '' : '/' + max}</text>
</svg>`;
}

/**
 * 雷达图：多维评分（如九域、五维）。dims 每项 {name, score(0-100)}
 */
export function svgRadar(dims: Array<{ name: string; score: number }>): string {
  // B5647：先折非有限分，避免整张雷达图坐标变 NaN
  const dimsSafe = dims.map((d) => ({ ...d, score: Math.max(0, Math.min(100, num(d.score))) }));
  dims = dimsSafe;
  const n = dims.length;
  if (n < 3) return '';
  const size = 260, cx = size / 2, cy = size / 2, R = size / 2 - 42;
  const ang = (i: number) => (Math.PI * 2 * i) / n - Math.PI / 2;
  const pt = (i: number, r: number) => [cx + r * Math.cos(ang(i)), cy + r * Math.sin(ang(i))];

  // 同心网格（4 环）
  let grid = '';
  for (let ring = 1; ring <= 4; ring++) {
    const r = (R * ring) / 4;
    const poly = dims.map((_, i) => pt(i, r).map(x => x.toFixed(1)).join(',')).join(' ');
    grid += `<polygon points="${poly}" fill="none" stroke="${C.grid}" stroke-width="0.5"/>`;
  }
  // 轴线 + 标签
  let axes = '';
  dims.forEach((d, i) => {
    const [ex, ey] = pt(i, R);
    const [lx, ly] = pt(i, R + 16);
    axes += `<line x1="${cx}" y1="${cy}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${C.grid}" stroke-width="0.5"/>`;
    const anchor = Math.abs(lx - cx) < 8 ? 'middle' : lx > cx ? 'start' : 'end';
    axes += `<text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" font-size="11" fill="${C.textMuted}" text-anchor="${anchor}">${esc(d.name)}</text>`;
  });
  // 数据多边形
  const dataPoly = dims
    .map((d, i) => pt(i, (R * Math.max(0, Math.min(d.score, 100))) / 100).map(x => x.toFixed(1)).join(','))
    .join(' ');

  return `<svg viewBox="0 0 ${size} ${size}" width="100%" style="max-width:${size}px;font-family:inherit;margin:6px 0;">
${grid}${axes}
<polygon points="${dataPoly}" fill="${C.accent}33" stroke="${C.accent}" stroke-width="1.5"/>
</svg>`;
}

/**
 * 占比环图（甜甜圈）：items 每项 {name, value, color?}
 */
export function svgPie(items: Array<{ name: string; value: number; color?: string }>): string {
  // B5647：非有限占比会让 arc 端点为 NaN（整图空白）
  const data = items.map((i) => ({ ...i, value: Math.max(0, num(i.value)) })).filter(i => i.value > 0);
  if (data.length === 0) return '';
  const total = data.reduce((s, i) => s + i.value, 0);
  if (total <= 0) return '';
  const size = 180, cx = 90, cy = 90, R = 70, r = 40;
  const palette = [C.accent, C.accentAlt, C.high, C.mid, C.low, '#38bdf8', '#c084fc', '#fb923c'];

  let acc = 0;
  let arcs = '';
  data.forEach((it, idx) => {
    const frac = it.value / total;
    const a0 = acc * Math.PI * 2 - Math.PI / 2;
    acc += frac;
    const a1 = acc * Math.PI * 2 - Math.PI / 2;
    const large = frac > 0.5 ? 1 : 0;
    const col = it.color || palette[idx % palette.length];
    const x0o = cx + R * Math.cos(a0), y0o = cy + R * Math.sin(a0);
    const x1o = cx + R * Math.cos(a1), y1o = cy + R * Math.sin(a1);
    const x0i = cx + r * Math.cos(a1), y0i = cy + r * Math.sin(a1);
    const x1i = cx + r * Math.cos(a0), y1i = cy + r * Math.sin(a0);
    arcs += `<path d="M${x0o.toFixed(1)} ${y0o.toFixed(1)} A${R} ${R} 0 ${large} 1 ${x1o.toFixed(1)} ${y1o.toFixed(1)} L${x0i.toFixed(1)} ${y0i.toFixed(1)} A${r} ${r} 0 ${large} 0 ${x1i.toFixed(1)} ${y1i.toFixed(1)} Z" fill="${col}"/>`;
  });
  // 图例
  const legend = data
    .map((it, idx) => {
      const col = it.color || palette[idx % palette.length];
      const pct = Math.round((it.value / total) * 100);
      return `<div style="display:flex;align-items:center;gap:5px;font-size:11px;color:${C.text};"><span style="width:9px;height:9px;border-radius:2px;background:${col};display:inline-block;"></span>${esc(it.name)} ${pct}%</div>`;
    })
    .join('');

  return `<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:6px 0;">
<svg viewBox="0 0 ${size} ${size}" width="140" style="font-family:inherit;">${arcs}</svg>
<div style="display:flex;flex-direction:column;gap:3px;">${legend}</div>
</div>`;
}

/**
 * 时间序列柱图（大运/流年）：items 每项 {label, value}，value 支持负值（居中轴）
 */
export function svgTimelineBars(items: Array<{ label: string; value: number }>): string {
  const data = items.slice(0, 40).map((d) => ({ ...d, value: num(d.value) }));
  if (data.length === 0) return '';
  const barW = Math.max(6, Math.min(20, Math.floor(560 / data.length) - 2));
  const gap = 3;
  const w = data.length * (barW + gap) + 40;
  const h = 130, midY = 70, maxBar = 46;
  const maxAbs = Math.max(1, ...data.map(d => Math.abs(d.value)));

  let bars = '';
  data.forEach((d, i) => {
    const x = 30 + i * (barW + gap);
    const bh = (Math.abs(d.value) / maxAbs) * maxBar;
    const y = d.value >= 0 ? midY - bh : midY;
    const col = d.value >= 0 ? C.high : C.low;
    bars += `<rect x="${x}" y="${y.toFixed(1)}" width="${barW}" height="${Math.max(1, bh).toFixed(1)}" rx="1.5" fill="${col}"/>`;
    // 稀疏标签（避免拥挤）：每隔若干根标一次
    if (i % Math.ceil(data.length / 10) === 0) {
      bars += `<text x="${x + barW / 2}" y="${h - 4}" font-size="9" fill="${C.textMuted}" text-anchor="middle">${esc(String(d.label))}</text>`;
    }
  });
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-width:${w}px;font-family:inherit;margin:6px 0;">
<line x1="26" y1="${midY}" x2="${w - 6}" y2="${midY}" stroke="${C.grid}" stroke-width="0.5"/>
${bars}
</svg>`;
}

/** 单值 0-1 置信度小条（内联，用于表格单元或行内） */
export function svgConfidenceBar(confidence: number): string {
  const pct = Math.max(0, Math.min(num(confidence), 1)) * 100;
  const col = pct >= 70 ? C.high : pct >= 45 ? C.mid : C.low;
  return `<span style="display:inline-flex;align-items:center;gap:4px;"><span style="width:48px;height:8px;border-radius:4px;background:${C.track};display:inline-block;position:relative;"><span style="position:absolute;left:0;top:0;height:8px;width:${pct.toFixed(0)}%;border-radius:4px;background:${col};"></span></span><span style="font-size:11px;color:${col};">${Math.round(pct)}%</span></span>`;
}

/**
 * 百年大运流年评分曲线图（R5-2 新增）
 * items 每项 {age, score(0-100), dayun?}，绘制折线 + 大运分段底色 + 当前年标注
 */
export function svgLifecycleCurve(
  items: Array<{ age: number; score: number; dayun?: string }>,
  options?: { currentAge?: number; birthYear?: number },
): string {
  // B5647：age/score 任一非有限 ⇒ minAge/坐标全变 NaN
  const data = items
    .filter(d => Number.isFinite(d.age) && d.age >= 0 && d.age <= 120)
    .map(d => ({ ...d, age: num(d.age), score: Math.max(0, Math.min(100, num(d.score, 50))) }));
  if (data.length < 2) return '';
  const w = 600, h = 200, padL = 40, padR = 16, padT = 20, padB = 36;
  const plotW = w - padL - padR, plotH = h - padT - padB;
  const maxAge = Math.max(...data.map(d => d.age));
  const minAge = Math.min(...data.map(d => d.age));
  const ageSpan = Math.max(1, maxAge - minAge);
  const xOf = (age: number) => padL + ((age - minAge) / ageSpan) * plotW;
  const yOf = (score: number) => padT + plotH - (Math.max(0, Math.min(100, score)) / 100) * plotH;

  // 网格线
  let grid = '';
  for (const sv of [0, 25, 50, 75, 100]) {
    const y = yOf(sv);
    grid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="${C.grid}" stroke-width="0.5"/>`;
    grid += `<text x="${padL - 4}" y="${(y + 3).toFixed(1)}" font-size="9" fill="${C.textMuted}" text-anchor="end">${sv}</text>`;
  }

  // 大运分段底色
  let dayunBands = '';
  let prevDayun = '';
  let bandStart = minAge;
  const bandColors = ['rgba(99,102,241,0.08)', 'rgba(245,158,11,0.08)', 'rgba(74,222,128,0.08)', 'rgba(248,113,113,0.08)', 'rgba(56,189,248,0.08)'];
  let bandIdx = 0;
  for (let i = 0; i < data.length; i++) {
    const d = data[i];
    const isLast = i === data.length - 1;
    if (d.dayun !== prevDayun || isLast) {
      if (prevDayun && bandStart < (isLast && d.dayun === prevDayun ? d.age : d.age)) {
        const x0 = xOf(bandStart), x1 = xOf(isLast && d.dayun === prevDayun ? d.age : data[i - 1].age);
        dayunBands += `<rect x="${x0.toFixed(1)}" y="${padT}" width="${(x1 - x0).toFixed(1)}" height="${plotH}" fill="${bandColors[bandIdx % bandColors.length]}"/>`;
        const midX = (x0 + x1) / 2;
        dayunBands += `<text x="${midX.toFixed(1)}" y="${padT + 12}" font-size="8" fill="${C.textMuted}" text-anchor="middle">${esc(prevDayun)}</text>`;
        bandIdx++;
      }
      bandStart = d.age;
      prevDayun = d.dayun || '';
    }
  }

  // 折线
  const line = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${xOf(d.age).toFixed(1)} ${yOf(d.score).toFixed(1)}`).join(' ');

  // 当前年标注
  let nowMark = '';
  if (options?.currentAge !== undefined && options.currentAge >= minAge && options.currentAge <= maxAge) {
    const nx = xOf(options.currentAge);
    nowMark = `<line x1="${nx.toFixed(1)}" y1="${padT}" x2="${nx.toFixed(1)}" y2="${padT + plotH}" stroke="#f59e0b" stroke-width="1.5" stroke-dasharray="4,3"/>`;
    nowMark += `<text x="${nx.toFixed(1)}" y="${padT - 4}" font-size="9" fill="#f59e0b" text-anchor="middle">当前</text>`;
  }

  // X轴年龄标签（稀疏）
  let xLabels = '';
  const step = Math.max(1, Math.ceil(ageSpan / 10));
  for (let age = minAge; age <= maxAge; age += step) {
    const x = xOf(age);
    const yearLabel = options?.birthYear ? `${options.birthYear + age}` : `${age}岁`;
    xLabels += `<text x="${x.toFixed(1)}" y="${h - 4}" font-size="8" fill="${C.textMuted}" text-anchor="middle">${esc(yearLabel)}</text>`;
  }

  return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-width:${w}px;font-family:inherit;margin:8px 0;">
${dayunBands}${grid}
<path d="${line}" fill="none" stroke="${C.accent}" stroke-width="1.5" stroke-linejoin="round"/>
${nowMark}${xLabels}
</svg>`;
}

/**
 * 八字五行力量对比柱图（R5-2 新增）
 * elements: {name, value}[]，value 为 0-100 力量值
 */
export function svgBaziElements(elements: Array<{ name: string; value: number }>): string {
  const WX_COL: Record<string, string> = { '木': '#4ade80', '火': '#f87171', '土': '#fbbf24', '金': '#e5e7eb', '水': '#38bdf8' };
  const data = elements.map((e) => ({ ...e, value: Math.max(0, num(e.value)) })).filter(e => e.value > 0);
  if (data.length === 0) return '';
  const w = 280, h = 100, padL = 36, padB = 20, padT = 8;
  const barH = Math.min(14, Math.floor((h - padT - padB) / data.length - 4));
  const maxVal = Math.max(1, ...data.map(d => d.value));
  const barAreaW = w - padL - 40;

  let bars = '';
  data.forEach((d, i) => {
    const y = padT + i * (barH + 4);
    const bw = (d.value / maxVal) * barAreaW;
    const col = WX_COL[d.name] || C.accent;
    bars += `<text x="${padL - 4}" y="${(y + barH / 2 + 4).toFixed(1)}" font-size="11" fill="${C.text}" text-anchor="end">${esc(d.name)}</text>`;
    bars += `<rect x="${padL}" y="${y}" width="${bw.toFixed(1)}" height="${barH}" rx="3" fill="${col}" opacity="0.85"/>`;
    bars += `<text x="${(padL + bw + 4).toFixed(1)}" y="${(y + barH / 2 + 4).toFixed(1)}" font-size="10" fill="${col}" font-weight="bold">${Math.round(d.value)}</text>`;
  });
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-width:${w}px;font-family:inherit;margin:6px 0;">
${bars}
</svg>`;
}

/**
 * 简化八卦方位图（R5-2 新增）
 * guas: {pos, gua}[]，pos 为 元/会/运/世 或 先天/后天
 */
export function svgBagua(guas: Array<{ pos: string; gua: string; season?: string }>): string {
  if (guas.length === 0) return '';
  const size = 220, cx = size / 2, cy = size / 2, R = 80;
  const n = guas.length;
  const ang = (i: number) => (Math.PI * 2 * i) / n - Math.PI / 2;

  let circles = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${C.grid}" stroke-width="0.8"/>`;
  circles += `<circle cx="${cx}" cy="${cy}" r="${R * 0.55}" fill="none" stroke="${C.grid}" stroke-width="0.5"/>`;

  let items = '';
  guas.forEach((g, i) => {
    const a = ang(i);
    const ox = cx + R * Math.cos(a), oy = cy + R * Math.sin(a);
    const lx = cx + (R + 20) * Math.cos(a), ly = cy + (R + 20) * Math.sin(a);
    const ix = cx + R * 0.55 * Math.cos(a), iy = cy + R * 0.55 * Math.sin(a);
    const anchor = Math.abs(lx - cx) < 8 ? 'middle' : lx > cx ? 'start' : 'end';
    items += `<line x1="${cx}" y1="${cy}" x2="${ox.toFixed(1)}" y2="${oy.toFixed(1)}" stroke="${C.grid}" stroke-width="0.5"/>`;
    items += `<text x="${ix.toFixed(1)}" y="${(iy + 3).toFixed(1)}" font-size="16" fill="${C.accent}" text-anchor="middle" font-weight="bold">${esc(g.gua || '〇')}</text>`;
    items += `<text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" font-size="9" fill="${C.textMuted}" text-anchor="${anchor}">${esc(g.pos)}${g.season ? '·' + esc(g.season) : ''}</text>`;
  });

  return `<svg viewBox="0 0 ${size} ${size}" width="100%" style="max-width:${size}px;font-family:inherit;margin:8px 0;">
${circles}${items}
</svg>`;
}

/**
 * 紫微十二宫盘面图（R5-2 新增）
 * palaces: 12宫，每项 {name, dizhi, mainStars, auxStars, shaStars, sihua, brightness}
 * 输出内联SVG，4×3网格布局，宫名+主星+辅星+四化
 */
export function svgZiweiChart(palaces: Array<{
  name: string;
  dizhi: string;
  mainStars: string[];
  auxStars: string[];
  shaStars: string[];
  sihua: string[];
  brightness: string;
}>): string {
  if (palaces.length < 12) return '';
  const cellW = 140, cellH = 80, rows = 4, cols = 3;
  const w = cellW * cols + 20, h = cellH * rows + 20;

  // 4×3 网格布局（按宫位名称顺序排列，不按地支位置）
  const order = ['命宫','兄弟','夫妻','子女','财帛','疾厄','迁移','交友','官禄','田宅','福德','父母'];
  const sorted = order.map(name => palaces.find(p => p.name === name)).filter(Boolean) as typeof palaces;

  let cells = '';
  sorted.forEach((p, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const x = 10 + col * cellW, y = 10 + row * cellH;

    // 宫位背景色（按宫位类型）
    const bgColors: Record<string, string> = {
      '命宫': '#6366f115', '兄弟': '#6366f108', '夫妻': '#ec489915',
      '子女': '#10b98108', '财帛': '#f59e0b15', '疾厄': '#f8717115',
      '迁移': '#38bdf815', '交友': '#8b5cf608', '官禄': '#4ade8015',
      '田宅': '#06b6d408', '福德': '#a855f708', '父母': '#64748b08',
    };

    cells += `<rect x="${x}" y="${y}" width="${cellW - 2}" height="${cellH - 2}" rx="4" fill="${bgColors[p.name] || 'rgba(255,255,255,0.02)'}" stroke="${C.grid}" stroke-width="0.5"/>`;

    // 宫名+地支
    cells += `<text x="${x + 6}" y="${y + 14}" font-size="11" font-weight="bold" fill="${C.accent}">${esc(p.name)}</text>`;
    cells += `<text x="${x + cellW - 8}" y="${y + 14}" font-size="9" fill="${C.textMuted}" text-anchor="end">${esc(p.dizhi)}</text>`;

    // 主星
    const main = (p.mainStars || []).filter(Boolean).slice(0, 3);
    if (main.length > 0) {
      cells += `<text x="${x + 6}" y="${y + 30}" font-size="11" font-weight="bold" fill="${C.high}">${esc(main.join('、'))}</text>`;
    }

    // 辅星（缩写）
    const aux = (p.auxStars || []).slice(0, 3);
    if (aux.length > 0) {
      cells += `<text x="${x + 6}" y="${y + 44}" font-size="9" fill="${C.textMuted}">${esc(aux.join('、'))}</text>`;
    }

    // 四化
    const sihua = (p.sihua || []).filter(Boolean);
    if (sihua.length > 0) {
      cells += `<text x="${x + 6}" y="${y + 58}" font-size="9" fill="${C.mid}">${esc(sihua.join('、'))}</text>`;
    }

    // 亮度
    if (p.brightness) {
      cells += `<text x="${x + cellW - 8}" y="${y + 58}" font-size="8" fill="${C.textMuted}" text-anchor="end">${esc(p.brightness)}</text>`;
    }
  });

  return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-width:${w}px;font-family:inherit;margin:6px 0;">
${cells}
</svg>`;
}

/**
 * 七政四余黄道环图（R5-2 新增）
 * stars: 11颗星曜位置数据，每项 {name, longitude(0-360), power(0-100)?}
 * 输出内联SVG，黄道环+星曜标注
 */
export function svgQizhengWheel(stars: Array<{
  name: string;
  longitude: number;
  power?: number;
}>): string {
  if (stars.length === 0) return '';
  const size = 280, cx = size / 2, cy = size / 2, R = 100, r = 65;

  // 星曜配色
  const STAR_COL: Record<string, string> = {
    '日': '#f59e0b', '月': '#e5e7eb', '水': '#38bdf8', '金': '#fbbf24',
    '火': '#f87171', '木': '#4ade80', '土': '#a78bfa',
    '紫炁': '#c084fc', '月孛': '#f472b6', '罗睺': '#ef4444', '计都': '#64748b',
  };

  // 黄道环（外圈）
  let rings = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${C.grid}" stroke-width="1.5"/>`;
  rings += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.grid}" stroke-width="0.8"/>`;
  rings += `<circle cx="${cx}" cy="${cy}" r="${r + 22}" fill="none" stroke="${C.grid}" stroke-width="0.5"/>`;

  // 十二宫分段（30°一段）
  const ZODIAC = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
  let zodiacLabels = '';
  ZODIAC.forEach((z, i) => {
    const a = (i * 30 - 90) * Math.PI / 180;
    const lx = cx + (R + 14) * Math.cos(a);
    const ly = cy + (R + 14) * Math.sin(a);
    zodiacLabels += `<text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" font-size="9" fill="${C.textMuted}" text-anchor="middle">${esc(z)}</text>`;
  });

  // 星曜定位
  let items = '';
  stars.forEach((s) => {
    const col = STAR_COL[s.name] || C.accent;
    const a = (s.longitude - 90) * Math.PI / 180;
    const sr = (s.power !== undefined && s.power > 50) ? R - 8 : r + 8;
    const sx = cx + sr * Math.cos(a);
    const sy = cy + sr * Math.sin(a);
    const dotR = (s.power !== undefined && s.power > 50) ? 6 : 4;
    items += `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${dotR}" fill="${col}" stroke="rgba(0,0,0,0.5)" stroke-width="0.8"/>`;
    // 名称标签
    const labelR = sr + 16;
    const lx = cx + labelR * Math.cos(a);
    const ly = cy + labelR * Math.sin(a);
    items += `<text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" font-size="10" fill="${col}" text-anchor="middle" font-weight="bold">${esc(s.name)}</text>`;
  });

  return `<svg viewBox="0 0 ${size} ${size}" width="100%" style="max-width:${size}px;font-family:inherit;margin:8px 0;">
${rings}${zodiacLabels}${items}
</svg>`;
}

/**
 * 大运/卦气柱状图（R9 新增）：items 每项 {label, value(0-100)}，按分值配色
 * 用于皇极值年卦气曲线等评分序列。
 */
export function svgDayunBars(items: Array<{ label: string; value: number }>): string {
  const data = items.slice(0, 60).map((d) => ({ ...d, value: num(d.value) }));
  if (data.length === 0) return '';
  const barW = Math.max(6, Math.min(18, Math.floor(560 / data.length) - 2));
  const gap = 3;
  const w = data.length * (barW + gap) + 40;
  const h = 140, padT = 14, padB = 22, maxBar = h - padT - padB - 6;
  const maxVal = Math.max(1, ...data.map((d) => Math.max(0, d.value)));

  let bars = '';
  data.forEach((d, i) => {
    const x = 30 + i * (barW + gap);
    const bh = (Math.max(0, Math.min(d.value, maxVal)) / maxVal) * maxBar;
    const y = padT + (maxBar - bh);
    const col = scoreColor(d.value);
    bars += `<rect x="${x}" y="${y.toFixed(1)}" width="${barW}" height="${Math.max(1, bh).toFixed(1)}" rx="1.5" fill="${col}" opacity="0.9"/>`;
    // 稀疏标签（避免拥挤）
    if (i % Math.ceil(data.length / 10) === 0) {
      bars += `<text x="${x + barW / 2}" y="${h - 5}" font-size="9" fill="${C.textMuted}" text-anchor="middle">${esc(String(d.label))}</text>`;
    }
  });
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-width:${w}px;font-family:inherit;margin:6px 0;">
<line x1="26" y1="${padT}" x2="${w - 6}" y2="${padT}" stroke="${C.grid}" stroke-width="0.5"/>
${bars}
</svg>`;
}

/**
 * 转折点标注折线图（R9 新增）：items 每项 {age, score(0-100), delta}，
 * |delta| ≥ 15 处画菱形（上转折绿 / 下转折红）并标注年龄。
 */
export function svgTurningPoints(items: Array<{ age: number; score: number; delta: number }>): string {
  const data = items
    .filter((d) => Number.isFinite(d.age) && d.age >= 0)
    .map((d) => ({ ...d, age: num(d.age), score: Math.max(0, Math.min(100, num(d.score, 50))), delta: num(d.delta) }));
  if (data.length < 2) return '';
  const w = 600, h = 180, padL = 36, padR = 16, padT = 16, padB = 30;
  const plotW = w - padL - padR, plotH = h - padT - padB;
  const minAge = Math.min(...data.map((d) => d.age));
  const maxAge = Math.max(...data.map((d) => d.age));
  const ageSpan = Math.max(1, maxAge - minAge);
  const xOf = (age: number) => padL + ((age - minAge) / ageSpan) * plotW;
  const yOf = (score: number) => padT + plotH - (Math.max(0, Math.min(100, score)) / 100) * plotH;

  // 网格线
  let grid = '';
  for (const sv of [0, 25, 50, 75, 100]) {
    const y = yOf(sv);
    grid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="${C.grid}" stroke-width="0.5"/>`;
  }

  // 折线
  const line = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${xOf(d.age).toFixed(1)} ${yOf(d.score).toFixed(1)}`).join(' ');

  // 转折点菱形标注
  let marks = '';
  data.forEach((d) => {
    if (Math.abs(d.delta) < 15) return;
    const x = xOf(d.age), y = yOf(d.score);
    const col = d.delta > 0 ? C.high : C.low;
    const s = Math.min(8, 4 + Math.abs(d.delta) / 10);
    marks += `<path d="M${x.toFixed(1)} ${(y - s).toFixed(1)} L${(x + s).toFixed(1)} ${y.toFixed(1)} L${x.toFixed(1)} ${(y + s).toFixed(1)} L${(x - s).toFixed(1)} ${y.toFixed(1)} Z" fill="${col}"/>`;
    marks += `<text x="${x.toFixed(1)}" y="${(y - s - 4).toFixed(1)}" font-size="8" fill="${col}" text-anchor="middle">${d.age}</text>`;
  });

  // X 轴年龄标签（稀疏）
  let xLabels = '';
  const step = Math.max(1, Math.ceil(ageSpan / 10));
  for (let age = minAge; age <= maxAge; age += step) {
    xLabels += `<text x="${xOf(age).toFixed(1)}" y="${h - 6}" font-size="8" fill="${C.textMuted}" text-anchor="middle">${age}岁</text>`;
  }

  return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-width:${w}px;font-family:inherit;margin:8px 0;">
${grid}
<path d="${line}" fill="none" stroke="${C.accentAlt}" stroke-width="1.5" stroke-linejoin="round"/>
${marks}${xLabels}
</svg>`;
}

/**
 * 交叉验证矩阵热力格（R9 新增）：cells 每项 {a, b, agreement(0-1)|null}，
 * 绘制上半三角矩阵：绿=强一致 / 黄=中等 / 红=弱或冲突 / 灰点=待数据。
 */
export function svgCrossMatrix(cells: Array<{ a: string; b: string; agreement: number | null }>): string {
  const names = [...new Set(cells.flatMap((c) => [c.a, c.b]))];
  const n = names.length;
  if (n < 2 || cells.length === 0) return '';
  const cellSize = 42, padL = 78, padT = 12;
  const w = padL + n * cellSize + 8, h = padT + n * cellSize + 8;
  const idxOf = (name: string) => names.indexOf(name);

  // 左侧行标签
  let labels = '';
  names.forEach((name, i) => {
    labels += `<text x="${padL - 6}" y="${(padT + i * cellSize + cellSize / 2 + 4).toFixed(1)}" font-size="10" fill="${C.text}" text-anchor="end">${esc(name)}</text>`;
  });

  // 上半三角格
  let gridSvg = '';
  cells.forEach((c) => {
    const i = idxOf(c.a), j = idxOf(c.b);
    if (i < 0 || j < 0) return;
    const x = padL + j * cellSize, y = padT + i * cellSize;
    let col = C.track, text = '·';
    if (c.agreement !== null) {
      const pct = Math.round(c.agreement * 100);
      col = pct >= 70 ? C.high : pct >= 45 ? C.mid : C.low;
      text = `${pct}`;
    }
    gridSvg += `<rect x="${x}" y="${y}" width="${cellSize - 2}" height="${cellSize - 2}" rx="3" fill="${col}" opacity="0.75" stroke="${C.grid}" stroke-width="0.5"/>`;
    gridSvg += `<text x="${(x + cellSize / 2).toFixed(1)}" y="${(y + cellSize / 2 + 4).toFixed(1)}" font-size="11" font-weight="bold" fill="#0f172a" text-anchor="middle">${text}</text>`;
  });

  return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-width:${w}px;font-family:inherit;margin:8px 0;">
${labels}${gridSvg}
</svg>`;
}
