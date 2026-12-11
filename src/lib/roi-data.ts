import type { Locale, LocalizedString } from '@/types/schema';

export interface HardwareRoiPreset {
  deviceSlug: string;
  tierTag: LocalizedString;
  priceKrw: number;
  priceUsd: number;
  loadWatts: number;
  idleWatts: number;
  maxModelSummary: LocalizedString;
  cloudEquivalentSummary: LocalizedString;
  bestFor: LocalizedString;
  caveat: LocalizedString;
}

export interface CloudSubscriptionPreset {
  id: string;
  label: LocalizedString;
  detail: LocalizedString;
  monthlyKrw: number;
  monthlyUsd: number;
}

export interface RoiMatchupPreset {
  id: string;
  label: LocalizedString;
  primarySlug: string;
  compareSlug: string;
  cloudPresetId: string;
}

export const HARDWARE_ROI_PRESETS: HardwareRoiPreset[] = [
  {
    deviceSlug: 'mac-mini-m4-16gb',
    tierTag: {
      en: 'Entry Silent Starter',
      ko: '입문 초가성비 맥미니',
      ja: '入門・高コスパ静音',
      es: 'Entrada silenciosa',
    },
    priceKrw: 890000,
    priceUsd: 599,
    loadWatts: 25,
    idleWatts: 5,
    maxModelSummary: {
      en: '7B–9B Q4_K_M (~11.2GB usable)',
      ko: '7B~9B Q4_K_M 쾌적 (가용 ~11.2GB)',
      ja: '7B〜9B Q4_K_M快適（安全枠 ~11.2GB）',
      es: '7B–9B Q4_K_M (~11.2GB útiles)',
    },
    cloudEquivalentSummary: {
      en: '≈ ChatGPT-4o mini / Gemini Flash (Offline)',
      ko: '≈ ChatGPT-4o mini · EXAONE 3.5 오프라인',
      ja: '≈ ChatGPT-4o mini / Gemini Flash（オフライン）',
      es: '≈ ChatGPT-4o mini / Gemini Flash offline',
    },
    bestFor: {
      en: 'Private daily notes, PDF summaries, Whisper STT, and whisper-quiet 24/7 entry Local AI.',
      ko: '개인 문서 요약, 음성 받아쓰기(Whisper), 전기료 걱정 없는 무소음 로컬 AI 첫 입문.',
      ja: '機密メモ・PDF要約・音声文字起こしを静音＆省電力で始める最初の1台。',
      es: 'Resúmenes privados de PDF, transcripción Whisper y primer equipo silencioso de IA local.',
    },
    caveat: {
      en: '16GB unified memory hits a wall at 14B+ models; pair with $0 Free Cloud AI for heavy reasoning.',
      ko: '14B 이상 대형 모델은 벅차므로 무거운 추론은 무료 클라우드 AI와 하이브리드로 병행해야 합니다.',
      ja: '14B以上はメモリ不足になりやすいため、重い推論は無料クラウドとの併用が前提です。',
      es: '16GB se quedan cortos para modelos de 14B+; combínalo con capas gratuitas en la nube.',
    },
  },
  {
    deviceSlug: 'mac-mini-m4-24gb',
    tierTag: {
      en: 'Best Entry Value',
      ko: '맥미니 입문 베스트',
      ja: '入門ベストバランス',
      es: 'Mejor equilibrio inicial',
    },
    priceKrw: 1290000,
    priceUsd: 799,
    loadWatts: 28,
    idleWatts: 5,
    maxModelSummary: {
      en: '14B Q4_K_M Smooth (~16.8GB usable)',
      ko: '14B 추론·코딩 쾌적 (가용 ~16.8GB)',
      ja: '14B推論・開発が快適（安全枠 ~16.8GB）',
      es: '14B fluido para código y chat (~16.8GB útiles)',
    },
    cloudEquivalentSummary: {
      en: '≈ OpenAI o3-mini (Light) / ChatGPT-4o Coding',
      ko: '≈ DeepSeek-R1 14B · Qwen 14B 코딩급',
      ja: '≈ OpenAI o3-mini（軽量） / 14B開発級',
      es: '≈ OpenAI o3-mini (ligero) / 14B de código',
    },
    bestFor: {
      en: 'Sweet-spot entry machine for 14B reasoning/coding models with tiny electricity bills (~$2/mo).',
      ko: '14B급 추론·코딩 모델을 24시간 켜둬도 월 전기료 2~3천 원대인 가장 실속 있는 맥 입문기.',
      ja: '14Bモデルを24時間動かしても電気代が数百円台の最も実用的なMac入門機。',
      es: 'Punto dulce para modelos de 14B con factura eléctrica mínima incluso encendido 24/7.',
    },
    caveat: {
      en: '120 GB/s bandwidth keeps 14B speeds around ~8 tok/s — readable, not instant like RTX GPUs.',
      ko: '대역폭이 120 GB/s라 14B 모델 생성 속도는 읽기 편한 수준(~8 tok/s)이며, 이미지 생성은 느립니다.',
      ja: '帯域幅120 GB/sのため14Bは約8 tok/sと読書ペース。画像生成はNVIDIA GPUに劣ります。',
      es: 'Con 120 GB/s los modelos 14B rondan ~8 tok/s: cómodos para leer, pero menos rápidos que una RTX.',
    },
  },
  {
    deviceSlug: 'mac-mini-m4-pro-64gb',
    tierTag: {
      en: 'Silent 32B/70B Sweet Spot',
      ko: '32B·70B 가성비 스위트스팟',
      ja: '32B・70B静音スイートスポット',
      es: 'Punto dulce 32B/70B',
    },
    priceKrw: 3190000,
    priceUsd: 1999,
    loadWatts: 45,
    idleWatts: 7,
    maxModelSummary: {
      en: '32B Long Context + 70B MLX (~44.8GB usable)',
      ko: '32B 풀컨텍스트 + 70B MLX 진입 (가용 ~44.8GB)',
      ja: '32B長文快適＋70B MLX対応（安全枠 ~44.8GB）',
      es: '32B contexto largo + entrada 70B MLX (~44.8GB útiles)',
    },
    cloudEquivalentSummary: {
      en: '≈ Claude 3.5 Sonnet / ChatGPT-4o (Private)',
      ko: '≈ Claude 3.5 Sonnet · ChatGPT-4o급 로컬 코딩',
      ja: '≈ Claude 3.5 Sonnet / ChatGPT-4o級ローカル',
      es: '≈ Claude 3.5 Sonnet / ChatGPT-4o local',
    },
    bestFor: {
      en: 'Developers & creators who want a palm-sized 24/7 home AI server for 32B coding agents and private RAG.',
      ko: '32B 코딩 에이전트·사내 문서 RAG를 소음과 전기료 부담 없이 24시간 돌릴 개발자·1인 기업.',
      ja: '32Bコーディングエージェントや社内RAGを省電力・静音で常時稼働させたい開発者。',
      es: 'Desarrolladores que buscan un servidor doméstico silencioso 24/7 para agentes 32B y RAG privado.',
    },
    caveat: {
      en: '273 GB/s makes 70B models slow (~4 tok/s); shines brightest on 14B–32B and MoE models.',
      ko: '70B 모델은 올라가지만 273 GB/s 한계로 느리며, 14B~32B·MoE 모델에서 가장 빛납니다.',
      ja: '70Bも載りますが273 GB/sでは遅め。14B〜32BやMoEモデル運用で最も輝きます。',
      es: 'Los modelos 70B corren lentos a 273 GB/s; brilla especialmente en modelos de 14B–32B y MoE.',
    },
  },
  {
    deviceSlug: 'macbook-pro-m4-max-64gb',
    tierTag: {
      en: 'Portable 64GB Powerhouse',
      ko: '휴대용 64GB 최강 맥북',
      ja: '持ち運べる64GB最強ノート',
      es: 'Portátil 64GB de élite',
    },
    priceKrw: 5690000,
    priceUsd: 3699,
    loadWatts: 65,
    idleWatts: 8,
    maxModelSummary: {
      en: '32B Fast (546 GB/s) + 70B MLX (~44.8GB usable)',
      ko: '32B 고속(546 GB/s) + 70B MLX (가용 ~44.8GB)',
      ja: '32B高速（546 GB/s）＋70B MLX（安全枠 ~44.8GB）',
      es: '32B veloz (546 GB/s) + 70B MLX (~44.8GB útiles)',
    },
    cloudEquivalentSummary: {
      en: '≈ Portable Claude 3.5 Sonnet / Offline Coding',
      ko: '≈ 비행기·카페에서도 돌아가는 32B~70B AI 워크스테이션',
      ja: '≈ 移動先でも動く32B〜70BオフラインAI環境',
      es: '≈ Estación IA portátil 32B–70B sin conexión',
    },
    bestFor: {
      en: 'Engineers & travelers who need 546 GB/s speed on battery anywhere without cloud data leaks.',
      ko: '외근·출장이 잦은 개발자·영상 편집자 등 노트북 1대로 업무와 고속 로컬 AI를 모두 해결할 분.',
      ja: '出張先やカフェでも546 GB/sの高速ローカルAIと開発作業を1台で完結させたいプロ向け。',
      es: 'Profesionales en movimiento que necesitan 546 GB/s y privacidad total en un portátil.',
    },
    caveat: {
      en: 'High upfront laptop premium; purely for stationary Local AI, Mac Studio offers double the RAM for similar money.',
      ko: '노트북 프리미엄이 높아 고정형 로컬 AI 전용이라면 같은 예산으로 맥 스튜디오 128GB가 2배 유리합니다.',
      ja: 'ノートPC価格が上乗せされるため、据え置きAI専用なら同予算でMac Studio 128GBが有利です。',
      es: 'Pagas prima de portabilidad; para escritorio fijo, Mac Studio ofrece el doble de RAM por precio similar.',
    },
  },
  {
    deviceSlug: 'mac-studio-m5-max-128gb',
    tierTag: {
      en: '70B+ Single-User King',
      ko: '단일 70B+ 챗봇·코딩 끝판왕',
      ja: '70B+単一ユーザー最強機',
      es: 'Rey 70B+ para usuario único',
    },
    priceKrw: 5790000,
    priceUsd: 3799,
    loadWatts: 95,
    idleWatts: 12,
    maxModelSummary: {
      en: '70B–120B Fast (614 GB/s · ~89.6GB usable)',
      ko: '70B~120B 고속 추론 (614 GB/s · 가용 ~89.6GB)',
      ja: '70B〜120B高速推論（614 GB/s・安全枠 ~89.6GB）',
      es: '70B–120B veloz (614 GB/s · ~89.6GB útiles)',
    },
    cloudEquivalentSummary: {
      en: '≈ Private Frontier 70B+ / Multi-Agent Team Hub',
      ko: '≈ 프론티어 70B+ · 멀티 코딩 에이전트 사내 서버',
      ja: '≈ プライベート70B+フロンティア級・チームハブ',
      es: '≈ Servidor privado 70B+ / Hub multi-agente',
    },
    bestFor: {
      en: 'Users who want the fastest quiet desktop for 70B+ chat, coding, and multi-model Apple MLX at half DGX Spark street cost.',
      ko: 'CUDA 파인튜닝 없이 70B+ 초거대 모델 챗봇·코딩 속도와 가성비를 최우선으로 두는 개인·소규모 팀.',
      ja: 'CUDA学習が不要で、70B+モデルの応答速度とコスパを最優先する個人・小規模チームに最適。',
      es: 'Quienes priorizan máxima velocidad de tokens en 70B+ y silencio frente al sobreprecio de DGX Spark.',
    },
    caveat: {
      en: 'No native NVIDIA CUDA or TensorRT-LLM; slower than RTX 5090 for heavy diffusion/video generation.',
      ko: '네이티브 NVIDIA CUDA·Unsloth 파인튜닝이 불가하며, 이미지·영상 생성 속도는 RTX 5090보다 느립니다.',
      ja: 'ネイティブCUDA非対応のため、大規模ファインチューニングや動画生成はNVIDIA機に譲ります。',
      es: 'Sin CUDA nativo ni TensorRT-LLM; más lento que una RTX 5090 en generación intensiva de vídeo.',
    },
  },
  {
    deviceSlug: 'nvidia-dgx-spark-128gb',
    tierTag: {
      en: 'CUDA · FP4 200B · Fine-Tuning',
      ko: 'CUDA · 파인튜닝 · FP4 200B 전용',
      ja: 'CUDA・学習・FP4 200B専用',
      es: 'CUDA · FP4 200B · Fine-Tuning',
    },
    priceKrw: 9500000,
    priceUsd: 4699,
    loadWatts: 170,
    idleWatts: 25,
    maxModelSummary: {
      en: '70B Fine-Tuning / up to 200B FP4 (~89.6GB safe)',
      ko: '70B 로컬 파인튜닝 · FP4 최대 200B 추론 (128GB 통합)',
      ja: '70B学習・FP4最大200B推論（128GBユニファイド）',
      es: 'Fine-tuning 70B / inferencia FP4 hasta 200B (128GB)',
    },
    cloudEquivalentSummary: {
      en: '≈ Dedicated CUDA AI Research Lab + 2-Node Cluster',
      ko: '≈ 전용 NVIDIA CUDA AI 연구실 · NeMo/TensorRT 개발기',
      ja: '≈ 専用NVIDIA CUDA AI研究環境・2台256GB連携',
      es: '≈ Laboratorio NVIDIA CUDA dedicado + clúster 2 nodos',
    },
    bestFor: {
      en: 'AI engineers, startups & labs needing native CUDA, 70B LoRA fine-tuning, TensorRT-LLM NVFP4, and 2-unit 256GB ConnectX-7 clustering.',
      ko: '네이티브 CUDA·Unsloth/NeMo 파인튜닝·TensorRT-LLM FP4 프로토타이핑·2대 직결(256GB)이 필요한 AI 개발자·기업.',
      ja: 'CUDA開発・70Bファインチューニング・TensorRT-LLM検証・2台接続（256GB）が必要な企業・研究者向け。',
      es: 'Ingenieros y laboratorios que requieren CUDA nativo, fine-tuning 70B, NVFP4 y clúster ConnectX-7.',
    },
    caveat: {
      en: '2026 street prices rose ($4,699+ / ~₩9.5M+ in Korea) while 273 GB/s bandwidth trails Mac Studio in single-user chat; poor ROI vs $20/mo cloud.',
      ko: '2026년 메모리 수급으로 국내 실구매가가 950만 원 이상으로 높고, 273 GB/s 대역폭 한계로 단순 챗봇 가성비는 맥 스튜디오·클라우드에 크게 밀립니다.',
      ja: '2026年の価格上昇に加え帯域幅は273 GB/s。単純な個人チャット目的ならクラウド課金やMac Studioが遥かに高コスパです。',
      es: 'Precio de calle elevado en 2026 y ancho de banda de 273 GB/s: mal ROI si solo reemplazas suscripciones de $20/mes.',
    },
  },
  {
    deviceSlug: 'rtx-3060-12gb',
    tierTag: {
      en: 'Budget CUDA PC Build',
      ko: '가성비 윈도우 CUDA 입문 PC',
      ja: '格安CUDA入門PC構成',
      es: 'PC CUDA económica',
    },
    priceKrw: 1100000,
    priceUsd: 750,
    loadWatts: 220,
    idleWatts: 55,
    maxModelSummary: {
      en: '7B–14B Fast CUDA + SDXL (~11GB usable VRAM)',
      ko: '7B~14B 고속 CUDA + SDXL 이미지 (가용 ~11GB)',
      ja: '7B〜14B高速CUDA＋SDXL画像生成（安全枠 ~11GB）',
      es: '7B–14B CUDA veloz + imágenes SDXL (~11GB VRAM útil)',
    },
    cloudEquivalentSummary: {
      en: '≈ Fast 14B Local Chat + Unlimited SDXL Images',
      ko: '≈ 빠른 8B~14B 챗봇 + 무제한 SDXL 이미지 생성',
      ja: '≈ 高速8B〜14Bチャット＋無制限SDXL画像生成',
      es: '≈ Chat local rápido 8B–14B + imágenes SDXL ilimitadas',
    },
    bestFor: {
      en: 'Windows users who want cheap CUDA speed (360 GB/s), gaming, and local Stable Diffusion/FLUX drafts on a budget.',
      ko: '게임·이미지 생성(SDXL/ComfyUI)과 8B~14B 고속 로컬 챗봇을 100만 원대 조립 PC로 입문할 분.',
      ja: 'ゲームとComfyUI画像生成・8B〜14B高速チャットを低予算Windows PCで両立したい方。',
      es: 'Usuarios de Windows que combinan gaming, Stable Diffusion y LLMs de 8B–14B con presupuesto ajustado.',
    },
    caveat: {
      en: 'Full desktop consumes ~8x the electricity of Mac mini M4; 12GB VRAM cannot fit 32B models cleanly.',
      ko: '맥미니 대비 소비전력이 약 8배 높고 팬 소음이 있으며, 32B 이상 대형 모델은 VRAM이 부족합니다.',
      ja: 'Mac miniより消費電力が約8倍高く、32B級大型モデルはVRAM不足で載りません。',
      es: 'Consume ~8x más electricidad que un Mac mini M4 y 12GB de VRAM no bastan para modelos de 32B.',
    },
  },
  {
    deviceSlug: 'rtx-5090-32gb',
    tierTag: {
      en: 'Flagship Speed & Image/Video',
      ko: '초고속 32GB CUDA·이미지·영상 끝판왕',
      ja: '爆速32GB CUDA・画像動画最強',
      es: 'Tope de gama CUDA 32GB',
    },
    priceKrw: 5600000,
    priceUsd: 3800,
    loadWatts: 580,
    idleWatts: 75,
    maxModelSummary: {
      en: '32B Blazing (1792 GB/s) + FLUX Dev / Video (~31GB)',
      ko: '32B 초고속(1792 GB/s) + FLUX·영상 생성 (가용 ~31GB)',
      ja: '32B爆速（1792 GB/s）＋FLUX・動画生成（安全枠 ~31GB）',
      es: '32B ultrarrápido (1792 GB/s) + FLUX/Vídeo (~31GB)',
    },
    cloudEquivalentSummary: {
      en: '≈ Midjourney Pro + Runway Draft + Ultra-Fast 32B',
      ko: '≈ 무제한 FLUX 고화질 + AI 영상 + 초고속 32B 코딩',
      ja: '≈ 無制限FLUX高画質＋動画生成＋爆速32Bコーディング',
      es: '≈ Midjourney ilimitado + Vídeo IA + 32B ultrarrápido',
    },
    bestFor: {
      en: 'Creators generating hundreds of FLUX/ComfyUI images, local AI video clips, and instant 32B responses.',
      ko: 'FLUX 고화질 이미지·AI 영상(Wan/LTX) 대량 생성과 100 tok/s급 체감 속도가 필요한 크리에이터·개발자.',
      ja: 'FLUX画像やAI動画を大量生成し、32Bモデルを爆速で回したいクリエイター・開発者向け。',
      es: 'Creadores que generan cientos de imágenes FLUX, clips de vídeo IA y requieren velocidad instantánea.',
    },
    caveat: {
      en: 'High 580W system power draw and heat; 32GB VRAM caps dense models below 70B without multi-GPU.',
      ko: '풀로드 약 580W의 높은 전력·발열이 단점이며, 단일 카드로는 70B 대형 LLM을 통째로 올리기 어렵습니다.',
      ja: '約580Wの高消費電力と発熱が課題。単体では70BモデルをVRAM内に収められません。',
      es: 'Alto consumo (580W) y calor; con 32GB de VRAM una sola tarjeta no carga modelos densos de 70B.',
    },
  },
];

