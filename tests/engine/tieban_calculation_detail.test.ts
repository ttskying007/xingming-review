import { describe, it } from 'vitest';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import { solarToLunar } from '../../src/engine/date_selection_engine';
import {
  calculateTieban,
  type TiebanBirthData,
  type KnownKinship,
  getTaixuanNumber,
} from '../../src/engine/tieban/tieban_engine';

const BEIJING_LNG = 116.4;
const BEIJING_LAT = 39.9;
const TZ = 'Asia/Shanghai';

interface CaseDef {
  id: number;
  date: string;
  gender: 'male' | 'female';
  father: string;
  mother: string;
  spouse?: string;
  siblings?: { relation: string; zodiac: string }[];
  children?: { relation: string; zodiac: string }[];
  events?: { year: number; event: string }[];
}

const CASES: CaseDef[] = [
  {
    id: 1, date: '1991-07-19 14:00:00', gender: 'female',
    father: '猴', mother: '马', spouse: '蛇',
    siblings: [{ relation: '弟', zodiac: '虎' }],
    children: [{ relation: '子', zodiac: '龙' }],
    events: [{ year: 2024, event: '婚生子' }],
  },
  {
    id: 2, date: '1984-12-10 10:00:00', gender: 'male',
    father: '鸡', mother: '马', spouse: '狗',
    siblings: [
      { relation: '姐', zodiac: '马' },
      { relation: '哥', zodiac: '猪' },
      { relation: '弟', zodiac: '蛇' },
    ],
    events: [{ year: 2024, event: '婚' }],
  },
  {
    id: 3, date: '1975-05-24 18:00:00', gender: 'female',
    father: '鸡', mother: '虎', spouse: '虎',
    children: [{ relation: '女', zodiac: '蛇' }],
  },
  {
    id: 4, date: '1999-10-17 02:00:00', gender: 'male',
    father: '兔', mother: '狗',
    events: [{ year: 2026, event: '分手' }],
  },
  {
    id: 5, date: '1982-11-18 02:00:00', gender: 'female',
    father: '鸡', mother: '虎',
    siblings: [{ relation: '弟', zodiac: '羊' }],
  },
];

