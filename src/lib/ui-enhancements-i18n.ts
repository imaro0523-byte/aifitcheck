import type { Locale } from '@/types/schema';

export type ModelSortOption =
  | 'popularity'
  | 'status-best'
  | 'status-heavy'
  | 'disk-asc'
  | 'disk-desc'
  | 'speed-best';

export type ModelStatusFilter =
  | 'all'
  | 'runnable-only'
  | 'optimal-only'
  | 'too-heavy-only';

export interface GoldenComboStep {
  tool: string;
  role: string;
}

export interface GoldenComboRecipe {
  id: string;
  badge: string;
  title: string;
  whyItWorks: string;
  steps: GoldenComboStep[];
}

export interface UiEnhancementsCopy {
  picker: {
    resetToMyPc: string;
    presetActiveBadge: string;
    clickAgainToResetHint: string;
    myPcDetectedTag: string;
    toggleOpenLabel: string;
    toggleCloseLabel: string;
    collapsedHint: string;
  };
  modelControls: {
    filterLabel: string;
    sortLabel: string;
    filters: Record<ModelStatusFilter, string>;
    sorts: Record<ModelSortOption, string>;
    showingCount: (shown: number, total: number) => string;
    emptyTitle: string;
    emptyBody: string;
    resetFilterButton: string;
  };
  homeComboPreview: {
    label: string;
    summary: string;
    steps: GoldenComboStep[];
  };
  cloudCombo: {
    whyTitle: string;
    whyBody: string;
    recipesTitle: string;
    recipes: GoldenComboRecipe[];
    roleBadgePrefix: string;
    serviceRoles: Record<string, string>;
  };
}

const EN_COPY: UiEnhancementsCopy = {
  picker: {
    resetToMyPc: 'Return to My PC',
    presetActiveBadge: 'Simulating Preset',
    clickAgainToResetHint: 'Click again to deselect and return to your PC specs',
    myPcDetectedTag: 'My PC',
    toggleOpenLabel: 'Search / Change Device',
    toggleCloseLabel: 'Collapse',
    collapsedHint: '82 GPUs, Macs & Phones · Custom RAM / Multi-GPU',
  },
  modelControls: {
    filterLabel: 'Compatibility Filter',
    sortLabel: 'Sort by',
    filters: {
      all: 'All',
      'runnable-only': 'Runnable Only',
      'optimal-only': 'Optimal Only',
      'too-heavy-only': 'Too Heavy',
    },
    sorts: {
      popularity: 'Recommended (Popular)',
      'status-best': 'Best Fit (Optimal → Too Heavy)',
      'status-heavy': 'Needs Upgrade First (Too Heavy → Optimal)',
      'disk-asc': 'Smallest Storage / Lightest First',
      'disk-desc': 'Largest Storage / Heaviest First',
      'speed-best': 'Fastest Estimated Speed',
    },
    showingCount: (shown, total) => `Showing ${shown} of ${total} models`,
    emptyTitle: 'No models match this filter in the selected category',
    emptyBody:
      'Reset the filter to view all models, or try the 100% Free Cloud AI Golden Combo.',
    resetFilterButton: 'Show All Models',
  },
  homeComboPreview: {
    label: 'Recommended $0 Golden Combo Flow',
    summary:
      'Split tasks across free specialized AIs to bypass single-service daily limits:',
    steps: [
      { tool: 'Gemini Free', role: 'Google Search & Multimodal' },
      { tool: 'Gemini Notebook', role: '50-PDF Grounded Study' },
      { tool: 'Claude + ChatGPT', role: 'Writing, Search & Coding' },
      { tool: 'Local AI', role: 'Private Offline Docs' },
    ],
  },
  cloudCombo: {
    whyTitle: 'Why a "Golden Combo" instead of just one free AI?',
    whyBody:
      'Using a single free AI quickly hits daily message caps or hallucinates on long PDFs and live news. By combining 3–4 specialized free AIs by task step—and pairing them with local offline AI for sensitive files—you get near-$20 Pro productivity for $0/month.',
    recipesTitle: '3 Proven $0 Golden Combo Workflows (Pick Your Use Case)',
    recipes: [
      {
        id: 'work-study',
        badge: 'Combo 1 · Reports & Study',
        title: 'Research → Grounded PDF Notes → Polished Draft ($0/mo)',
        whyItWorks:
          'Uses Gemini Free for deep live web research (avoiding Perplexity Free’s 3 Pro searches/day cap), locks facts in Gemini Notebook (formerly NotebookLM), and rotates Claude + ChatGPT Free for polished drafts.',
        steps: [
          { tool: '① Gemini Free / ChatGPT Search', role: 'Live Google & web research without tight Pro caps' },
          { tool: '② Gemini Notebook (Free)', role: 'Upload PDFs & transcripts for zero-hallucination Q&A' },
          { tool: '③ Claude + ChatGPT Free', role: 'Polish structure, tone & slides (rotate quotas)' },
        ],
      },
      {
        id: 'coding',
        badge: 'Combo 2 · Developers',
        title: 'Unlimited Local Autocomplete + Frontier Debugging ($0/mo)',
        whyItWorks:
          'Keep routine autocomplete 100% free & unlimited on your PC, and save cloud free prompts for tough architecture bugs.',
        steps: [
          { tool: '① Local Qwen 2.5 Coder', role: 'Unlimited offline autocomplete in VS Code' },
          { tool: '② Claude Free', role: 'Complex refactoring & architecture review' },
          { tool: '③ Gemini / ChatGPT Free', role: 'Error logs, docs & long context checks' },
        ],
      },
      {
        id: 'privacy-hybrid',
        badge: 'Combo 3 · Confidential Work',
        title: 'Offline Meetings & Sensitive Docs + Public Web Research ($0/mo)',
        whyItWorks:
          'Private audio and internal drafts never leave your disk, while public research still gets real-time web accuracy.',
        steps: [
          { tool: '① Local Whisper Turbo', role: 'Unlimited offline meeting transcription' },
          { tool: '② Local EXAONE / Qwen', role: 'Summarize confidential notes offline' },
          { tool: '③ Gemini + Gemini Notebook', role: 'Verify public web facts & external PDFs' },
        ],
      },
    ],
    roleBadgePrefix: 'Combo Role',
    serviceRoles: {
      chatgpt: 'Everyday Q&A · ChatGPT Search · Daily Limit Rotation',
      claude: 'Natural Writing · Coding · Refactoring',
      gemini: 'Primary Live Web Search · Long Video/PDF · Multimodal',
      perplexity: 'Quick Footnote Backup (Free Pro capped at ~3/day)',
      notebooklm: 'Gemini Notebook (ex-NotebookLM) · 50-PDF Grounded Analysis',
      'deepseek-web': 'Free Frontier Math & Reasoning (Public Data Only)',
    },
  },
};

