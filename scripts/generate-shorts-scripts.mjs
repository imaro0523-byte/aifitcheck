#!/usr/bin/env node
/**
 * AIFitCheck — Viral AI YouTube Shorts Script & Automation Pack Generator
 *
 * Reads real hardware (`src/data/devices.json`), models (`src/data/local-models.json`),
 * and community guides (`src/data/guides.json`) to produce ready-to-shoot 30–40s
 * YouTube Shorts scripts applying the 5 proven high-retention formulas:
 *   1. Contrarian Hardware Rivalry (댓글 폭발)
 *   2. Cost Shock / $0 Alternative (저장·공유 폭발)
 *   3. Loss Aversion / Anti-Scam Warning (이탈 방어 70%+)
 *   4. 3-Second Device Spec Check (78종 무한 시리즈)
 *   5. Reality Check vs Benchmark (구독 전환)
 *
 * Usage:
 *   node scripts/generate-shorts-scripts.mjs
 *   node scripts/generate-shorts-scripts.mjs --device rtx-4060-8gb --lang ko
 *   node scripts/generate-shorts-scripts.mjs --guide macbook-air-m4-16gb-vs-24gb-local-ai-review --lang en
 */

import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://aifitcheck.pages.dev'
).replace(/\/+$/, '');
const SITE_DOMAIN = SITE_URL.replace(/^https?:\/\//i, '');

const devices = JSON.parse(
  fs.readFileSync(path.resolve('src/data/devices.json'), 'utf8')
);
const models = JSON.parse(
  fs.readFileSync(path.resolve('src/data/local-models.json'), 'utf8')
);
const guides = JSON.parse(
  fs.readFileSync(path.resolve('src/data/guides.json'), 'utf8')
);

/* --------------------------------------------------------------------------
   Exact OS-Safe Memory & Speed Math (mirrors src/lib/calculator.ts)
   -------------------------------------------------------------------------- */

function calcUsableMemoryGB(device) {
  const vram = Number(device.vramGB) || 0;
  const ram = Number(device.defaultRamGB) || 0;
  if (device.architecture === 'integrated') {
    return Math.round(Math.max(0, Math.min(ram * 0.5, Math.max(1, ram - 4))) * 10) / 10;
  }
  if (device.memoryType === 'dedicated-vram') {
    return Math.round(Math.max(0, vram - 1.0) * 10) / 10;
  }
  if (device.memoryType === 'unified-memory') {
    return Math.round(ram * 0.7 * 10) / 10;
  }
  if (device.memoryType === 'mobile-ram') {
    return Math.round(ram * 0.6 * 10) / 10;
  }
  return 0;
}

function scoreToGrade(score) {
  if (score >= 90) return 'S';
  if (score >= 75) return 'A';
  if (score >= 60) return 'B';
  if (score >= 40) return 'C';
  if (score >= 25) return 'D';
  return 'F';
}

function estimateDeviceModels(device) {
  const usable = calcUsableMemoryGB(device);
  const bw = Math.max(10, Number(device.memoryBandwidthGBs) || 50);
  const eff =
    device.architecture === 'integrated'
      ? 0.45
      : device.memoryType === 'unified-memory'
      ? 0.62
      : device.memoryType === 'mobile-ram'
      ? 0.4
      : 0.58;

  const evaluated = models.map((m) => {
    const minMem = Number(m.minMemoryGB) || 0;
    const recMem = Math.max(minMem, Number(m.recommendedMemoryGB) || minMem);
    let status = 'too-heavy';
    if (usable >= recMem) status = 'optimal';
    else if (usable >= minMem) status = 'runnable';
    else if (
      device.memoryType === 'dedicated-vram' &&
      device.architecture !== 'integrated' &&
      usable > 0 &&
      minMem <= usable * 1.4 &&
      (Number(device.defaultRamGB) || 16) - 4 >= (minMem - usable) * 1.25
    ) {
      status = 'partial-offload';
    }

    const workload = Math.max(0.8, Number(m.workloadFactor) || 4);
    let estTokS = Math.round(((bw / workload) * eff) * 10) / 10;
    if (status === 'partial-offload') estTokS = Math.round(estTokS * 0.45 * 10) / 10;
    if (status === 'too-heavy') estTokS = Math.min(3.5, Math.round(estTokS * 0.1 * 10) / 10);

    return { model: m, status, estTokS };
  });

  const runnable = evaluated.filter((e) => e.status !== 'too-heavy');
  const optimal = evaluated.filter((e) => e.status === 'optimal');
  const statusOrder = { optimal: 0, runnable: 1, 'partial-offload': 2, 'too-heavy': 3 };
  const chatRunnable = runnable
    .filter((e) => e.model.category === 'chat' || e.model.category === 'mobile')
    .sort(
      (a, b) =>
        statusOrder[a.status] - statusOrder[b.status] ||
        b.model.parameterCountB - a.model.parameterCountB
    );
  const chatTooHeavy = evaluated
    .filter((e) => e.model.category === 'chat' && e.status === 'too-heavy')
    .sort((a, b) => a.model.minMemoryGB - b.model.minMemoryGB);

  return {
    usable,
    grade: scoreToGrade(device.benchmarkScore),
    totalModels: evaluated.length,
    runnableCount: runnable.length,
    optimalCount: optimal.length,
    bestModel: chatRunnable[0] || runnable[0] || null,
    bottleneckModel: chatTooHeavy[0] || null,
  };
}

/* --------------------------------------------------------------------------
   Script Builders (5 Viral Archetypes)
   -------------------------------------------------------------------------- */

function buildDeviceCheckShort(device, lang) {
  const stats = estimateDeviceModels(device);
  const targetUrl = `${SITE_URL}/${lang}/device/${device.slug}/`;
  const bestName = stats.bestModel ? stats.bestModel.model.name : 'Llama 3.2 3B';
  const bestTok = stats.bestModel ? Math.round(stats.bestModel.estTokS) : 0;
  const bestSpeedBadge = stats.bestModel ? `${bestTok} tok/s` : 'Cloud AI';
  const wallName = stats.bottleneckModel
    ? stats.bottleneckModel.model.name
    : 'Qwen 2.5 32B';

  const osReasonKo =
    device.memoryType === 'unified-memory'
      ? `맥OS와 열려 있는 앱들이 통합 메모리를 함께 쓰기 때문에 안전하게 쓸 수 있는 용량은 70%인 ${stats.usable}기가입니다.`
      : device.memoryType === 'mobile-ram'
      ? `스마트폰 OS와 백그라운드 앱이 RAM을 점유하기 때문에 튕기지 않는 안전 용량은 60%인 ${stats.usable}기가뿐입니다.`
      : `윈도우와 화면 출력이 VRAM을 먼저 점유하기 때문에 실제 AI에 쓸 수 있는 안전 용량은 ${stats.usable}기가뿐이거든요.`;

  const osReasonEn =
    device.memoryType === 'unified-memory'
      ? `macOS and open apps share your Unified Memory, leaving about 70%—just ${stats.usable} gigabytes—safely usable for AI.`
      : device.memoryType === 'mobile-ram'
      ? `iOS and Android kill heavy apps aggressively, leaving roughly 60%—just ${stats.usable} gigabytes—safe before crashing.`
      : `Windows and your display eat VRAM first, so your real safe AI headroom here is only ${stats.usable} gigabytes.`;

  if (lang === 'ko') {
    return {
      id: `device-${device.slug}-ko`,
      lang: 'ko',
      archetype: '공식 ④ 내 기기 3초 검증 시리즈 (Interactive Spec Check)',
      durationSec: 36,
      title: `${device.shortName}로 로컬 AI 진짜 돌아갈까? 3초 팩트체크 (${stats.grade}등급)`,
      targetUrl,
      hashtags: [
        '#로컬AI',
        '#AI사양',
        '#AIFitCheck',
        `#${device.shortName.replace(/[^a-zA-Z0-9가-힣]/g, '')}`,
        '#무료AI',
      ],
      pinnedCommentText: `내 PC·맥북·폰 점수도 3초 만에 무료 확인 👉 채널 프로필 링크 / 아래 관련 동영상 링크 (${SITE_DOMAIN})! 다음으로 검증해 보고 싶은 그래픽카드·노트북 모델명을 댓글로 남겨주세요.`,
      loopBridgeNote:
        '마지막 단어("진짜 중요한 건—")가 0초 첫 문장으로 바로 연결되도록 무음 없이 컷 편집',
      beats: [
        {
          time: '0:00-0:03',
          phase: '3중 훅 (Hook)',
          centerCaption: `${device.shortName} AI 가능할까? ⚡ ${stats.grade}등급`,
          visual: `AIFitCheck 점수 게이지(${device.benchmarkScore}점 · ${stats.grade}등급) 0.3초 만에 줌인 + 빨간/초록 판정 배지 팝업`,
          narration: `${device.shortName}로 최신 무료 로컬 AI, 진짜 안 튕기고 돌아갈까요? 딱 3초 만에 검증했습니다.`,
        },
        {
          time: '0:03-0:10',
          phase: '현실 수치 (OS 안전 여유분)',
          centerCaption: `표기 ${device.vramGB}GB ≠ 실가용 ${stats.usable}GB!`,
          visual: `OS 안전 여유분 계산 그래픽: ${device.vramGB}GB → 실가용 ${stats.usable}GB 강조 (노란색 하이라이트)`,
          narration: `대부분 스펙표만 보고 설치했다가 바로 튕깁니다. ${osReasonKo}`,
        },
        {
          time: '0:10-0:24',
          phase: '팩트 검증 (1.5초 컷 전환)',
          centerCaption: `실행 가능 ${stats.runnableCount}개 · 최적 추천 ${bestName}`,
          visual: `1.5초 간격 컷: ① ${device.shortName} 진단 페이지 스크롤 ② ${bestName} 초록 배지(${bestSpeedBadge}) 줌인 ③ ${wallName} 빨간 사양 부족 경고`,
          narration: `계산해 보니 ${stats.totalModels}개 인기 모델 중 ${stats.runnableCount}개가 실행됩니다. ${bestName} 모델은 초당 약 ${bestTok}토큰으로 아주 쾌적하지만, ${wallName}부터는 메모리가 모자라 급격히 느려집니다.`,
        },
        {
          time: '0:24-0:32',
          phase: '명확한 결론 & 0원 대안',
          centerCaption: `기밀은 로컬 · 무거운 작업은 0원 황금조합`,
          visual: `PNG AI 전투력 카드 풀스크린 팝업 + 하단 고정 주소 [${SITE_DOMAIN}]`,
          narration: `결론! 보안 문서는 내 기기에서 무료 로컬 AI로 돌리고, 무거운 작업은 Perplexity와 NotebookLM 0원 황금 조합을 섞어 쓰는 게 정답입니다.`,
        },
        {
          time: '0:32-0:36',
          phase: '진짜 댓글 유도 + 심리스 루프',
          centerCaption: `내 기기 모델명 댓글 · 프로필 링크 클릭`,
          visual: `하단 화살표로 '관련 동영상' 및 프로필 링크 가리키기 (${SITE_DOMAIN})`,
          narration: `내 PC 무료 진단은 채널 프로필 링크나 아래 관련 동영상에서 3초 만에 확인하세요! 다음 검증할 모델 댓글로 남겨주세요. 그런데 진짜 중요한 건—`,
        },
      ],
    };
  }

  return {
    id: `device-${device.slug}-en`,
    lang: 'en',
    archetype: 'Formula 4 · 3-Second Device Spec Check (Scalable Series)',
    durationSec: 36,
    title: `Can ${device.shortName} Actually Run Local AI? (${stats.grade} Tier Proof)`,
    targetUrl,
    hashtags: [
      '#LocalAI',
      '#LocalLLM',
      '#AIFitCheck',
      `#${device.shortName.replace(/[^a-zA-Z0-9]/g, '')}`,
      '#PCBuild',
    ],
    pinnedCommentText: `Check your own GPU/Mac/Phone in 3 seconds (100% browser local, zero uploads) 👉 Tap our channel profile link or the Related Video below (${SITE_DOMAIN})! Drop your GPU/Mac model below for the next test.`,
    loopBridgeNote:
      'Cut cleanly on the last beat so the spoken cadence loops right back into 0:00.',
    beats: [
      {
        time: '0:00-0:03',
        phase: 'Triple-Layer Hook',
        centerCaption: `${device.shortName} Local AI Test ⚡ Grade ${stats.grade}`,
        visual: `Instant zoom onto AIFitCheck score gauge (${device.benchmarkScore}/100 · Grade ${stats.grade}) with green/red badge flash`,
        narration: `Can a ${device.shortName} actually run modern AI offline without crashing? Let's test the real numbers in 3 seconds.`,
      },
      {
        time: '0:03-0:10',
        phase: 'Hardware Reality (OS Margin)',
        centerCaption: `${device.vramGB}GB Spec ≠ ${stats.usable}GB Usable!`,
        visual: `Memory bar graphic subtracting OS overhead down to ${stats.usable}GB usable AI memory`,
        narration: `Most people crash on launch because ${osReasonEn}`,
      },
      {
        time: '0:10-0:24',
        phase: 'Rapid Proof (1.5s Cuts)',
        centerCaption: `${stats.runnableCount}/${stats.totalModels} Models Run · Best: ${bestName}`,
        visual: `1.5s rapid cuts: ① AIFitCheck device page scroll ② ${bestName} green badge (${bestSpeedBadge}) zoom ③ ${wallName} red Too-Heavy warning`,
        narration: `Out of ${stats.totalModels} top models, ${stats.runnableCount} actually run. ${bestName} hits roughly ${bestTok} tokens per second, while jumping up to ${wallName} hits the memory wall hard.`,
      },
      {
        time: '0:24-0:32',
        phase: 'Clear Verdict & $0 Combo',
        centerCaption: `Private Docs Local · Heavy Tasks $0 Cloud Combo`,
        visual: `Full-screen PNG AI Power Card + persistent direct URL bar [${SITE_DOMAIN}]`,
        narration: `Bottom line: keep private files offline with local AI, and pair it with Perplexity plus NotebookLM for a zero-dollar setup.`,
      },
      {
        time: '0:32-0:36',
        phase: 'Comment Trigger + Loop',
        centerCaption: `Comment Your GPU/Mac · Link in Profile`,
        visual: `Arrow pointing to YouTube Related Video & Channel Profile Link (${SITE_DOMAIN})`,
        narration: `Test your rig in 3 seconds via our profile link or the related video below—and drop your GPU in the comments for the next test. Because the real question is—`,
      },
    ],
  };
}

const VIRAL_GUIDE_TITLES = {
  'rtx-4060-8gb-vs-rtx-3060-12gb-local-ai': {
    ko: 'RTX 4060이 구형 3060한테 AI에서 발리는 진짜 이유',
    en: 'Why Old RTX 3060 12GB Destroys RTX 4060 8GB in Local AI',
  },
  'chatgpt-plus-vs-claude-pro-vs-gemini-vs-notebooklm-20-review': {
    ko: '챗GPT 월 3만원 결제 전 필독! 0원 무료 AI 황금 조합',
    en: 'Stop Paying $20/mo for AI? The $0 Free Combo Test',
  },
  'anti-scam-local-ai-security-guide': {
    ko: '구글에 Ollama 검색해 맨 위 눌렀다가 PC 털립니다 ⚠️',
    en: 'STOP! Fake Local AI Ads & ClickFix Scams Stealing PCs',
  },
  'exaone-3-5-vs-qwen-2-5-korean-multilingual-review': {
    ko: '한국어 로컬 AI 3대장, 벤치마크만 믿고 깔면 망하는 이유',
    en: 'EXAONE 3.5 vs Qwen 2.5 vs Gemma 2: Real Multilingual Test',
  },
};

function cleanShortTitle(rawTitle, maxChars) {
  const head = rawTitle.split(':')[0].trim();
  if (head.length <= maxChars) return head;
  const words = head.split(/\s+/);
  let out = '';
  for (const w of words) {
    if ((out + ' ' + w).trim().length > maxChars) break;
    out = (out + ' ' + w).trim();
  }
  return out || head.slice(0, maxChars);
}

function clipSentence(text, maxChars) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  const cut = clean.slice(0, maxChars);
  const lastBreak = Math.max(cut.lastIndexOf('.'), cut.lastIndexOf('—'), cut.lastIndexOf(','), cut.lastIndexOf(' '));
  return (lastBreak > maxChars * 0.55 ? cut.slice(0, lastBreak) : cut).trim().replace(/[,:;-]+$/, '');
}

