/**
 * B3712 — **阳宅坐向必须校验**（现在是"非法坐向 → 静默按坎卦算出一份 42KB 报告"）
 *
 * 由来（B3711 同批扫描的第三轮：发"字段存在但值非法"）：
 * ```
 * POST /api/fengshui/yang {sitting:'abc', facing:{}}   → 200，42,712 字节报告
 * POST /api/fengshui/yang {sitting:400,  facing:-5}    → 200，42,568 字节报告
 * POST /api/fengshui/yang {sitting:180,  facing:0}     → 400「缺少坐山(sitting)或朝向(facing)」
 * ```
 * 三件事都不对：
 *   ① 引擎里 `MOUNTAIN_TO_GUA[sitting] || '坎'` —— **非法坐山静默变成坎卦**，用户以为算的是他填的那个向；
 *   ② 度数不校验范围（400° / −5° 都收下）；
 *   ③ `facing: 0` 因为**假值判断**被判"缺少朝向"（正北 0° 是最常见朝向之一）。
 *
 * 与 B3711（出生时间）同一类问题：**能算出报告的错误，比报错更危险**。
 */

/** 二十四山（与 `src/engine/fengshui/yang/bazhai.ts` 的 MOUNTAIN_TO_GUA 键集合一致） */
export const VALID_MOUNTAINS: readonly string[] = [
  '壬', '子', '癸', '丑', '艮', '寅', '甲', '卯', '乙', '辰', '巽', '巳',
  '丙', '午', '丁', '未', '坤', '申', '庚', '酉', '辛', '戌', '乾', '亥',
];

/** 八卦名（坐向也常直接写卦名：坎/离/震/兑/巽/艮/乾/坤） */
export const VALID_GUA: readonly string[] = ['乾', '兑', '离', '震', '巽', '坎', '艮', '坤'];

/** 常见写法归一：`子山午向` → `子`/`午`；`North`/`北` 之类不在本系统契约内，直接拒绝（不猜） */
export function normalizeMountain(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.trim();
  if (!s) return null;
  if (VALID_MOUNTAINS.includes(s) || VALID_GUA.includes(s)) return s;
  // `子山` / `午向` / `子方`
  const m = /^([壬子癸丑艮寅甲卯乙辰巽巳丙午丁未坤申庚酉辛戌乾亥乾兑离震巽坎艮坤])(?:山|向|方|位)$/.exec(s);
  if (m && (VALID_MOUNTAINS.includes(m[1]) || VALID_GUA.includes(m[1]))) return m[1];
  return null;
}

/**
 * B4372 —— **阴宅角度字段必须是数值度数**（否则引擎在 `facing.toFixed()` 处抛错 → 500）。
 *
 * 现场（本批探针）：`POST /api/fengshui/yin {facing:'午'}` → 校验放过 → 引擎 `TypeError: facing.toFixed is not a function`
 * → **500 + 堆栈**。这类"类型不对却进了引擎"的问题，正确处置是**入参 400 并说清期望格式**；
 * 不做"山名→度数"的自动换算 —— 那需要第二份 24 山表（B3858/B3860 已裁定：一张表只许一个真源）。
 *
 * @returns 错误说明（可直接作为 400 的 body）；无问题返回 null
 */
/**
 * B4394 —— **角度范围**必须真校验（消息里写着 0–360，代码只判了 `Number.isFinite`）。
 *
 * 实测（`/api/fengshui/yin` 单字段变异扫描）：`facing: -5` 与 `facing: 720` 都返回 **200**
 * —— 于是"负角度/超一圈"会被引擎当合法方位继续算，报告看起来完全正常。
 * 判据：`0 <= v <= 360`（含 360，等价于 0；不改写用户输入，只拒绝越界）。
 */
const ANGLE_MAX = 360;
export function validateYinAngleFields(input: unknown): string | null {
  const o = (input ?? {}) as Record<string, unknown>;
  const fields = ['facing', 'sitting', 'facingDegree', 'sittingDegree'];
  for (const f of fields) {
    const v = o[f];
    if (v === undefined || v === null) continue;
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      return `${f} 必须是数值度数（0–360）。收到 ${typeof v}：${String(v).slice(0, 24)}`
        + `（若想用山名，请先在前端换算成度数）`;
    }
    if (v < 0 || v > ANGLE_MAX) {
      // B4394：原来只判"是数值"，−5 / 720 都会一路算下去（返回 200）
      return `${f} 超出范围：收到 ${v}，应在 0–360 之间`;
    }
  }
  return null;
}