export const CLOUD_SUBSCRIPTION_PRESETS: CloudSubscriptionPreset[] = [
  {
    id: 'single-20',
    label: {
      en: '1 Pro Plan ($20/mo)',
      ko: '기본 유료 1개 (월 2.9만 원 · $20)',
      ja: '有料1プラン（月$20）',
      es: '1 plan Pro ($20/mes)',
    },
    detail: {
      en: 'ChatGPT Plus, Claude Pro, or Google AI Pro (1 subscription)',
      ko: 'ChatGPT Plus · Claude Pro · Google AI Pro 중 1개 구독',
      ja: 'ChatGPT Plus / Claude Pro / Google AI Pro のいずれか1つ',
      es: 'ChatGPT Plus, Claude Pro o Google AI Pro (1 suscripción)',
    },
    monthlyKrw: 29000,
    monthlyUsd: 20,
  },
  {
    id: 'dual-40',
    label: {
      en: '2 Plans ($40/mo)',
      ko: '실무 2개 조합 (월 5.8만 원 · $40)',
      ja: '実務2プラン併用（月$40）',
      es: '2 planes combinados ($40/mes)',
    },
    detail: {
      en: 'ChatGPT + Claude or Cursor Pro + AI Assistant',
      ko: 'ChatGPT + Claude 또는 Cursor Pro + 일반 AI 2개 동시 구독',
      ja: 'ChatGPT + Claude、またはCursor Pro + 汎用AIの2つ併用',
      es: 'ChatGPT + Claude o Cursor Pro + asistente principal',
    },
    monthlyKrw: 58000,
    monthlyUsd: 40,
  },
  {
    id: 'heavy-100',
    label: {
      en: 'Heavy Builder ($100/mo)',
      ko: '헤비 개발·제작 (월 14.5만 원 · $100)',
      ja: 'ヘビー開発者（月$100）',
      es: 'Uso intensivo / API ($100/mes)',
    },
    detail: {
      en: 'Claude Max / Cursor + API tokens + Image/Video credits',
      ko: 'Claude Max · 코딩 에이전트 API · 이미지/영상 크레딧 합산',
      ja: 'Claude Max・開発API・画像/動画生成クレジット合算',
      es: 'Claude Max / Cursor + tokens de API + créditos de imagen/vídeo',
    },
    monthlyKrw: 145000,
    monthlyUsd: 100,
  },
  {
    id: 'pro-200',
    label: {
      en: 'Power / Small Team ($200/mo)',
      ko: '최상위 프로 · 팀 (월 29만 원 · $200)',
      ja: '最上位プロ・小規模チーム（月$200）',
      es: 'Pro máximo / Equipo ($200/mes)',
    },
    detail: {
      en: 'ChatGPT Pro / Claude Max 20x / Small team API spend',
      ko: 'ChatGPT Pro · Claude Max 20x · 3~5인 소규모 팀 공용 API',
      ja: 'ChatGPT Pro / Claude Max 20x / 小規模チームAPI利用',
      es: 'ChatGPT Pro / Claude Max 20x / Gasto API de equipo pequeño',
    },
    monthlyKrw: 290000,
    monthlyUsd: 200,
  },
];

