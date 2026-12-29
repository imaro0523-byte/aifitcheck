import type { Locale } from '@/types/schema';
import type { Family } from './compare';

// Each video has a permanent device page and a reproducible two-device comparison.
export const clips = [
  { key:'4060', device:'rtx-4060-8gb', other:'rtx-3060-12gb', family:'rtx',
    models:['qwen-3-5-9b','gemma-4-12b'],
    ko:'RTX 4060 8GB에서 Gemma 4 12B를 돌릴 수 있을까?',
    en:'Can an RTX 4060 8GB run Gemma 4 12B?',
    koBody:'화면 출력용 1GB를 남기면 7GB를 쓸 수 있습니다. Gemma 4 12B는 약 1.2GB가 초과돼 시스템 RAM을 함께 써야 합니다. 짧은 대화라면 Qwen3.5 9B가 VRAM에 들어갑니다.',
    enBody:'After a 1 GB display reserve, Gemma 4 12B exceeds the 7 GB budget by about 1.2 GB. Use a runtime that can offload to system RAM, or try Qwen3.5 9B for short chats.' },
  { key:'mini', device:'mac-mini-m4-16gb', other:'mac-mini-m4-24gb', family:'mac',
    models:['qwen-2-5-coder-14b','qwen-2-5-coder-7b'],
    ko:'맥 미니 M4 16GB로 로컬 AI 코딩이 가능할까?',
    en:'Which local coding LLM fits a Mac mini M4 with 16GB?',
    koBody:'Qwen2.5 Coder 14B로 함수 하나를 검토할 때는 약 9.8GB가 필요합니다. 32K 분량의 코드를 한 번에 넣으면 약 13.3GB로 늘어납니다. 파일을 나누거나 7B 모델을 선택해 보세요.',
    enBody:'Reviewing one function with Qwen2.5 Coder 14B takes an estimated 9.8 GB. At 32K context the estimate rises to 13.3 GB. Split the input by file or use the 7B version.' },
  { key:'oneplus', device:'oneplus-15-16gb', other:'xiaomi-18-pro-12gb', family:'android',
    models:['gemma-4-e4b','qwen-3-5-2b'],
    ko:'원플러스 15와 샤오미 18 Pro, 오프라인 AI에 램 4GB 차이가 클까?',
    en:'OnePlus 15 vs Xiaomi 18 Pro for offline AI • 16GB or 12GB?',
    koBody:'짧은 대화라면 Gemma 4 E4B는 두 기기에 모두 들어갑니다. 32K 대화는 약 7.3GB로 추정돼 샤오미 12GB 구성에서는 여유가 거의 없습니다. 긴 문서를 넣기 전 앱의 문맥 길이 설정을 확인하세요.',
    enBody:'Gemma 4 E4B fits both estimates for short chats. At 32K, its estimated 7.3 GB is just above the Xiaomi’s 7.2 GB budget. Check the context setting in your app before loading a long document.' },
  { key:'5090', device:'rtx-5090-32gb', other:'rtx-4090-24gb', family:'rtx',
    models:['gemma-4-31b','qwen-4-35b-a3b'],
    ko:'RTX 5090 32GB에 Qwen4 35B가 다 들어갈까?',
    en:'Will Qwen4 35B fit entirely on an RTX 5090 32GB?',
    koBody:'UD-Q4_K_M 본체와 조회 테이블을 모두 올리면 약 36.5GB가 필요합니다. 일부를 RAM으로 옮기거나, 지원하는 앱에서 테이블을 SSD로 읽어 보세요. Gemma 4 31B는 짧은 대화 기준 약 19.5GB입니다.',
    enBody:'Loading both the UD-Q4_K_M weights and the lookup table takes about 36.5 GB. Try partial offload or a runtime that can stream the table from SSD. Gemma 4 31B needs about 19.5 GB for short chats.' },
  { key:'redmi', device:'redmi-note-15-pro-plus-5g-8gb', other:'poco-f8-ultra-12gb', family:'android',
    models:['gemma-4-e2b-mobile','gemma-4-e4b'],
    ko:'레드미 8GB와 포코 12GB에서 어떤 Gemma가 돌아갈까?',
    en:'Which Gemma fits a REDMI Note 15 Pro+ 8GB or POCO F8 Ultra 12GB?',
    koBody:'가상 RAM을 제외하고 계산하면 레드미는 4.8GB, 포코는 7.2GB가 기준입니다. 5.7GB가 필요한 E4B는 포코에서, 더 가벼운 E2B는 두 기기 모두에서 시도할 수 있습니다.',
    enBody:'Excluding virtual RAM gives budgets of 4.8 GB on the REDMI and 7.2 GB on the POCO. E4B needs about 5.7 GB. Start with E2B if you want the same model on both phones.' },
] as const;
export type Clip = typeof clips[number];

