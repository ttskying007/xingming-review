/**
 * B5335 —— 起运法（`luckStartDetails.luckStartMethod`）是引擎枚举
 * （`solar_longitude_iterative` / `solar_longitude_ratio_estimate` / `estimated` …），
 * 旧实现面板与导出都直接打印，读者看到的是代码。
 *
 * 口径：**只翻译已登记的方法**；未知值不猜，统一写「未登记算法」。
 */
const LUCK_START_METHOD_LABEL: Record<string, string> = {
  solar_longitude_iterative: '太阳黄经迭代（精确交节）',
  solar_longitude_ratio_estimate: '太阳黄经比例估算',
  estimated: '按天数比例估算',
  fixed: '固定起运',
  traditional: '传统三天折一年',
};

export function formatLuckStartMethod(method: string | null | undefined): string {
  const key = String(method ?? '').trim();
  if (!key) return '—';
  return LUCK_START_METHOD_LABEL[key] ?? '未登记算法';
}