describe('铁板神数完整计算过程输出', () => {
  it('输出5命例的太玄数→卦象→条文ID→推断结果', () => {
    const lines: string[] = [];
    lines.push('');
    lines.push('═══════════════════════════════════════════════════════');
    lines.push('          铁板神数 5命例 完整计算过程');
    lines.push('═══════════════════════════════════════════════════════');

    for (const cs of CASES) {
      const baziGender = cs.gender === 'female' ? '女' : '男';
      const bazi = calculateBazi(cs.date, BEIJING_LNG, BEIJING_LAT, TZ, baziGender, false);
      const d = new Date(cs.date.replace(' ', 'T'));
      const lunar = solarToLunar(d);

      const knownKinship: KnownKinship = {
        fatherZodiac: cs.father,
        motherZodiac: cs.mother,
      };
      if (cs.spouse) knownKinship.spouseZodiac = cs.spouse;

      const birthData: TiebanBirthData = {
        yearGan: bazi.year.gan, yearZhi: bazi.year.zhi,
        monthGan: bazi.month.gan, monthZhi: bazi.month.zhi,
        dayGan: bazi.day.gan, dayZhi: bazi.day.zhi,
        hourGan: bazi.hour.gan, hourZhi: bazi.hour.zhi,
        gender: cs.gender,
        knownKinship,
      };

      const result = calculateTieban(birthData);

      lines.push('');
      lines.push(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
      lines.push(`【命例 ${cs.id}】 ${cs.date} ${cs.gender === 'female' ? '女' : '男'}`);
      lines.push(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);

      // 1. 输入数据
      lines.push('');
      lines.push('■ 1. 输入数据');
      lines.push(`  公历: ${cs.date}`);
      lines.push(`  农历: ${lunar.month}月${lunar.day}日`);
      lines.push(`  四柱: ${bazi.year.ganzhi} ${bazi.month.ganzhi} ${bazi.day.ganzhi} ${bazi.hour.ganzhi}`);
      lines.push(`  年柱: ${bazi.year.gan}(${bazi.year.zhi})  月柱: ${bazi.month.gan}(${bazi.month.zhi})  日柱: ${bazi.day.gan}(${bazi.day.zhi})  时柱: ${bazi.hour.gan}(${bazi.hour.zhi})`);
      lines.push(`  已知六亲: 父=${cs.father} 母=${cs.mother}${cs.spouse ? ` 配偶=${cs.spouse}` : ''}`);
      if (cs.siblings?.length) {
        lines.push(`  兄弟姐妹: ${cs.siblings.map(s => `${s.relation}=${s.zodiac}`).join(', ')}`);
      }
      if (cs.children?.length) {
        lines.push(`  子女: ${cs.children.map(c => `${c.relation}=${c.zodiac}`).join(', ')}`);
      }
      if (cs.events?.length) {
        lines.push(`  关键事件: ${cs.events.map(e => `${e.year}年${e.event}`).join(', ')}`);
      }

      // 2. 太玄数
      lines.push('');
      lines.push('■ 2. 太玄数计算');
      const yg = getTaixuanNumber(bazi.year.gan);
      const yz = getTaixuanNumber(bazi.year.zhi);
      const mg = getTaixuanNumber(bazi.month.gan);
      const mz = getTaixuanNumber(bazi.month.zhi);
      const dg = getTaixuanNumber(bazi.day.gan);
      const dz = getTaixuanNumber(bazi.day.zhi);
      const hg = getTaixuanNumber(bazi.hour.gan);
      const hz = getTaixuanNumber(bazi.hour.zhi);
      lines.push(`  口诀: 甲己子午九，乙庚丑未八，丙辛寅申七，丁壬卯酉六，戊癸辰戌五，巳亥单四数`);
      lines.push(`  年柱太玄: ${bazi.year.gan}=${yg} + ${bazi.year.zhi}=${yz} = ${yg + yz}`);
      lines.push(`  月柱太玄: ${bazi.month.gan}=${mg} + ${bazi.month.zhi}=${mz} = ${mg + mz}`);
      lines.push(`  日柱太玄: ${bazi.day.gan}=${dg} + ${bazi.day.zhi}=${dz} = ${dg + dz}`);
      lines.push(`  时柱太玄: ${bazi.hour.gan}=${hg} + ${bazi.hour.zhi}=${hz} = ${hg + hz}`);
      lines.push(`  太玄总数: ${yg}+${yz}+${mg}+${mz}+${dg}+${dz}+${hg}+${hz} = ${result.taixuanTotal}`);

      // 3. 先天卦
      lines.push('');
      lines.push('■ 3. 先天卦推导');
      lines.push(`  方法: ${result.xiantianMethod === 'alt' ? '备选旧法(年柱上卦+日柱下卦)' : '标准法(月柱上卦+年柱下卦)'}`);
      const monthTx = mg + mz;
      const yearTx = yg + yz;
      const dayTx = dg + dz;
      if (result.xiantianMethod === 'alt') {
        lines.push(`  上卦: (年柱太玄${yearTx}) % 8 = ${yearTx % 8 || 8} → ${['', '乾', '兑', '离', '震', '巽', '坎', '艮', '坤'][yearTx % 8 || 8]}`);
        lines.push(`  下卦: (日柱太玄${dayTx}) % 8 = ${dayTx % 8 || 8} → ${['', '乾', '兑', '离', '震', '巽', '坎', '艮', '坤'][dayTx % 8 || 8]}`);
      } else {
        lines.push(`  上卦: (月柱太玄${monthTx}) % 8 = ${monthTx % 8 || 8} → ${['', '乾', '兑', '离', '震', '巽', '坎', '艮', '坤'][monthTx % 8 || 8]}`);
        lines.push(`  下卦: (年柱太玄${yearTx}) % 8 = ${yearTx % 8 || 8} → ${['', '乾', '兑', '离', '震', '巽', '坎', '艮', '坤'][yearTx % 8 || 8]}`);
      }
      lines.push(`  先天卦: ${result.xiantianGua}`);

      // 4. 考刻法
      lines.push('');
      lines.push('■ 4. 考刻定分');
      lines.push(`  方法: ${result.kaoKe.method}`);
      lines.push(`  刻数(keNumber): ${result.kaoKe.keNumber}`);
      if (result.kaoKe.bakeClauseId) {
        lines.push(`  八刻数表条文ID(bakeClauseId): ${result.kaoKe.bakeClauseId}`);
      }
      lines.push(`  六亲验证: 父=${result.kaoKe.kinshipMatch.father ? '✓' : '✗'} 母=${result.kaoKe.kinshipMatch.mother ? '✓' : '✗'} 配偶=${result.kaoKe.kinshipMatch.spouse ? '✓' : '✗'}`);

      // 5. 后天卦
      lines.push('');
      lines.push('■ 5. 后天卦（变爻）');
      lines.push(`  变爻公式: (太玄总数${result.taixuanTotal} + 刻数${result.kaoKe.keNumber}) % 6 + 1 = ${result.bianYao}`);
      lines.push(`  后天卦: ${result.houtianGua}`);

      // 6. 八卦加则法
      lines.push('');
      lines.push('■ 6. 八卦加则法');
      lines.push(`  基础ID: ${result.baguaJiaze.baseId}`);
      lines.push(`  条文ID列表: [${result.baguaJiaze.clauseIds.join(', ')}]`);

      // 7. 条文匹配结果
      lines.push('');
      lines.push('■ 7. 条文匹配结果');
      lines.push(`  总条文数: ${result.clauses.length}`);
      lines.push(`  评分: ${result.score}`);
      // 按域分组展示
      const domains = ['father', 'mother', 'spouse', 'children', 'sibling', 'destiny', 'annual', 'special'] as const;
      for (const dm of domains) {
        const dmClauses = result.clauses.filter(c => c.domain === dm);
        if (dmClauses.length > 0) {
          lines.push(`  [${dm}] ${dmClauses.length}条:`);
          for (const c of dmClauses.slice(0, 5)) {
            const text = c.clause.length > 60 ? c.clause.substring(0, 60) + '...' : c.clause;
            lines.push(`    #${c.id} (置信${(c.confidence * 100).toFixed(0)}%, 钥匙${c.keyNumber}): ${text}`);
          }
          if (dmClauses.length > 5) lines.push(`    ... 还有${dmClauses.length - 5}条`);
        }
      }

      // 8. 六亲推断结果
      lines.push('');
      lines.push('■ 8. 六亲推断结果');
      const ka = result.kinshipAnalysis;
      if (ka) {
        lines.push(`  父亲推断属相: ${ka.father?.zodiac?.ranked?.slice(0, 3).map(r => `${r.zodiac}(${(r.confidence * 100).toFixed(0)}%)`).join(', ') ?? 'N/A'}`);
        lines.push(`  母亲推断属相: ${ka.mother?.zodiac?.ranked?.slice(0, 3).map(r => `${r.zodiac}(${(r.confidence * 100).toFixed(0)}%)`).join(', ') ?? 'N/A'}`);
        lines.push(`  配偶推断属相: ${ka.spouse?.zodiac?.ranked?.slice(0, 3).map(r => `${r.zodiac}(${(r.confidence * 100).toFixed(0)}%)`).join(', ') ?? 'N/A'}`);
        lines.push(`  子女推断属相: ${ka.children?.zodiac?.ranked?.slice(0, 3).map(r => `${r.zodiac}(${(r.confidence * 100).toFixed(0)}%)`).join(', ') ?? 'N/A'}`);
        lines.push(`  兄弟推断属相: ${ka.sibling?.zodiac?.ranked?.slice(0, 3).map(r => `${r.zodiac}(${(r.confidence * 100).toFixed(0)}%)`).join(', ') ?? 'N/A'}`);
      }

      // 9. 验证对照
      lines.push('');
      lines.push('■ 9. 验证对照');
      lines.push(`  父亲: 期望=${cs.father}  考刻验证=${result.kaoKe.kinshipMatch.father ? '✓' : '✗'}  条文匹配=${result.clauses.some(c => c.domain === 'father' && c.clause.includes(cs.father)) ? '✓' : '✗'}`);
      lines.push(`  母亲: 期望=${cs.mother}  考刻验证=${result.kaoKe.kinshipMatch.mother ? '✓' : '✗'}  条文匹配=${result.clauses.some(c => c.domain === 'mother' && c.clause.includes(cs.mother)) ? '✓' : '✗'}`);
      if (cs.spouse) {
        lines.push(`  配偶: 期望=${cs.spouse}  考刻验证=${result.kaoKe.kinshipMatch.spouse ? '✓' : '✗'}  条文匹配=${result.clauses.some(c => c.domain === 'spouse' && c.clause.includes(cs.spouse)) ? '✓' : '✗'}`);
      }
      for (const s of cs.siblings ?? []) {
        const matched = result.clauses.some(c => c.domain === 'sibling' && c.clause.includes(s.zodiac));
        lines.push(`  兄弟${s.relation}: 期望=${s.zodiac}  条文匹配=${matched ? '✓' : '✗'}`);
      }
      for (const ch of cs.children ?? []) {
        const matched = result.clauses.some(c => c.domain === 'children' && c.clause.includes(ch.zodiac));
        lines.push(`  子女${ch.relation}: 期望=${ch.zodiac}  条文匹配=${matched ? '✓' : '✗'}`);
      }
      for (const ev of cs.events ?? []) {
        const yearMatched = result.clauses.some(c => c.clause.includes(String(ev.year)));
        const eventMatched = result.clauses.some(c => c.clause.includes(ev.event));
        lines.push(`  事件${ev.year}年${ev.event}: 年份匹配=${yearMatched ? '✓' : '✗'}  关键词匹配=${eventMatched ? '✓' : '✗'}`);
      }
    }

    lines.push('');
    lines.push('═══════════════════════════════════════════════════════');
    lines.push('          计算过程输出完毕');
    lines.push('═══════════════════════════════════════════════════════');

    // eslint-disable-next-line no-console
    console.log(lines.join('\n'));
  });
});