export const ROI_MATCHUP_PRESETS: RoiMatchupPreset[] = [
  {
    id: 'mini-vs-spark',
    label: {
      en: 'Mac mini M4 24GB vs DGX Spark',
      ko: '맥미니 M4 24GB vs DGX 스파크',
      ja: 'Mac mini M4 24GB vs DGX Spark',
      es: 'Mac mini M4 24GB vs DGX Spark',
    },
    primarySlug: 'mac-mini-m4-24gb',
    compareSlug: 'nvidia-dgx-spark-128gb',
    cloudPresetId: 'dual-40',
  },
  {
    id: 'studio-vs-spark',
    label: {
      en: 'Mac Studio M5 Max vs DGX Spark (128GB)',
      ko: '맥 스튜디오 M5 Max vs DGX 스파크 (128GB 맞대결)',
      ja: 'Mac Studio M5 Max vs DGX Spark（128GB対決）',
      es: 'Mac Studio M5 Max vs DGX Spark (128GB)',
    },
    primarySlug: 'mac-studio-m5-max-128gb',
    compareSlug: 'nvidia-dgx-spark-128gb',
    cloudPresetId: 'pro-200',
  },
  {
    id: 'mini-vs-3060',
    label: {
      en: 'Mac mini M4 24GB vs RTX 3060 12GB PC',
      ko: '맥미니 M4 24GB vs RTX 3060 PC (입문 가성비)',
      ja: 'Mac mini M4 24GB vs RTX 3060 PC',
      es: 'Mac mini M4 24GB vs PC RTX 3060 12GB',
    },
    primarySlug: 'mac-mini-m4-24gb',
    compareSlug: 'rtx-3060-12gb',
    cloudPresetId: 'single-20',
  },
  {
    id: 'pro64-vs-5090',
    label: {
      en: 'Mac mini M4 Pro 64GB vs RTX 5090 PC',
      ko: '맥미니 M4 Pro 64GB vs RTX 5090 PC',
      ja: 'Mac mini M4 Pro 64GB vs RTX 5090 PC',
      es: 'Mac mini M4 Pro 64GB vs PC RTX 5090',
    },
    primarySlug: 'mac-mini-m4-pro-64gb',
    compareSlug: 'rtx-5090-32gb',
    cloudPresetId: 'heavy-100',
  },
];

