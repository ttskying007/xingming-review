/**
 * B4483 —— 面板"人生维度评分"里**三个维度永远取不到**（键名对不上）+ 分数浮点泄漏
 *
 * 现场（真机报告）：
 * ```
 * 引擎 domainReports 键：事业/财运/学业/健康/夫妻/福德/父母/子女/兄弟/田宅/迁移/综合
 * 面板 dimConfig 键：  家庭 / 学业 / 事业 / 姻缘 / 财富 / 健康
 * ```
 * ⇒ **家庭 / 姻缘 / 财富** 三项 `domainMap[key]` 恒 `undefined` ⇒ 界面永远显示"数据不足"（而数据是有的）。
 * 另外 `福德 = 97.39999999999999` 被原样渲染成 `${score}分`（浮点泄漏到 UI，B3856 同族）。
 *
 * 本模块把映射与展示规则抽成**纯函数**（面板只负责渲染），并把"证据不足"的占位分 60 与
 * 真实 60 分区分开：`rating === '证据不足'` 时**不给分**（否则读者会把占位当结论）。
 */

export interface DomainReportLike {
  /** B4496：引擎无证据时给 `null`（此前是中位 60） */
  score?: number | null;
  rating?: string;
  [k: string]: unknown;
}

export interface LifeDimension {
  /** 展示名（保留用户熟悉的叫法） */
  label: string;
  icon: string;
  /** 对外分数（已取整；证据不足/缺失时为 null） */
  score: number | null;
  /** 引擎原始评级（如 "大吉"/"平"/"证据不足"），有则透出 */
  rating: string | null;
  /** 取自引擎的哪个域（便于核对映射） */
  sourceKey: string;
}

/** 展示名 → 引擎域名的映射（唯一的真源；改这里就等于改面板） */
export const LIFE_DIMENSION_MAP: ReadonlyArray<{ label: string; icon: string; keys: string[] }> = [
  { label: '家庭', icon: '🏠', keys: ['父母', '兄弟', '田宅'] },
  { label: '学业', icon: '📚', keys: ['学业'] },
  { label: '事业', icon: '💼', keys: ['事业'] },
  { label: '姻缘', icon: '💕', keys: ['夫妻'] },
  { label: '财富', icon: '💰', keys: ['财运'] },
  { label: '健康', icon: '🏥', keys: ['健康'] },
];

/** 引擎的"占位分"：60 分 + 评级"证据不足" ⇒ 必须显示"数据不足"，不许当 60 分 */
const PLACEHOLDER_RATING = '证据不足';

export function buildLifeDimensions(domainReports: Record<string, DomainReportLike> | null | undefined): LifeDimension[] {
  const map = domainReports ?? {};
  return LIFE_DIMENSION_MAP.map(({ label, icon, keys }) => {
    const hitKey = keys.find((k) => map[k] && typeof map[k].score === 'number');
    if (!hitKey) {
      return { label, icon, score: null, rating: null, sourceKey: keys[0] };
    }
    const d = map[hitKey];
    const rating = typeof d.rating === 'string' ? d.rating : null;
    const raw = d.score as number;
    const score = rating === PLACEHOLDER_RATING || !Number.isFinite(raw)
      ? null
      : Math.round(raw);
    return { label, icon, score, rating, sourceKey: hitKey };
  });
}