function buildGuideShort(guide, lang, archetypeOverride) {
  const isKo = lang === 'ko';
  const rawTitle = (isKo ? guide.title.ko : guide.title.en) || guide.title.en;
  const viralOverride = VIRAL_GUIDE_TITLES[guide.slug]?.[lang];
  const shortTitle = viralOverride || cleanShortTitle(rawTitle, isKo ? 42 : 54);
  const takeaways = (isKo ? guide.keyTakeaways.ko : guide.keyTakeaways.en) || guide.keyTakeaways.en;
  const verdict = guide.communityVerdict;
  const bottomLine = clipSentence(
    verdict
      ? (isKo ? verdict.bottomLine.ko : verdict.bottomLine.en) || verdict.bottomLine.en
      : takeaways[takeaways.length - 1],
    isKo ? 68 : 110
  );
  const pro0 = clipSentence(
    verdict
      ? ((isKo ? verdict.pros.ko : verdict.pros.en) || verdict.pros.en)[0]
      : takeaways[0],
    isKo ? 48 : 85
  );
  const con0 = clipSentence(
    verdict
      ? ((isKo ? verdict.cons.ko : verdict.cons.en) || verdict.cons.en)[0]
      : takeaways[1] || takeaways[0],
    isKo ? 48 : 85
  );
  const coreFact = clipSentence(takeaways[0], isKo ? 64 : 105);
  const targetUrl = `${SITE_URL}/${lang}/guides/${guide.slug}/`;

  if (isKo) {
    return {
      id: `guide-${guide.slug}-ko`,
      lang: 'ko',
      archetype: archetypeOverride || '공식 ①/⑤ · 실사용 후기 반전 비교 (Guide to Short)',
      durationSec: 36,
      title: shortTitle,
      targetUrl,
      hashtags: ['#AI비교', '#로컬AI', '#AIFitCheck', '#챗GPT대체', '#IT꿀팁'],
      pinnedCommentText: `전체 비교표와 실사용자 장단점 원문 👉 채널 프로필 링크 또는 아래 관련 동영상 링크(${SITE_DOMAIN})에서 바로 확인하세요!`,
      loopBridgeNote: '마지막 질문에서 호흡을 끊지 않고 0초 첫 문장으로 연결',
      beats: [
        {
          time: '0:00-0:04',
          phase: '핵심 반전',
          centerCaption: `스펙표만 믿고 샀다가 후회합니다!`,
          visual: `가이드 비교표 핵심 행 0.3초 줌인 + 빨간 경고 아이콘 플래시`,
          narration: `${shortTitle}, 스펙표만 보고 고르면 진짜 후회합니다.`,
        },
        {
          time: '0:04-0:13',
          phase: '실사용자 팩트',
          centerCaption: `실사용 테스트 핵심 1줄`,
          visual: `AIFitCheck 가이드 비교표 하이라이트 스크롤 (1.5초 컷 전환)`,
          narration: `실사용 후기의 핵심은 딱 하나입니다. ${coreFact}.`,
        },
        {
          time: '0:13-0:23',
          phase: '장단점 대결',
          centerCaption: `확실한 강점 vs 치명적 함정`,
          visual: `화면 좌우 분할: 초록 체크(장점) → 빨간 경고(단점) 순차 팝업`,
          narration: `장점은 ${pro0}. 반대로 단점은 ${con0}.`,
        },
        {
          time: '0:23-0:31',
          phase: '1줄 최종 결론',
          centerCaption: `선택 기준 딱 1줄 정리`,
          visual: `AIFitCheck 최종 결론 카드 줌인 + 관련 기기 바로 진단 버튼 노출`,
          narration: `결론입니다. ${bottomLine}.`,
        },
        {
          time: '0:31-0:37',
          phase: '3초 무료 진단',
          centerCaption: `전체 비교표 · 프로필 & 관련영상 링크`,
          visual: `관련 동영상 화살표 표시 + 하단 직접 주소 [${SITE_DOMAIN}]`,
          narration: `전체 비교표와 내 PC 3초 진단은 프로필이나 아래 관련 영상에서 바로 보세요! 여러분의 선택은요?`,
        },
      ],
    };
  }

  return {
    id: `guide-${guide.slug}-en`,
    lang: 'en',
    archetype: archetypeOverride || 'Formula 1/5 · Community Reality Check (Guide to Short)',
    durationSec: 36,
    title: shortTitle,
    targetUrl,
    hashtags: ['#LocalAI', '#AIComparison', '#AIFitCheck', '#TechShorts', '#AIHardware'],
    pinnedCommentText: `Full comparison table + hardware calculator 👉 Tap our channel profile link or the Related Video below (${SITE_DOMAIN})! Which side do you pick?`,
    loopBridgeNote: 'Trim silence at end so final hook loops smoothly back to 0:00.',
    beats: [
      {
        time: '0:00-0:04',
        phase: 'KEY TAKEAWAY',
        centerCaption: `Stop Buying Based on Spec Sheets!`,
        visual: `Zoom directly into the red/green comparison row on AIFitCheck guide page`,
        narration: `${shortTitle}—trusting spec sheets alone costs you big.`,
      },
      {
        time: '0:04-0:13',
        phase: 'REAL BENCHMARK',
        centerCaption: `Real User Consensus #1`,
        visual: `1.5s cuts across the AIFitCheck comparison table highlighting numbers in yellow`,
        narration: `Real community tests prove one thing fast: ${coreFact}.`,
      },
      {
        time: '0:13-0:23',
        phase: 'PROS vs CONS',
        centerCaption: `Big Win vs Hidden Trap`,
        visual: `Split overlay: Green Pros card flashes in, then Amber/Red Watchout card zooms`,
        narration: `Big win: ${pro0}. Hidden catch: ${con0}.`,
      },
      {
        time: '0:23-0:31',
        phase: 'FINAL VERDICT',
        centerCaption: `Bottom Line Verdict`,
        visual: `AIFitCheck Community Verdict card + clickable hardware links highlight`,
        narration: `Bottom line: ${bottomLine}.`,
      },
      {
        time: '0:31-0:37',
        phase: 'FREE 3s SCAN',
        centerCaption: `Full Table · Link in Profile & Video`,
        visual: `Arrow pointing to Related Video & Channel Profile Link (${SITE_DOMAIN})`,
        narration: `Get the full table and test your PC in 3 seconds via our profile or related video below. Which one wins for you?`,
      },
    ],
  };
}