const KO_COPY: UiEnhancementsCopy = {
  picker: {
    resetToMyPc: '내 PC 사양으로 복귀',
    presetActiveBadge: '가상 기기 체험 중',
    clickAgainToResetHint: '다시 클릭하면 선택이 해제되고 내 PC 사양으로 돌아옵니다',
    myPcDetectedTag: '내 PC',
    toggleOpenLabel: '기기 검색 열기',
    toggleCloseLabel: '접기',
    collapsedHint: '82종 GPU·맥북·스마트폰 검색 · RAM/멀티GPU 수동 설정',
  },
  modelControls: {
    filterLabel: '실행 상태 필터',
    sortLabel: '정렬 기준',
    filters: {
      all: '전체',
      'runnable-only': '실행 가능만',
      'optimal-only': '최적 실행만',
      'too-heavy-only': '사양 부족',
    },
    sorts: {
      popularity: '기본 추천순 (인기순)',
      'status-best': '쾌적도순 (최적 실행 → 사양 부족)',
      'status-heavy': '사양 부족 우선 (업그레이드 비교)',
      'disk-asc': '필요 용량 적은순 (가벼운 모델 우선)',
      'disk-desc': '필요 용량 큰순 (대형·고성능 우선)',
      'speed-best': '예상 속도 빠른순',
    },
    showingCount: (shown, total) => `총 ${total}개 중 ${shown}개 표시`,
    emptyTitle: '현재 필터 조건에 해당하는 모델이 없습니다',
    emptyBody:
      '필터를 [전체]로 되돌리거나, 사양 제한 없는 100% 무료 클라우드 AI 황금 조합을 확인해 보세요.',
    resetFilterButton: '전체 모델 보기',
  },
  homeComboPreview: {
    label: '0원 무료 AI 황금 조합 흐름 (역할 분업)',
    summary:
      '무료 AI 1개만 쓰면 금방 일일 한도에 걸립니다. 작업 단계별로 강점이 다른 무료 AI를 조합해 보세요:',
    steps: [
      { tool: 'Gemini 무료', role: '구글 실시간 검색·긴 문서' },
      { tool: 'Gemini Notebook', role: 'PDF·녹취록 근거 분석' },
      { tool: 'Claude + ChatGPT', role: '글쓰기·코딩·웹검색 교차' },
      { tool: '내 PC 로컬 AI', role: '기밀 문서 오프라인' },
    ],
  },
  cloudCombo: {
    whyTitle: '왜 단독 사용이 아니라 "황금 조합"인가요?',
    whyBody:
      '무료 AI를 1개만 쓰면 하루 몇 번 만에 사용량 한도에 걸리거나, 긴 PDF·최신 정보에서 환각(거짓 답변)이 생깁니다. 검색·문서 분석·글쓰기/코딩·보안 문서처럼 단계별로 가장 강한 무료 AI 3~4개를 분업 조합하면 월 $0로도 월 $20 유료 구독 못지않은 작업 환경을 만들 수 있습니다.',
    recipesTitle: '바로 따라 쓰는 목적별 0원 황금 조합 레시피 3종',
    recipes: [
      {
        id: 'work-study',
        badge: '조합 1 · 직장인 보고서 · 대학생 시험',
        title: '최신 자료조사 → PDF·강의록 분석 → 보고서 완성 (월 0원)',
        whyItWorks:
          '무료 Pro 검색이 하루 3회로 제한된 Perplexity 대신 Gemini 무료(구글 검색)와 ChatGPT Search로 자료를 모으고, Gemini Notebook(구 NotebookLM)으로 환각 없는 근거를 뽑은 뒤 Claude로 다듬으면 월 0원으로 마감할 수 있습니다.',
        steps: [
          { tool: '① Gemini 무료 · ChatGPT Search', role: '최신 뉴스·유튜브·웹 자료조사 (무료 한도 넉넉)' },
          { tool: '② Gemini Notebook (구 NotebookLM)', role: 'PDF·전공서·녹취록 최대 50개 환각 없는 근거 정리' },
          { tool: '③ Claude + ChatGPT 무료', role: '자연스러운 보고서 문장 다듬기(일일 한도 교차)' },
        ],
      },
      {
        id: 'coding',
        badge: '조합 2 · 개발자 · 사이드 프로젝트',
        title: '로컬 무제한 자동완성 + 클라우드 심층 디버깅 (월 0원)',
        whyItWorks:
          '단순 코드 보완은 내 PC 로컬 모델로 무제한 무료 처리하고, 아껴둔 클라우드 무료 횟수는 어려운 버그·설계에만 집중합니다.',
        steps: [
          { tool: '① 로컬 Qwen 2.5 Coder', role: 'VS Code 무제한 오프라인 코드 자동완성' },
          { tool: '② Claude 무료', role: '복잡한 코드 구조 설계 및 리팩토링' },
          { tool: '③ Gemini / ChatGPT 무료', role: '긴 에러 로그 분석 및 문서 검색' },
        ],
      },
      {
        id: 'privacy-hybrid',
        badge: '조합 3 · 기밀 회의록 · 프라이버시 최우선',
        title: '민감 녹취·내부 문서는 오프라인 + 공개 리서치만 클라우드 (월 0원)',
        whyItWorks:
          '외부 유출이 안 되는 회의 음성과 사내 문서는 내 PC 밖으로 단 1바이트도 나가지 않게 지키면서 무료 클라우드 장점만 취합니다.',
        steps: [
          { tool: '① 로컬 Whisper Turbo', role: '오프라인 무제한 무료 회의 녹음 받아쓰기' },
          { tool: '② 로컬 EXAONE 3.5 / Qwen', role: '민감 내용 1차 요약·한국어 정리(오프라인)' },
          { tool: '③ Gemini + Gemini Notebook', role: '공개 시장 조사·외부 백서 보완' },
        ],
      },
    ],
    roleBadgePrefix: '조합 내 역할',
    serviceRoles: {
      chatgpt: '만능 일상 질문 · ChatGPT Search · 무료 한도 분산',
      claude: '자연스러운 한국어 보고서 · 정밀 코딩',
      gemini: '메인 실시간 구글 검색 · 긴 유튜브·대용량 PDF',
      perplexity: '출처 각주 빠른 교차 검증 보조 (무료 Pro 하루 3회 제한)',
      notebooklm: 'Gemini Notebook(구 NotebookLM) · PDF 50개 환각 없는 분석',
      'deepseek-web': '무료 고난도 수학·추론 (공개 데이터 전용)',
    },
  },
};