export interface RoiUiCopy {
  navLabel: string;
  metaTitle: string;
  metaDescription: string;
  badge: string;
  heroTitle: string;
  heroSubtitle: string;
  quickMatchupsTitle: string;
  selectPrimaryLabel: string;
  selectCompareLabel: string;
  settingsTitle: string;
  priceLabel: string;
  comparePriceLabel: string;
  dailyHoursLabel: string;
  server24x7Label: string;
  server24x7Hint: string;
  electricityRateLabel: string;
  horizonLabel: string;
  cloudTierLabel: string;
  customCloudLabel: string;
  yearsSuffix: string;
  monthsSuffix: string;
  perMonthSuffix: string;
  hoursPerDaySuffix: string;
  tcoComparisonTitle: string;
  hardwareUpfrontLabel: string;
  cumulativePowerLabel: string;
  monthlyPowerLabel: string;
  totalTcoLabel: string;
  cloudTotalLabel: string;
  breakEvenLabel: string;
  netDiffLabel: string;
  savesMoneyLabel: string;
  costsMoreLabel: string;
  neverBreakEvenLabel: string;
  capabilityTitle: string;
  usableMemLabel: string;
  bandwidthLabel: string;
  runnableModelsLabel: string;
  topChatLabel: string;
  topCodingLabel: string;
  topImageLabel: string;
  maxLocalTierLabel: string;
  cloudEquivLabel: string;
  bestForLabel: string;
  caveatLabel: string;
  viewFullSpecsCta: string;
  verdictTitle: string;
  verdictHwWin: string;
  verdictHybridWin: string;
  verdictCloudWin: string;
  cloudGuideCta: string;
  scannerCta: string;
  homeCardBadge: string;
  homeCardTitle: string;
  homeCardSubtitle: string;
  homeCardCta: string;
  faqTitle: string;
  faqs: Array<{ q: string; a: string }>;
}

