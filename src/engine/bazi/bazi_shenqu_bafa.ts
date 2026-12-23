/**
 * B2289：渊海子平《神趣八法》语证实装（docs/gj/txt/yuanhai_ziping.txt @25612+）
 * 八法：类象/属象/从象/化象/照象/返象/鬼象/伏象——本批实装七法，返象诚实不装
 *（返象判据「月令用神引至时上绝地」依赖全盘用神判定，无独立可判形式）。
 * 诚实注记：从象与既有从格（bazi_patterns 从格 6 种）、化象与化气格体系重叠，
 * 八法为渊海子平独立口径，命中时按八法名目另行输出注记。
 * 语证引语逐字（OCR 剋=克/綬=绶，本段无碍判据）。
 */

export interface ShenQuNote {
  fa: string;
  verdict: string;
  quote: string;
}

interface Pillar {
  gan: string;
  zhi: string;
}

const Q_LEI = '类象者乃天地一类也';
const Q_SHU = '属象者乃天干甲乙木地支寅卯未全者是也';
const Q_CONG = '从象者如甲乙日主无根地支全金谓之从金四柱纯土谓之从土四柱纯水谓之从水四柱纯木谓之从木只有秀气者吉无秀气者不吉或有甲己字或有根者不吉其从火者大旺运吉死绝地凶';
const Q_HUA = '化象者乃甲乙日生人在辰戌丑未月天干有一己字合甲字谓之甲己化土喜行火运如逢甲乙木生旺运化不成反为不吉己字中露出二甲字谓之争合有一个乙字露出谓之妒合为破格不成';
const Q_ZHAO = '照象者如丙日巳午未年月日遇时上一位卯木谓之木火相照甚吉如壬癸日申子辰全属象者遇时上一位金谓之金水相照大吉年干有照者亦吉也';
const Q_GUI = '鬼象者乃秋月生甲乙日地支四位纯金谓之鬼象只要鬼生旺运皆吉怕见至死绝之乡而又身旺则不吉';
const Q_FU = '伏象者乃寅午戌三合全又值午月生逢壬日而天干无丁字透露壬水又无根乃取午中有丁火合壬水而伏之所谓伏象运至木火之乡皆吉只愁水旺之乡则不利也';

const MU_ZHI = ['寅', '卯', '辰'];
const CONG_SETS: Array<{ name: string; zhi: string[]; yun: string }> = [
  { name: '从金', zhi: ['申', '酉', '戌'], yun: '鬼生旺运皆吉' },
  { name: '从土', zhi: ['辰', '戌', '丑', '未'], yun: '只有秀气者吉' },
  { name: '从水', zhi: ['亥', '子'], yun: '只有秀气者吉' },
  { name: '从木', zhi: ['寅', '卯'], yun: '只有秀气者吉' },
  { name: '从火', zhi: ['巳', '午'], yun: '大旺运吉死绝地凶' },
];
const JUE: Record<string, string> = {
  甲: '申', 乙: '酉', 丙: '亥', 戊: '亥', 丁: '子', 己: '子', 庚: '寅', 辛: '卯', 壬: '巳', 癸: '午',
};