const JA_COPY: UiEnhancementsCopy = {
  ...EN_COPY,
  picker: {
    resetToMyPc: '自分のPCスペックに戻る',
    presetActiveBadge: 'プリセット体験中',
    clickAgainToResetHint: 'もう一度クリックすると解除され、自分のPCに戻ります',
    myPcDetectedTag: '自分のPC',
    toggleOpenLabel: '機種検索を開く',
    toggleCloseLabel: '閉じる',
    collapsedHint: '82機種のGPU・Mac・スマホ検索 / RAM・マルチGPU調整',
  },
  modelControls: {
    filterLabel: '実行状態フィルター',
    sortLabel: '並び替え',
    filters: {
      all: 'すべて',
      'runnable-only': '実行可能のみ',
      'optimal-only': '最適実行のみ',
      'too-heavy-only': 'スペック不足',
    },
    sorts: {
      popularity: 'おすすめ順（人気順）',
      'status-best': '快適度順（最適 → スペック不足）',
      'status-heavy': 'スペック不足優先（アップグレード比較）',
      'disk-asc': '必要容量が少ない順（軽量優先）',
      'disk-desc': '必要容量が大きい順（大型モデル優先）',
      'speed-best': '推定速度が速い順',
    },
    showingCount: (shown, total) => `${total}件中 ${shown}件を表示`,
    emptyTitle: 'この条件に一致するモデルがありません',
    emptyBody: 'フィルターを「すべて」に戻すか、無料クラウドAI黄金コンボをご覧ください。',
    resetFilterButton: 'すべてのモデルを表示',
  },
  homeComboPreview: {
    label: '0円無料AI 黄金コンボ連携フロー',
    summary: '1つの無料AIではすぐ上限に達するため、役割別に3〜4個を組み合わせるのが最適です：',
    steps: [
      { tool: 'Gemini 無料', role: 'Google検索・長文解析' },
      { tool: 'Gemini Notebook', role: 'PDF・議事録整理' },
      { tool: 'Claude + ChatGPT', role: '文章・コード交互利用' },
      { tool: 'ローカルAI', role: '機密データオフライン' },
    ],
  },
  cloudCombo: {
    recipes: [
      {
        id: 'work-study',
        badge: '組み合わせ1 · レポートと学習',
        title: '調査 → PDFに基づくノート → 原稿の仕上げ（$0/mo）',
        whyItWorks:
          'Gemini Freeで最新のウェブ情報を詳しく調べ、Perplexity FreeのPro検索の上限（1日3回）を避けます。Gemini Notebook（旧NotebookLM）で事実を確認し、ClaudeとChatGPT Freeを交互に使って原稿を整えます。',
        steps: [
          { tool: '① Gemini Free / ChatGPT Search', role: 'Pro検索の厳しい制限を避けてGoogleやウェブで最新情報を調査' },
          { tool: '② Gemini Notebook（無料）', role: 'PDFや文字起こしをアップロードして事実に基づく質疑応答' },
          { tool: '③ Claude + ChatGPT Free', role: '利用枠を使い分けて構成、文体、スライドを調整' },
        ],
      },
      {
        id: 'coding',
        badge: '組み合わせ2 · 開発者向け',
        title: '無制限のローカル自動補完＋最先端AIでのデバッグ（$0/mo）',
        whyItWorks:
          '日常の自動補完はPCで100%無料かつ無制限に使い、クラウドの無料枠は設計に関わる難しいバグの解決に残しておきます。',
        steps: [
          { tool: '① Qwen 2.5 Coder（ローカル）', role: 'VS Codeでオフラインの自動補完を無制限に利用' },
          { tool: '② Claude Free', role: '複雑なリファクタリングと設計レビュー' },
          { tool: '③ Gemini / ChatGPT Free', role: 'エラーログ、資料、長いコンテキストを確認' },
        ],
      },
      {
        id: 'privacy-hybrid',
        badge: '組み合わせ3 · 機密業務',
        title: '会議や機密文書のオフライン処理＋公開ウェブ情報の調査（$0/mo）',
        whyItWorks:
          '非公開の音声や社内原稿は端末に保存したまま、公開情報の調査にはウェブの最新情報を使えます。',
        steps: [
          { tool: '① Whisper Turbo（ローカル）', role: '会議をオフラインで無制限に文字起こし' },
          { tool: '② EXAONE / Qwen（ローカル）', role: '機密メモをオフラインで要約' },
          { tool: '③ Gemini + Gemini Notebook', role: 'ウェブの公開情報と外部のPDFを検証' },
        ],
      },
    ],
    whyTitle: 'なぜ単独ではなく「黄金コンボ（組み合わせ）」なのか？',
    whyBody:
      '無料プランは1サービスだけだとすぐ利用上限に達します。検索・PDF精読・文章作成/コーディング・機密処理の4役割を最も得意な無料AIで分担することで、月額0円でも有料プランに迫る実用性を実現できます。',
    recipesTitle: '目的別 0円黄金コンボ実践レシピ3選',
    roleBadgePrefix: 'コンボでの役割',
    serviceRoles: {
      chatgpt: '万能チャット・ChatGPT Search・上限分散',
      claude: '自然な日本語文書・高精度コーディング',
      gemini: '主力リアルタイムGoogle検索・長文PDF・動画要約',
      perplexity: '出典リンク補助確認（無料Proは1日約3回制限）',
      notebooklm: 'Gemini Notebook（旧NotebookLM）・PDF 50件の根拠分析',
      'deepseek-web': '無料推論・数学（公開データのみ推奨）',
    },
  },
};

