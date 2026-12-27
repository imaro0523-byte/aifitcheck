'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  Bug,
  Check,
  Copy,
  ExternalLink,
  Lightbulb,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react';
import type { Locale } from '@/types/schema';
import { REPORT_ISSUE_BASE_URL } from '@/lib/site-config';

type ReportKind = 'spec-correction' | 'idea-request' | 'scam-report' | 'general';

interface ContactFeedbackFormProps {
  locale: Locale;
}

const COPY_MAP: Partial<
  Record<
    Locale,
    {
      title: string;
      subtitle: string;
      promise: string;
      kindLabel: string;
      kinds: Record<ReportKind, { label: string; prefix: string; placeholder: string }>;
      targetLabel: string;
      targetPlaceholder: string;
      detailLabel: string;
      sourceLabel: string;
      sourcePlaceholder: string;
      submitBtn: string;
      copyBtn: string;
      copiedBtn: string;
    }
  >
> = {
  ko: {
    title: '오류 제보 · 개선 아이디어 보내기',
    subtitle:
      '틀린 스펙/가격, 깨진 링크, 추가했으면 하는 기기·기능 아이디어를 알려주시면 사실 확인 후 운영자 검토를 거쳐 빠르게 반영합니다.',
    promise:
      '검증 & 정직 반영 원칙: 틀린 정보는 확인 즉시 고치고 고마움을 남깁니다. 확인이 더 필요한 내용은 솔직하게 확인 중이라고 안내합니다.',
    kindLabel: '문의 종류 선택',
    kinds: {
      'spec-correction': {
        label: '오류 · 스펙/가격 정정',
        prefix: '[오류 제보]',
        placeholder: '예: 맥미니 M4 Pro 대역폭/가격이 최신 기준과 다릅니다...',
      },
      'idea-request': {
        label: '개선 아이디어 · 기기 추가',
        prefix: '[개선 아이디어]',
        placeholder: '예: RTX 5060 Ti 16GB 모델도 추가해 주시면 좋겠습니다...',
      },
      'scam-report': {
        label: '가짜 광고 · 사기 링크 신고',
        prefix: '[사기·링크 신고]',
        placeholder: '예: 구글 검색 상단에 가짜 Ollama 다운로드 광고가 뜹니다...',
      },
      general: {
        label: '기타 문의',
        prefix: '[문의]',
        placeholder: '궁금한 점이나 제안을 편하게 적어주세요.',
      },
    },
    targetLabel: '관련 페이지 · 기기 · 모델명 (선택)',
    targetPlaceholder: '예: Mac mini M4 24GB, /ko/roi/, Qwen 2.5 32B',
    detailLabel: '상세 내용',
    sourceLabel: '참고 출처 URL (있다면 선택 입력)',
    sourcePlaceholder: 'https://...',
    submitBtn: '제보서 자동 작성해서 접수하기 (GitHub)',
    copyBtn: '작성 내용 복사',
    copiedBtn: '복사됨!',
  },
  'zh-cn': {
    title: '报错纠错 · 提交改进建议',
    subtitle:
      '如果发现硬件参数/价格过期、官方链接失效，或希望新增显卡/Mac/模型，欢迎反馈！每条反馈都会经事实核查与人工审核后更新。',
    promise:
      '诚实核查原则：确认为误写将立即修正并致谢；尚需进一步实测的内容也会坦诚说明正在核实。',
    kindLabel: '选择反馈类型',
    kinds: {
      'spec-correction': {
        label: '参数 · 价格纠错',
        prefix: '[参数纠错]',
        placeholder: '例：Mac mini M4 Pro 的带宽或当前参考价有更新...',
      },
      'idea-request': {
        label: '功能建议 · 新增设备/模型',
        prefix: '[新增建议]',
        placeholder: '例：希望能加入 RTX 5060 Ti 16GB 或 Qwen 最新模型...',
      },
      'scam-report': {
        label: '仿冒下载广告 · 失效链接举报',
        prefix: '[链接举报]',
        placeholder: '例：搜索引擎顶部出现仿冒 Ollama 安装包广告...',
      },
      general: {
        label: '其他咨询',
        prefix: '[咨询]',
        placeholder: '欢迎留下您的问题或使用建议。',
      },
    },
    targetLabel: '相关页面 · 设备 · 模型名称（选填）',
    targetPlaceholder: '例：Mac mini M4 24GB、/zh-cn/roi/、Qwen 2.5 32B',
    detailLabel: '详细说明',
    sourceLabel: '参考官方来源 URL（选填）',
    sourcePlaceholder: 'https://...',
    submitBtn: '自动填入并提交至 GitHub',
    copyBtn: '复制反馈内容',
    copiedBtn: '已复制!',
  },
  'zh-tw': {
    title: '回報錯誤 · 提供改進建議',
    subtitle:
      '若發現顯示卡／記憶體規格或價格過期、官方連結失效，或想許願新增機型與功能，歡迎告訴我們！所有回報都會經查證審核後更新。',
    promise:
      '誠實查證原則：確認有誤一定立即修正並致謝；尚待實測確認的項目也會坦白告知查核進度。',
    kindLabel: '選擇回報類型',
    kinds: {
      'spec-correction': {
        label: '錯誤 · 規格／價格修正',
        prefix: '[規格修正]',
        placeholder: '例：Mac mini M4 Pro 的記憶體頻寬或市價已調整...',
      },
      'idea-request': {
        label: '改進點子 · 新增設備／模型',
        prefix: '[新增建議]',
        placeholder: '例：希望加入 RTX 5060 Ti 16GB 或更多筆電型號...',
      },
      'scam-report': {
        label: '假廣告 · 詐騙／失效連結檢舉',
        prefix: '[詐騙連結檢舉]',
        placeholder: '例：搜尋結果出現仿冒 Ollama 官方的下載廣告...',
      },
      general: {
        label: '其他問題',
        prefix: '[詢問]',
        placeholder: '歡迎留下任何想法或使用疑問。',
      },
    },
    targetLabel: '相關頁面 · 裝置 · 模型名稱（選填）',
    targetPlaceholder: '例：Mac mini M4 24GB、/zh-tw/roi/、Qwen 2.5 32B',
    detailLabel: '詳細說明',
    sourceLabel: '參考官方來源網址（選填）',
    sourcePlaceholder: 'https://...',
    submitBtn: '自動帶入並送出至 GitHub',
    copyBtn: '複製回報內容',
    copiedBtn: '已複製!',
  },
  vi: {
    title: 'Báo lỗi thông số · Góp ý cải thiện',
    subtitle:
      'Phát hiện thông số GPU/RAM sai, giá đã đổi, liên kết lỗi hoặc muốn thêm thiết bị mới? Mọi góp ý đều được kiểm chứng trước khi cập nhật.',
    promise:
      'Cam kết minh bạch: Nếu sai, chúng tôi nhận lỗi, sửa ngay và cảm ơn bạn; nếu cần kiểm tra thêm sẽ phản hồi trung thực.',
    kindLabel: 'Chọn loại phản hồi',
    kinds: {
      'spec-correction': {
        label: 'Sửa lỗi thông số / giá',
        prefix: '[Spec Fix]',
        placeholder: 'VD: Băng thông hoặc giá của Mac mini M4 Pro đã thay đổi...',
      },
      'idea-request': {
        label: 'Đề xuất thiết bị / tính năng',
        prefix: '[Feature Idea]',
        placeholder: 'VD: Mong bổ sung RTX 4050 Laptop hoặc mẫu điện thoại mới...',
      },
      'scam-report': {
        label: 'Báo link giả mạo / link hỏng',
        prefix: '[Scam / Link]',
        placeholder: 'VD: Quảng cáo tải Ollama giả mạo hoặc liên kết gốc bị lỗi...',
      },
      general: {
        label: 'Câu hỏi khác',
        prefix: '[Inquiry]',
        placeholder: 'Nhập câu hỏi hoặc góp ý của bạn tại đây.',
      },
    },
    targetLabel: 'Trang · Thiết bị · Mô hình liên quan (Tùy chọn)',
    targetPlaceholder: 'VD: RTX 4060 8GB, /vi/roi/, Qwen 2.5 7B',
    detailLabel: 'Nội dung chi tiết',
    sourceLabel: 'Đường dẫn nguồn tham khảo (Tùy chọn)',
    sourcePlaceholder: 'https://...',
    submitBtn: 'Mở biểu mẫu điền sẵn trên GitHub',
    copyBtn: 'Sao chép nội dung',
    copiedBtn: 'Đã sao chép!',
  },
  id: {
    title: 'Laporkan Kesalahan · Kirim Saran',
    subtitle:
      'Menemukan spesifikasi/harga usang, tautan rusak, atau ingin menambahkan perangkat/model baru? Setiap laporan diverifikasi sebelum diperbarui.',
    promise:
      'Komitmen Jujur: Jika data kami salah, kami akui, segera perbaiki, dan berterima kasih. Jika masih perlu dicek, kami akan sampaikan apa adanya.',
    kindLabel: 'Pilih Jenis Laporan',
    kinds: {
      'spec-correction': {
        label: 'Koreksi Spesifikasi / Harga',
        prefix: '[Spec Fix]',
        placeholder: 'Contoh: Harga atau bandwidth Mac mini M4 Pro sudah berubah...',
      },
      'idea-request': {
        label: 'Saran Fitur / Perangkat Baru',
        prefix: '[Feature Idea]',
        placeholder: 'Contoh: Tolong tambahkan laptop RTX 4050 atau HP Android baru...',
      },
      'scam-report': {
        label: 'Laporkan Iklan Palsu / Link Rusak',
        prefix: '[Scam / Link]',
        placeholder: 'Contoh: Ada iklan unduhan Ollama palsu atau tautan resmi rusak...',
      },
      general: {
        label: 'Pertanyaan Umum',
        prefix: '[Inquiry]',
        placeholder: 'Tulis pertanyaan atau masukan Anda di sini.',
      },
    },
    targetLabel: 'Halaman · Perangkat · Model Terkait (Opsional)',
    targetPlaceholder: 'Contoh: RTX 4060 8GB, /id/roi/, Qwen 2.5 7B',
    detailLabel: 'Detail Laporan',
    sourceLabel: 'URL Sumber Resmi Referensi (Opsional)',
    sourcePlaceholder: 'https://...',
    submitBtn: 'Buka Laporan Otomatis di GitHub',
    copyBtn: 'Salin Laporan',
    copiedBtn: 'Tersalin!',
  },
  th: {
    title: 'แจ้งแก้ไขข้อมูล · เสนอไอเดียปรับปรุง',
    subtitle:
      'พบสเปกหรือราคาที่ไม่อัปเดต ลิงก์เสีย หรืออยากให้เพิ่มการ์ดจอ/รุ่นอุปกรณ์ใหม่? ทุกข้อเสนอจะถูกตรวจสอบข้อเท็จจริงก่อนอัปเดตจริง',
    promise:
      'หลักความจริงใจ: หากข้อมูลผิดพลาด เราจะยอมรับ แก้ไขทันที และขอบคุณผู้แจ้ง หากต้องตรวจสอบเพิ่มจะแจ้งตามตรง',
    kindLabel: 'เลือกประเภทเรื่อง',
    kinds: {
      'spec-correction': {
        label: 'แก้ไขสเปก / ราคา',
        prefix: '[Spec Fix]',
        placeholder: 'เช่น ราคาหรือแบนด์วิดท์ของ Mac mini M4 Pro เปลี่ยนไปแล้ว...',
      },
      'idea-request': {
        label: 'เสนอฟีเจอร์ / ขอเพิ่มรุ่นอุปกรณ์',
        prefix: '[Feature Idea]',
        placeholder: 'เช่น อยากให้เพิ่มโน้ตบุ๊ก RTX 4050 หรือรุ่นมือถือใหม่...',
      },
      'scam-report': {
        label: 'แจ้งลิงก์ปลอม / ลิงก์เสีย',
        prefix: '[Scam / Link]',
        placeholder: 'เช่น พบโฆษณาดาวน์โหลด Ollama ปลอม หรือลิงก์ทางการเปิดไม่ได้...',
      },
      general: {
        label: 'สอบถามทั่วไป',
        prefix: '[Inquiry]',
        placeholder: 'พิมพ์คำถามหรือข้อเสนอแนะของคุณที่นี่',
      },
    },
    targetLabel: 'หน้าเว็บ · อุปกรณ์ · ชื่อโมเดลที่เกี่ยวข้อง (ไม่บังคับ)',
    targetPlaceholder: 'เช่น RTX 4060 8GB, /th/roi/, Qwen 2.5 7B',
    detailLabel: 'รายละเอียดเพิ่มเติม',
    sourceLabel: 'ลิงก์อ้างอิงจากแหล่งทางการ (ไม่บังคับ)',
    sourcePlaceholder: 'https://...',
    submitBtn: 'เปิดแบบฟอร์มส่งเรื่องบน GitHub',
    copyBtn: 'คัดลอกข้อความรายงาน',
    copiedBtn: 'คัดลอกแล้ว!',
  },
  ja: {
    title: '誤りの報告・改善のご提案',
    subtitle:
      '古い仕様や価格、リンク切れ、新機能や機器の追加希望をお知らせください。すべての報告を確認し、内容を精査してからAISpecLabを更新します。',
    promise:
      '誤りがあれば認め、速やかに訂正し、お礼をお伝えします。確証がない場合は確認中であることをお知らせします。',
    kindLabel: 'お問い合わせの種類',
    kinds: {
      'spec-correction': {
        label: '誤り・仕様や価格の訂正',
        prefix: '[仕様訂正]',
        placeholder: '例：Xのメモリ帯域幅や実売価格が古いようです…',
      },
      'idea-request': {
        label: '提案・機器やモデルの追加',
        prefix: '[機能提案]',
        placeholder: '例：GPUやMacのモデルX、機能Yを追加してください…',
      },
      'scam-report': {
        label: 'リンク切れ・詐欺広告',
        prefix: '[詐欺・リンク]',
        placeholder: '例：偽の広告や公式ダウンロードURLのリンク切れがあります…',
      },
      general: {
        label: '一般のお問い合わせ',
        prefix: '[お問い合わせ]',
        placeholder: 'ご質問やご意見をお書きください。',
      },
    },
    targetLabel: '関連ページ・機器・モデル（任意）',
    targetPlaceholder: '例：Mac mini M4 24GB, /en/roi/, DGX Spark',
    detailLabel: '詳細',
    sourceLabel: '参考資料・公式情報のURL（任意）',
    sourcePlaceholder: 'https://...',
    submitBtn: '入力済みの報告をGitHubで開く',
    copyBtn: '整形した報告をコピー',
    copiedBtn: 'コピーしました',
  },
  es: {
    title: 'Informa de un error o sugiere una mejora',
    subtitle:
      '¿Viste especificaciones o precios desactualizados o un enlace roto? ¿Quieres solicitar una función o un dispositivo? Verificamos y revisamos cada aviso antes de actualizar AISpecLab.',
    promise:
      'Si nos equivocamos, lo reconocemos, lo corregimos cuanto antes y te agradecemos el aviso. Si hay dudas, te lo indicamos mientras verificamos los datos.',
    kindLabel: 'Tipo de solicitud',
    kinds: {
      'spec-correction': {
        label: 'Error o corrección de especificaciones o precios',
        prefix: '[Corrección]',
        placeholder: 'Ejemplo: El ancho de banda de memoria o el precio de mercado de X parece desactualizado…',
      },
      'idea-request': {
        label: 'Idea o nuevo dispositivo o modelo',
        prefix: '[Sugerencia]',
        placeholder: 'Ejemplo: Me gustaría que añadieran el modelo X de GPU o Mac o la función Y…',
      },
      'scam-report': {
        label: 'Enlace roto o anuncio fraudulento',
        prefix: '[Fraude o enlace]',
        placeholder: 'Ejemplo: Un anuncio falso imita al original o el enlace oficial de descarga no funciona…',
      },
      general: {
        label: 'Consulta general',
        prefix: '[Consulta]',
        placeholder: 'Escribe aquí tu pregunta o comentario.',
      },
    },
    targetLabel: 'Página, dispositivo o modelo relacionado (opcional)',
    targetPlaceholder: 'Ejemplo: Mac mini M4 24GB, /en/roi/, DGX Spark',
    detailLabel: 'Detalles',
    sourceLabel: 'URL de referencia o fuente oficial (opcional)',
    sourcePlaceholder: 'https://...',
    submitBtn: 'Abrir el informe completado en GitHub',
    copyBtn: 'Copiar informe con formato',
    copiedBtn: '¡Copiado!',
  },
  en: {
    title: 'Report an Error or Suggest an Improvement',
    subtitle:
      'Spotted an outdated spec/price, broken link, or have a feature/device request? Every report is fact-checked and reviewed before updating AISpecLab.',
    promise:
      'Honest Review Promise: If we got a fact wrong, we admit it, fix it promptly, and thank you. If we are unsure, we say so honestly while we verify.',
    kindLabel: 'Report Type',
    kinds: {
      'spec-correction': {
        label: 'Error / Spec or Price Fix',
        prefix: '[Spec Fix]',
        placeholder: 'e.g., Memory bandwidth or street price for X looks outdated...',
      },
      'idea-request': {
        label: 'Idea / New Device or Model',
        prefix: '[Feature Idea]',
        placeholder: 'e.g., Please add GPU/Mac model X or feature Y...',
      },
      'scam-report': {
        label: 'Broken / Scam Ad Link',
        prefix: '[Scam / Link]',
        placeholder: 'e.g., Fake ad clone or broken official download URL...',
      },
      general: {
        label: 'General Inquiry',
        prefix: '[Inquiry]',
        placeholder: 'Share your question or feedback here.',
      },
    },
    targetLabel: 'Related Page, Device, or Model (Optional)',
    targetPlaceholder: 'e.g., Mac mini M4 24GB, /en/roi/, DGX Spark',
    detailLabel: 'Details',
    sourceLabel: 'Reference / Official Source URL (Optional)',
    sourcePlaceholder: 'https://...',
    submitBtn: 'Open Pre-Filled Report on GitHub',
    copyBtn: 'Copy Formatted Report',
    copiedBtn: 'Copied!',
  },
};

