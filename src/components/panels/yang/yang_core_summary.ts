/**
 * B3856 — 阳宅面板「宅盘速览」的数据选择器（纯函数）
 *
 * 由来：B3843 的三态审计显示阳宅 19 个流派插件共 **74 个 `details` 字段**，
 * 其中 `houseGua`（宅卦）/`mingGua`（命卦）/`sittingGua`·`facingGua`（河洛坐向卦）
 * 等**决策级字段只有"通用表格"**里能看到（面板里搜不到"宅卦/坐向"字样）。
 * 用户打开阳宅面板最想先看到的四件事恰好是：**坐向、宅卦、命卦、河洛卦线**。
 *
 * 本模块只做"取哪几个字段、缺了怎么显示"，不含任何计算
 * （值全部来自已算好的 `report.results[].details`，避免"前端又算一遍"两套口径）。
 */
export interface YangSchoolResultLike {
  school: string;
  details?: Record<string, unknown> | null;
}

export interface YangCoreSummaryInput {
  sitting?: string;
  facing?: string;
  degree?: number | string | null;
  results?: YangSchoolResultLike[] | null;
}

export interface YangCoreItem {
  key: 'orientation' | 'houseGua' | 'mingGua' | 'heluo';
  label: string;
  value: string;
}

function pick(results: YangSchoolResultLike[] | null | undefined, school: string): Record<string, unknown> {
  const r = (results ?? []).find((x) => x.school === school);
  return (r?.details as Record<string, unknown>) ?? {};
}

function str(v: unknown): string {
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return '';
}

/** 坐向：`坐X向Y（NNN°）`；度数缺失时不加括号（不写 `null°`） */
export function formatOrientation(sitting?: string, facing?: string, degree?: number | string | null): string {
  const s = str(sitting);
  const f = str(facing);
  if (!s && !f) return '';
  const base = [s ? `坐${s}` : '', f ? `向${f}` : ''].filter(Boolean).join(' ');
  /**
   * B3856b：度数**必须取整到 0.1°**。首版直接 `String(degree)` ⇒ 实机渲染出
   * `坐癸 向丁（12.62298583984375°）`（罗盘拖拽给的是浮点）。这类"内部精度泄漏到 UI"
   * 是探针一眼看出来的 —— 没有端到端渲染验证，单元测试不会暴露它。
   */
  // 空串/undefined 必须当"没有度数"（`Number('')` 是 0，会渲染成假的 `0°`）
  const raw = typeof degree === 'number' ? degree : str(degree) === '' ? Number.NaN : Number(str(degree));
  if (!Number.isFinite(raw)) return base;
  const rounded = Math.round(raw * 10) / 10;
  return `${base}（${rounded}°）`;
}

/**
 * 速览项（**只列有值的项**）：
 * ①坐向（面板入参，一直有）
 * ②宅卦 + 命卦（`bazhai.details`：`houseGua` / `mingGua`）
 * ③河洛卦线（`heluo.details`：`sittingGua` / `facingGua`）
 */
export function buildYangCoreSummary(input: YangCoreSummaryInput): YangCoreItem[] {
  const items: YangCoreItem[] = [];
  const orientation = formatOrientation(input.sitting, input.facing, input.degree);
  if (orientation) items.push({ key: 'orientation', label: '坐向', value: orientation });

  const bazhai = pick(input.results, 'bazhai');
  const houseGua = str(bazhai.houseGua);
  const mingGua = str(bazhai.mingGua);
  /**
   * B5615：坐山未解析时 `houseGua` 是「未知」，但游年九星/宅命相配**按坎宅**算过。
   * 旧行为是**整项隐藏** —— 读者看不到"宅卦"这一行，也就无从知道那八个方位是按什么推的。
   * 现在：显式写「未知（按坎宅推演）」，与命卦的「推定」口径一致（B4080）。
   */
  if (houseGua === '未知') {
    const prov = (bazhai as any)?.houseGuaProvenance as { assumed?: boolean } | undefined;
    if (prov?.assumed) {
      items.push({ key: 'houseGua', label: '宅卦', value: '未知（按坎宅推演）' });
    }
  } else if (houseGua) {
    items.push({ key: 'houseGua', label: '宅卦', value: houseGua });
  }
  if (mingGua && mingGua !== '未知') {
    // B4080：命卦若来自推定（缺出生年/性别）必须标注，否则用户会把它当事实去配游年
    const prov = (bazhai as any)?.mingGuaProvenance as
      | { source?: string; assumedBirthYear?: boolean; assumedGender?: boolean }
      | undefined;
    const assumed = prov?.source === 'assumed';
    const missing: string[] = [];
    if (prov?.assumedBirthYear) missing.push('出生年');
    if (prov?.assumedGender) missing.push('性别');
    items.push({
      key: 'mingGua',
      label: '命卦',
      value: assumed ? `${mingGua}（推定${missing.length ? `·缺${missing.join('/')}` : ''}）` : mingGua,
    });
  }

  const heluo = pick(input.results, 'heluo');
  const sg = str(heluo.sittingGua);
  const fg = str(heluo.facingGua);
  if (sg || fg) {
    items.push({ key: 'heluo', label: '河洛卦线', value: [sg ? `${sg}（坐）` : '', fg ? `${fg}（向）` : ''].filter(Boolean).join(' → ') });
  }
  return items;
}
