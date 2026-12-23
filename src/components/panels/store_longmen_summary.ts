/**
 * B5091 —— 门店「龙门八大局」卡片的**文案单一真源**（B4430 口径：写在 JSX 里的判据无法被真实驱动地测）
 *
 * 两块「空值直接拼进句子」：
 * ① **水口从来不显示** —— 而它是龙门八局判「匹配/得分」的决定性输入。
 *    B5087 起「朝向不是二十四山之一」时 `waterMouth` 是**空串**（此前是编出来的 `'未'`），
 *    空串直接拼进句子就会渲染成「水口 」。
 * ② `wealthDirection` 在未匹配时是空串 ⇒ 旧写法句尾悬空成「催财方」。
 *
 * B3907 口径：**缺数据的文案不许悬空，也不许拼出 `undefined`/`null`/空**。
 */

/** 水口行：`水口 申` / `水口 未判定（朝向不是二十四山之一）` */
export function waterMouthLabel(waterMouth: string | null | undefined): string {
  const wm = String(waterMouth ?? '').trim();
  return wm ? `水口 ${wm}` : '水口 未判定（朝向不是二十四山之一）';
}

/** 催财方行：`坐向匹配✓ · 催财方艮` / `未匹配 · 催财方未判定` */
export function longmenMatchLabel(isMatched: boolean, wealthDirection: string | null | undefined): string {
  const wd = String(wealthDirection ?? '').trim();
  const matched = isMatched ? '坐向匹配✓' : '未匹配';
  return `${matched} · 催财方${wd || '未判定'}`;
}