export interface YangOrientationValidation {
  ok: boolean;
  sitting?: string;
  facing?: string;
  reason?: string;
}

/**
 * 校验阳宅坐向。**注意 `0` 是合法度数**（正北），不能用假值判断。
 * @param input `{sitting, facing, sittingDegree?}`
 */
export function validateYangOrientation(input: unknown): YangOrientationValidation {
  const o = (input ?? {}) as { sitting?: unknown; facing?: unknown; sittingDegree?: unknown; facingDegree?: unknown };
  if (o.sitting === undefined || o.sitting === null || o.sitting === '') return { ok: false, reason: '缺少坐山(sitting)' };
  if (o.facing === undefined || o.facing === null || o.facing === '') return { ok: false, reason: '缺少朝向(facing)' };
  const sitting = normalizeMountain(o.sitting);
  const facing = normalizeMountain(o.facing);
  if (!sitting) {
    return { ok: false, reason: `坐山不是有效方位：${String(o.sitting).slice(0, 20)}（需二十四山或八卦名，如「子」「午」「坎」「离」）` };
  }
  if (!facing) {
    return { ok: false, reason: `朝向不是有效方位：${String(o.facing).slice(0, 20)}（需二十四山或八卦名，如「子」「午」「坎」「离」）` };
  }
  for (const [key, v] of [['sittingDegree', o.sittingDegree], ['facingDegree', o.facingDegree]] as const) {
    if (v === undefined || v === null) continue;
    if (typeof v !== 'number' || !Number.isFinite(v)) return { ok: false, reason: `${key} 需为数字` };
    if (v < 0 || v >= 360) return { ok: false, reason: `${key} 超出 0–359.9：${v}` };
  }
  if (sitting === facing) {
    return { ok: false, reason: `坐山与朝向相同（${sitting}）——坐向应当相反` };
  }
  return { ok: true, sitting, facing };
}

/** 给用户看的 400 文案 */
export function yangOrientationProblem(input: unknown): { error: string; kind: 'bad_request'; retryable: false; detail?: string } {
  const v = validateYangOrientation(input);
  return {
    error: '阳宅坐向不合法，请检查后重试（坐山/朝向需二十四山或八卦名，如「子」山「午」向）',
    kind: 'bad_request',
    retryable: false,
    ...(v.reason ? { detail: v.reason } : {}),
  };
}

/**
 * B4394 —— **阴宅地理字段**的严格校验（`bbox` / `radiusKm`）。
 *
 * 实测（同一次单字段变异扫描）：
 *   · `bbox: [str,str,str,str]` ⇒ **500**（`traceId` 有，但用户只看到"服务暂时异常"）；
 *   · `bbox` 只有 3 项 ⇒ 200，且耗时 **16.8s**（引擎拿着一份缺项 bbox 去算了半天）；
 *   · `bbox` 反序（west>east, south>north）⇒ 200，同样算了一整轮。
 *   · `radiusKm: '5' / -3 / 9999` ⇒ 全部 200（静默纠偏）。
 *
 * 判据（宁严不松，错误要能指到字段）：
 *   · 给了 `bbox` ⇒ 必须是 4 个**有限数值**、`west<east`、`south<north`；
 *   · 给了 `radiusKm` ⇒ 有限数值且 `0 < r <= 100`（前端选项上限 40）。
 */
export function validateYinGeoFields(input: unknown): string | null {
  const o = (input ?? {}) as Record<string, unknown>;
  const bbox = o.bbox;
  if (bbox !== undefined && bbox !== null) {
    if (!Array.isArray(bbox) || bbox.length !== 4) {
      return 'bbox 必须是 4 个数值的数组：[west, south, east, north]';
    }
    const nums = bbox.map((v) => (typeof v === 'number' ? v : NaN));
    if (nums.some((v) => !Number.isFinite(v))) {
      return `bbox 含非数值项：${JSON.stringify(bbox).slice(0, 60)}（不接受字符串数字）`;
    }
    const [w, s, e, n] = nums;
    if (!(w < e)) return `bbox 经度顺序反了：west=${w} 必须小于 east=${e}`;
    if (!(s < n)) return `bbox 纬度顺序反了：south=${s} 必须小于 north=${n}`;
    if (w < -180 || e > 180 || s < -90 || n > 90) {
      return `bbox 超出经纬度范围：${JSON.stringify(nums)}`;
    }
  }
  const r = o.radiusKm;
  if (r !== undefined && r !== null) {
    if (typeof r !== 'number' || !Number.isFinite(r)) {
      return `radiusKm 必须是数值（公里）。收到 ${typeof r}：${String(r).slice(0, 24)}`;
    }
    if (r <= 0 || r > 100) {
      return `radiusKm 超出范围：收到 ${r}，应在 (0, 100] 之间`;
    }
  }
  return null;
}