function buildDec2026RankingsShort(lang) {
  const targetUrl = `${SITE_URL}/${lang}/rankings/`;
  if (lang === 'ko') {
    return {
      id: 'rankings-dec-2026-ko',
      lang: 'ko',
      archetype: '공식 ①/⑤ · 2026년 12월 최신 AI 종합 랭킹 (트렌드 선점)',
      durationSec: 36,
      title: '2026년 12월 AI 순위 총정리! 클로드 페이블 vs GPT-6.2 vs 제미나이4',
      targetUrl,
      hashtags: ['#AI순위', '#클로드페이블', '#GPT62', '#제미나이4', '#AIFitCheck'],
      pinnedCommentText:
        `6개 분야(대화·추론·코딩·이미지·음성·영상) 로컬+클라우드 통합 랭킹 매주 자동 업데이트 👉 채널 프로필 링크 또는 아래 관련 동영상(${SITE_DOMAIN})에서 바로 보세요! 지금 주로 쓰시는 AI는 무엇인가요?`,
      loopBridgeNote: '마지막 문장에서 호흡 없이 0초 첫 문장으로 자연 루프',
      beats: [
        {
          time: '0:00-0:05',
          phase: '2026.12 최신 AI 랭킹',
          centerCaption: '2026년 12월 AI 진짜 1위는?',
          visual: 'AIFitCheck /ko/rankings/ 통합 TOP 5 화면 0.3초 줌인',
          narration: '아직도 옛날 AI 순위 보시나요? 12월 최신 글로벌 판도가 완전히 뒤집혔습니다.',
        },
        {
          time: '0:05-0:14',
          phase: '클라우드 AI 3강 대결',
          centerCaption: '페이블 5.2 vs 제미나이 4 vs GPT-6.2',
          visual: 'Artificial Analysis · LMArena 배지 + 통합 1~3위 줌인',
          narration: '코딩·지능 1위는 클로드 페이블 5.2, 블라인드 선호도는 제미나이 4, 정밀 수학은 GPT-6.2 아스트라가 3강입니다.',
        },
        {
          time: '0:14-0:23',
          phase: '로컬 오픈 AI 반전',
          centerCaption: '무료 오픈 AI: Kimi K3.1 · DeepSeek V4 · Qwen4',
          visual: '로컬 AI TOP 3 카드 + 실시간 HF 다운로드 지표 강조',
          narration: '더 놀라운 건 무료 오픈 AI! Kimi K3.1, DeepSeek V4, 신작 Qwen4가 100만 컨텍스트로 상용 모델을 추격했습니다.',
        },
        {
          time: '0:23-0:31',
          phase: '이미지 · 영상 · 음성까지',
          centerCaption: 'FLUX 3.1 · Wan 2.2 · LTX-2.5 매주 갱신',
          visual: '이미지/영상 탭 전환 + 주간 자동 동기화 배지 줌인',
          narration: '이미지 FLUX 3.1, 영상 Wan 2.2와 LTX-2.5까지 6개 분야 통합 순위를 매주 자동 정리합니다.',
        },
        {
          time: '0:31-0:37',
          phase: '전체 순위 & 3초 진단',
          centerCaption: '전체 AI 랭킹 · 프로필 & 관련영상 링크',
          visual: `하단 관련 동영상 및 프로필 링크 안내 (${SITE_DOMAIN})`,
          narration: '전체 순위와 내 PC 무료 진단은 프로필이나 아래 관련 영상에서 바로 확인하세요! 여러분의 1위 AI는요?',
        },
      ],
    };
  }

  return {
    id: 'rankings-dec-2026-en',
    lang: 'en',
    archetype: 'Formula 1/5 · December 2026 Global AI Leaderboard Update',
    durationSec: 36,
    title: 'Dec 2026 AI Rankings: Claude Fable 5.2 vs Gemini 4 vs GPT-6.2',
    targetUrl,
    hashtags: ['#AIRankings', '#ClaudeFable', '#Gemini4', '#GPT62', '#AIFitCheck'],
    pinnedCommentText:
      `Live weekly auto-synced Local + Cloud + Combined Top 5 rankings across all 6 AI categories 👉 Tap our channel profile link or Related Video below (${SITE_DOMAIN})! Which model is your daily driver?`,
    loopBridgeNote: 'Cut cleanly at the end so the final question loops right back to 0:00.',
    beats: [
      {
        time: '0:00-0:03',
        phase: 'Triple-Layer Trend Hook',
        centerCaption: 'Dec 2026 Real #1 AI Models 🏆',
        visual: 'Instant zoom onto AIFitCheck /en/rankings/ Combined Top 5',
        narration: 'Still looking at outdated AI rankings? The December 2026 global leaderboards just got completely shaken up.',
      },
      {
        time: '0:03-0:12',
        phase: 'Cloud Frontier 3-Way Clash',
        centerCaption: 'Fable 5.2 vs Gemini 4 vs GPT-6.2 Astra',
        visual: 'Highlight Artificial Analysis & LMArena Combined #1-#3 rows',
        narration: 'Claude Fable 5.2 leads the Intelligence Index and coding agents, Gemini 4 Carbon and Neon top LMArena human preference, and GPT-6.2 Astra dominates structured math.',
      },
      {
        time: '0:12-0:23',
        phase: 'Open-Weight Local Surge',
        centerCaption: 'Open Weights: Kimi K3.1 · DeepSeek V4 · Qwen4',
        visual: 'Zoom onto Local AI Champions cards with live HF download badges',
        narration: 'Even crazier: open-weight Kimi K3.1 Pro, MIT-licensed DeepSeek V4, and brand-new Qwen4 35B A3B all pack one-million-token contexts right behind closed flagships.',
      },
      {
        time: '0:23-0:31',
        phase: 'Image, Video & Audio Auto-Synced',
        centerCaption: 'FLUX 3.1 · Wan 2.2 · LTX-2.5 Weekly Sync',
        visual: 'Cut across Image & Video tabs + GitHub Actions Weekly Auto-Sync panel',
        narration: 'From FLUX 3.1 to Wan 2.2 and LTX-2.5, all six categories update automatically every week from live benchmarks and APIs.',
      },
      {
        time: '0:31-0:36',
        phase: 'Comment Debate + Funnel CTA',
        centerCaption: 'Full Rankings · Link in Profile & Video',
        visual: `Arrow to Related Video & Channel Profile Link (${SITE_DOMAIN})`,
        narration: 'Check the full Combined Top 5 and test your own PC via our profile link or the related video below. Which AI wins for your daily workflow?',
      },
    ],
  };
}

