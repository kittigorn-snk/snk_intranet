import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const items = [
  {
    id: "faq_wifi_01",
    question: "How do I request WiFi Hotspot access?",
    answer:
      'Go to "WiFi Hotspot Request", complete the form, and submit. An admin will review your request.',
    category: "wifi",
    keywords: "wifi,hotspot,internet",
    sortOrder: 10,
  },
  {
    id: "faq_cctv_01",
    question: "How do I request CCTV access?",
    answer:
      'Go to "CCTV Access Request", accept the security policy, specify camera zone and time range, then submit for admin approval.',
    category: "cctv",
    keywords: "cctv,camera,playback",
    sortOrder: 20,
  },
  {
    id: "faq_doc_01",
    question: "How do I download documents?",
    answer:
      'Open "Document Center", choose a PDF, and download it. If you cannot find a file, ask an admin via chat.',
    category: "documents",
    keywords: "document,pdf,download",
    sortOrder: 30,
  },
  {
    id: "faq_feedback_01",
    question: "How do I send feedback or report an issue?",
    answer:
      'Use the Feedback page, or ask in the chatbot. If the bot cannot answer, your message is forwarded to an admin.',
    category: "general",
    keywords: "feedback,suggestion,issue",
    sortOrder: 40,
  },
  {
    id: "faq_admin_01",
    question: "How do I talk to an admin directly?",
    answer:
      'In chat, type "talk to admin" or "admin". Your message will be sent to an administrator.',
    category: "general",
    keywords: "admin,operator,human",
    sortOrder: 50,
  },
];

async function main() {
  await prisma.$executeRawUnsafe("SET NAMES utf8mb4");
  await prisma.$executeRawUnsafe("DROP TABLE IF EXISTS `FaqItem`");
  await prisma.$executeRawUnsafe(`
    CREATE TABLE \`FaqItem\` (
      \`id\` VARCHAR(191) NOT NULL,
      \`question\` VARCHAR(300) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
      \`answer\` TEXT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
      \`category\` VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'general',
      \`keywords\` VARCHAR(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL,
      \`sortOrder\` INTEGER NOT NULL DEFAULT 0,
      \`isPublished\` BOOLEAN NOT NULL DEFAULT true,
      \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      \`updatedAt\` DATETIME(3) NOT NULL,
      PRIMARY KEY (\`id\`)
    ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);

  const now = new Date();
  for (const item of items) {
    await prisma.faqItem.create({
      data: { ...item, isPublished: true, createdAt: now, updatedAt: now },
    });
  }

  // Add Thai content via parameterized updates after ASCII seed works.
  const thai = [
    {
      id: "faq_wifi_01",
      question: "ขอใช้ WiFi Hotspot ได้อย่างไร?",
      answer:
        'ไปที่เมนู "ขอใช้ WiFi Hotspot" กรอกแบบฟอร์มให้ครบ แล้วส่งคำร้อง ระบบจะแจ้งผู้ดูแลเพื่อพิจารณาอนุมัติ',
      keywords: "wifi,hotspot,ไวไฟ,อินเทอร์เน็ต,ขอใช้ wifi",
    },
    {
      id: "faq_cctv_01",
      question: "ขอเข้าดูกล้อง CCTV ได้อย่างไร?",
      answer:
        'ไปที่เมนู "ขอเข้าดูกล้อง CCTV" อ่านระเบียบความปลอดภัย ยอมรับเงื่อนไข กรอกช่วงเวลาและจุดกล้องให้ชัดเจน แล้วส่งคำร้องรอผู้ดูแลอนุมัติ',
      keywords: "cctv,กล้อง,ดูกล้อง,วงจรปิด,playback",
    },
    {
      id: "faq_doc_01",
      question: "ดาวน์โหลดเอกสารได้อย่างไร?",
      answer:
        'ไปที่เมนู "ศูนย์เอกสาร" เลือกไฟล์ PDF ที่ต้องการ แล้วกดดาวน์โหลด หากไม่พบเอกสารที่ต้องการ ให้สอบถามผู้ดูแลผ่านแชท',
      keywords: "เอกสาร,document,pdf,ดาวน์โหลด",
    },
    {
      id: "faq_feedback_01",
      question: "ต้องการเสนอแนะหรือแจ้งปัญหาการใช้งานทำอย่างไร?",
      answer:
        'สามารถส่งผ่านเมนู "ความคิดเห็น" หรือพิมพ์ถามในแชทบอท หากบอทตอบไม่ได้ ระบบจะส่งต่อให้ผู้ดูแลตอบกลับ',
      keywords: "ความคิดเห็น,feedback,เสนอแนะ,ปัญหา",
    },
    {
      id: "faq_admin_01",
      question: "ต้องการคุยกับผู้ดูแลโดยตรงทำอย่างไร?",
      answer:
        'พิมพ์ในแชทว่า "คุยกับผู้ดูแล" หรือ "admin" ระบบจะส่งข้อความของคุณไปยังผู้ดูแลเพื่อตอบกลับ',
      keywords: "แอดมิน,ผู้ดูแล,admin,คุยกับ",
    },
  ];

  for (const item of thai) {
    await prisma.faqItem.update({
      where: { id: item.id },
      data: {
        question: item.question,
        answer: item.answer,
        keywords: item.keywords,
      },
    });
  }

  const rows = await prisma.faqItem.findMany({ orderBy: { sortOrder: "asc" } });
  for (const row of rows) {
    console.log(row.id, row.question.length, row.question);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