const EN_ROI: RoiUiCopy = {
  navLabel: 'Hardware ROI',
  metaTitle: 'Local AI Hardware ROI Calculator — Mac mini, MacBook, DGX Spark vs Cloud AI',
  metaDescription:
    'Compare purchase cost, electricity TCO, and max runnable Local AI models across Mac mini M4, Mac Studio M5 Max, NVIDIA DGX Spark, and RTX PCs vs ChatGPT/Claude cloud subscriptions.',
  badge: 'Local AI Cost vs Cloud Subscription · TCO & Break-Even',
  heroTitle: 'Local AI Hardware ROI & TCO Calculator',
  heroSubtitle:
    'Thinking of buying a Mac mini M4, MacBook Pro, Mac Studio, or NVIDIA DGX Spark for Local AI? Compare real hardware cost + electricity bills + max runnable model quality side-by-side against monthly Cloud AI subscriptions.',
  quickMatchupsTitle: 'Popular Head-to-Head Matchups',
  selectPrimaryLabel: 'Machine A (Primary)',
  selectCompareLabel: 'Machine B (Compare)',
  settingsTitle: 'Customize Your Usage & Costs',
  priceLabel: 'Machine A Price ($)',
  comparePriceLabel: 'Machine B Price ($)',
  dailyHoursLabel: 'Active AI Usage / Day',
  server24x7Label: '24/7 Home AI Server (Count Idle Power)',
  server24x7Hint: 'Includes idle electricity for remaining hours of the day',
  electricityRateLabel: 'Electricity Rate ($/kWh)',
  horizonLabel: 'Comparison Period',
  cloudTierLabel: 'Cloud AI Subscription Benchmark',
  customCloudLabel: 'Custom Monthly Cloud Spend ($/mo)',
  yearsSuffix: 'yr',
  monthsSuffix: 'mo',
  perMonthSuffix: '/mo',
  hoursPerDaySuffix: 'h/day',
  tcoComparisonTitle: 'Total Cost of Ownership (TCO) vs Cloud Subscription',
  hardwareUpfrontLabel: 'Hardware Upfront',
  cumulativePowerLabel: 'Electricity',
  monthlyPowerLabel: 'Est. Electricity',
  totalTcoLabel: 'Total Hardware TCO',
  cloudTotalLabel: 'Cloud Subscription Total',
  breakEvenLabel: 'Break-Even Point',
  netDiffLabel: 'Net Difference vs Cloud',
  savesMoneyLabel: 'Saves vs Cloud',
  costsMoreLabel: 'More than Cloud',
  neverBreakEvenLabel: 'Over 15+ years (Cloud wins on cost)',
  capabilityTitle: 'Live Local AI Capability Check (Real Catalog Math)',
  usableMemLabel: 'Safe Usable Memory',
  bandwidthLabel: 'Memory Bandwidth',
  runnableModelsLabel: 'Runnable Catalog Models',
  topChatLabel: 'Top Local Chat',
  topCodingLabel: 'Top Local Coding',
  topImageLabel: 'Top Local Image',
  maxLocalTierLabel: 'Realistic Ceiling',
  cloudEquivLabel: 'Cloud Intelligence Equiv.',
  bestForLabel: 'Best For',
  caveatLabel: 'Honest Caveat',
  viewFullSpecsCta: 'Full Compatibility Report',
  verdictTitle: 'Honest Buying Verdict',
  verdictHwWin:
    'Breaks even within your target period! Buying dedicated Local AI hardware makes strong financial sense alongside 100% privacy and zero rate limits.',
  verdictHybridWin:
    'Longer payback window, but strong value if you prioritize offline privacy, unlimited coding/image runs, or also use the machine as your daily computer.',
  verdictCloudWin:
    'Financially, Cloud AI subscriptions win by a wide margin at this monthly spend. Only buy this machine if you strictly require offline privacy, native CUDA fine-tuning, or team-scale workloads.',
  cloudGuideCta: 'See $0 Free Cloud AI Combo',
  scannerCta: 'Scan My Current PC First',
  homeCardBadge: 'NEW · MAC MINI · MAC STUDIO · DGX SPARK',
  homeCardTitle: 'Local AI Hardware Cost vs Cloud Subscription ROI Calculator',
  homeCardSubtitle:
    'Mac mini M4, MacBook Pro, Mac Studio M5 Max, NVIDIA DGX Spark & RTX PCs — calculate hardware price, electricity bill, max runnable Local AI level, and break-even point vs monthly Cloud AI.',
  homeCardCta: 'Open ROI Calculator',
  faqTitle: 'Local AI Hardware Buying FAQ (2026)',
  faqs: [
    {
      q: 'Mac mini M4 vs NVIDIA DGX Spark: Which one makes more sense for Local AI?',
      a: 'For individual Local AI starters, Mac mini M4 (24GB) or M4 Pro (48–64GB) wins overwhelmingly on cost, silence, and electricity (~28–45W). NVIDIA DGX Spark ($4,699+ street price) is built for AI engineers and labs needing native CUDA, 128GB unified memory for 70B LoRA fine-tuning, TensorRT-LLM FP4 (up to 200B), or 2-unit 256GB ConnectX-7 clustering.',
    },
    {
      q: 'Why is Mac Studio M5 Max (128GB) faster than DGX Spark for 70B single-user chat?',
      a: 'Single-user LLM token generation is memory-bandwidth bound. Mac Studio M5 Max delivers ~614 GB/s unified memory bandwidth vs DGX Spark’s 273 GB/s LPDDR5X — more than 2.2x faster token output for interactive chat and coding. DGX Spark pulls ahead on CUDA compute, prefill/batching, and local fine-tuning.',
    },
    {
      q: 'If I only spend $20/mo on ChatGPT or Claude, should I buy a Local AI box to save money?',
      a: 'Purely for saving money, no — $20/mo is $720 over 3 years, which is cheaper than almost any dedicated AI machine while giving access to frontier models. Dedicated Local AI hardware pays off financially when replacing $100–$200+/mo API/team bills, or when privacy, offline work, and uncapped local runs are your real priority.',
    },
  ],
};