function buildStarterViralPack() {
  const findGuide = (slug) => guides.find((g) => g.slug === slug);
  const findDevice = (slug) => devices.find((d) => d.slug === slug);

  const gRtx = findGuide('rtx-4060-8gb-vs-rtx-3060-12gb-local-ai');
  const gCloud = findGuide('chatgpt-plus-vs-claude-pro-vs-gemini-vs-notebooklm-20-review');
  const gScam = findGuide('anti-scam-local-ai-security-guide');
  const gKorean = findGuide('exaone-3-5-vs-qwen-2-5-korean-multilingual-review');
  const dMacM4 = findDevice('macbook-air-m4-16gb');

  const scripts = [];
  for (const lang of ['ko', 'en']) {
    scripts.push(buildDec2026RankingsShort(lang));
    if (gRtx)
      scripts.push(
        buildGuideShort(
          gRtx,
          lang,
          lang === 'ko'
            ? '공식 ① 반전 스펙 대결형 (댓글 폭발 1위)'
            : 'Formula 1 · Contrarian Hardware Rivalry'
        )
      );
    if (gCloud)
      scripts.push(
        buildGuideShort(
          gCloud,
          lang,
          lang === 'ko'
            ? '공식 ② 돈 아끼기 충격형 ($0 황금 조합 · 저장 1위)'
            : 'Formula 2 · Cost Shock ($0 Alternative)'
        )
      );
    if (gScam)
      scripts.push(
        buildGuideShort(
          gScam,
          lang,
          lang === 'ko'
            ? '공식 ③ 손실 회피 · 사기 경고형 (이탈 방어 1위)'
            : 'Formula 3 · Loss Aversion / Anti-Scam Warning'
        )
      );
    if (dMacM4) scripts.push(buildDeviceCheckShort(dMacM4, lang));
    if (gKorean)
      scripts.push(
        buildGuideShort(
          gKorean,
          lang,
          lang === 'ko'
            ? '공식 ⑤ 실사용 팩트체크형 (구독 전환 1위)'
            : 'Formula 5 · Benchmark vs Reality Check'
        )
      );
  }
  return scripts;
}