const language = {
  en:['Which local LLMs can {d} run?', 'Short chat', 'Device guides', 'Manufacturer specs', 'Select physical RAM. Check app availability in your region.'],
  ko:['{d}에서 어떤 로컬 AI를 돌릴 수 있을까?', '짧은 대화', '기기별 가이드', '제조사 사양', '가상 RAM을 제외한 실제 램을 선택하세요. 지역에 따라 설치 가능한 앱이 다릅니다.'],
  ja:['{d}で動くローカルAIは？','短い会話','機種別ガイド','メーカー仕様','物理RAMを選択してください。アプリの提供状況は地域により異なります。'],
  'zh-cn':['{d} 能运行哪些本地大模型？','简短对话','设备指南','官方规格','请选择物理内存。应用可用性因地区而异。'],
  'zh-tw':['{d} 能執行哪些本機 AI 模型？','簡短對話','裝置指南','原廠規格','請選擇實體記憶體。應用程式的供應情況因地區而異。'],
  vi:['{d} chạy được mô hình AI cục bộ nào?','Hội thoại ngắn','Hướng dẫn thiết bị','Thông số của hãng','Chọn RAM vật lý. Ứng dụng có thể khác nhau tùy khu vực.'],
  id:['AI lokal apa yang bisa berjalan di {d}?','Obrolan singkat','Panduan perangkat','Spesifikasi pabrikan','Pilih RAM fisik. Ketersediaan aplikasi berbeda di setiap wilayah.'],
  th:['{d} ใช้ AI รุ่นใดในเครื่องได้บ้าง','แชตสั้น','คู่มืออุปกรณ์','ข้อมูลผู้ผลิต','เลือก RAM จริง แอปที่ใช้ได้อาจแตกต่างตามภูมิภาค'],
  es:['¿Qué IA local funciona en {d}?','Chat corto','Guías por dispositivo','Ficha del fabricante','Elige la RAM física. Las aplicaciones disponibles varían según la región.'],
  hi:['{d} पर कौन से लोकल AI चल सकते हैं?','छोटी बातचीत','डिवाइस गाइड','निर्माता के विवरण','भौतिक RAM चुनें। ऐप की उपलब्धता क्षेत्र के अनुसार बदलती है।'],
  ar:['ما نماذج الذكاء الاصطناعي التي تعمل محليًا على {d}؟','محادثة قصيرة','أدلة الأجهزة','مواصفات الشركة','اختر الذاكرة الفعلية. يختلف توفر التطبيقات حسب المنطقة.'],
  fr:['Quelle IA locale peut tourner sur {d} ?','Échange court','Guides par appareil','Fiche constructeur','Sélectionnez la RAM physique. La disponibilité des applications varie selon la région.'],
  de:['Welche lokale KI läuft auf {d}?','Kurzer Chat','Geräteratgeber','Herstellerangaben','Physischen RAM auswählen. Die App-Verfügbarkeit variiert je nach Region.'],
  pt:['Qual IA local funciona em {d}?','Conversa curta','Guias por dispositivo','Ficha do fabricante','Selecione a RAM física. A disponibilidade dos aplicativos varia por região.'],
  it:['Quali IA locali funzionano su {d}?','Chat breve','Guide per dispositivo','Specifiche del produttore','Seleziona la RAM fisica. Le app disponibili variano in base alla regione.'],
} satisfies Record<Locale,string[]>;

export function guideCopy(lang: Locale, name = '') {
  const [q,short,heading,spec,region] = language[lang];
  return { question:q.replace('{d}', name), short, heading, spec, region };
}
export function comparisonPath(lang: Locale, clip: Clip) {
  return `/${lang}/${clip.family}/?device=${clip.device}&compare=${clip.other}${clip.key === 'mini' ? '&task=coding' : ''}`;
}
export const highlights: Record<Family,string[]> = {
  mac:['mac-mini-m4-16gb','mac-mini-m6-16gb','macbook-air-m4-16gb','mac-studio-m5-max-128gb'],
  rtx:['rtx-4060-8gb','rtx-3060-12gb','rtx-5090-32gb','rtx-4090-24gb','rtx-5060-8gb'],
  laptop:['huawei-matebook-14-2024','lenovo-legion-5-16irx9-4060','intel-iris-xe','amd-radeon-890m'],
  iphone:['iphone-17-pro','iphone-17','iphone-18-pro-max'],
  galaxy:['galaxy-s26-ultra-12gb','galaxy-s26-ultra-16gb','galaxy-s25-ultra'],
  android:['oneplus-15-16gb','xiaomi-18-pro-12gb','redmi-note-15-pro-plus-5g-8gb','poco-f8-ultra-12gb','oppo-find-x9-pro-16gb','vivo-x500-pro-16gb','honor-magic8-pro-12gb','realme-gt-8-pro-16gb'],
};