const KO_ROI: RoiUiCopy = {
  navLabel: '장비 ROI',
  metaTitle: '로컬 AI 장비 가성비 · ROI 계산기 — 맥미니·맥북·DGX 스파크 vs 클라우드 구독료',
  metaDescription:
    '맥미니 M4, 맥북 프로, 맥 스튜디오 M5 Max, NVIDIA DGX 스파크, RTX PC의 기기값·전기료 유지비·실행 가능한 로컬 AI 수준을 클라우드 AI 월 구독료와 한눈에 비교하세요.',
  badge: '로컬 AI 입문 · 기기값 + 전기료 vs 클라우드 구독료 비교',
  heroTitle: '로컬 AI 장비 vs 클라우드 구독료 ROI 계산기',
  heroSubtitle:
    '로컬 AI 때문에 맥미니 M4, 맥북 프로, 맥 스튜디오, NVIDIA DGX 스파크 구매를 고민 중이신가요? 기기 가격과 월 전기료 유지비, 실제로 돌릴 수 있는 로컬 AI 수준을 클라우드 AI 구독료와 현실적으로 비교해 드립니다.',
  quickMatchupsTitle: '인기 맞대결 바로 비교',
  selectPrimaryLabel: '비교 기기 A (메인)',
  selectCompareLabel: '비교 기기 B (대조)',
  settingsTitle: '내 사용 패턴 · 비용 조건 조절',
  priceLabel: '기기 A 가격 (원)',
  comparePriceLabel: '기기 B 가격 (원)',
  dailyHoursLabel: '하루 AI 집중 사용 시간',
  server24x7Label: '24시간 개인 AI 서버 가동 (대기전력 포함)',
  server24x7Hint: 'AI 미사용 시간에도 전원을 켜두는 대기전력 전기료를 합산합니다',
  electricityRateLabel: '전기요금 단가 (원/kWh)',
  horizonLabel: '비교 기간',
  cloudTierLabel: '비교할 클라우드 AI 월 구독료',
  customCloudLabel: '직접 입력 (월 클라우드 지출, 원)',
  yearsSuffix: '년',
  monthsSuffix: '개월',
  perMonthSuffix: '/월',
  hoursPerDaySuffix: '시간/일',
  tcoComparisonTitle: '총 소유 비용(기기값 + 전기료) vs 클라우드 누적 구독료',
  hardwareUpfrontLabel: '초기 기기값',
  cumulativePowerLabel: '누적 전기료',
  monthlyPowerLabel: '월 예상 전기료',
  totalTcoLabel: '총 유지비 (TCO)',
  cloudTotalLabel: '클라우드 누적 구독료',
  breakEvenLabel: '구독료 손익분기점',
  netDiffLabel: '클라우드 대비 차액',
  savesMoneyLabel: '로컬이 절약',
  costsMoreLabel: '클라우드가 저렴',
  neverBreakEvenLabel: '15년 이상 (비용만 보면 클라우드 압승)',
  capabilityTitle: '실제 카탈로그 기반 로컬 AI 실행 수준 비교',
  usableMemLabel: 'OS 안전 가용 메모리',
  bandwidthLabel: '메모리 대역폭',
  runnableModelsLabel: '실행 가능 모델 수',
  topChatLabel: '최상위 로컬 채팅',
  topCodingLabel: '최상위 로컬 코딩',
  topImageLabel: '최상위 로컬 이미지',
  maxLocalTierLabel: '실전 한계 티어',
  cloudEquivLabel: '체감 클라우드 AI 수준',
  bestForLabel: '이런 분께 추천',
  caveatLabel: '솔직한 주의점',
  viewFullSpecsCta: '기기 상세 호환성 보기',
  verdictTitle: '현실적인 구매 판정',
  verdictHwWin:
    '설정한 기간 안에 클라우드 구독료 본전을 뽑습니다! 무제한 사용과 100% 보안 이점까지 고려하면 전용 로컬 AI 장비 투자가 매우 합리적입니다.',
  verdictHybridWin:
    '순수 구독료 회수에는 시간이 조금 더 걸리지만, 일상 PC·작업용 컴퓨터를 겸하거나 보안·무제한 오프라인 활용이 중요하다면 충분히 만족스러운 선택입니다.',
  verdictCloudWin:
    '순수 비용만 따지면 현재 월 구독료 구간에서는 클라우드 AI 구독이 압도적으로 유리합니다. 오프라인 기밀 보안, CUDA 파인튜닝, 팀 공용 서버 목적이 아니라면 먼저 무료 클라우드 조합을 추천합니다.',
  cloudGuideCta: '0원 무료 클라우드 황금 조합 보기',
  scannerCta: '내 현재 PC 먼저 3초 진단',
  homeCardBadge: '신규 · 맥미니 · 맥 스튜디오 · DGX 스파크',
  homeCardTitle: '로컬 AI 장비값·전기료 vs 클라우드 AI 구독료 ROI 계산기',
  homeCardSubtitle:
    '맥미니 M4, 맥북, 맥 스튜디오 M5 Max, NVIDIA DGX 스파크, RTX PC까지 — 기기 가격·월 전기료·돌릴 수 있는 모델 수준과 구독료 손익분기점을 직접 비교해 보세요.',
  homeCardCta: '장비 ROI 계산하기',
  faqTitle: '로컬 AI 장비 입문 자주 묻는 질문 (2026)',
  faqs: [
    {
      q: '맥미니 M4 입문 vs NVIDIA DGX 스파크, 일반 사용자에게 뭐가 맞나요?',
      a: '개인 로컬 AI 입문과 일상 활용은 맥미니 M4(24GB)나 M4 Pro(48~64GB)가 가격·소음·전기료(25~45W) 모두 압도적으로 합리적입니다. NVIDIA DGX 스파크(국내 실거래가 약 950만 원대)는 128GB 통합 메모리에서 네이티브 CUDA·70B 파인튜닝·TensorRT-LLM FP4(최대 200B)·2대 직결(256GB)이 꼭 필요한 AI 개발자·연구실용 머신입니다.',
    },
    {
      q: '왜 같은 128GB인데 70B 챗봇 속도는 맥 스튜디오 M5 Max가 DGX 스파크보다 빠른가요?',
      a: '단일 사용자의 LLM 텍스트 생성 속도(tok/s)는 연산력보다 메모리 대역폭에 비례합니다. 맥 스튜디오 M5 Max는 614 GB/s 대역폭을 제공해 DGX 스파크(273 GB/s)보다 70B 추론 토큰 속도가 2배 이상 빠릅니다. 반면 DGX 스파크는 CUDA 호환성, 대량 배치 처리, 로컬 파인튜닝, 이미지/영상 연산에서 강합니다.',
    },
    {
      q: '월 2만 9천 원짜리 ChatGPT나 Claude 구독을 아끼려고 맥미니를 사는 게 이득인가요?',
      a: '순수 구독료 절약만 놓고 보면 월 2.9만 원은 3년에 약 104만 원이라 129만 원짜리 맥미니 M4 24GB로도 3년 안에 본전을 뽑기 어렵고 지능도 최신 클라우드 프론티어가 높습니다. 대신 원래 맥을 메인 PC로 쓰면서 로컬 AI를 덤으로 활용하거나, 월 10만~30만 원대 헤비 API·사내 기밀 문서를 다룰 때 ROI가 극대화됩니다.',
    },
  ],
};