/**
 * B4395 —— **阳宅数值字段**：坏值以前一路 200（与阴宅坐标校验不一致）。
 *
 * 实测（`/api/fengshui/yang` 单字段变异，基线 200/249ms）：
 * ```
 * 200  latitude: 999 ｜ longitude: '120'（字符串）      ← 阴宅同一个洞已修（B3713），阳宅没修
 * 200  buildYear: 1200 / 99999                          ← 玄空"运"由建年推，坏年份直接算出一个运
 * 200  floor: -2 / 9999                                 ← 楼层五行取尾数，同样静默给结论
 * 200  ownerBirthYear: '1990'（字符串） / 3000           ← 命卦的根（B4076 那一类）
 * 200  gender: 'x'                                      ← 命卦另一根，x 会按非 male 分支算
 * ```
 * 判据：**给了就必需合法**（缺省仍由引擎按"未提供"处理，不在此拦）。
 */
export function validateYangNumericFields(input: unknown, nowYear = new Date().getFullYear()): string | null {
  const o = (input ?? {}) as Record<string, unknown>;
  const num = (k: string): number | undefined | null => {
    const v = o[k];
    if (v === undefined || v === null) return undefined;
    return typeof v === 'number' && Number.isFinite(v) ? v : null;   // null = 类型错
  };
  const floor = num('floor');
  if (floor === null) return `floor 必须是数值`;
  if (floor !== undefined && (!Number.isInteger(floor) || floor < -5 || floor > 200)) {
    return `floor 超出范围：收到 ${floor}，应为 −5–200 的整数（地下层用负数）`;
  }
  const build = num('buildYear');
  if (build === null) return `buildYear 必须是数值年份（不要传字符串）`;
  if (build !== undefined && (!Number.isInteger(build) || build < 1800 || build > nowYear + 5)) {
    return `buildYear 超出范围：收到 ${build}，应为 1800–${nowYear + 5}`;
  }
  const owner = num('ownerBirthYear');
  if (owner === null) return `ownerBirthYear 必须是数值年份（不要传字符串）`;
  if (owner !== undefined && (!Number.isInteger(owner) || owner < 1900 || owner > nowYear)) {
    return `ownerBirthYear 超出范围：收到 ${owner}，应为 1900–${nowYear}`;
  }
  // B4395b：`moveInYear` 决定**玄空「运」**（入住年 → 三元九运），坏年份同样会静默算出一个运
  const moveIn = num('moveInYear');
  if (moveIn === null) return `moveInYear 必须是数值年份（不要传字符串）`;
  if (moveIn !== undefined && (!Number.isInteger(moveIn) || moveIn < 1900 || moveIn > nowYear + 5)) {
    return `moveInYear 超出范围：收到 ${moveIn}，应为 1900–${nowYear + 5}`;
  }
  // 总层数（影响楼层五行/高低层判据）
  for (const k of ['floors', 'floorCount']) {
    const v = num(k);
    if (v === null) return `${k} 必须是数值`;
    if (v !== undefined && (!Number.isInteger(v) || v < 1 || v > 200)) {
      return `${k} 超出范围：收到 ${v}，应为 1–200 的整数`;
    }
  }
  const bm = num('ownerBirthMonth');
  if (bm === null) return `ownerBirthMonth 必须是数值`;
  if (bm !== undefined && (!Number.isInteger(bm) || bm < 1 || bm > 12)) return `ownerBirthMonth 超出范围：收到 ${bm}`;
  const bd = num('ownerBirthDay');
  if (bd === null) return `ownerBirthDay 必须是数值`;
  if (bd !== undefined && (!Number.isInteger(bd) || bd < 1 || bd > 31)) return `ownerBirthDay 超出范围：收到 ${bd}`;
  const bh = num('ownerBirthHour');
  if (bh === null) return `ownerBirthHour 必须是数值`;
  if (bh !== undefined && (!Number.isInteger(bh) || bh < 0 || bh > 23)) return `ownerBirthHour 超出范围：收到 ${bh}（0–23）`;
  const g = o.gender;
  if (g !== undefined && g !== null && g !== '') {
    const ok = g === 'male' || g === 'female' || g === '男' || g === '女';
    if (!ok) return `gender 只能是 male/female（或 男/女），收到：${String(g).slice(0, 16)}`;
  }
  return null;
}