const ES_COPY: UiEnhancementsCopy = {
  ...EN_COPY,
  picker: {
    resetToMyPc: 'Volver a mi PC',
    presetActiveBadge: 'Simulando equipo',
    clickAgainToResetHint: 'Haz clic de nuevo para volver a tu equipo real',
    myPcDetectedTag: 'Mi PC',
    toggleOpenLabel: 'Buscar dispositivo',
    toggleCloseLabel: 'Ocultar',
    collapsedHint: '82 GPUs, Macs y móviles · RAM y Multi-GPU manual',
  },
  modelControls: {
    filterLabel: 'Filtro de compatibilidad',
    sortLabel: 'Ordenar por',
    filters: {
      all: 'Todos',
      'runnable-only': 'Solo ejecutables',
      'optimal-only': 'Solo óptimos',
      'too-heavy-only': 'Hardware insuficiente',
    },
    sorts: {
      popularity: 'Recomendados (Popularidad)',
      'status-best': 'Mejor compatibilidad (Óptimo → Insuficiente)',
      'status-heavy': 'Más exigentes primero (Insuficiente → Óptimo)',
      'disk-asc': 'Menor espacio requerido primero',
      'disk-desc': 'Mayor espacio requerido primero',
      'speed-best': 'Mayor velocidad estimada',
    },
    showingCount: (shown, total) => `Mostrando ${shown} de ${total} modelos`,
    emptyTitle: 'No hay modelos con este filtro en esta categoría',
    emptyBody: 'Restablece el filtro o prueba el Combo Dorado 100% Gratis en la nube.',
    resetFilterButton: 'Ver todos los modelos',
  },
  homeComboPreview: {
    label: 'Flujo del Combo Dorado $0 (Trabajo en equipo)',
    summary: 'Combina varias IA gratuitas por tarea para evitar límites diarios:',
    steps: [
      { tool: 'Gemini Gratis', role: 'Búsqueda Google y PDF' },
      { tool: 'Gemini Notebook', role: 'Estudio de 50 PDF' },
      { tool: 'Claude + ChatGPT', role: 'Redacción y código' },
      { tool: 'IA Local', role: 'Archivos privados' },
    ],
  },
  cloudCombo: {
    recipes: [
      {
        id: 'work-study',
        badge: 'Combinación 1 · Informes y estudio',
        title: 'Investigación → Apuntes basados en PDF → Borrador revisado ($0/mo)',
        whyItWorks:
          'Investiga en la web en tiempo real con Gemini Free para evitar el límite de 3 búsquedas Pro al día de Perplexity Free. Comprueba los datos en Gemini Notebook (antes NotebookLM) y alterna Claude y ChatGPT Free para pulir tus borradores.',
        steps: [
          { tool: '① Gemini Free / ChatGPT Search', role: 'Investiga en Google y en la web sin los límites estrictos de Pro' },
          { tool: '② Gemini Notebook (gratis)', role: 'Sube PDF y transcripciones para obtener respuestas sin datos inventados' },
          { tool: '③ Claude + ChatGPT Free', role: 'Alterna las cuotas para mejorar la estructura, el tono y las diapositivas' },
        ],
      },
      {
        id: 'coding',
        badge: 'Combinación 2 · Desarrollo',
        title: 'Autocompletado local ilimitado y depuración con IA de vanguardia ($0/mo)',
        whyItWorks:
          'Usa el autocompletado 100% gratis y sin límites en tu PC y reserva las consultas gratuitas en la nube para errores complejos de arquitectura.',
        steps: [
          { tool: '① Qwen 2.5 Coder en local', role: 'Autocompletado ilimitado sin conexión en VS Code' },
          { tool: '② Claude Free', role: 'Refactorización compleja y revisión de arquitectura' },
          { tool: '③ Gemini / ChatGPT Free', role: 'Revisa registros de errores, documentación y contextos extensos' },
        ],
      },
      {
        id: 'privacy-hybrid',
        badge: 'Combinación 3 · Trabajo confidencial',
        title: 'Reuniones y documentos sensibles sin conexión e investigación en la web pública ($0/mo)',
        whyItWorks:
          'El audio privado y los borradores internos se quedan en tu disco y puedes consultar información pública actualizada en la web.',
        steps: [
          { tool: '① Whisper Turbo en local', role: 'Transcripción ilimitada de reuniones sin conexión' },
          { tool: '② EXAONE / Qwen en local', role: 'Resume notas confidenciales sin conexión' },
          { tool: '③ Gemini + Gemini Notebook', role: 'Verifica datos públicos de la web y PDF externos' },
        ],
      },
    ],
    serviceRoles: {
      chatgpt: 'Consultas cotidianas · ChatGPT Search · Alternancia de cuotas diarias',
      claude: 'Redacción natural · Programación · Refactorización',
      gemini: 'Búsqueda principal en tiempo real · Videos y PDF largos · Contenido multimodal',
      perplexity: 'Apoyo rápido para citas (Pro gratuito limitado a ~3/día)',
      notebooklm: 'Gemini Notebook (antes NotebookLM) · Análisis basado en 50 PDF',
      'deepseek-web': 'Matemáticas y razonamiento avanzados gratis (solo datos públicos)',
    },
    whyTitle: '¿Por qué un "Combo Dorado" y no una sola IA gratis?',
    whyBody:
      'Una sola IA gratuita agota rápido su límite diario. Al combinar 3 o 4 herramientas especializadas (búsqueda, PDFs, redacción/código e IA local offline), logras calidad casi profesional pagando $0/mes.',
    recipesTitle: '3 Recetas del Combo Dorado $0 listas para usar',
    roleBadgePrefix: 'Rol en el Combo',
  },
};