const JA_ROI: RoiUiCopy = {
  ...EN_ROI,
  navLabel: '機材ROI',
  metaTitle: 'ローカルAI機材コスパ・ROI計算機 — Mac mini・Mac Studio・DGX Spark vs クラウド課金',
  metaDescription:
    'Mac mini M4、MacBook Pro、Mac Studio M5 Max、NVIDIA DGX Spark、RTX PCの本体価格・電気代・動かせるローカルAI水準をクラウド月額課金と徹底比較。',
  badge: 'ローカルAI機材コスト＋電気代 vs クラウド月額課金',
  heroTitle: 'ローカルAI機材 vs クラウド課金 ROI計算機',
  heroSubtitle:
    'Mac mini M4やMacBook Pro、Mac Studio、NVIDIA DGX Sparkの購入を検討中ですか？本体価格・電気代・実行できるローカルAI水準をクラウドAI月額課金とリアルに比較できます。',
  quickMatchupsTitle: '人気の直接対決プリセット',
  selectPrimaryLabel: '比較機 A（メイン）',
  selectCompareLabel: '比較機 B（対照）',
  settingsTitle: '利用時間・電気代・課金額のカスタマイズ',
  tcoComparisonTitle: '総所有コスト（本体＋電気代）vs クラウド累計課金',
  capabilityTitle: '実カタログ基準のローカルAI実行水準比較',
  verdictTitle: 'リアルな購入判定',
  homeCardBadge: '新機能 · MAC MINI · MAC STUDIO · DGX SPARK',
  homeCardTitle: 'ローカルAI機材コスト・電気代 vs クラウド月額課金 ROI計算機',
  homeCardSubtitle:
    'Mac mini M4・Mac Studio・NVIDIA DGX Spark・RTX PCの価格・電気代・動かせるモデル規模と損益分岐点を比較。',
  homeCardCta: 'ROI計算機を開く',
};

