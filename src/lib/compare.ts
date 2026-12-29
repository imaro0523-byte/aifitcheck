import type { DeviceSpec, LocalModelSpec, Locale } from '@/types/schema';

export const families = ['mac', 'rtx', 'laptop', 'iphone', 'galaxy', 'android'] as const;
export type Family = typeof families[number];

export function familyOf(device: DeviceSpec): Family | undefined {
  if (device.category === 'apple-silicon') return 'mac';
  if (device.slug.startsWith('iphone-')) return 'iphone';
  if (device.slug.startsWith('galaxy-')) return 'galaxy';
  if (device.category === 'smartphone') return 'android';
  if (device.slug.startsWith('rtx-')) return 'rtx';
  if (device.category === 'integrated-gpu' || device.category === 'laptop-gpu') return 'laptop';
}

export const phoneFamily = (f: Family) => f === 'iphone' || f === 'galaxy' || f === 'android';

export function availableIn(f: Family, device: DeviceSpec) {
  const family = familyOf(device);
  return f === family || (f === 'laptop' && device.category === 'laptop-gpu') ||
    (f === 'android' && family === 'galaxy');
}

export function portableTextModel(m: LocalModelSpec) {
  return ['qwen-3-5-2b', 'gemma-4-e4b', 'qwen-3-5-4b-mobile', 'gemma-4-e2b-mobile'].includes(m.slug);
}

export function modelsFor(family: Family, models: LocalModelSpec[]) {
  if (phoneFamily(family)) {
    return models.filter(m => m.category === 'mobile' && m.mobileCompatible &&
      (family === 'iphone' ? m.installGuide.iosStoreUrl : m.installGuide.androidStoreUrl));
  }
  // Portable text GGUFs run on desktop runtimes too. Exclude app-specific packages.
  return models.filter(m => m.category === 'chat' || m.category === 'coding' || portableTextModel(m));
}

export const defaults: Record<Family, [string,string]> = {
  mac: ['mac-mini-m6-16gb', 'mac-studio-m5-ultra-96gb'],
  rtx: ['rtx-3060-12gb', 'rtx-5060-8gb'],
  laptop: ['intel-iris-xe', 'amd-radeon-890m'],
  iphone: ['iphone-17', 'iphone-18-pro-max'],
  galaxy: ['galaxy-s26-fe', 'galaxy-s26-ultra-12gb'],
  android: ['oneplus-15-16gb', 'xiaomi-18-pro-12gb'],
};