const HI_COPY: UiEnhancementsCopy = {
  ...EN_COPY,
  picker: {
    resetToMyPc: 'मेरे PC स्पेक्स पर लौटें',
    presetActiveBadge: 'प्रीसेट सिमुलेशन सक्रिय',
    clickAgainToResetHint: 'हटाने और अपने PC पर लौटने के लिए फिर क्लिक करें',
    myPcDetectedTag: 'मेरा PC',
    toggleOpenLabel: 'डिवाइस खोजें',
    toggleCloseLabel: 'बंद करें',
    collapsedHint: '82 GPU, Mac और फोन · RAM/Multi-GPU सेटिंग',
  },
  modelControls: {
    filterLabel: 'संगतता फ़िल्टर',
    sortLabel: 'क्रमबद्ध करें',
    filters: {
      all: 'सभी',
      'runnable-only': 'केवल चलने योग्य',
      'optimal-only': 'केवल सर्वोत्तम',
      'too-heavy-only': 'अधिक भारी',
    },
    sorts: {
      popularity: 'अनुशंसित (लोकप्रिय)',
      'status-best': 'सर्वोत्तम फिट (उत्कृष्ट → भारी)',
      'status-heavy': 'भारी मॉडल पहले',
      'disk-asc': 'कम स्टोरेज पहले (हल्के मॉडल)',
      'disk-desc': 'अधिक स्टोरेज पहले (बड़े मॉडल)',
      'speed-best': 'सबसे तेज़ अनुमानित गति',
    },
    showingCount: (shown, total) => `${total} में से ${shown} मॉडल दिख रहे हैं`,
    emptyTitle: 'इस फ़िल्टर से कोई मॉडल मेल नहीं खाता',
    emptyBody: 'सभी मॉडल देखने के लिए फ़िल्टर रीसेट करें या मुफ्त क्लाउड AI गोल्डन कॉम्बो देखें।',
    resetFilterButton: 'सभी मॉडल दिखाएं',
  },
};

const AR_COPY: UiEnhancementsCopy = {
  ...EN_COPY,
  picker: {
    resetToMyPc: 'العودة إلى مواصفات جهازي',
    presetActiveBadge: 'معاينة جهاز افتراضي',
    clickAgainToResetHint: 'انقر مرة أخرى لإلغاء التحديد والعودة إلى جهازك',
    myPcDetectedTag: 'جهازي',
    toggleOpenLabel: 'بحث عن جهاز',
    toggleCloseLabel: 'إخفاء',
    collapsedHint: '82 جهازاً وبطاقة رسومات · تعديل RAM و Multi-GPU',
  },
  modelControls: {
    filterLabel: 'تصفية التوافق',
    sortLabel: 'ترتيب حسب',
    filters: {
      all: 'الكل',
      'runnable-only': 'القابلة للتشغيل فقط',
      'optimal-only': 'الأمثل فقط',
      'too-heavy-only': 'المواصفات غير كافية',
    },
    sorts: {
      popularity: 'الموصى به (الأكثر شيوعاً)',
      'status-best': 'الأفضل توافقاً (أمثل ← غير كافٍ)',
      'status-heavy': 'الأثقل أولاً',
      'disk-asc': 'الأقل حجماً أولاً',
      'disk-desc': 'الأكبر حجماً أولاً',
      'speed-best': 'الأسرع تقديرياً',
    },
    showingCount: (shown, total) => `عرض ${shown} من أصل ${total} نماذج`,
    emptyTitle: 'لا توجد نماذج تطابق هذا التصفية في هذا القسم',
    emptyBody: 'أعد ضبط التصفية أو استخدم التوليفة الذهبية المجانية للذكاء الاصطناعي السحابي.',
    resetFilterButton: 'عرض جميع النماذج',
  },
};

