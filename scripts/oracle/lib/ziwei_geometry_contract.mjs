/**
 * B5555 —— 紫微几何恒等式的纯校验层（脚本与反证测试共用）
 *
 * 输入：每盘 5 个宫位索引 `{ xiang, liang, wu, hong, tian }`（-1 表示缺星）。
 * 输出：delta 集合 + violations，便于脚本 gate、测试喂坏数据。
 */
export function checkInvariants(samples) {
  const liangDeltas = new Set();
  const wuDeltas = new Set();
  const violations = [];
  samples.forEach((s, i) => {
    const { xiang, liang, wu, hong, tian } = s ?? {};
    if ([xiang, liang, wu].some((x) => !Number.isInteger(x) || x < 0)) {
      violations.push({ chart: i, rule: 'star_missing', xiang, liang, wu });
      return;
    }
    const dL = (liang - xiang + 12) % 12;
    const dW = (wu - xiang + 12) % 12;
    liangDeltas.add(dL);
    wuDeltas.add(dW);
    if (dL !== 1) violations.push({ chart: i, rule: 'liang_next_to_xiang', delta: dL });
    if (dW % 2 !== 0) violations.push({ chart: i, rule: 'wu_even_from_xiang', delta: dW });
    if (!Number.isInteger(hong) || !Number.isInteger(tian) || hong < 0 || tian < 0) {
      violations.push({ chart: i, rule: 'hongluan_missing' });
    } else if ((tian - hong + 12) % 12 !== 6) {
      violations.push({ chart: i, rule: 'hongluan_opposite', delta: (tian - hong + 12) % 12 });
    }
  });
  return { liangDeltas: [...liangDeltas].sort((a, b) => a - b), wuDeltas: [...wuDeltas].sort((a, b) => a - b), violations };
}

/**
 * B5610 —— **紫微系 / 天府系的经典相对位置**（外部依据：紫微斗数安星法，不依赖本仓期望盘）
 *
 *  天府 = (4 - 紫微) mod 12           （紫微·天府以寅申为轴对称）
 *  天机 = 紫微 + 11 ；太阳 = 紫微 + 9 ；武曲 = 紫微 + 8 ；天同 = 紫微 + 7 ；廉贞 = 紫微 + 4
 *  太阴 = 天府 + 1 ；贪狼 = +2 ；巨门 = +3 ；天相 = +4 ；天梁 = +5 ；**七杀 = +6（对宫）** ；破军 = +10
 *
 * 为什么值得单独判：这两张偏移表是"一错全错"的映射（B3859 同族），
 * 而且天府与紫微的关系是**跨表**的（一处改错，单盘看似合理、批量必错）。
 * 输入 samples 每项：`{ ziwei, tianfu, tianji, taiyang, wuqu, tiantong, lianzhen, taiyin,
 *   tanlang, jumen, tianxiang, tianliang, qisha, pojun }`（宫位索引 0..11 = 子..亥；-1 缺星）。
 */
const MOD12 = (n) => ((n % 12) + 12) % 12;

export function checkStarSystems(samples) {
  const violations = [];
  samples.forEach((s, i) => {
    const need = ['ziwei', 'tianfu', 'qisha', 'pojun', 'lianzhen'];
    if (!s || need.some((k) => !Number.isInteger(s[k]) || s[k] < 0)) {
      violations.push({ chart: i, rule: 'star_missing' });
      return;
    }
    const expect = (name, got, want) => {
      if (got !== want) violations.push({ chart: i, rule: name, delta: MOD12(got - want), got, want });
    };
    expect('tianfu_axis', s.tianfu, MOD12(4 - s.ziwei));
    expect('qisha_opposite_tianfu', s.qisha, MOD12(s.tianfu + 6));
    expect('pojun_after_tianfu', s.pojun, MOD12(s.tianfu + 10));
    expect('lianzhen_from_ziwei', s.lianzhen, MOD12(s.ziwei + 4));
    // 其余星（有就给，缺则跳过——避免要求全星表）
    const pairs = [
      ['tianji', MOD12(s.ziwei + 11)], ['taiyang', MOD12(s.ziwei + 9)],
      ['wuqu', MOD12(s.ziwei + 8)], ['tiantong', MOD12(s.ziwei + 7)],
      ['taiyin', MOD12(s.tianfu + 1)], ['tanlang', MOD12(s.tianfu + 2)],
      ['jumen', MOD12(s.tianfu + 3)], ['tianxiang', MOD12(s.tianfu + 4)],
      ['tianliang', MOD12(s.tianfu + 5)],
    ];
    for (const [k, want] of pairs) {
      if (Number.isInteger(s[k]) && s[k] >= 0) expect(`${k}_relative`, s[k], want);
    }
  });
  return { violations };
}