const KIND_ICON: Record<ReportKind, typeof Bug> = {
  'spec-correction': Bug,
  'idea-request': Lightbulb,
  'scam-report': AlertTriangle,
  general: MessageSquare,
};

export function ContactFeedbackForm({ locale }: ContactFeedbackFormProps) {
  const copy = COPY_MAP[locale] ?? COPY_MAP.en!;
  const [kind, setKind] = useState<ReportKind>('spec-correction');
  const [target, setTarget] = useState('');
  const [details, setDetails] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const kindInfo = copy.kinds[kind];
  const report = {
    ja: { title: 'AISpecLabへのご意見', category: '種類', lang: '言語', target: 'ページ・機器・モデル', missing: '未指定', url: '参考URL', none: 'なし', hint: '詳細をご記入ください' },
    es: { title: 'Comentarios sobre AISpecLab', category: 'Categoría', lang: 'Idioma', target: 'Página, dispositivo o modelo', missing: 'sin especificar', url: 'URL de referencia', none: 'ninguna', hint: 'escribe los detalles aquí' },
  };
  const localized = locale === 'ja' || locale === 'es' ? report[locale] : undefined;
  const issueTitle = `${kindInfo.prefix} ${target.trim() || (localized ? localized.title : 'AISpecLab Feedback')}`;
  const issueBody = localized ? [
    `- **${localized.category}:** ${kindInfo.label}`,
    `- **${localized.lang}:** ${locale}`,
    `- **${localized.target}:** ${target.trim() || '(' + localized.missing + ')'}`,
    `- **${localized.url}:** ${sourceUrl.trim() || '(' + localized.none + ')'}`,
    '',
    `### ${copy.detailLabel}`,
    details.trim() || `(${localized.hint})`,
  ].join('\n') : [
    `- **Category:** ${kind}`,
    `- **Locale:** ${locale}`,
    `- **Page / Device / Model:** ${target.trim() || '(not specified)'}`,
    `- **Reference URL:** ${sourceUrl.trim() || '(none)'}`,
    '',
    '### Details',
    details.trim() || '(please write your details here)',
  ].join('\n');

  const submitHref = `${REPORT_ISSUE_BASE_URL}?labels=${encodeURIComponent(
    `user-feedback,${kind}`
  )}&title=${encodeURIComponent(issueTitle)}&body=${encodeURIComponent(issueBody)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${issueTitle}\n\n${issueBody}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-7 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
        {copy.title}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {copy.subtitle}
      </p>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <span>{copy.promise}</span>
      </div>

      {/* Category Pills */}
      <div className="mt-5">
        <span className="block text-xs font-bold text-slate-600 dark:text-slate-300">
          {copy.kindLabel}
        </span>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(Object.keys(copy.kinds) as ReportKind[]).map((k) => {
            const Icon = KIND_ICON[k];
            const active = kind === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-start text-xs font-bold transition ${
                  active
                    ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{copy.kinds[k].label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Inputs */}
      <div className="mt-4 space-y-4">
        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
            {copy.targetLabel}
          </label>
          <input
            type="text"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder={copy.targetPlaceholder}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
            {copy.detailLabel}
          </label>
          <textarea
            rows={4}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder={kindInfo.placeholder}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
            {copy.sourceLabel}
          </label>
          <input
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder={copy.sourcePlaceholder}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>
      </div>

      {/* Actions */}
      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <a
          href={submitHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
        >
          <span>{copy.submitBtn}</span>
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>

        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-bold text-slate-700 transition hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <span>{copy.copiedBtn}</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>{copy.copyBtn}</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}