const FR_COPY: UiEnhancementsCopy = {
  ...EN_COPY,
  picker: {
    resetToMyPc: 'Revenir à mon PC',
    presetActiveBadge: 'Simulation active',
    clickAgainToResetHint: 'Cliquez à nouveau pour revenir à votre matériel',
    myPcDetectedTag: 'Mon PC',
    toggleOpenLabel: 'Rechercher un appareil',
    toggleCloseLabel: 'Réduire',
    collapsedHint: '82 GPU, Mac et mobiles · RAM / Multi-GPU manuel',
  },
  modelControls: {
    filterLabel: 'Filtre de compatibilité',
    sortLabel: 'Trier par',
    filters: {
      all: 'Tous',
      'runnable-only': 'Exécutables uniquement',
      'optimal-only': 'Optimal uniquement',
      'too-heavy-only': 'Matériel insuffisant',
    },
    sorts: {
      popularity: 'Recommandés (Populaires)',
      'status-best': 'Meilleure compatibilité (Optimal → Trop lourd)',
      'status-heavy': 'Trop lourds en premier',
      'disk-asc': 'Stockage requis croissant (Légers)',
      'disk-desc': 'Stockage requis décroissant (Grands)',
      'speed-best': 'Vitesse estimée la plus rapide',
    },
    showingCount: (shown, total) => `${shown} sur ${total} modèles affichés`,
    emptyTitle: 'Aucun modèle ne correspond à ce filtre',
    emptyBody: 'Réinitialisez le filtre ou essayez le Combo Or 100 % gratuit dans le cloud.',
    resetFilterButton: 'Afficher tous les modèles',
  },
};

const DE_COPY: UiEnhancementsCopy = {
  ...EN_COPY,
  picker: {
    resetToMyPc: 'Zurück zu meinem PC',
    presetActiveBadge: 'Preset-Simulation aktiv',
    clickAgainToResetHint: 'Erneut klicken, um zu deiner eigenen Hardware zurückzukehren',
    myPcDetectedTag: 'Mein PC',
    toggleOpenLabel: 'Gerät suchen',
    toggleCloseLabel: 'Einklappen',
    collapsedHint: '82 GPUs, Macs & Handys · RAM / Multi-GPU anpassen',
  },
  modelControls: {
    filterLabel: 'Kompatibilitätsfilter',
    sortLabel: 'Sortieren nach',
    filters: {
      all: 'Alle',
      'runnable-only': 'Nur lauffähige',
      'optimal-only': 'Nur optimal',
      'too-heavy-only': 'Zu anspruchsvoll',
    },
    sorts: {
      popularity: 'Empfohlen (Beliebt)',
      'status-best': 'Beste Eignung (Optimal → Zu schwer)',
      'status-heavy': 'Anspruchsvollste zuerst',
      'disk-asc': 'Kleinster Speicherbedarf zuerst',
      'disk-desc': 'Größter Speicherbedarf zuerst',
      'speed-best': 'Schnellste geschätzte Leistung',
    },
    showingCount: (shown, total) => `${shown} von ${total} Modellen angezeigt`,
    emptyTitle: 'Keine Modelle entsprechen diesem Filter',
    emptyBody: 'Setze den Filter zurück oder nutze die 100 % kostenlose Cloud-KI-Kombi.',
    resetFilterButton: 'Alle Modelle anzeigen',
  },
};

const PT_COPY: UiEnhancementsCopy = {
  ...EN_COPY,
  picker: {
    resetToMyPc: 'Voltar para meu PC',
    presetActiveBadge: 'Simulando dispositivo',
    clickAgainToResetHint: 'Clique novamente para desmarcar e voltar ao seu PC',
    myPcDetectedTag: 'Meu PC',
    toggleOpenLabel: 'Buscar dispositivo',
    toggleCloseLabel: 'Recolher',
    collapsedHint: '82 GPUs, Macs e celulares · RAM / Multi-GPU manual',
  },
  modelControls: {
    filterLabel: 'Filtro de compatibilidade',
    sortLabel: 'Ordenar por',
    filters: {
      all: 'Todos',
      'runnable-only': 'Apenas executáveis',
      'optimal-only': 'Apenas ótimos',
      'too-heavy-only': 'Hardware insuficiente',
    },
    sorts: {
      popularity: 'Recomendados (Populares)',
      'status-best': 'Melhor ajuste (Ótimo → Pesado)',
      'status-heavy': 'Mais pesados primeiro',
      'disk-asc': 'Menor espaço em disco primeiro',
      'disk-desc': 'Maior espaço em disco primeiro',
      'speed-best': 'Maior velocidade estimada',
    },
    showingCount: (shown, total) => `Mostrando ${shown} de ${total} modelos`,
    emptyTitle: 'Nenhum modelo corresponde a este filtro',
    emptyBody: 'Redefina o filtro ou confira o Combo de Ouro 100% Gratuito na nuvem.',
    resetFilterButton: 'Mostrar todos os modelos',
  },
};