/**
 * B4396 —— **罗盘度数 / 地形网格参数**：`degree:-90|999`、`bbox:['110.1',…]`、`resolution:0|-5|99999`
 * 以前全部 **200**（阴宅/阳宅早已校验同类字段，这两条链漏了）。
 *
 * 后果不是崩溃而是**静默给结论**：罗盘 −90° 会按"某个方位"出整套 33 层盘面；
 * `resolution:0` 让 `degPerCell` 变 0 ⇒ 网格宽高被 clamp 到 200，等于用户"分辨率"设置完全没生效。
 */
export function validateLuopanDegree(input: unknown): string | null {
  const d = ((input ?? {}) as Record<string, unknown>).degree;
  if (d === undefined || d === null) return '缺少罗盘度数(degree)';
  if (typeof d !== 'number' || !Number.isFinite(d)) return '罗盘度数(degree) 必须是数值';
  if (d < 0 || d > 360) return `degree 超出范围：收到 ${d}，应在 0–360 之间`;
  return null;
}

/**
 * 地形预览参数：`bbox` 4 个有限数值且顺序正确；`resolution`（米）1–1000。
 * 缺省仍允许（沿用引擎默认 30m），给了就必须合法。
 */
export function validateTerrainParams(input: unknown): string | null {
  const o = (input ?? {}) as Record<string, unknown>;
  const bbox = o.bbox;
  if (!Array.isArray(bbox) || bbox.length !== 4) {
    return '缺少 bbox [minLng, minLat, maxLng, maxLat]';
  }
  const nums = bbox.map((v) => (typeof v === 'number' ? v : NaN));
  if (nums.some((v) => !Number.isFinite(v))) {
    return `bbox 含非数值项：${JSON.stringify(bbox).slice(0, 60)}（不接受字符串数字）`;
  }
  const [minLng, minLat, maxLng, maxLat] = nums;
  if (!(minLng < maxLng)) return `bbox 经度顺序反了：minLng=${minLng} 必须小于 maxLng=${maxLng}`;
  if (!(minLat < maxLat)) return `bbox 纬度顺序反了：minLat=${minLat} 必须小于 maxLat=${maxLat}`;
  if (minLng < -180 || maxLng > 180 || minLat < -90 || maxLat > 90) {
    return `bbox 超出经纬度范围：${JSON.stringify(nums)}`;
  }
  const r = o.resolution;
  if (r !== undefined && r !== null) {
    if (typeof r !== 'number' || !Number.isFinite(r)) return `resolution 必须是数值（米），收到 ${typeof r}`;
    if (r < 1 || r > 1000) return `resolution 超出范围：收到 ${r}，应在 1–1000 米之间`;
  }
  return null;
}

/**
 * B4396b —— **气流模拟（qi-flow）入参**：实测 3 个真 500 + 4 处静默照算。
 *
 * ```
 * 500  dimensions.width = -800        ← 网格宽为负 ⇒ 引擎内部算崩
 * 500  doors: [{x:'a'}]               ← 元素字段类型错
 * 500  stairsPositions: 5             ← 非数组
 * 200  width: '800'（字符串）/ 0 / 1000000  ← 0 会让网格退化，100 万像素算 839ms 仍 200
 * 200  walls: 'x' / waterFeatures: 'x' / config: 'x' / facing: 'abc'
 * ```
 * 判据：给了就必须合法；**缺省仍走引擎默认**（不替用户填值）。
 */