export function assessShenQuBaFa(pillars: Pillar[]): ShenQuNote[] {
  const out: ShenQuNote[] = [];
  if (!pillars || pillars.length < 4) return out;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const dayGan = pillars[2].gan;
  const all = (set: string[]) => zhis.every((z) => set.includes(z));
  const hasAll = (set: string[]) => set.every((z) => zhis.includes(z));

  // ① 类象：甲乙日干，地支寅卯辰全（夺东方一片秀气）
  if ((dayGan === '甲' || dayGan === '乙') && hasAll(MU_ZHI)) {
    out.push({
      fa: '类象',
      verdict: `甲乙日主支全寅卯辰——夺东方一片秀气；最怕引至时上死绝之乡破了秀气（时支${JUE[dayGan]}为日主绝位须防）`,
      quote: Q_LEI,
    });
  }
  // ② 属象：天干甲乙，地支寅卯未全
  if ((dayGan === '甲' || dayGan === '乙') && hasAll(['寅', '卯', '未'])) {
    out.push({
      fa: '属象',
      verdict: '天干甲乙木、地支寅卯未全——乃天地一类之属象',
      quote: Q_SHU,
    });
  }
  // ③ 从象：甲乙无根（支无亥子寅卯辰水木根），支纯一行；干见己（甲己合）或有根不吉
  if (dayGan === '甲' || dayGan === '乙') {
    const rooted = zhis.some((z) => ['亥', '子', '寅', '卯', '辰'].includes(z));
    if (!rooted) {
      for (const c of CONG_SETS) {
        if (all(c.zhi)) {
          const jiHe = gans.includes('己') ? '；天干见己字（甲己合）或有根者不吉' : '';
          out.push({
            fa: `从象（${c.name}）`,
            verdict: `甲乙日主无根、四柱纯${c.name.slice(1)}——${c.yun}${jiHe}`,
            quote: Q_CONG,
          });
          break;
        }
      }
    }
  }
  // ④ 化象：甲（乙）日辰戌丑未月，天干有己合之→甲己化土；争合/妒合破格
  if (['辰', '戌', '丑', '未'].includes(pillars[1].zhi) && gans.includes('己')) {
    if (gans.includes('甲')) {
      const jiaCount = gans.filter((g) => g === '甲').length;
      const po = jiaCount >= 2 ? '——己字中露出二甲字谓之争合，破格不成' : gans.includes('乙') ? '——有乙字露出谓之妒合，破格不成' : '——喜行火运；逢甲乙木生旺运化不成反为不吉';
      out.push({ fa: '化象（甲己化土）', verdict: `辰戌丑未月天干有己字合甲字谓之甲己化土${po}`, quote: Q_HUA });
    } else if (dayGan === '乙' && gans.filter((g) => g === '己').length >= 1) {
      out.push({ fa: '化象（乙己妒合）', verdict: '乙日辰戌丑未月见己——乙字露出妒合之嫌，破格不成', quote: Q_HUA });
    }
  }
  // ⑤ 照象：丙日支全巳午未+时上卯木（木火相照）；壬癸日支全申子辰+时上金（金水相照）
  const ymd = zhis.slice(0, 3);
  if (dayGan === '丙' && ymd.every((z) => ['巳', '午', '未'].includes(z)) && pillars[3].zhi === '卯') {
    out.push({ fa: '照象（木火相照）', verdict: '丙日巳午未全、时上一位卯木——木火相照甚吉', quote: Q_ZHAO });
  }
  if ((dayGan === '壬' || dayGan === '癸') && ymd.every((z) => ['申', '子', '辰'].includes(z)) && ['申', '酉'].includes(pillars[3].zhi)) {
    out.push({ fa: '照象（金水相照）', verdict: '壬癸日申子辰全、时上一位金——金水相照大吉', quote: Q_ZHAO });
  }
  // ⑦ 鬼象：秋月（申酉戌月）甲乙日，地支四位纯金
  if ((dayGan === '甲' || dayGan === '乙') && ['申', '酉', '戌'].includes(pillars[1].zhi) && all(['申', '酉', '戌'])) {
    out.push({ fa: '鬼象', verdict: '秋月甲乙日地支四位纯金——鬼生旺运皆吉；怕至死绝之乡而又身旺则不吉', quote: Q_GUI });
  }
  // ⑧ 伏象：寅午戌全+午月+壬日+干无丁+壬无根（亥子）
  if (dayGan === '壬' && pillars[1].zhi === '午' && hasAll(['寅', '午', '戌']) && !gans.includes('丁') && !zhis.some((z) => ['亥', '子'].includes(z))) {
    out.push({ fa: '伏象', verdict: '寅午戌三合全、午月壬日、干无丁、壬水无根——取午中丁火合壬而伏；运至木火之乡皆吉，愁水旺之乡', quote: Q_FU });
  }
  return out;
}