const IT_COPY: UiEnhancementsCopy = {
  ...EN_COPY,
  picker: {
    resetToMyPc: 'Torna al mio PC',
    presetActiveBadge: 'Simulazione preset attiva',
    clickAgainToResetHint: 'Clicca di nuovo per deselezionare e tornare al tuo PC',
    myPcDetectedTag: 'Il mio PC',
    toggleOpenLabel: 'Cerca dispositivo',
    toggleCloseLabel: 'Comprimi',
    collapsedHint: '82 GPU, Mac e smartphone · RAM / Multi-GPU manuale',
  },
  modelControls: {
    filterLabel: 'Filtro compatibilità',
    sortLabel: 'Ordina per',
    filters: {
      all: 'Tutti',
      'runnable-only': 'Solo eseguibili',
      'optimal-only': 'Solo ottimali',
      'too-heavy-only': 'Troppo pesanti',
    },
    sorts: {
      popularity: 'Consigliati (Popolari)',
      'status-best': 'Migliore compatibilità (Ottimale → Pesante)',
      'status-heavy': 'Più pesanti prima',
      'disk-asc': 'Spazio richiesto crescente (Leggeri)',
      'disk-desc': 'Spazio richiesto decrescente (Grandi)',
      'speed-best': 'Velocità stimata più alta',
    },
    showingCount: (shown, total) => `Visualizzati ${shown} di ${total} modelli`,
    emptyTitle: 'Nessun modello corrisponde a questo filtro',
    emptyBody: 'Reimposta il filtro o prova la Combo d’Oro Cloud AI 100% gratuita.',
    resetFilterButton: 'Mostra tutti i modelli',
  },
};

const ZH_CN_COPY: UiEnhancementsCopy = {
  ...EN_COPY,
  picker: {
    resetToMyPc: '恢复我的电脑配置',
    presetActiveBadge: '正在模拟所选设备',
    clickAgainToResetHint: '再次点击可取消选择并回到你的真实设备',
    myPcDetectedTag: '我的设备',
    toggleOpenLabel: '按型号搜索 / 切换设备',
    toggleCloseLabel: '收起',
    collapsedHint: '82 款显卡、Mac 与手机 · 支持自定义内存 / 多卡',
  },
  modelControls: {
    filterLabel: '兼容性筛选',
    sortLabel: '排序方式',
    filters: {
      all: '全部',
      'runnable-only': '仅看可运行',
      'optimal-only': '仅看流畅推荐',
      'too-heavy-only': '显存不足',
    },
    sorts: {
      popularity: '默认推荐（热门）',
      'status-best': '适配度优先（流畅 → 不足）',
      'status-heavy': '高配置优先（不足 → 流畅）',
      'disk-asc': '占用最小 / 轻量优先',
      'disk-desc': '参数更大 / 重量优先',
      'speed-best': '预估速度最快优先',
    },
    showingCount: (shown, total) => `共 ${total} 个模型，当前显示 ${shown} 个`,
    emptyTitle: '当前筛选条件下暂无匹配模型',
    emptyBody: '请重置筛选查看全部模型，或直接试用 100% 免费云端 AI 组合。',
    resetFilterButton: '显示全部模型',
  },
  homeComboPreview: {
    label: '推荐 0 元云端 + 本地黄金组合',
    summary: '按任务拆分到不同免费 AI，绕开单一平台每日限额：',
    steps: [
      { tool: 'DeepSeek / 通义千问', role: '国内直连免费主力对话与推理' },
      { tool: 'Kimi / Gemini Notebook', role: '超长 PDF 资料精读' },
      { tool: 'Claude / ChatGPT', role: '国际润色写作与代码辅助' },
      { tool: '本地 AI (Ollama)', role: '隐私文档 100% 离线处理' },
    ],
  },
};

const ZH_TW_COPY: UiEnhancementsCopy = {
  ...EN_COPY,
  picker: {
    resetToMyPc: '恢復我的電腦規格',
    presetActiveBadge: '正在模擬所選裝置',
    clickAgainToResetHint: '再次點擊即可取消並回到你的真實規格',
    myPcDetectedTag: '我的裝置',
    toggleOpenLabel: '依名稱搜尋 / 切換裝置',
    toggleCloseLabel: '收合',
    collapsedHint: '82 款顯示卡、Mac 與手機 · 支援自訂記憶體 / 多顯卡',
  },
  modelControls: {
    filterLabel: '相容性篩選',
    sortLabel: '排序方式',
    filters: {
      all: '全部',
      'runnable-only': '僅看可執行',
      'optimal-only': '僅看最佳流暢',
      'too-heavy-only': '規格不足',
    },
    sorts: {
      popularity: '推薦順序（熱門）',
      'status-best': '最佳相容優先（流暢 → 不足）',
      'status-heavy': '需求最高優先（不足 → 流暢）',
      'disk-asc': '硬碟空間最小優先',
      'disk-desc': '硬碟空間最大優先',
      'speed-best': '預估速度最快優先',
    },
    showingCount: (shown, total) => `共 ${total} 個模型，顯示 ${shown} 個`,
    emptyTitle: '此分類中沒有符合篩選條件的模型',
    emptyBody: '請重設篩選查看所有模型，或試用 100% 免費雲端 AI 黃金組合。',
    resetFilterButton: '顯示全部模型',
  },
};