function renderMarkdown(script) {
  const lines = [
    `# ${script.title}`,
    '',
    `- **ID:** \`${script.id}\``,
    `- **공식 유형 / Formula:** ${script.archetype}`,
    `- **목표 길이:** ~${script.durationSec}초 (1.1x 템포 · 무음 제거 점프컷)`,
    `- **타깃 랜딩 페이지:** ${script.targetUrl}`,
    `- **해시태그:** ${script.hashtags.join(' ')}`,
    `- **루프 편집 팁:** ${script.loopBridgeNote}`,
    '',
    '## 초 단위 컷 & 나레이션 대본',
    '',
    '| 시간 | 구간 | 화면 중앙 대형 자막 | 화면 연출 (1.5초 전환) | TTS / 나레이션 대사 |',
    '| --- | --- | --- | --- | --- |',
  ];

  for (const b of script.beats) {
    lines.push(
      `| \`${b.time}\` | ${b.phase} | **${b.centerCaption}** | ${b.visual} | "${b.narration}" |`
    );
  }

  lines.push(
    '',
    '## TTS 복붙용 전체 나레이션 (원문)',
    '',
    '```text',
    script.beats.map((b) => b.narration).join('\n'),
    '```',
    '',
    '## 고정 댓글 & 관련 동영상 유입 문구',
    '',
    `> ${script.pinnedCommentText}`,
    ''
  );
  return lines.join('\n');
}