const labels = {
  en: ['Compare local AI', 'Laptop', 'Estimated memory and speed. App support and usable memory vary.', 'Daily', 'Weekly', 'Monthly', 'Keyword mentions in briefing stories', 'No issue', 'Model scores, not measured device or agent performance. Quantization can change results.'],
  ko: ['로컬 AI 비교', '노트북', '메모리와 속도는 추정치입니다. 앱 지원과 실제 가용 메모리에 따라 달라집니다.', '일별', '주별', '월별', '브리핑에서 키워드를 언급한 기사 수', '미발행', '모델 평가 점수입니다. 양자화에 따라 달라지며 기기 속도나 에이전트 전체 작업의 실측치는 아닙니다.'],
  ja: ['ローカルAI比較', 'ノートPC', 'メモリと速度は推定値です。アプリの対応状況や空き容量によって異なります。', '日別', '週別', '月別', 'キーワードに言及した記事数', '未発行', 'モデルの評価値です。量子化で変わり、端末の速度やエージェント全体の性能は示しません。'],
  'zh-cn': ['本地 AI 对比', '笔记本电脑', '内存和速度为估算值，取决于应用支持和可用内存。', '按天', '按周', '按月', '简报中提及关键词的文章数', '未发布', '模型评分会因量化而变化，不代表设备速度或智能体的整体表现。'],
  'zh-tw': ['本機 AI 比較', '筆電', '記憶體與速度為估計值，視應用程式支援和可用記憶體而定。', '每日', '每週', '每月', '簡報中提及關鍵字的文章數', '未發行', '模型評分會因量化而變化，無法代表裝置速度或代理的整體表現。'],
  vi: ['So sánh AI cục bộ', 'Laptop', 'Bộ nhớ và tốc độ ước tính tùy theo ứng dụng và bộ nhớ trống.', 'Theo ngày', 'Theo tuần', 'Theo tháng', 'Số bài đề cập từ khóa trong bản tin', 'Không có bản tin', 'Điểm mô hình thay đổi theo lượng tử hóa, không đo tốc độ máy hay toàn bộ tác vụ.'],
  id: ['Bandingkan AI lokal', 'Laptop', 'Estimasi memori dan kecepatan bergantung pada aplikasi dan memori yang tersedia.', 'Harian', 'Mingguan', 'Bulanan', 'Artikel buletin yang menyebut kata kunci', 'Tidak terbit', 'Skor model dapat berubah dengan kuantisasi dan tidak mengukur kecepatan perangkat atau kinerja agen secara lengkap.'],
  th: ['เปรียบเทียบ AI ในเครื่อง', 'แล็ปท็อป', 'หน่วยความจำและความเร็วเป็นค่าประมาณ ขึ้นอยู่กับแอปและหน่วยความจำที่ว่าง', 'รายวัน', 'รายสัปดาห์', 'รายเดือน', 'จำนวนข่าวที่กล่าวถึงคำสำคัญ', 'ไม่มีฉบับ', 'คะแนนโมเดลอาจเปลี่ยนตามการลดความละเอียด ไม่ได้วัดความเร็วเครื่องหรือประสิทธิภาพเอเจนต์ทั้งหมด'],
  es: ['Comparar IA local', 'Portátil', 'Memoria y velocidad estimadas. Dependen de la aplicación y de la memoria disponible.', 'Diario', 'Semanal', 'Mensual', 'Artículos del boletín que mencionan cada término', 'Sin edición', 'La cuantización afecta a la puntuación del modelo. No mide la velocidad del equipo ni el rendimiento integral del agente.'],
  hi: ['लोकल AI की तुलना', 'लैपटॉप', 'मेमोरी और गति अनुमानित हैं और ऐप और उपलब्ध मेमोरी पर निर्भर हैं।', 'दैनिक', 'साप्ताहिक', 'मासिक', 'बुलेटिन में कीवर्ड का उल्लेख करने वाले लेख', 'कोई अंक नहीं', 'मॉडल स्कोर क्वांटाइज़ेशन से बदल सकता है। यह डिवाइस की गति या एजेंट का पूरा प्रदर्शन नहीं मापता।'],
  ar: ['مقارنة الذكاء الاصطناعي المحلي', 'حاسوب محمول', 'الذاكرة والسرعة تقديريتان وتعتمدان على دعم التطبيق والذاكرة المتاحة.', 'يومي', 'أسبوعي', 'شهري', 'عدد المقالات التي تذكر الكلمة في النشرة', 'لا يوجد عدد', 'قد تتغير نتيجة النموذج بعد التكميم. لا تقيس سرعة الجهاز أو أداء الوكيل بالكامل.'],
  fr: ['Comparer les IA locales', 'PC portable', 'Mémoire et vitesse estimées selon les applications et la mémoire disponible.', 'Par jour', 'Par semaine', 'Par mois', 'Articles du bulletin mentionnant chaque terme', 'Pas de numéro', 'Le score du modèle varie avec la quantification. Il ne mesure ni la vitesse de l’appareil ni le travail complet de l’agent.'],
  de: ['Lokale KI vergleichen', 'Laptop', 'Speicher und Tempo sind Schätzwerte und hängen von App und freiem Speicher ab.', 'Täglich', 'Wöchentlich', 'Monatlich', 'Artikel mit dem Begriff im Nachrichtenüberblick', 'Keine Ausgabe', 'Die Modellwerte hängen von der Quantisierung ab. Sie messen weder Gerätetempo noch die Gesamtleistung des Agenten.'],
  pt: ['Comparar IA local', 'Notebook', 'Memória e velocidade estimadas dependem do aplicativo e da memória livre.', 'Diário', 'Semanal', 'Mensal', 'Artigos do boletim que mencionam o termo', 'Sem edição', 'A quantização pode alterar as pontuações. Elas não medem a velocidade do aparelho nem o desempenho completo do agente.'],
  it: ['Confronta IA locale', 'Portatile', 'Le stime di memoria e velocità dipendono dalle app e dalla memoria disponibile.', 'Giornaliero', 'Settimanale', 'Mensile', 'Articoli del bollettino che citano la parola', 'Nessuna uscita', 'I punteggi dei modelli possono variare con la quantizzazione. Non misurano la velocità del dispositivo o le prestazioni complessive dell’agente.'],
} satisfies Record<Locale, string[]>;

export function compareCopy(lang: Locale) {
  const [title, laptop, note, daily, weekly, monthly, mentions, missing, caveat] = labels[lang];
  return { title, note, daily, weekly, monthly, mentions, missing, caveat,
    names: { mac:'Mac', rtx:'RTX', laptop, iphone:'iPhone', galaxy:'Galaxy', android:'Android' } };
}