const VI_COPY: UiEnhancementsCopy = {
  ...EN_COPY,
  picker: {
    resetToMyPc: 'Quay lại PC của tôi',
    presetActiveBadge: 'Đang mô phỏng thiết bị',
    clickAgainToResetHint: 'Nhấp lại để bỏ chọn và quay về cấu hình máy của bạn',
    myPcDetectedTag: 'Máy của tôi',
    toggleOpenLabel: 'Tìm / Đổi thiết bị',
    toggleCloseLabel: 'Thu gọn',
    collapsedHint: '82 GPU, Mac & Điện thoại · Tùy chỉnh RAM / Multi-GPU',
  },
  modelControls: {
    filterLabel: 'Lọc tương thích',
    sortLabel: 'Sắp xếp',
    filters: {
      all: 'Tất cả',
      'runnable-only': 'Chỉ chạy được',
      'optimal-only': 'Chỉ tối ưu',
      'too-heavy-only': 'Quá nặng',
    },
    sorts: {
      popularity: 'Đề xuất (Phổ biến)',
      'status-best': 'Phù hợp nhất (Tối ưu → Nặng)',
      'status-heavy': 'Nặng nhất trước',
      'disk-asc': 'Nhẹ nhất / Ít dung lượng nhất',
      'disk-desc': 'Dung lượng lớn nhất trước',
      'speed-best': 'Tốc độ ước tính nhanh nhất',
    },
    showingCount: (shown, total) => `Hiển thị ${shown} / ${total} mô hình`,
    emptyTitle: 'Không có mô hình nào khớp bộ lọc này',
    emptyBody: 'Đặt lại bộ lọc để xem tất cả, hoặc dùng Combo Cloud AI miễn phí 100%.',
    resetFilterButton: 'Hiện tất cả mô hình',
  },
};

const ID_COPY: UiEnhancementsCopy = {
  ...EN_COPY,
  picker: {
    resetToMyPc: 'Kembali ke PC Saya',
    presetActiveBadge: 'Simulasi Preset Aktif',
    clickAgainToResetHint: 'Klik lagi untuk membatalkan dan kembali ke spek PC Anda',
    myPcDetectedTag: 'PC Saya',
    toggleOpenLabel: 'Cari / Ganti Perangkat',
    toggleCloseLabel: 'Tutup',
    collapsedHint: '82 GPU, Mac & HP · Atur RAM / Multi-GPU manual',
  },
  modelControls: {
    filterLabel: 'Filter Kompatibilitas',
    sortLabel: 'Urutkan',
    filters: {
      all: 'Semua',
      'runnable-only': 'Bisa Jalan Saja',
      'optimal-only': 'Optimal Saja',
      'too-heavy-only': 'Terlalu Berat',
    },
    sorts: {
      popularity: 'Rekomendasi (Populer)',
      'status-best': 'Paling Cocok (Optimal → Berat)',
      'status-heavy': 'Paling Berat Dulu',
      'disk-asc': 'Ukuran Terkecil / Paling Ringan',
      'disk-desc': 'Ukuran Terbesar Dulu',
      'speed-best': 'Estimasi Tercepat',
    },
    showingCount: (shown, total) => `Menampilkan ${shown} dari ${total} model`,
    emptyTitle: 'Tidak ada model yang cocok dengan filter ini',
    emptyBody: 'Reset filter untuk melihat semua model, atau coba Combo Cloud AI 100% Gratis.',
    resetFilterButton: 'Tampilkan Semua Model',
  },
};

const TH_COPY: UiEnhancementsCopy = {
  ...EN_COPY,
  picker: {
    resetToMyPc: 'กลับไปใช้สเปกเครื่องฉัน',
    presetActiveBadge: 'กำลังจำลองรุ่นที่เลือก',
    clickAgainToResetHint: 'คลิกซ้ำเพื่อยกเลิกและกลับไปใช้สเปกเครื่องจริงของคุณ',
    myPcDetectedTag: 'เครื่องของฉัน',
    toggleOpenLabel: 'ค้นหา / เปลี่ยนอุปกรณ์',
    toggleCloseLabel: 'ซ่อน',
    collapsedHint: '82 การ์ดจอ, Mac และมือถือ · ปรับ RAM / Multi-GPU เองได้',
  },
  modelControls: {
    filterLabel: 'ตัวกรองความเข้ากันได้',
    sortLabel: 'เรียงตาม',
    filters: {
      all: 'ทั้งหมด',
      'runnable-only': 'เฉพาะที่รันได้',
      'optimal-only': 'เฉพาะที่ลื่นที่สุด',
      'too-heavy-only': 'สเปกไม่พอ',
    },
    sorts: {
      popularity: 'แนะนำ (ยอดนิยม)',
      'status-best': 'เข้ากันดีที่สุด (ลื่น → ไม่พอ)',
      'status-heavy': 'สเปกสูงก่อน (ไม่พอ → ลื่น)',
      'disk-asc': 'ไฟล์เล็กสุด / เบาสุดก่อน',
      'disk-desc': 'ไฟล์ใหญ่สุดก่อน',
      'speed-best': 'ความเร็วโดยประมาณสูงสุด',
    },
    showingCount: (shown, total) => `แสดง ${shown} จาก ${total} โมเดล`,
    emptyTitle: 'ไม่พบโมเดลที่ตรงกับตัวกรองนี้',
    emptyBody: 'รีเซ็ตตัวกรองเพื่อดูทั้งหมด หรือลองใช้ชุด Cloud AI ฟรี 100%',
    resetFilterButton: 'แสดงโมเดลทั้งหมด',
  },
};

const COPY_BY_LOCALE: Record<Locale, UiEnhancementsCopy> = {
  en: EN_COPY,
  ko: KO_COPY,
  ja: JA_COPY,
  'zh-cn': ZH_CN_COPY,
  'zh-tw': ZH_TW_COPY,
  vi: VI_COPY,
  id: ID_COPY,
  th: TH_COPY,
  es: ES_COPY,
  hi: HI_COPY,
  ar: AR_COPY,
  fr: FR_COPY,
  de: DE_COPY,
  pt: PT_COPY,
  it: IT_COPY,
};

export function getUiEnhancementsCopy(locale: Locale): UiEnhancementsCopy {
  return COPY_BY_LOCALE[locale] ?? EN_COPY;
}
