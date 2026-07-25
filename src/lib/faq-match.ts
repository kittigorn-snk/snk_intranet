export type FaqMatchCandidate = {
  id: string;
  question: string;
  answer: string;
  keywords: string | null;
  category: string;
};

export type FaqMatchResult = {
  item: FaqMatchCandidate;
  score: number;
};

const ADMIN_INTENT =
  /(คุยกับ\s*(ผู้ดูแล|แอดมิน)|ขอคุย|ติดต่อ\s*(แอดมิน|ผู้ดูแล)|talk\s*to\s*admin|human|operator|admin\b)/i;

export function wantsAdmin(text: string) {
  return ADMIN_INTENT.test(text.trim());
}

function normalize(text: string) {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokens(text: string) {
  return normalize(text)
    .split(" ")
    .filter((t) => t.length >= 2);
}

export function matchFaq(
  query: string,
  items: FaqMatchCandidate[],
  minScore = 2.5,
): FaqMatchResult | null {
  const q = normalize(query);
  const qTokens = tokens(query);
  if (!q || qTokens.length === 0 || items.length === 0) return null;

  let best: FaqMatchResult | null = null;

  for (const item of items) {
    const question = normalize(item.question);
    const keywords = normalize(item.keywords || "");
    const haystack = `${question} ${keywords} ${normalize(item.category)}`;
    let score = 0;

    if (question && (q.includes(question) || question.includes(q))) {
      score += 6;
    }

    for (const token of qTokens) {
      if (question.includes(token)) score += 2;
      else if (keywords.includes(token)) score += 1.5;
      else if (haystack.includes(token)) score += 0.5;
    }

    const keywordParts = (item.keywords || "")
      .split(/[,|]/)
      .map((k) => normalize(k))
      .filter(Boolean);
    for (const kw of keywordParts) {
      if (kw.length >= 2 && q.includes(kw)) score += 2.5;
    }

    if (!best || score > best.score) {
      best = { item, score };
    }
  }

  if (!best || best.score < minScore) return null;
  return best;
}

export function botReplyFromFaq(match: FaqMatchResult) {
  return [
    `พบคำตอบจากคำถามที่พบบ่อย:`,
    ``,
    `Q: ${match.item.question}`,
    `A: ${match.item.answer}`,
    ``,
    `ดูเพิ่มเติมได้ที่หน้า คำถามที่พบบ่อย (/faq)`,
    `หากยังไม่ตรงประเด็น พิมพ์ "คุยกับผู้ดูแล" เพื่อส่งต่อให้แอดมิน`,
  ].join("\n");
}

export function botEscalateReply() {
  return "รับเรื่องแล้วครับ/ค่ะ กำลังส่งต่อให้ผู้ดูแลตอบกลับ กรุณารอสักครู่ หรือถามคำถามอื่นต่อได้";
}

export function botNoMatchReply() {
  return [
    "ยังไม่พบคำตอบที่ตรงจากคำถามที่พบบ่อย",
    "กำลังส่งต่อให้ผู้ดูแลช่วยตอบ",
    'หรือดูรายการทั้งหมดได้ที่หน้า /faq',
  ].join("\n");
}