const ES_ROI: RoiUiCopy = {
  ...EN_ROI,
  navLabel: 'ROI Equipo',
  metaTitle: 'Calculadora ROI de Hardware IA Local — Mac mini, Mac Studio, DGX Spark vs Cloud AI',
  metaDescription:
    'Compara el precio, consumo eléctrico y modelos locales ejecutables de Mac mini M4, Mac Studio M5 Max, NVIDIA DGX Spark y PCs RTX frente a suscripciones mensuales de Cloud AI.',
  badge: 'Coste de Hardware + Electricidad vs Suscripción Cloud AI',
  heroTitle: 'Calculadora ROI: Hardware IA Local vs Suscripción Cloud',
  heroSubtitle:
    '¿Pensando en comprar un Mac mini M4, MacBook Pro, Mac Studio o NVIDIA DGX Spark? Compara precio, factura eléctrica y nivel real de modelos locales frente al gasto mensual en Cloud AI.',
  quickMatchupsTitle: 'Comparativas Populares',
  selectPrimaryLabel: 'Equipo A (Principal)',
  selectCompareLabel: 'Equipo B (Comparar)',
  settingsTitle: 'Ajusta tu Uso y Costes',
  tcoComparisonTitle: 'Coste Total (Equipo + Electricidad) vs Suscripción Cloud',
  capabilityTitle: 'Nivel Real de IA Local (Motor de Catálogo)',
  verdictTitle: 'Veredicto Honesto de Compra',
  homeCardBadge: 'NUEVO · MAC MINI · MAC STUDIO · DGX SPARK',
  homeCardTitle: 'Calculadora ROI: Hardware IA Local vs Suscripción Cloud AI',
  homeCardSubtitle:
    'Compara Mac mini M4, Mac Studio M5 Max, NVIDIA DGX Spark y PCs RTX: precio, consumo eléctrico, modelos soportados y punto de equilibrio.',
  homeCardCta: 'Abrir Calculadora ROI',
};

const ROI_COPY_MAP: Partial<Record<Locale, RoiUiCopy>> = {
  en: EN_ROI,
  ko: KO_ROI,
  ja: JA_ROI,
  es: ES_ROI,
};

export function getRoiUiCopy(locale: Locale): RoiUiCopy {
  return ROI_COPY_MAP[locale] ?? EN_ROI;
}

export function getRoiPresetBySlug(slug: string): HardwareRoiPreset {
  return (
    HARDWARE_ROI_PRESETS.find((p) => p.deviceSlug === slug) ??
    HARDWARE_ROI_PRESETS[0]
  );
}