/* --------------------------------------------------------------------------
   CLI Entrypoint
   -------------------------------------------------------------------------- */

function parseArgs(argv) {
  const opts = { device: null, guide: null, lang: 'ko', outDir: 'shorts-scripts' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--device' && argv[i + 1]) opts.device = argv[++i];
    else if (a === '--guide' && argv[i + 1]) opts.guide = argv[++i];
    else if (a === '--lang' && argv[i + 1]) opts.lang = argv[++i] === 'en' ? 'en' : 'ko';
    else if (a === '--out' && argv[i + 1]) opts.outDir = argv[++i];
  }
  return opts;
}

const opts = parseArgs(process.argv.slice(2));
const outDirPath = path.resolve(opts.outDir);
fs.mkdirSync(outDirPath, { recursive: true });

let generated = [];

if (opts.device) {
  const dev = devices.find(
    (d) =>
      d.slug.toLowerCase() === opts.device.toLowerCase() ||
      d.shortName.toLowerCase() === opts.device.toLowerCase()
  );
  if (!dev) {
    console.error(`Device not found: "${opts.device}". Try e.g. rtx-4060-8gb, macbook-air-m4-16gb, iphone-16-pro`);
    process.exit(1);
  }
  generated = [buildDeviceCheckShort(dev, opts.lang)];
} else if (opts.guide) {
  const gd = guides.find((g) => g.slug.toLowerCase() === opts.guide.toLowerCase());
  if (!gd) {
    console.error(`Guide not found: "${opts.guide}". Available: ${guides.map((g) => g.slug).join(', ')}`);
    process.exit(1);
  }
  generated = [buildGuideShort(gd, opts.lang)];
} else {
  generated = buildStarterViralPack();
}

for (const s of generated) {
  const mdPath = path.join(outDirPath, `${s.id}.md`);
  fs.writeFileSync(mdPath, renderMarkdown(s), 'utf8');
}

const jsonPath = path.join(outDirPath, 'shorts-pack.json');
fs.writeFileSync(
  jsonPath,
  JSON.stringify({ generatedAt: new Date().toISOString(), count: generated.length, scripts: generated }, null, 2),
  'utf8'
);

console.log(`Generated ${generated.length} viral Shorts scripts in ${outDirPath}:`);
for (const s of generated) {
  console.log(`  - [${s.lang.toUpperCase()}] ${s.id}.md -> ${s.title}`);
}