export function validateQiFlowInput(input: unknown): string | null {
  const o = (input ?? {}) as Record<string, unknown>;
  const fp = o.floorPlan as Record<string, unknown> | undefined;
  if (!fp || typeof fp !== 'object') return '缺少户型数据(floorPlan)';
  const dim = fp.dimensions as Record<string, unknown> | undefined;
  if (!dim || typeof dim !== 'object') return '缺少户型尺寸(floorPlan.dimensions)';
  for (const k of ['width', 'height'] as const) {
    const v = dim[k];
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      return `floorPlan.dimensions.${k} 必须是数值（像素），收到 ${typeof v}`;
    }
    if (v < 1 || v > 20000) return `floorPlan.dimensions.${k} 超出范围：收到 ${v}，应在 1–20000 之间`;
  }
  for (const k of ['walls', 'doors', 'windows', 'furniture', 'rooms'] as const) {
    const v = fp[k];
    if (v !== undefined && v !== null && !Array.isArray(v)) {
      return `floorPlan.${k} 必须是数组（收到 ${typeof v}）`;
    }
  }
  for (const k of ['doors', 'windows'] as const) {
    const arr = fp[k];
    if (!Array.isArray(arr)) continue;
    for (let i = 0; i < arr.length; i += 1) {
      const it = arr[i] as Record<string, unknown> | null;
      if (!it || typeof it !== 'object') return `floorPlan.${k}[${i}] 必须是对象`;
      for (const f of ['x', 'y', 'width', 'height'] as const) {
        const v = it[f];
        if (v !== undefined && (typeof v !== 'number' || !Number.isFinite(v))) {
          return `floorPlan.${k}[${i}].${f} 必须是数值，收到 ${typeof v}`;
        }
      }
    }
  }
  for (const k of ['waterFeatures', 'stairsPositions'] as const) {
    const v = o[k];
    if (v !== undefined && v !== null && !Array.isArray(v)) return `${k} 必须是数组（收到 ${typeof v}）`;
  }
  const cfg = o.config;
  if (cfg !== undefined && cfg !== null && (typeof cfg !== 'object' || Array.isArray(cfg))) {
    return 'config 必须是对象';
  }
  for (const k of ['sitting', 'facing'] as const) {
    const v = o[k];
    if (v === undefined || v === null || v === '') continue;   // 缺省由引擎给默认
    if (!normalizeMountain(v)) return `${k} 不是有效山/卦名：${String(v).slice(0, 16)}`;
  }
  return null;
}

/**
 * B4397 —— **户型 AI 识别的图片入参**：垃圾 base64 以前直接 500。
 *
 * 实测：`{image: 'x'.repeat(120)}` ⇒ `500 户型 AI 识别失败：服务暂时异常`（traceId 有，用户只看到"服务异常"）。
 * 这不是"模型不可用"，而是**我们没先确认它是不是图片**：`Buffer.from(str,'base64')` 对任意字符串都不抛错。
 *
 * 判据（只看"能不能当图片处理"，不评判内容）：
 *   · 允许 `data:image/(png|jpeg|jpg|webp);base64,` 前缀，也允许裸 base64；
 *   · 必须是合法 base64（字符集 + 可解码）；
 *   · 解码后 ≥ 200 字节且**首字节是 PNG/JPEG/WEBP 魔数**（否则 400，让客户端别把截图发错字段）。
 * 内容"不是户型图"仍由引擎抛 `UnrecognizableImageError` → 422（那条语义不动）。
 */
export function validateFloorplanImage(input: unknown): string | null {
  const raw = ((input ?? {}) as Record<string, unknown>).image;
  if (typeof raw !== 'string' || raw.length === 0) return '缺少图片数据(image base64)';
  // 长度按**原始串**判（与旧契约一致：`image.length >= 100`，data URL 前缀也算），
  // 之后才剥前缀做真正的 base64/魔数检查 —— 否则 1×1 的合法 PNG（base64 仅 ~92 字符）会被判成"不是图片"
  if (raw.trim().length < 100) return '缺少图片数据(image base64)：长度不足 100';
  const b64 = raw.replace(/^data:image\/(?:png|jpe?g|webp);base64,/i, '').trim();
  if (!/^[A-Za-z0-9+/=\s]+$/.test(b64)) return 'image 不是合法的 base64（含非法字符）';
  let buf: Buffer;
  try { buf = Buffer.from(b64, 'base64'); } catch { return 'image base64 解码失败'; }
  // 60 字节：最小合法 PNG 约 67 字节（1×1）。**不要**用"200 字节"这种拍的阈值 —— 会把合法小图判成"不是图片"
  if (buf.length < 60) return `image 解码后仅 ${buf.length} 字节，太小（不是有效图片）`;
  const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isWebp = buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP';
  if (!isPng && !isJpg && !isWebp) {
    return 'image 解码后不是 PNG/JPEG/WEBP 图片（首字节不匹配）—— 请确认发的是图片 base64 而不是纯文本';
  }
  return null;
}

/**
 * 高德周边检索代理：`lat/lng` 只做了 `Number.isFinite`，没判**范围**（`lat:999` 会照发给上游）。
 * radius 是米，限制 1–50000（高德上限 50km）。
 */
export function validateAmapProxyParams(input: unknown): string | null {
  const o = (input ?? {}) as Record<string, unknown>;
  const lat = Number(o.lat);
  const lng = Number(o.lng);
  const radius = Number(o.radius);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(radius)) {
    return '缺少合法 lat/lng/radius';
  }
  if (lat < -90 || lat > 90) return `lat 超出 −90–90：${lat}`;
  if (lng < -180 || lng > 180) return `lng 超出 −180–180：${lng}`;
  if (radius < 1 || radius > 50000) return `radius 超出 1–50000 米：${radius}`;
  return null;
}
