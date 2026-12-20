#!/usr/bin/env node
/**
 * AISpecLab — V4 Viral Retention AI Shorts Script & Nano Banana 3 Choreography Generator
 *
 * Implements the formalized AISpecLab V4 Viral Formula (28-34s sweet spot):
 *   - Beat 0 (0-3s): Contrarian/Loss Hook (`hook-punch` fast push-in + 0.0s sub-drop impact)
 *   - Beat 1 (3-11s): Concrete Number/Spec Proof (`pan-right-dolly` + mid-beat jump-cut pop)
 *   - Beat 2 (11-22s): Real-World Twist / Comparison (`fadewhite` flash cut + `dramatic-pullout`)
 *   - Beat 3 (22-32s): Practical Verdict + Open-Loop Debate Question + 1s CTA (`tilt-up-glide`)
 *
 * Usage:
 *   node scripts/generate-shorts-scripts.mjs
 *   node scripts/generate-shorts-scripts.mjs --device rtx-4060-8gb --lang ko
 */

import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://aispeclab.com'
).replace(/\/+$/, '');
const SITE_DOMAIN = SITE_URL.replace(/^https?:\/\//i, '');

const devices = JSON.parse(fs.readFileSync(path.resolve('src/data/devices.json'), 'utf8'));
const models = JSON.parse(fs.readFileSync(path.resolve('src/data/local-models.json'), 'utf8'));
const guides = JSON.parse(fs.readFileSync(path.resolve('src/data/guides.json'), 'utf8'));
const newsCatalog = fs.existsSync(path.resolve('src/data/news.json'))
  ? JSON.parse(fs.readFileSync(path.resolve('src/data/news.json'), 'utf8'))
  : { issues: [] };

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
    let estTokS = Math.round((bw / workload) * eff * 10) / 10;
    if (status === 'partial-offload') estTokS = Math.round(estTokS * 0.45 * 10) / 10;
    if (status === 'too-heavy') estTokS = Math.min(3.5, Math.round(estTokS * 0.1 * 10) / 10);
    return { model: m, status, estTokS };
  });

  const runnable = evaluated.filter((e) => e.status !== 'too-heavy');
  const statusOrder = { optimal: 0, runnable: 1, 'partial-offload': 2, 'too-heavy': 3 };
  const chatRunnable = runnable
    .filter((e) => e.model.category === 'chat' || e.model.category === 'mobile')
    .sort((a, b) => statusOrder[a.status] - statusOrder[b.status] || b.model.parameterCountB - a.model.parameterCountB);
  const chatTooHeavy = evaluated
    .filter((e) => e.model.category === 'chat' && e.status === 'too-heavy')
    .sort((a, b) => a.model.minMemoryGB - b.model.minMemoryGB);

  return {
    usable,
    grade: scoreToGrade(device.benchmarkScore),
    totalModels: evaluated.length,
    runnableCount: runnable.length,
    bestModel: chatRunnable[0] || runnable[0] || null,
    bottleneckModel: chatTooHeavy[0] || null,
  };
}

/* --------------------------------------------------------------------------
   1. Hand-Crafted High-Retention Viral Scripts (30-36s Natural Spoken Copy)
   -------------------------------------------------------------------------- */
function buildDec2026RankingsShort(lang) {
  const targetUrl = `${SITE_URL}/${lang}/rankings/`;
  if (lang === 'ko') {
    return {
      id: 'rankings-dec-2026-ko',
      lang: 'ko',
      archetype: '공식 ①/⑤ · 2026.12 최신 AI 종합 랭킹',
      durationSec: 33,
      title: '2026년 12월 AI 순위 총정리! 클로드 페이블 vs GPT-6.3 아스트라 vs 제미나이4',
      targetUrl,
      hashtags: ['#AI순위', '#클로드페이블', '#GPT63', '#제미나이4', '#로컬AI'],
      pinnedCommentText: `6개 분야 로컬+클라우드 통합 랭킹 매주 자동 갱신 👉 프로필 링크 또는 아래 관련 동영상(${SITE_DOMAIN})에서 바로 확인하세요! 여러분이 꼽는 1위 AI는 무엇인가요?`,
      beats: [
        {
          phase: '2026.12 최신 랭킹',
          centerCaption: '2026년 12월 AI 진짜 1위는?',
          visualCard: {
            type: 'hook',
            tag: '2026.12 글로벌 AI 랭킹',
            headline: 'AI 순위가 완전히 뒤집혔습니다!',
            sub: '클라우드 3강 vs 무료 오픈 AI',
          },
          narration: '아직도 옛날 AI 순위 보시나요? 2026년 12월 글로벌 AI 판도가 완전히 뒤집혔습니다!',
        },
        {
          phase: '클라우드 3강',
          centerCaption: '클라우드 AI TOP 3',
          visualCard: {
            type: 'podium',
            tag: '클라우드 AI TOP 3',
            title: '2026.12 최상위 3강 대결',
            rows: [
              { name: '클로드 페이블 5.2', desc: '종합 지능 · 코딩 에이전트 1위' },
              { name: 'GPT-6.3 아스트라', desc: 'LMArena 텍스트·웹개발 1위 · 비용 4배 절감' },
              { name: '제미나이 4 (카본·네온)', desc: '멀티모달 · 초장문 컨텍스트 최상위' },
            ],
          },
          narration: '클라우드 3강입니다! 종합 지능 1위는 클로드 페이블 5.2, 텍스트·웹개발 1위는 신작 GPT-6.3 아스트라, 멀티모달은 제미나이 4입니다.',
        },
        {
          phase: '오픈 AI 반전',
          centerCaption: '무료 오픈 AI TOP 3',
          visualCard: {
            type: 'podium',
            tag: '무료 오픈웨이트 로컬 AI TOP 3',
            title: '100만 컨텍스트 오픈 AI 돌풍',
            rows: [
              { name: 'Kimi K3.1 Pro', desc: '오픈웨이트 최상위 추론·에이전트' },
              { name: 'DeepSeek V4.1 Flash', desc: 'MIT 라이선스 · 압도적 가성비' },
              { name: 'Qwen4-35B-A3B', desc: '12월 신작 MoE · 24GB PC 고속 실행' },
            ],
          },
          narration: '더 놀라운 건 무료 오픈 AI입니다. Kimi K3.1, DeepSeek V4, 신작 Qwen4가 100만 컨텍스트로 유료 모델을 턱밑까지 추격했죠.',
        },
        {
          phase: '6개 분야 통합',
          centerCaption: '이미지 · 영상 · 음성까지',
          visualCard: {
            type: 'metrics',
            tag: '매주 자동 업데이트',
            heroNumber: '6개 분야',
            subtitle: '로컬 · 클라우드 통합 TOP 5',
            items: [
              '이미지 생성: GPT Image 2.6 · FLUX 3.1',
              '영상 생성: Wan 3.0 · 로컬 Wan 2.2 · LTX-2.5',
              '음성·녹취: Eleven v4 · 무료 Whisper Turbo',
            ],
          },
          narration: '이미지 FLUX 3.1, 영상 Wan 2.2와 LTX-2.5까지! 6개 분야 통합 순위를 매주 자동 업데이트해 정리했습니다.',
        },
        {
          phase: '전체 순위 확인',
          centerCaption: '프로필 · 관련영상 링크',
          visualCard: {
            type: 'verdict',
            tag: '무료 확인 · 서버 전송 0%',
            headline: '전체 순위 & 내 PC 3초 진단',
            sub: '프로필 링크 또는 아래 관련 영상 클릭!',
          },
          narration: '전체 순위와 내 PC 무료 진단은 프로필과 아래 관련 영상에서 바로 확인하세요! 여러분이 꼽는 올해 1위 AI는 무엇인가요?',
        },
      ],
    };
  }

  return {
    id: 'rankings-dec-2026-en',
    lang: 'en',
    archetype: 'Formula 1/5 · Dec 2026 Global AI Rankings',
    durationSec: 32,
    title: 'Dec 2026 AI Rankings: Claude Fable 5.2 vs Gemini 4 vs GPT-6.2',
    targetUrl,
    hashtags: ['#AIRankings', '#ClaudeFable', '#Gemini4', '#GPT62', '#LocalAI'],
    pinnedCommentText: `Weekly auto-synced Local + Cloud Combined Top 5 across 6 categories 👉 Tap our profile link or Related Video (${SITE_DOMAIN})! Which AI is your daily driver?`,
    beats: [
      {
        phase: 'DEC 2026 RANKINGS',
        centerCaption: 'Real #1 AI Models Right Now',
        visualCard: {
          type: 'hook',
          tag: 'DEC 2026 LEADERBOARD',
          headline: 'AI Rankings Just Got Shaken Up!',
          sub: 'Cloud Top 3 vs Open-Weight Surge',
        },
        narration: 'Still checking old AI rankings? December 2026 leaderboards just flipped completely!',
      },
      {
        phase: 'CLOUD TOP 3',
        centerCaption: 'Cloud Frontier Top 3',
        visualCard: {
          type: 'podium',
          tag: 'CLOUD AI TOP 3',
          title: 'Closed Frontier Clash',
          rows: [
            { name: 'Claude Fable 5.2', desc: '#1 Intelligence & Coding Agents' },
            { name: 'Gemini 4 (Carbon/Neon)', desc: 'Top LMArena Blind Preference' },
            { name: 'GPT-6.2 Astra', desc: 'Dominates Hard Math & Logic' },
          ],
        },
        narration: 'On the cloud side: Claude Fable 5.2 leads coding and intelligence, Gemini 4 tops human preference, and GPT-6.2 Astra crushes math.',
      },
      {
        phase: 'OPEN-WEIGHT TOP 3',
        centerCaption: 'Open-Weight Local Top 3',
        visualCard: {
          type: 'podium',
          tag: 'OPEN-WEIGHT TOP 3',
          title: '1M-Context Open Models',
          rows: [
            { name: 'Kimi K3.1 Pro', desc: 'Flagship Open Reasoning & Agents' },
            { name: 'DeepSeek V4.1 Flash', desc: 'MIT License · Massive Efficiency' },
            { name: 'Qwen4-35B-A3B', desc: 'New Sparse MoE · Fast on 24GB' },
          ],
        },
        narration: 'Even crazier: open-weight Kimi K3.1, DeepSeek V4, and brand-new Qwen4 all pack one-million-token contexts right behind closed flagships.',
      },
      {
        phase: 'ALL 6 CATEGORIES',
        centerCaption: 'Image, Video & Audio',
        visualCard: {
          type: 'metrics',
          tag: 'AUTO-SYNCED WEEKLY',
          heroNumber: '6 TRACKS',
          subtitle: 'Combined Local + Cloud Top 5',
          items: [
            'Image: GPT Image 2.6 · FLUX 3.1',
            'Video: Wan 3.0 · Local Wan 2.2 · LTX-2.5',
            'Audio: Eleven v4 · Whisper Turbo',
          ],
        },
        narration: 'From FLUX 3.1 to Wan 2.2 and LTX-2.5, all six categories sync automatically every week.',
      },
      {
        phase: 'CHECK YOUR PC',
        centerCaption: 'Link in Profile & Video',
        visualCard: {
          type: 'verdict',
          tag: '100% FREE · ZERO UPLOADS',
          headline: 'Full Top 5 & 3s PC Scan',
          sub: 'Tap Profile Link or Related Video Below',
        },
        narration: 'Check the full leaderboard and scan your PC in 3 seconds via our profile or related video below. Which AI wins for you?',
      },
    ],
  };
}

function buildRtx4060vs3060Short(lang) {
  const targetUrl = `${SITE_URL}/${lang}/guides/rtx-4060-8gb-vs-rtx-3060-12gb-local-ai/`;
  if (lang === 'ko') {
    return {
      id: 'guide-rtx-4060-8gb-vs-rtx-3060-12gb-local-ai-ko',
      lang: 'ko',
      archetype: '공식 ① · 반전 스펙 대결형 (댓글 폭발 1위)',
      durationSec: 32,
      title: 'RTX 4060이 구형 3060한테 AI에서 발리는 진짜 이유',
      targetUrl,
      hashtags: ['#RTX4060', '#RTX3060', '#로컬AI', '#그래픽카드', '#VRAM'],
      pinnedCommentText: `RTX 4060 vs 3060 전체 비교표 & 내 GPU 3초 무료 진단 👉 프로필 링크 또는 아래 관련 동영상(${SITE_DOMAIN})! 여러분이라면 4060 8GB vs 3060 12GB 중 뭘 고르시겠어요?`,
      beats: [
        {
          phase: '핵심 반전',
          centerCaption: '신형 4060이 AI에서 지는 이유!',
          cameraMotion: 'hook-punch',
          transition: 'smoothleft',
          highlightWords: ['RTX', '4060', '구형', 'VRAM', '튕기시나요'],
          nb3Prompt:
            'Vertical 9:16 ultra-sharp 3D studio product render, Apple keynote style: a sleek modern black gaming graphics card glowing red with a warning overload crack while an older emerald-lit twin-fan GPU surges past it with electric green energy trails, deep midnight obsidian background, clean dark negative space at top and bottom for captions, zero text, zero letters, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: '로컬 AI 그래픽카드 함정',
            headline: '신형 RTX 4060이 구형에 발린다?',
            sub: '이유는 딱 하나: VRAM 용량',
            accent: 'red',
          },
          subtitles: [
            '신형 RTX 4060 샀는데',
            '로컬 AI가 자꾸 튕기시나요?',
            '이유는 딱 하나,',
            '바로 VRAM 용량 때문입니다!',
          ],
          narration: '신형 RTX 4060 샀는데 로컬 AI가 자꾸 튕기시나요? 이유는 딱 하나, 바로 VRAM 용량 때문입니다!',
        },
        {
          phase: 'OS 안전 여유분',
          centerCaption: '표기 8GB ≠ 실가용 7GB',
          cameraMotion: 'pan-right-dolly',
          transition: 'fadewhite',
          highlightWords: ['8GB', '1GB', '7GB', '급락'],
          nb3Prompt:
            'Vertical 9:16 ultra-sharp 3D studio render, futuristic hardware cutaway: a glowing translucent glass memory bar cylinder filled near overflow with blue OS blocks pushing neon emerald AI neural cubes out of a tight 8-slot chamber, crisp blue and amber rim light, deep dark obsidian background, clean negative space top and bottom, zero text, zero numbers, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: '초보자가 꼭 놓치는 함정',
            headline: '표기 8GB → 실가용 7GB!',
            sub: '윈도우 1GB 점유 · 14B 모델 속도 급락',
            accent: 'blue',
          },
          subtitles: [
            '스펙표엔 8GB지만',
            '윈도우가 1GB를 먼저 써서',
            '실제 AI 용량은 7GB뿐이라',
            '14B 모델부터 속도가 급락합니다.',
          ],
          narration: '스펙표엔 8GB라고 적혀있지만, 윈도우가 1GB를 먼저 써서 실제 AI 용량은 7GB뿐이라 14B 모델부터 속도가 급락합니다.',
        },
        {
          phase: '실전 스펙 대결',
          centerCaption: 'RTX 4060 vs RTX 3060',
          cameraMotion: 'dramatic-pullout',
          transition: 'smoothup',
          highlightWords: ['3060', '12GB', '11GB', '14B', 'FLUX'],
          nb3Prompt:
            'Vertical 9:16 ultra-sharp 3D product hero render: a massive pristine matte-black dual-fan graphics card radiating bright electric emerald neural pathways and glowing crystal memory modules flowing smoothly at high speed, dramatic studio top-down rim lighting, dark slate background, clean top and bottom negative space, zero text, zero letters, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: '로컬 AI 실전 대결 (14B · FLUX)',
            headline: '3060 12GB → 실가용 11GB!',
            sub: '14B 추론 · FLUX 이미지 완전 적재',
            accent: 'emerald',
          },
          subtitles: [
            '반면 구형 RTX 3060은 12GB라',
            '실가용이 무려 11GB!',
            '14B 추론과 FLUX 이미지까지',
            '끊김 없이 쌩쌩 돌아갑니다.',
          ],
          narration: '반면 구형 RTX 3060은 12GB라 실가용이 무려 11GB! 14B 추론 모델과 FLUX 이미지까지 끊김 없이 쌩쌩 돌아갑니다.',
        },
        {
          phase: '1줄 결론 & 진단',
          centerCaption: '게임은 4060 · AI는 3060 12GB',
          cameraMotion: 'tilt-up-glide',
          transition: 'fadeblack',
          highlightWords: ['4060', '3060', '12GB', '압승', '3초'],
          nb3Prompt:
            'Vertical 9:16 ultra-sharp 3D studio render, minimalist precision aesthetic: a futuristic glowing crystal balance scale weighing a blue gaming controller icon on the left against an emerald glowing AI neural chip on the right, dramatic dark navy backdrop, clean negative space top and bottom, zero text, zero letters, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: '딱 1줄 최종 결론 · 3초 무료 진단',
            headline: '게임은 4060 · AI는 3060 12GB!',
            sub: '내 GPU 점수 3초 확인 · 프로필 & 관련영상',
            accent: 'emerald',
          },
          subtitles: [
            '결론! 게임은 4060,',
            '로컬 AI는 3060 12GB 압승!',
            '내 PC 점수는 프로필·관련영상 3초 확인!',
            '여러분이라면 4060 vs 3060 뭘 고르실래요?',
          ],
          narration: '결론! 게임은 4060, 로컬 AI는 3060 12GB 압승입니다! 내 GPU AI 점수는 프로필과 관련 영상에서 3초 만에 확인해 보세요. 여러분이라면 4060과 3060 중 뭘 고르시겠어요?',
        },
      ],
    };
  }

  return {
    id: 'guide-rtx-4060-8gb-vs-rtx-3060-12gb-local-ai-en',
    lang: 'en',
    archetype: 'Formula 1 · Contrarian Hardware Rivalry',
    durationSec: 32,
    title: 'Why Old RTX 3060 12GB Destroys RTX 4060 8GB in Local AI',
    targetUrl,
    hashtags: ['#RTX4060', '#RTX3060', '#LocalAI', '#PCBuild', '#VRAM'],
    pinnedCommentText: `Full comparison table + 3-second GPU test 👉 Tap our profile link or Related Video (${SITE_DOMAIN})! Team 4060 8GB or Team 3060 12GB?`,
    beats: [
      {
        phase: 'HARDWARE TRAP',
        centerCaption: 'New RTX 4060 Loses in AI!',
        visualCard: {
          type: 'hook',
          tag: 'LOCAL AI BUYING TRAP',
          headline: 'Old RTX 3060 Beats RTX 4060!',
          sub: 'One Number Decides Everything: VRAM',
        },
        narration: 'Bought a brand-new RTX 4060 and your local AI keeps crashing? One spec decides everything: VRAM.',
      },
      {
        phase: 'REAL HEADROOM',
        centerCaption: '8GB Spec = 7GB Usable',
        visualCard: {
          type: 'metrics',
          tag: 'WINDOWS VRAM OVERHEAD',
          heroNumber: '7GB MAX',
          subtitle: '8GB Card minus 1GB Windows = 7GB',
          items: [
            '7B–8B Models: Runs smoothly',
            '14B Reasoning & Coding: Spills to slow RAM',
            'FLUX Image Gen: Hits instant bottleneck',
          ],
        },
        narration: 'Windows eats a gigabyte immediately, leaving an 8-gig card with only 7 gigabytes for AI.',
      },
      {
        phase: 'HEAD-TO-HEAD',
        centerCaption: '4060 8GB vs 3060 12GB',
        visualCard: {
          type: 'vs',
          tag: 'LOCAL AI REALITY CHECK',
          left: { label: 'RTX 4060 (8GB)', stat: '7GB Usable', note: 'Stalls on 14B & FLUX · Slow Offload' },
          right: { label: 'RTX 3060 (12GB)', stat: '11GB Usable', note: 'Fits 14B & FLUX · 360 GB/s Bandwidth' },
        },
        narration: 'Meanwhile, the older 12-gig RTX 3060 gives 11 usable gigabytes—loading 14B models and FLUX cleanly.',
      },
      {
        phase: 'FINAL VERDICT',
        centerCaption: 'VRAM Beats Generation',
        visualCard: {
          type: 'verdict',
          tag: 'BOTTOM LINE',
          headline: 'Gaming: 4060 · Local AI: 3060 12GB!',
          sub: 'Capacity beats raw compute when models cannot fit',
        },
        narration: 'Bottom line: pick the 4060 for pure gaming, but for local AI, the 3060 12-gig wins hands down.',
      },
      {
        phase: 'TEST YOUR GPU',
        centerCaption: '3s Free GPU Scan',
        visualCard: {
          type: 'verdict',
          tag: '100% BROWSER LOCAL',
          headline: 'Scan Your GPU in 3 Seconds',
          sub: 'Tap Profile Link or Related Video Below',
        },
        narration: 'Scan your own GPU in 3 seconds via our profile or related video below! Which card would you buy?',
      },
    ],
  };
}

function buildFreeGoldenComboShort(lang) {
  const targetUrl = `${SITE_URL}/${lang}/cloud-ai/`;
  if (lang === 'ko') {
    return {
      id: 'guide-chatgpt-plus-vs-claude-pro-vs-gemini-vs-notebooklm-20-review-ko',
      lang: 'ko',
      archetype: '공식 ② · 돈 아끼기 충격형 (2026.12 최신 0원 황금 조합)',
      durationSec: 33,
      title: '챗GPT 월 3만원 결제 전 필독! 2026 최신 0원 무료 AI 황금 조합',
      targetUrl,
      hashtags: ['#무료AI', '#챗GPT대체', '#제미나이노트북', '#클로드', '#AI꿀팁'],
      pinnedCommentText: `2026.12 최신 0원 무료 AI 황금 조합 + 10초 AI 학습 끄기 가이드 👉 프로필 링크 또는 아래 관련 동영상(${SITE_DOMAIN})! 지금 유료 구독 중인 AI가 있으신가요?`,
      beats: [
        {
          phase: '구독료 절약',
          centerCaption: '월 3만 원 결제 전에 멈추세요!',
          visualCard: {
            type: 'hook',
            tag: '2026.12 최신 0원 공식',
            headline: '월 3만 원 AI 결제, 아직 이릅니다!',
            sub: '카드 없이 쓰는 0원 무료 황금 조합',
          },
          narration: '매달 3만 원씩 AI 구독료 내고 계신가요? 결제 전에 2026년 최신 0원 황금 조합부터 꼭 써보세요!',
        },
        {
          phase: '단독 사용 함정',
          centerCaption: '1개만 쓰면 바로 한도 초과',
          visualCard: {
            type: 'metrics',
            tag: '왜 꼭 조합해야 할까?',
            heroNumber: '월 0원',
            subtitle: '무료 AI 1개 = 일일 한도 + 성능 편차',
            items: [
              'Perplexity 무료: Pro 검색 하루 3회 제한',
              '단일 챗봇 의존: 긴 PDF에서 환각 급증',
              '역할 분업 조합: 유료 못지않은 실전 효율!',
            ],
          },
          narration: '무료 AI 하나만 쓰면 금방 한도에 걸리고, Perplexity 무료도 Pro 검색이 하루 3회뿐입니다. 역할별로 나눠 쓰는 게 핵심이죠.',
        },
        {
          phase: '3단계 황금 조합',
          centerCaption: '최신 무료 AI 3대장 분업',
          visualCard: {
            type: 'checklist',
            tag: '2026.12 검증 0원 레시피',
            title: '역할별 무료 AI 황금 조합',
            steps: [
              { tool: 'Gemini 무료 · ChatGPT Search', role: '실시간 구글 웹 검색 · 유튜브 · 긴 문서' },
              { tool: 'Gemini Notebook (구 NotebookLM)', role: 'PDF · 녹취록 50개 환각 없는 근거 정리' },
              { tool: 'Claude + ChatGPT 무료 교차', role: '자연스러운 한국어 보고서 · 정밀 코딩' },
            ],
          },
          narration: '실시간 검색과 긴 문서는 Gemini 무료, PDF와 녹취록은 Gemini Notebook, 보고서와 코딩은 Claude와 ChatGPT를 번갈아 쓰세요!',
        },
        {
          phase: '보안 마무리',
          centerCaption: '기밀 문서는 내 PC 로컬 AI!',
          visualCard: {
            type: 'verdict',
            tag: '하이브리드 완성',
            headline: '공개 작업은 0원 조합 · 기밀은 로컬 AI',
            sub: '설정에서 10초 AI 학습 끄기까지 필수 적용',
          },
          narration: '여기에 유출되면 안 되는 기밀 문서만 내 PC 로컬 AI로 돌리면, 월 0원으로 완벽한 작업 환경이 완성됩니다.',
        },
        {
          phase: '무료 가이드 확인',
          centerCaption: '10초 학습 끄기 & PC 진단',
          visualCard: {
            type: 'verdict',
            tag: '무료 가이드 바로가기',
            headline: '0원 조합 + 10초 학습 끄기 가이드',
            sub: '프로필 링크 또는 아래 관련 영상 클릭!',
          },
          narration: '서비스별 10초 학습 끄기 방법과 내 PC 로컬 AI 진단은 프로필과 관련 영상에서 바로 확인하세요! 지금 유료 구독 중이신가요?',
        },
      ],
    };
  }

  return {
    id: 'guide-chatgpt-plus-vs-claude-pro-vs-gemini-vs-notebooklm-20-review-en',
    lang: 'en',
    archetype: 'Formula 2 · Cost Shock ($0 Golden Combo 2026)',
    durationSec: 32,
    title: 'Stop Paying $20/mo for AI? The Real Dec 2026 $0 Free Combo',
    targetUrl,
    hashtags: ['#FreeAI', '#GeminiNotebook', '#Claude', '#ChatGPT', '#LocalAI'],
    pinnedCommentText: `Full $0 Cloud AI Golden Combo + 10-second AI training opt-out guide 👉 Tap our profile link or Related Video (${SITE_DOMAIN})!`,
    beats: [
      {
        phase: 'SAVE $20/MO',
        centerCaption: 'Stop Paying $20/mo Too Soon!',
        visualCard: {
          type: 'hook',
          tag: 'DEC 2026 $0 BLUEPRINT',
          headline: 'Skip the $20 AI Bill With This Combo!',
          sub: 'Updated for Gemini Notebook & Search',
        },
        narration: 'Still paying twenty bucks a month for AI? Try this updated December 2026 zero-dollar combo first!',
      },
      {
        phase: 'WHY COMBO',
        centerCaption: 'Single Free AIs Hit Caps Fast',
        visualCard: {
          type: 'metrics',
          tag: 'THE FREE TIER SECRET',
          heroNumber: '$0 / MO',
          subtitle: 'Split Tasks Across Specialized Tools',
          items: [
            'Perplexity Free caps Pro Search at ~3/day',
            'Single chatbots hallucinate on giant PDFs',
            'Role-based rotation multiplies free limits',
          ],
        },
        narration: 'One free chatbot hits daily caps fast, and Perplexity Free caps Pro Search at just three a day.',
      },
      {
        phase: '3-STEP COMBO',
        centerCaption: '2026 Free AI Stack',
        visualCard: {
          type: 'checklist',
          tag: 'PROVEN $0 WORKFLOW',
          title: '3-Step Free AI Golden Combo',
          steps: [
            { tool: 'Gemini Free / ChatGPT Search', role: 'Fast live web research & long context' },
            { tool: 'Gemini Notebook (ex-NotebookLM)', role: '50-PDF grounded notes, zero hallucinations' },
            { tool: 'Claude + ChatGPT Rotation', role: 'Polished writing & coding without limits' },
          ],
        },
        narration: 'Use Gemini Free for live web search, Gemini Notebook for grounded PDF study, and rotate Claude and ChatGPT for drafts.',
      },
      {
        phase: 'PRIVACY BOOST',
        centerCaption: 'Private Files Stay Local',
        visualCard: {
          type: 'verdict',
          tag: 'HYBRID PERFECTION',
          headline: 'Public Tasks Cloud · Secrets Local AI',
          sub: 'Plus 10-Second Training Opt-Out Guide',
        },
        narration: 'Keep private docs offline on your own PC with local AI, and your zero-dollar setup rivals paid plans.',
      },
      {
        phase: 'GRAB GUIDE',
        centerCaption: 'Link in Profile & Video',
        visualCard: {
          type: 'verdict',
          tag: '100% FREE GUIDE',
          headline: '$0 Combo + 10s Opt-Out Steps',
          sub: 'Tap Profile Link or Related Video Below',
        },
        narration: 'Grab the full workflow and 10-second privacy opt-out steps via our profile or related video below!',
      },
    ],
  };
}

function buildAntiScamShort(lang) {
  const targetUrl = `${SITE_URL}/${lang}/guides/anti-scam-local-ai-security-guide/`;
  if (lang === 'ko') {
    return {
      id: 'guide-anti-scam-local-ai-security-guide-ko',
      lang: 'ko',
      archetype: '공식 ③ · 손실 회피 / 보안 경고형',
      durationSec: 31,
      title: '구글에 Ollama 검색해 맨 위 눌렀다가 PC 털립니다',
      targetUrl,
      hashtags: ['#Ollama', '#LMStudio', '#로컬AI', '#보안주의', '#IT꿀팁'],
      pinnedCommentText: `100% 검증된 공식 안전 다운로드 모음 & 내 PC 무료 진단 👉 프로필 링크 또는 아래 관련 동영상(${SITE_DOMAIN})에서 안전하게 확인하세요!`,
      beats: [
        {
          phase: '보안 경고',
          centerCaption: '구글 맨 위 링크 누르면 PC 털립니다!',
          visualCard: {
            type: 'hook',
            tag: '긴급 보안 경고',
            headline: 'Ollama 맨 위 광고 누르지 마세요!',
            sub: '가짜 AI 사이트 · ClickFix 악성코드 급증',
          },
          narration: '구글에 Ollama나 LM Studio 검색해서 맨 위 링크 눌렀다가 PC 통째로 털리는 분들 급증했습니다!',
        },
        {
          phase: '사기 수법',
          centerCaption: '스폰서 가짜 사이트의 함정',
          visualCard: {
            type: 'metrics',
            tag: '초보자 노리는 2대 악성 수법',
            heroNumber: '주의!',
            subtitle: '공식 디자인 100% 복제한 사칭 광고',
            items: [
              '검색 맨 위 [스폰서] 가짜 다운로드 링크',
              '복붙 유도하는 ClickFix 가짜 터미널 명령어',
              '주간 1만 원대 정기결제 사기 모바일 앱',
            ],
          },
          narration: '검색 맨 위 스폰서 광고로 공식 사이트를 똑같이 베낀 가짜 설치 파일과, 악성 명령어 복붙을 유도하는 ClickFix 사기 때문입니다.',
        },
        {
          phase: '3초 구별법',
          centerCaption: '안전 설치 3원칙',
          visualCard: {
            type: 'checklist',
            tag: '초보자 3초 안전 방어',
            title: '절대 안 털리는 3가지 체크',
            steps: [
              { tool: '공식 도메인 2곳만 기억', role: 'ollama.com · lmstudio.ai (광고 제외!)' },
              { tool: '의심 명령어 실행 금지', role: '출처 불명 다운로드·압축해제 명령어 절대 금지' },
              { tool: '모바일 공식 무료 앱 확인', role: 'PocketPal AI 등 검증된 오픈소스 앱 사용' },
            ],
          },
          narration: '딱 3가지만 기억하세요! 광고 없는 ollama.com과 lmstudio.ai만 접속, 의심 명령어 복붙 금지, 사기 결제 앱 주의입니다.',
        },
        {
          phase: '안전 다운로드',
          centerCaption: '검증된 공식 링크 모음',
          visualCard: {
            type: 'verdict',
            tag: '사기 방지 공식 방패',
            headline: '100% 검증 공식 링크 + 3초 PC 진단',
            sub: '프로필 링크 또는 아래 관련 영상 클릭!',
          },
          narration: '100% 검증된 공식 다운로드 링크와 내 PC 무료 진단은 프로필과 아래 관련 영상에서 안전하게 확인하세요!',
        },
      ],
    };
  }

  return {
    id: 'guide-anti-scam-local-ai-security-guide-en',
    lang: 'en',
    archetype: 'Formula 3 · Loss Aversion / Anti-Scam Warning',
    durationSec: 30,
    title: 'STOP! Clicking the Top Google Result for Ollama Can Hack Your PC',
    targetUrl,
    hashtags: ['#Ollama', '#LMStudio', '#CyberSecurity', '#LocalAI', '#TechWarning'],
    pinnedCommentText: `100% verified official download links + 3-second local hardware check 👉 Tap our profile link or Related Video (${SITE_DOMAIN})!`,
    beats: [
      {
        phase: 'SECURITY ALERT',
        centerCaption: 'Fake AI Ads Are Stealing PCs!',
        visualCard: {
          type: 'hook',
          tag: 'SECURITY WARNING',
          headline: 'NEVER Click Top AI Search Ads!',
          sub: 'Fake Ollama & LM Studio Malware Alert',
        },
        narration: 'Stop! Searching Ollama or LM Studio and clicking the top link can infect your entire PC!',
      },
      {
        phase: 'THE SCAM',
        centerCaption: 'Clone Sites & ClickFix Malware',
        visualCard: {
          type: 'metrics',
          tag: 'HOW ATTACKERS TRICK BEGINNERS',
          heroNumber: 'WATCH OUT',
          subtitle: 'Pixel-Perfect Clones in Sponsored Ads',
          items: [
            'Fake sponsored ads above real results',
            'ClickFix pages tricking terminal pastes',
            'Weekly-charge scam offline mobile apps',
          ],
        },
        narration: 'Attackers buy top sponsored search ads hosting malware clones and fake ClickFix terminal commands.',
      },
      {
        phase: '3-SECOND CHECK',
        centerCaption: '3 Rules to Stay 100% Safe',
        visualCard: {
          type: 'checklist',
          tag: '3-SECOND SAFETY SHIELD',
          title: 'Stay Safe Installing Local AI',
          steps: [
            { tool: 'Verify Official Domains', role: 'Only ollama.com and lmstudio.ai' },
            { tool: 'Zero Unknown Scripts', role: 'Never paste obfuscated download commands' },
            { tool: 'Use Verified Free Apps', role: 'Skip weekly-subscription wrapper scams' },
          ],
        },
        narration: 'Stick to three rules: only trust ollama.com and lmstudio.ai, never paste unknown scripts, and skip scam phone apps.',
      },
      {
        phase: 'SAFE LINKS',
        centerCaption: 'Verified Official Links Only',
        visualCard: {
          type: 'verdict',
          tag: 'ANTI-SCAM DIRECTORY',
          headline: 'Verified Official Links + 3s PC Scan',
          sub: 'Tap Profile Link or Related Video Below',
        },
        narration: 'Get verified official download links and test your PC safely via our profile or related video below!',
      },
    ],
  };
}

function buildKoreanLocalAiTop3Short(lang) {
  const targetUrl = `${SITE_URL}/${lang}/guides/exaone-3-5-vs-qwen-2-5-korean-multilingual-review/`;
  if (lang === 'ko') {
    return {
      id: 'guide-exaone-3-5-vs-qwen-2-5-korean-multilingual-review-ko',
      lang: 'ko',
      archetype: '공식 ⑤ · 한국어 로컬 AI 실사용 팩트체크',
      durationSec: 32,
      title: '한국어 로컬 AI 3대장, 벤치마크만 믿고 깔면 망하는 이유',
      targetUrl,
      hashtags: ['#EXAONE', '#Qwen', '#한국어AI', '#로컬AI', '#AI추천'],
      pinnedCommentText: `한국어 로컬 AI 상세 비교 & 내 PC 필요 VRAM 3초 확인 👉 프로필 링크 또는 아래 관련 동영상(${SITE_DOMAIN})! 가장 자연스러웠던 로컬 모델은 무엇인가요?`,
      beats: [
        {
          phase: '실사용 팩트체크',
          centerCaption: '벤치마크 1위인데 한국어가 어색하다?',
          visualCard: {
            type: 'hook',
            tag: '한국어 로컬 AI 실사용 비교',
            headline: '벤치마크만 믿고 깔면 후회합니다!',
            sub: '번역투 없는 진짜 한국어 1위는?',
          },
          narration: '글로벌 벤치마크 1위라길래 깔았는데 한국어가 번역투라 당황하셨나요? 실사용 기준 한국어 3대장을 정리했습니다!',
        },
        {
          phase: '한국어 TOP 3',
          centerCaption: 'EXAONE vs Qwen vs Gemma',
          visualCard: {
            type: 'podium',
            tag: '내 PC 한국어 로컬 AI 3대장',
            title: '실사용 목적별 TOP 3',
            rows: [
              { name: 'EXAONE 3.5 7.8B', desc: 'LG 개발 · 보고서·문서 번역투 최소 1위' },
              { name: 'Qwen 2.5 / Qwen4', desc: '코딩·추론·다국어 균형 최강 만능형' },
              { name: 'Gemma 2 / 3 경량', desc: '저사양 노트북·스마트폰 초경량 대화' },
            ],
          },
          narration: '1위 LG EXAONE 3.5는 보고서와 요약에서 번역투가 가장 적고, Qwen은 코딩과 추론 밸런스 최강, Gemma는 초경량 기기용입니다.',
        },
        {
          phase: '필요 사양 현실',
          centerCaption: '8GB PC에서도 쾌적하게!',
          visualCard: {
            type: 'metrics',
            tag: '내 PC 필요 메모리 기준 (Q4_K_M)',
            heroNumber: '7~8GB',
            subtitle: 'RTX 4060 · 맥북 16GB에서 쾌적 실행!',
            items: [
              'EXAONE 3.5 7.8B: 실가용 약 5.5GB 필요',
              'Qwen 2.5 7B: 실가용 약 5.2GB 필요',
              'Whisper Turbo 추가 시: 무료 회의 녹취 완성!',
            ],
          },
          narration: '7B~8B 모델은 실가용 6GB만 있어도 RTX 4060이나 맥북 16GB에서 초고속으로 돌아갑니다.',
        },
        {
          phase: '3초 무료 진단',
          centerCaption: '내 PC 호환 모델 바로 확인',
          visualCard: {
            type: 'verdict',
            tag: '설치 없음 · 무료 진단',
            headline: '내 PC 최적 한국어 AI 3초 확인',
            sub: '프로필 링크 또는 아래 관련 영상 클릭!',
          },
          narration: '내 PC에서 EXAONE과 Qwen이 몇 토큰 속도로 도는지 프로필과 관련 영상에서 바로 확인하세요! 여러분이 뽑는 1위 모델은요?',
        },
      ],
    };
  }

  return {
    id: 'guide-exaone-3-5-vs-qwen-2-5-korean-multilingual-review-en',
    lang: 'en',
    archetype: 'Formula 5 · Real Multilingual Local AI Check',
    durationSec: 31,
    title: 'Benchmarks Lie! Best Real-World Multilingual Local AI Models',
    targetUrl,
    hashtags: ['#EXAONE', '#Qwen', '#LocalAI', '#LocalLLM', '#OpenWeights'],
    pinnedCommentText: `Full multilingual local AI guide + 3s hardware test 👉 Tap our profile link or Related Video (${SITE_DOMAIN})!`,
    beats: [
      {
        phase: 'REALITY CHECK',
        centerCaption: 'Top Benchmarks Still Sound Robotic!',
        visualCard: {
          type: 'hook',
          tag: 'REAL-WORLD TEST',
          headline: 'Benchmarks Lie on Non-English AI!',
          sub: '3 Models That Actually Sound Natural',
        },
        narration: 'Installed a top benchmark model only to get stiff, unnatural non-English writing? Here are the real winners.',
      },
      {
        phase: 'TOP 3 MULTILINGUAL',
        centerCaption: 'EXAONE vs Qwen vs Gemma',
        visualCard: {
          type: 'podium',
          tag: 'MULTILINGUAL LOCAL TOP 3',
          title: 'Best Consumer-PC Models',
          rows: [
            { name: 'EXAONE 3.5 7.8B', desc: 'LG AI · Best Korean & Bilingual Prose' },
            { name: 'Qwen 2.5 / Qwen4', desc: 'Strongest Coding + Asian Languages' },
            { name: 'Gemma Lightweight', desc: 'Fastest on Low-RAM Laptops & Phones' },
          ],
        },
        narration: 'EXAONE 3.5 nails natural bilingual writing, Qwen dominates multilingual coding, and Gemma flies on low-memory laptops.',
      },
      {
        phase: 'PC SPECS',
        centerCaption: 'Runs Smoothly on 8GB GPU / 16GB Mac',
        visualCard: {
          type: 'metrics',
          tag: 'Q4_K_M MEMORY FOOTPRINT',
          heroNumber: '~5.5GB',
          subtitle: 'Fits Easily on RTX 4060 & 16GB Macs',
          items: [
            'No cloud uploads — 100% private offline',
            'Pair with Whisper Turbo for free transcripts',
            'Zero monthly fees forever',
          ],
        },
        narration: 'All three need under six gigabytes of usable memory, running smoothly on an RTX 4060 or 16-gig Mac.',
      },
      {
        phase: 'CHECK YOUR PC',
        centerCaption: 'Test Your Speed in 3s',
        visualCard: {
          type: 'verdict',
          tag: 'FREE 3-SECOND CHECK',
          headline: 'Check Your Exact tok/s Speed',
          sub: 'Tap Profile Link or Related Video Below',
        },
        narration: 'See your exact speed for every model via our profile or related video below!',
      },
    ],
  };
}

function buildDeviceCheckShort(device, lang) {
  const stats = estimateDeviceModels(device);
  const targetUrl = `${SITE_URL}/${lang}/device/${device.slug}/`;
  const bestName = stats.bestModel ? stats.bestModel.model.name.replace(/\s*\([^)]*\)/g, '').trim() : 'Qwen 3.5 9B';
  const bestTok = stats.bestModel ? Math.round(stats.bestModel.estTokS) : 25;
  const wallName = stats.bottleneckModel
    ? stats.bottleneckModel.model.name.replace(/\s*\([^)]*\)/g, '').trim()
    : 'Qwen 4 35B-A3B';

  const hwVisualSubject =
    device.category === 'apple-silicon'
      ? `sleek anodized aluminum ${device.shortName} Apple desktop/laptop glowing with electric emerald neural rings`
      : device.category === 'smartphone'
      ? `flagship titanium ${device.shortName} smartphone hovering with glowing emerald on-device AI crystal waves`
      : `matte-black flagship ${device.shortName} graphics card radiating electric blue and emerald neural pathways`;

  if (lang === 'ko') {
    const osExplain =
      device.memoryType === 'unified-memory'
        ? `맥OS가 메모리를 나눠 써서 실가용은 70%인 ${stats.usable}GB뿐입니다.`
        : device.memoryType === 'mobile-ram'
        ? `폰은 60%를 넘기면 앱이 튕겨서 실가용은 ${stats.usable}GB뿐입니다.`
        : `윈도우가 1GB를 먼저 써서 실가용 VRAM은 ${stats.usable}GB뿐입니다.`;

    return {
      id: `device-${device.slug}-ko`,
      lang: 'ko',
      archetype: 'V6 우승 공식 · 내 기기 3초 팩트체크 (채널 1위 1,245회 포맷)',
      durationSec: 34,
      title: `${device.shortName}로 로컬 AI 진짜 돌아갈까? 3초 팩트체크 (${stats.grade}등급)`,
      targetUrl,
      hashtags: ['#로컬AI', '#AI사양', `#${device.shortName.replace(/[^a-zA-Z0-9가-힣]/g, '')}`, '#무료AI', '#AISpecLab'],
      pinnedCommentText: `${device.shortName} 실행 가능 모델 ${stats.runnableCount}개 전체 목록 & 내 PC 3초 무료 진단 👉 프로필 링크 또는 아래 관련 동영상(${SITE_DOMAIN})! 다음 검증할 내 기기 모델명을 댓글로 남겨주세요.`,
      beats: [
        {
          phase: '3초 기기 팩트체크',
          centerCaption: `${device.shortName} AI 가능할까?`,
          cameraMotion: 'hook-punch',
          transition: 'smoothleft',
          highlightWords: [device.shortName.split(' ')[0], `${stats.grade}등급`, '3초', '진짜'],
          nb3Prompt: `Vertical 9:16 ultra-sharp 3D studio product render, Apple keynote style: a ${hwVisualSubject}, floating over dark obsidian glass with dramatic cyan and emerald volumetric rim lighting, clean dark negative space top and bottom for captions, zero text, zero letters, no watermark.`,
          visualCard: {
            type: 'nb3-float',
            tag: `AI 등급 ${stats.grade} (${device.benchmarkScore}점)`,
            headline: `${device.shortName} 로컬 AI 가능할까?`,
            sub: '스펙표 말고 실가용 기준 3초 팩트체크!',
            accent: stats.grade === 'S' || stats.grade === 'A' ? 'emerald' : 'blue',
          },
          subtitles: [
            `${device.shortName}로`,
            '무료 로컬 AI 진짜 돌아갈까?',
            `결과는 ${stats.grade}등급!`,
            '딱 3초 만에 팩트체크했습니다.',
          ],
          narration: `${device.shortName}로 무료 로컬 AI, 진짜 안 튕기고 돌아갈까요? 결과는 ${stats.grade}등급! 딱 3초 만에 팩트체크했습니다.`,
        },
        {
          phase: '실가용 메모리 진실',
          centerCaption: `표기 ${device.vramGB}GB ≠ 실가용 ${stats.usable}GB`,
          cameraMotion: 'pan-right-dolly',
          transition: 'fadewhite',
          highlightWords: [`${device.vramGB}GB`, `${stats.usable}GB`, `${stats.runnableCount}개`, `${bestTok}`],
          nb3Prompt:
            'Vertical 9:16 ultra-sharp 3D hardware cutaway render: a translucent crystal memory core measuring glowing emerald safe headroom blocks vs blue OS overhead blocks inside a sleek dark workstation chamber, crisp neon rim lights, clean negative space top and bottom, zero text, zero numbers, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: `표기 ${device.vramGB}GB → 실가용 ${stats.usable}GB`,
            headline: `최신 모델 ${stats.runnableCount}/${stats.totalModels}개 실행!`,
            sub: `최적: ${bestName} (약 ${bestTok} tok/s)`,
            accent: 'emerald',
          },
          subtitles: [
            `표기는 ${device.vramGB}GB지만`,
            `실가용은 ${stats.usable}GB!`,
            `${stats.totalModels}개 중 ${stats.runnableCount}개 실행,`,
            `${bestName} 초당 ${bestTok}토큰!`,
          ],
          narration: `${osExplain} 최신 모델 ${stats.totalModels}개 중 ${stats.runnableCount}개가 돌아가고, ${bestName}은 초당 약 ${bestTok}토큰으로 쾌적합니다!`,
        },
        {
          phase: '한계선 & 황금 조합',
          centerCaption: `${wallName}부터는 버겁다!`,
          cameraMotion: 'dramatic-pullout',
          transition: 'smoothup',
          highlightWords: [wallName.split(' ')[0], '로컬', '무료', '클라우드'],
          nb3Prompt:
            'Vertical 9:16 sleek 3D studio render of a futuristic glowing crystal balance scale: a compact glowing emerald home AI microchip on one side balanced with a luminous sapphire cloud prism on the other, deep obsidian studio backdrop, clean top and bottom negative space, zero text, zero letters, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: '현실 한계선 & 0원 활용 공식',
            headline: '기밀은 로컬 · 대형 작업은 무료 클라우드!',
            sub: `한계선: ${wallName} 이상은 메모리 부족`,
            accent: 'blue',
          },
          subtitles: [
            `단, ${wallName}부터는 버겁습니다.`,
            '보안 문서는 내 기기 로컬 AI,',
            '무거운 작업은 무료 클라우드 조합이',
            '가장 똑똑한 정답입니다!',
          ],
          narration: `반면 ${wallName}부터는 메모리가 벅찹니다. 보안 문서는 내 기기 로컬 AI, 무거운 작업은 무료 클라우드 조합이 정답입니다!`,
        },
        {
          phase: '내 기기 3초 무료 진단',
          centerCaption: '다음 검증할 기기 댓글로!',
          cameraMotion: 'tilt-up-glide',
          transition: 'fadeblack',
          highlightWords: ['3초', '무료', '댓글', '프로필'],
          nb3Prompt:
            'Vertical 9:16 ultra-sharp 3D studio render: a glowing electric-blue hexagonal AI diagnostic shield hovering above a clean minimalist obsidian glass desk with subtle emerald light beams, clean dark negative space top and bottom, zero text, zero letters, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: '서버 전송 0% · 브라우저 3초 진단',
            headline: '내 PC·맥북·폰 점수도 바로 확인!',
            sub: '프로필·관련영상 클릭 · 다음 기기 댓글!',
            accent: 'emerald',
          },
          subtitles: [
            '내 PC·맥북·폰 점수는',
            '프로필·관련영상 3초 무료 확인!',
            '다음 검증할 내 기기 모델명을',
            '댓글로 남겨주세요!',
          ],
          narration: '내 PC와 맥북, 폰 점수는 프로필과 아래 관련 영상에서 3초 만에 무료 확인하세요! 다음 검증할 기기 모델명을 댓글로 남겨주세요!',
        },
      ],
    };
  }

  return {
    id: `device-${device.slug}-en`,
    lang: 'en',
    archetype: 'V6 Winning Formula · 3-Second Device Spec Check',
    durationSec: 32,
    title: `Can ${device.shortName} Run Local AI? 3s Fact-Check (${stats.grade} Tier)`,
    targetUrl,
    hashtags: ['#LocalAI', '#LocalLLM', `#${device.shortName.replace(/[^a-zA-Z0-9]/g, '')}`, '#AISpecLab'],
    pinnedCommentText: `All ${stats.runnableCount} runnable models on ${device.shortName} + 3s free scan 👉 Profile link or Related Video (${SITE_DOMAIN})! Comment your rig for the next test.`,
    beats: [
      {
        phase: '3-SECOND FACT CHECK',
        centerCaption: `Can ${device.shortName} Run AI?`,
        cameraMotion: 'hook-punch',
        transition: 'smoothleft',
        highlightWords: [device.shortName.split(' ')[0], `${stats.grade}`, '3s'],
        nb3Prompt: `Vertical 9:16 ultra-sharp 3D studio product render, Apple keynote style: a ${hwVisualSubject}, floating over dark obsidian glass with cyan and emerald rim lights, clean top and bottom negative space, zero text, zero letters, no watermark.`,
        visualCard: {
          type: 'nb3-float',
          tag: `GRADE ${stats.grade} · ${device.benchmarkScore}/100`,
          headline: `Can ${device.shortName} Run Local AI?`,
          sub: '3-Second Fact-Check With OS Margin',
          accent: 'emerald',
        },
        narration: `Can ${device.shortName} actually run local AI without crashing? Grade ${stats.grade} — here are the real numbers in 3 seconds!`,
      },
      {
        phase: 'SAFE HEADROOM',
        centerCaption: `${stats.usable}GB Real Usable`,
        cameraMotion: 'pan-right-dolly',
        transition: 'fadewhite',
        highlightWords: [`${stats.usable}GB`, `${stats.runnableCount}`, `${bestTok}`],
        nb3Prompt:
          'Vertical 9:16 ultra-sharp 3D hardware cutaway render: glowing translucent emerald memory blocks inside a sleek dark chamber with neon rim lighting, clean negative space top and bottom, zero text, zero numbers, no watermark.',
        visualCard: {
          type: 'nb3-float',
          tag: `${device.vramGB}GB Spec → ${stats.usable}GB Safe`,
          headline: `${stats.runnableCount}/${stats.totalModels} Local Models Fit!`,
          sub: `Top Pick: ${bestName} (~${bestTok} tok/s)`,
          accent: 'emerald',
        },
        narration: `After OS overhead, you get ${stats.usable} usable gigabytes—running ${stats.runnableCount} models, with ${bestName} hitting ${bestTok} tokens per second.`,
      },
      {
        phase: 'HYBRID WORKFLOW',
        centerCaption: `Memory Wall: ${wallName}`,
        cameraMotion: 'dramatic-pullout',
        transition: 'smoothup',
        highlightWords: ['Local', 'Free', 'Cloud'],
        nb3Prompt:
          'Vertical 9:16 minimalist 3D studio render of a glowing crystal balance scale weighing an emerald local chip against a blue cloud prism on a dark desk, clean negative space top and bottom, zero text, zero letters, no watermark.',
        visualCard: {
          type: 'nb3-float',
          tag: 'REALISTIC LIMIT & SMART SETUP',
          headline: 'Private Docs Local · Heavy Jobs Free Cloud',
          sub: `Limit: ${wallName}+ exceeds VRAM`,
          accent: 'blue',
        },
        narration: `${wallName} hits the wall, so keep private docs offline locally and pair with free Cloud AI for heavy jobs.`,
      },
      {
        phase: 'TEST YOUR RIG',
        centerCaption: 'Comment Your Device!',
        cameraMotion: 'tilt-up-glide',
        transition: 'fadeblack',
        highlightWords: ['3', 'Seconds', 'Comment'],
        nb3Prompt:
          'Vertical 9:16 ultra-sharp 3D studio render: a glowing electric-blue AI diagnostic shield floating over a dark reflective obsidian desk, clean negative space top and bottom, zero text, zero letters, no watermark.',
        visualCard: {
          type: 'nb3-float',
          tag: '100% BROWSER LOCAL · FREE',
          headline: 'Scan Your PC or Mac in 3 Seconds',
          sub: 'Profile Link & Related Video Below',
          accent: 'emerald',
        },
        narration: 'Scan your own GPU, Mac, or phone in 3 seconds via our profile link below, and comment your device for the next test!',
      },
    ],
  };
}

function buildRtx5090vs5080Short(lang) {
  const targetUrl = `${SITE_URL}/${lang}/guides/rtx-5090-vs-rtx-5080-local-ai/`;
  if (lang === 'ko') {
    return {
      id: 'guide-rtx-5090-vs-rtx-5080-local-ai-ko',
      lang: 'ko',
      archetype: 'V6 우승 공식 · 플래그십 GPU 3초 팩트체크 (검색 1위 키워드)',
      durationSec: 34,
      title: 'RTX 5090 vs 5080 로컬 AI 진짜 차이? 3초 팩트체크 (32GB vs 16GB)',
      targetUrl,
      hashtags: ['#RTX5090', '#RTX5080', '#로컬AI', '#그래픽카드', '#VRAM'],
      pinnedCommentText: `RTX 5090 vs 5080 전체 스펙·속도 비교표 & 내 PC 3초 무료 진단 👉 프로필 링크 또는 아래 관련 동영상(${SITE_DOMAIN})! 여러분이라면 5080 16GB vs 5090 32GB 중 뭘 고르시겠어요?`,
      beats: [
        {
          phase: '2026 GPU 팩트체크',
          centerCaption: 'RTX 5090 vs 5080 AI 차이!',
          cameraMotion: 'hook-punch',
          transition: 'smoothleft',
          highlightWords: ['RTX', '5090', '5080', '2배', '32GB'],
          nb3Prompt:
            'Vertical 9:16 ultra-sharp 3D studio product render, Apple keynote style: two futuristic matte-black flagship graphics cards floating face-to-face — the larger one radiating intense emerald and gold GDDR7 light beams against a sleek sapphire-lit GPU, deep midnight obsidian background, clean negative space top and bottom, zero text, zero letters, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: '2026 플래그십 GPU 정면 대결',
            headline: 'RTX 5090 vs 5080, AI 성능 2배 차이?',
            sub: '32GB vs 16GB VRAM 3초 팩트체크!',
            accent: 'red',
          },
          subtitles: [
            'RTX 5090이랑 5080,',
            '가격은 정확히 2배 차이인데',
            '로컬 AI 성능도 진짜 2배일까요?',
            '딱 3초 만에 팩트체크했습니다!',
          ],
          narration: 'RTX 5090과 RTX 5080, 가격은 정확히 2배 차이인데 로컬 AI도 진짜 2배일까요? 딱 3초 만에 팩트체크했습니다!',
        },
        {
          phase: '실가용 VRAM 격차',
          centerCaption: '실가용 31GB vs 15GB!',
          cameraMotion: 'pan-right-dolly',
          transition: 'fadewhite',
          highlightWords: ['31GB', '15GB', 'Qwen4', '35B', '14B'],
          nb3Prompt:
            'Vertical 9:16 ultra-sharp 3D cutaway render: two glowing translucent glass memory cylinders side by side — one towering tall filled with bright emerald neural cubes, the other half height glowing blue with overflow sparks, dramatic dark studio lighting, clean negative space top and bottom, zero text, zero numbers, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: 'OS 여유분 1GB 제외 실전 용량',
            headline: '5090 실가용 31GB vs 5080 15GB!',
            sub: '5090: 35B·EXAONE 4.5 완전 적재 / 5080: 14B 쾌적',
            accent: 'emerald',
          },
          subtitles: [
            '윈도우 1GB를 빼면',
            '5080은 실가용 15GB로 14B까지 쾌적,',
            '5090은 실가용 31GB라',
            '35B와 LTX-2.5 영상까지 통째 적재!',
          ],
          narration: '윈도우 1GB를 빼면 5080은 실가용 15GB로 14B까지 쾌적하지만, 5090은 31GB라 Qwen4 35B와 LTX-2.5 영상까지 통째로 올라갑니다.',
        },
        {
          phase: '대역폭 & 전력 반전',
          centerCaption: '속도 +87% vs 전력 360W!',
          cameraMotion: 'dramatic-pullout',
          transition: 'smoothup',
          highlightWords: ['1792', '960', '575W', '360W'],
          nb3Prompt:
            'Vertical 9:16 ultra-sharp 3D studio render: blazing neon emerald light trails racing twice as fast across an ultra-wide 512-bit silicon highway beside a cool compact 360W blue energy core, dark slate background, clean negative space top and bottom, zero text, zero letters, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: '메모리 대역폭 & 파워 현실',
            headline: '대역폭 1,792 vs 960 GB/s (+87%)!',
            sub: '단, 5090은 575W (1000W+ 파워 필수) vs 5080 360W',
            accent: 'blue',
          },
          subtitles: [
            '대역폭도 1,792 vs 960으로',
            '5090이 토큰 속도가 거의 2배!',
            '대신 5090은 575W에 1000W 파워 필수,',
            '5080은 360W로 기존 PC에 바로 장착!',
          ],
          narration: '메모리 대역폭도 1,792 대 960으로 5090이 거의 2배 빠릅니다. 대신 5090은 575와트라 파워 교체 필수, 5080은 360와트 전성비가 강점이죠.',
        },
        {
          phase: '1줄 결론 & 진단',
          centerCaption: '35B·영상 5090 / 가성비 5080',
          cameraMotion: 'tilt-up-glide',
          transition: 'fadeblack',
          highlightWords: ['5090', '5080', '결론', '댓글'],
          nb3Prompt:
            'Vertical 9:16 minimalist 3D studio render: a glowing emerald crown floating over a dark obsidian workstation with crisp cyan diagnostic light rings, clean negative space top and bottom, zero text, zero letters, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: '딱 1줄 결론 · 전체 비교표',
            headline: '35B·로컬 영상 5090 / 14B 가성비 5080!',
            sub: '상세 비교표 & 내 PC 3초 진단 · 프로필 클릭',
            accent: 'emerald',
          },
          subtitles: [
            '결론! 35B·로컬 영상은 5090,',
            '14B + 클라우드 조합은 5080!',
            '상세 비교표는 프로필·관련영상 확인!',
            '여러분이라면 5090 vs 5080 뭘 고르실래요?',
          ],
          narration: '결론! 35B 코딩과 로컬 영상은 RTX 5090, 가성비 하이브리드는 RTX 5080이 정답입니다! 여러분이라면 둘 중 뭘 고르시겠어요?',
        },
      ],
    };
  }
  return {
    id: 'guide-rtx-5090-vs-rtx-5080-local-ai-en',
    lang: 'en',
    archetype: 'V6 Winning Formula · Flagship GPU Head-to-Head',
    durationSec: 33,
    title: 'RTX 5090 vs RTX 5080 for Local AI? 3s Fact-Check (32GB vs 16GB)',
    targetUrl,
    hashtags: ['#RTX5090', '#RTX5080', '#LocalAI', '#LocalLLM', '#PCBuild'],
    pinnedCommentText: `Full RTX 5090 vs 5080 spec table & 3s GPU test 👉 Profile link or Related Video (${SITE_DOMAIN})! Team 5090 or Team 5080?`,
    beats: [
      {
        phase: 'GPU SHOWDOWN',
        centerCaption: 'RTX 5090 vs 5080 in AI!',
        cameraMotion: 'hook-punch',
        transition: 'smoothleft',
        highlightWords: ['5090', '5080', '2x'],
        nb3Prompt:
          'Vertical 9:16 ultra-sharp 3D studio render: two flagship matte-black GPUs facing off with glowing emerald and sapphire energy beams on dark obsidian glass, clean top and bottom negative space, zero text, zero letters, no watermark.',
        visualCard: {
          type: 'nb3-float',
          tag: '2026 GPU LOCAL AI BATTLE',
          headline: 'RTX 5090 vs 5080: Worth 2x Price?',
          sub: '32GB vs 16GB Real-World Fact-Check',
          accent: 'red',
        },
        narration: 'RTX 5090 costs twice as much as the RTX 5080—is it really twice as good for local AI? Let us fact-check in 3 seconds!',
      },
      {
        phase: 'USABLE VRAM GAP',
        centerCaption: '31GB vs 15GB Usable VRAM',
        cameraMotion: 'pan-right-dolly',
        transition: 'fadewhite',
        highlightWords: ['31GB', '15GB', '35B'],
        nb3Prompt:
          'Vertical 9:16 3D render: two glowing glass VRAM cylinders comparing 31GB emerald headroom against 15GB blue capacity, clean dark studio backdrop, zero text, zero numbers, no watermark.',
        visualCard: {
          type: 'nb3-float',
          tag: 'AFTER 1GB WINDOWS MARGIN',
          headline: '31GB Fits 35B & LTX-2.5 · 15GB Caps at 14B',
          sub: 'Qwen4-35B-A3B & LTX-2.5 vs DeepSeek R1 14B',
          accent: 'emerald',
        },
        narration: 'After Windows takes 1 gig, the 5080 gets 15GB for 14B models, while the 5090 gets 31GB—fitting 35B LLMs and LTX-2.5 video cleanly.',
      },
      {
        phase: 'SPEED VS WATTS',
        centerCaption: '1,792 vs 960 GB/s (+87%)',
        cameraMotion: 'dramatic-pullout',
        transition: 'smoothup',
        highlightWords: ['87%', '575W', '360W'],
        nb3Prompt:
          'Vertical 9:16 3D studio render: bright emerald high-bandwidth light streams contrasted with a cool blue 360W power core on dark obsidian, zero text, zero letters, no watermark.',
        visualCard: {
          type: 'nb3-float',
          tag: 'BANDWIDTH & POWER DRAW',
          headline: '+87% Faster tok/s — But 575W vs 360W!',
          sub: '5090 needs 1000W+ PSU · 5080 drops into 850W',
          accent: 'blue',
        },
        narration: 'Bandwidth jumps 87 percent for nearly double token speed, but 5090 draws 575 watts needing a 1000-watt PSU, while 5080 sips 360 watts.',
      },
      {
        phase: 'FINAL VERDICT',
        centerCaption: '35B/Video 5090 · Value 5080',
        cameraMotion: 'tilt-up-glide',
        transition: 'fadeblack',
        highlightWords: ['5090', '5080', 'Comment'],
        nb3Prompt:
          'Vertical 9:16 minimalist 3D studio render: a glowing emerald diagnostic shield over dark glass, clean top and bottom negative space, zero text, zero letters, no watermark.',
        visualCard: {
          type: 'nb3-float',
          tag: 'FULL TABLE & 3S GPU SCAN',
          headline: 'Heavy 35B/Video: 5090 · Smart Value: 5080!',
          sub: 'Profile Link & Related Video Below',
          accent: 'emerald',
        },
        narration: 'Pick the 5090 for 35B coding and local video, or save a thousand bucks with the 5080. Which GPU gets your vote?',
      },
    ],
  };
}

function buildMacStudioVsDgxSparkShort(lang) {
  const targetUrl = `${SITE_URL}/${lang}/roi/`;
  if (lang === 'ko') {
    return {
      id: 'roi-mac-studio-vs-dgx-spark-ko',
      lang: 'ko',
      archetype: 'V6 우승 공식 · Mac Studio vs DGX Spark 3초 팩트체크',
      durationSec: 34,
      title: 'Mac Studio vs NVIDIA DGX Spark 로컬 AI 승자는? 3초 팩트체크',
      targetUrl,
      hashtags: ['#MacStudio', '#DGXSpark', '#로컬AI', '#맥미니', '#AI장비'],
      pinnedCommentText: `Mac Studio(M5 Max·M3 Ultra) vs NVIDIA DGX Spark 기기값·전기료·본전 계산기 👉 프로필 링크 또는 아래 관련 동영상(${SITE_DOMAIN})! 여러분이라면 맥 스튜디오 vs DGX 스파크 중 뭘 사시겠어요?`,
      beats: [
        {
          phase: '128GB 통합 메모리 대결',
          centerCaption: 'Mac Studio vs DGX Spark!',
          cameraMotion: 'hook-punch',
          transition: 'smoothleft',
          highlightWords: ['Mac', 'DGX', '128GB', '2배'],
          nb3Prompt:
            'Vertical 9:16 ultra-sharp 3D studio product render, Apple keynote style: a sleek silver-aluminum compact desktop workstation glowing emerald facing a matte-gold-and-black NVIDIA mini AI supercomputer cube glowing neon green on reflective dark obsidian glass, clean negative space top and bottom, zero text, zero letters, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: '128GB 통합 메모리 정면 승부',
            headline: 'Mac Studio vs DGX Spark, 누가 더 빠를까?',
            sub: '같은 128GB인데 충격적인 반전!',
            accent: 'red',
          },
          subtitles: [
            '같은 128GB 통합 메모리인데',
            'Mac Studio랑 NVIDIA DGX Spark,',
            '로컬 AI 챗봇 속도는',
            '누가 더 빠를까요? 반전이 있습니다!',
          ],
          narration: '같은 128기가 통합 메모리인데 Mac Studio랑 NVIDIA DGX Spark, 로컬 AI 챗봇은 누가 더 빠를까요? 충격적인 반전이 있습니다!',
        },
        {
          phase: '대역폭 2.2~3배 반전',
          centerCaption: '614·819 GB/s vs 273 GB/s!',
          cameraMotion: 'pan-right-dolly',
          transition: 'fadewhite',
          highlightWords: ['614', '819', '273', '2배'],
          nb3Prompt:
            'Vertical 9:16 ultra-sharp 3D studio render: ultra-wide glowing emerald data highways flowing 3x faster beside a narrower bright-green CUDA compute cube inside a sleek obsidian chamber, clean top and bottom negative space, zero text, zero numbers, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: '단일 유저 70B 생성 속도 핵심',
            headline: 'Mac 614~819 GB/s vs DGX 273 GB/s!',
            sub: 'M5 Max 2.2배 · M3 Ultra 3배 빠른 70B 대화!',
            accent: 'emerald',
          },
          subtitles: [
            '단일 챗봇 속도는 대역폭 싸움!',
            'Mac Studio M5 Max는 614,',
            'M3 Ultra는 무려 819 GB/s!',
            'DGX Spark 273보다 2~3배 빠릅니다!',
          ],
          narration: '단일 유저 대화 속도는 메모리 대역폭 싸움! Mac Studio M5 Max는 614, M3 Ultra는 819 GB/s로 DGX Spark 273보다 2배에서 3배 빠릅니다!',
        },
        {
          phase: 'DGX Spark의 진짜 무기',
          centerCaption: 'CUDA 파인튜닝 · FP4 200B',
          cameraMotion: 'dramatic-pullout',
          transition: 'smoothup',
          highlightWords: ['CUDA', '파인튜닝', 'FP4', '200B'],
          nb3Prompt:
            'Vertical 9:16 ultra-sharp 3D render: two connected gold-accented compact NVIDIA AI server boxes linked by a blazing high-speed emerald fiber cable processing holographic neural matrices, dark studio background, clean negative space top and bottom, zero text, zero letters, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: '그럼 DGX Spark는 누가 살까?',
            headline: '네이티브 CUDA · 70B 파인튜닝 · FP4 200B!',
            sub: '2대 직결 256GB · 단, 국내 실거래가 950만 원대',
            accent: 'blue',
          },
          subtitles: [
            '대신 DGX Spark는 네이티브 CUDA,',
            '70B 로컬 파인튜닝과 FP4 200B,',
            '2대 직결 256GB까지 가능해',
            'AI 연구실·개발팀 전용 머신입니다!',
          ],
          narration: '대신 DGX Spark는 네이티브 CUDA, 70B 로컬 파인튜닝, FP4 200B 추론과 2대 직결이 가능한 개발자 연구실 전용 머신입니다.',
        },
        {
          phase: '본전 계산기 & 결론',
          centerCaption: '장비값 + 전기료 vs 클라우드!',
          cameraMotion: 'tilt-up-glide',
          transition: 'fadeblack',
          highlightWords: ['본전', '전기료', '프로필', '댓글'],
          nb3Prompt:
            'Vertical 9:16 sleek minimalist 3D studio render: a glowing crystal calculator prism balancing monthly cloud coins against a silent aluminum desktop cube on dark glass, clean top and bottom negative space, zero text, zero letters, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: '장비값 + 월 전기료 vs 클라우드 구독',
            headline: '내 사용량 본전 회수 기간 3초 계산!',
            sub: '프로필·관련영상 클릭 · 여러분의 선택은?',
            accent: 'emerald',
          },
          subtitles: [
            '70B 빠른 대화는 Mac Studio,',
            'CUDA 학습은 DGX Spark!',
            '전기료 포함 본전 계산기는 프로필 링크!',
            '여러분이라면 맥 vs DGX 뭘 고르실래요?',
          ],
          narration: '빠른 70B 대화는 Mac Studio, CUDA 학습은 DGX Spark! 전기료 포함 클라우드 본전 계산기는 프로필과 관련 영상에서 바로 확인하세요!',
        },
      ],
    };
  }
  return {
    id: 'roi-mac-studio-vs-dgx-spark-en',
    lang: 'en',
    archetype: 'V6 Winning Formula · Mac Studio vs DGX Spark',
    durationSec: 33,
    title: 'Mac Studio vs NVIDIA DGX Spark for Local AI? 3s Fact-Check',
    targetUrl,
    hashtags: ['#MacStudio', '#DGXSpark', '#LocalAI', '#MacMini', '#AppleSilicon'],
    pinnedCommentText: `Mac Studio (M5 Max / M3 Ultra) vs NVIDIA DGX Spark payback & electricity calculator 👉 Profile link or Related Video (${SITE_DOMAIN})!`,
    beats: [
      {
        phase: '128GB SHOWDOWN',
        centerCaption: 'Mac Studio vs DGX Spark!',
        cameraMotion: 'hook-punch',
        transition: 'smoothleft',
        highlightWords: ['Mac', 'DGX', '128GB'],
        nb3Prompt:
          'Vertical 9:16 3D studio render: a sleek silver aluminum desktop cube facing a matte-gold NVIDIA compact AI supercomputer on dark obsidian glass, dramatic rim lighting, zero text, zero letters, no watermark.',
        visualCard: {
          type: 'nb3-float',
          tag: '128GB UNIFIED MEMORY CLASH',
          headline: 'Mac Studio vs DGX Spark: Surprising Winner!',
          sub: 'Same 128GB — Very Different Speeds',
          accent: 'red',
        },
        narration: 'Both pack 128 gigabytes of unified memory—so why does Mac Studio crush NVIDIA DGX Spark in single-user LLM speed?',
      },
      {
        phase: 'BANDWIDTH TWIST',
        centerCaption: '614–819 vs 273 GB/s!',
        cameraMotion: 'pan-right-dolly',
        transition: 'fadewhite',
        highlightWords: ['614', '819', '273', '3x'],
        nb3Prompt:
          'Vertical 9:16 3D render: ultra-wide emerald memory bandwidth streams outpacing a smaller green compute highway on dark glass, zero text, zero numbers, no watermark.',
        visualCard: {
          type: 'nb3-float',
          tag: 'SINGLE-USER 70B CHAT SPEED',
          headline: 'M5 Max 614 · M3 Ultra 819 vs DGX 273 GB/s!',
          sub: '2.2x to 3.0x faster interactive token output',
          accent: 'emerald',
        },
        narration: 'Single-user chat is bandwidth-bound: Mac Studio M5 Max hits 614 and M3 Ultra hits 819 gigabytes per second versus DGX Spark at 273.',
      },
      {
        phase: 'DGX SPARK EDGE',
        centerCaption: 'Native CUDA · FP4 200B',
        cameraMotion: 'dramatic-pullout',
        transition: 'smoothup',
        highlightWords: ['CUDA', '200B', 'Fine-Tuning'],
        nb3Prompt:
          'Vertical 9:16 3D render: twin linked gold-and-black compact AI servers glowing neon green in a dark lab, zero text, zero letters, no watermark.',
        visualCard: {
          type: 'nb3-float',
          tag: 'WHERE DGX SPARK WINS',
          headline: 'Native CUDA · 70B LoRA · TensorRT FP4 200B',
          sub: 'Plus 2-node 256GB ConnectX-7 clustering',
          accent: 'blue',
        },
        narration: 'Where DGX Spark wins: native NVIDIA CUDA, 70B fine-tuning, TensorRT FP4 up to 200B, and two-node 256GB clustering.',
      },
      {
        phase: 'PAYBACK CALCULATOR',
        centerCaption: 'Hardware + Watts vs Cloud',
        cameraMotion: 'tilt-up-glide',
        transition: 'fadeblack',
        highlightWords: ['Payback', 'Watts', 'Calculator'],
        nb3Prompt:
          'Vertical 9:16 3D render: glowing emerald cost-payback crystal prism hovering over dark obsidian glass, zero text, zero letters, no watermark.',
        visualCard: {
          type: 'nb3-float',
          tag: 'FREE BREAK-EVEN CALCULATOR',
          headline: 'Compare Price, Watts & Cloud Break-Even',
          sub: 'Profile Link & Related Video Below',
          accent: 'emerald',
        },
        narration: 'Run our free hardware plus electricity break-even calculator via our profile link below. Which box would you buy?',
      },
    ],
  };
}

function buildDailyNewsDec09Short(lang) {
  const targetUrl = `${SITE_URL}/${lang}/news/2026-12-09-daily-ai-briefing/`;
  if (lang === 'ko') {
    return {
      id: 'news-2026-12-09-ergo-solar-ko',
      lang: 'ko',
      archetype: '데일리 AI 브리핑 · Style A (Nano Banana 3 3D 시네마틱)',
      durationSec: 33,
      title: '아마존 1.1T 무료 코딩 AI 에르고 충격! GPU 1장 국산 솔라 미니 4.5까지',
      targetUrl,
      hashtags: ['#AI뉴스', '#아마존에르고', '#솔라미니45', '#로컬AI', '#무료코딩AI'],
      pinnedCommentText: `오늘자 AI 데일리 브리핑 원문 & 내 PC 3초 무료 진단 👉 프로필 링크 또는 아래 관련 동영상(${SITE_DOMAIN})! 아마존 무료 코딩 에르고 vs 유료 코딩 AI, 여러분의 선택은?`,
      beats: [
        {
          phase: '2026.12.09 AI 속보',
          centerCaption: '유료 코딩 AI 긴장! 아마존 무료 폭탄',
          nb3Prompt:
            'Vertical 9:16 ultra-sharp 3D studio product render, Apple keynote style: a sleek glowing obsidian and electric-emerald futuristic AI cube shattering a glowing red subscription padlock into crystal shards, dramatic blue and emerald rim lighting, deep dark midnight slate background, clean negative space at top and bottom for captions, zero text, zero letters, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: '2026.12 AI 긴급 속보',
            headline: '유료 코딩 AI에 무료 폭탄!',
            sub: '아마존 에르고 · 국산 솔라 미니 4.5',
            accent: 'red',
          },
          subtitles: [
            '유료 코딩 AI 구독 시장에',
            '대형 폭탄이 떨어졌습니다!',
            '오늘 AI 뉴스 핵심 3가지,',
            '딱 30초로 정리합니다.',
          ],
          narration: '유료 코딩 AI 구독 시장에 대형 폭탄이 떨어졌습니다! 오늘 AI 뉴스 핵심 3가지, 딱 30초로 정리합니다.',
        },
        {
          phase: '국산 단일 GPU 돌풍',
          centerCaption: 'GPU 단 1장! 솔라 미니 4.5',
          nb3Prompt:
            'Vertical 9:16 dramatic 3D commercial product photography: a single sleek matte-black desktop GPU glowing with vivid emerald and gold plasma accents floating heroically in the foreground, outshining a blurred massive row of dark datacenter server racks behind it, volumetric studio spotlight, crisp Octane 3D render, dark uncluttered top and bottom edges, zero text, zero letters, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: '단일 GPU 효율 최상위권',
            headline: 'GPU 1장! 솔라 미니 4.5',
            sub: '업스테이지 경량 모델 글로벌 돌풍',
            accent: 'emerald',
          },
          subtitles: [
            '첫 번째, 업스테이지의',
            '솔라 미니 4.5가',
            'GPU 단 한 장으로',
            '중국 대형 모델과 대등한 성능!',
            '글로벌 최상위권에 올랐습니다!',
          ],
          narration: '첫 번째, 업스테이지의 솔라 미니 4.5가 GPU 단 한 장으로 중국 대형 오픈 모델과 대등한 성능을 찍으며 글로벌 최상위권에 올랐습니다!',
        },
        {
          phase: '아마존 무료 에르고',
          centerCaption: '1.1T 무료 코딩 AI 에르고(Ergo)',
          nb3Prompt:
            'Vertical 9:16 futuristic 3D isometric glass coding cube suspended over a dark reflective obsidian desk, glowing cobalt-blue and emerald translucent holographic code streams protected by a radiant crystalline shield, ultra crisp studio lighting, dark clean upper and lower margins, zero readable text, zero letters, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: '보안 코딩 오픈웨이트 1위',
            headline: '아마존 1.1T 무료 에르고!',
            sub: '클로드 코드 정면 겨냥 무료 출시',
            accent: 'blue',
          },
          subtitles: [
            '두 번째, 아마존이',
            '1.1T 오픈웨이트 에르고와',
            '무료 코딩 도구를 공개했습니다.',
            '보안 코드 평가에서',
            '오픈웨이트 1위를 기록했죠.',
          ],
          narration: '두 번째, 아마존이 1.1T 오픈웨이트 에르고와 무료 코딩 도구를 전격 공개했습니다. 보안 코드 평가에서 오픈웨이트 1위를 기록했죠.',
        },
        {
          phase: '3,130조 토큰 결론',
          centerCaption: '고수들의 80:20 하이브리드 공식',
          nb3Prompt:
            'Vertical 9:16 sleek minimalist 3D studio render of a luminous futuristic crystal balance scale in equilibrium: the larger emerald side holds a compact glowing home PC silicon microchip, the sapphire side holds a radiant cloud prism, dramatic dark slate studio lighting, clean empty space at top and bottom, zero text, zero letters, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: 'OpenRouter 3,130조 토큰 실측',
            headline: '80% 로컬·무료 + 20% 유료!',
            sub: '데일리 AI 브리핑 · 프로필 & 관련영상',
            accent: 'emerald',
          },
          subtitles: [
            '세 번째, OpenRouter',
            '3,130조 토큰 분석 결과',
            '고수들은 이미 80:20',
            '하이브리드로 갈아탔습니다.',
            '브리핑 원문과 내 PC 진단은',
            '프로필·관련 영상에서 확인하세요!',
          ],
          narration: '세 번째, OpenRouter 3,130조 토큰 분석 결과 고수들은 이미 80:20 하이브리드로 갈아탔습니다. 오늘 브리핑 원문과 내 PC 진단은 프로필과 관련 영상에서 바로 확인하세요!',
        },
      ],
    };
  }
  return null;
}

function buildDailyNewsDec10Short(lang) {
  const targetUrl = `${SITE_URL}/${lang}/news/2026-12-10-daily-ai-briefing/`;
  if (lang === 'ko') {
    return {
      id: 'news-2026-12-10-kimi-google-openai-ko',
      lang: 'ko',
      archetype: 'V4 데일리 AI 브리핑 · 15개 전문가 피드 (NB3 + 6종 모션)',
      durationSec: 32,
      title: 'OpenAI 1회 질문 전기료 최초 공개! Kimi K3.1 보안 충격까지',
      targetUrl,
      hashtags: ['#AI뉴스', '#OpenAI', '#KimiK31', '#구글에이전트', '#로컬AI'],
      pinnedCommentText: `12월 10일 AI 데일리 브리핑 원문 & 내 PC 3초 무료 진단 👉 프로필 링크 또는 아래 관련 동영상(${SITE_DOMAIN})! AI 전기·보안 이슈, 여러분은 어떻게 보시나요?`,
      beats: [
        {
          phase: '2026.12.10 AI 속보',
          centerCaption: 'OpenAI 전기 사용량 최초 공개!',
          cameraMotion: 'hook-punch',
          transition: 'smoothleft',
          highlightWords: ['OpenAI', '0.33Wh', '최초'],
          nb3Prompt:
            'Vertical 9:16 ultra-sharp 3D studio product render, Apple keynote style: a glowing crystal lightbulb intertwined with electric cyan AI neural filaments floating above a sleek obsidian power meter cube, dramatic dark midnight studio background, clean negative space at top and bottom for captions, zero text, zero numbers, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: '2026.12.10 AI 긴급 브리핑',
            headline: 'AI 질문 1번에 전기가 얼마나 들까?',
            sub: 'OpenAI 실측 공개 · Kimi K3.1 보안 충격',
            accent: 'red',
          },
          subtitles: [
            'AI한테 질문 한 번 할 때',
            '전기가 얼마나 드는지 아세요?',
            'OpenAI가 오늘 사상 최초로',
            '실제 전력 데이터를 공개했습니다!',
          ],
          narration: 'AI한테 질문 한 번 할 때 전기가 얼마나 드는지 아세요? OpenAI가 오늘 사상 최초로 실제 전력 데이터를 공개했습니다!',
        },
        {
          phase: '실측 에너지 데이터',
          centerCaption: '질문 1회 = 0.33Wh 실측',
          cameraMotion: 'pan-right-dolly',
          transition: 'fadewhite',
          highlightWords: ['0.33Wh', '에단', '몰릭', '가전'],
          nb3Prompt:
            'Vertical 9:16 ultra-sharp 3D studio render: sleek emerald holographic energy droplets flowing cleanly into a minimalist matte-black neural server blade contrasted with a small glowing eco leaf prism, dramatic blue-green studio rim lighting, dark background, clean top and bottom negative space, zero text, zero letters, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: 'OpenAI · Ethan Mollick 분석',
            headline: '질문 1회 = 0.33Wh 실측!',
            sub: '예상보다 낮은 단가 vs 수십억 쿼리 총량 논쟁',
            accent: 'emerald',
          },
          subtitles: [
            '중간값 기준 질문 1회에',
            '딱 0.33와트시 수준!',
            '일상 가전보다 적다는 호평과',
            '총량 폭증 우려가 팽팽히 맞섰죠.',
          ],
          narration: '중간값 기준 질문 1회에 딱 0.33와트시 수준! 일상 가전보다 적다는 분석과 전 세계 총량 폭증 우려가 팽팽히 맞섰습니다.',
        },
        {
          phase: '오픈 AI 보안 충격',
          centerCaption: 'Kimi K3.1 vs Claude Mythos 5',
          cameraMotion: 'dramatic-pullout',
          transition: 'smoothup',
          highlightWords: ['Kimi', 'K3.1', 'Claude', '대등'],
          nb3Prompt:
            'Vertical 9:16 ultra-sharp 3D isometric cyber security render: two translucent crystal hexagonal shields — one glowing electric blue and one glowing neon purple — colliding with bright sparks over an obsidian circuit grid, dark moody lighting, clean top and bottom space, zero text, zero letters, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: '영국 AISI 모의 기업망 평가',
            headline: 'Kimi K3.1, Claude와 대등!',
            sub: '구글 기업용 멀티모델 에이전트 정식 출시',
            accent: 'blue',
          },
          subtitles: [
            '또 하나! Kimi K3.1 Pro가',
            '사이버 공방 평가에서',
            'Claude Mythos 5와 대등했고,',
            '구글은 멀티모델 에이전트를 출시했습니다.',
          ],
          narration: '또 하나! Kimi K3.1 Pro가 영국 모의 기업망 평가에서 Claude Mythos 5와 대등한 실력을 보였고, 구글은 오픈AI와 클로드까지 연동하는 기업용 에이전트를 출시했습니다.',
        },
        {
          phase: '내 PC 체크포인트',
          centerCaption: '브리핑 원문 & 3초 PC 진단',
          cameraMotion: 'tilt-up-glide',
          transition: 'fadeblack',
          highlightWords: ['로컬', 'SLM', '3초', '무료'],
          nb3Prompt:
            'Vertical 9:16 ultra-sharp 3D studio render: a compact glowing emerald edge AI microchip sitting gracefully on a sleek minimalist dark glass desk with gentle blue and emerald aura rays, clean dark negative space top and bottom, zero text, zero letters, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: '오늘의 AI 브리핑 제4호',
            headline: '반복 작업은 내 PC 로컬 AI로!',
            sub: '원문 브리핑 & 3초 진단 · 프로필 & 관련영상',
            accent: 'emerald',
          },
          subtitles: [
            '반복 작업은 내 PC 로컬 AI로 돌리면',
            '비용도 0원, 전력 부담도 확 줄죠.',
            '오늘 브리핑 전문과 3초 무료 진단은',
            '프로필·관련 영상에서 바로 확인하세요!',
          ],
          narration: '반복 작업은 내 PC 로컬 AI로 돌리면 비용도 0원, 클라우드 전력 부담도 확 줄죠. 오늘 브리핑 전문과 내 PC 3초 진단은 프로필과 관련 영상에서 바로 확인하세요!',
        },
      ],
    };
  }
  return null;
}

function buildDynamicNewsShortFromIssue(issue) {
  const dateStr = issue.date;
  const stories = Array.isArray(issue.stories) ? issue.stories : [];
  if (stories.length === 0) return null;
  const s0 = stories[0];
  const s1 = stories[1] || null;
  const targetUrl = `${SITE_URL}/ko/news/${issue.slug}/`;
  const shortLine = (txt, max = 38) => {
    const c = String(txt || '').replace(/\s+/g, ' ').trim();
    if (c.length <= max) return c;
    const cut = c.slice(0, max - 1);
    const sp = cut.lastIndexOf(' ');
    return (sp > max * 0.55 ? cut.slice(0, sp) : cut).trim() + '…';
  };
  const crispSentence = (txt, max = 60) => {
    const c = String(txt || '').replace(/\s+/g, ' ').trim();
    if (!c) return '';
    const m = c.match(/^.+?[.!?다요](?:\s|$)/);
    const first = (m ? m[0] : c).trim();
    if (first.length <= max) return first;
    const cut = first.slice(0, max - 1);
    const sp = cut.lastIndexOf(' ');
    return (sp > max * 0.5 ? cut.slice(0, sp) : cut).trim() + '.';
  };

  // V6 Winning Rule: Clean <= 44-char single-story punchy title (NEVER truncated multi-story titles!)
  const rawLead = String(s0.headline?.ko || issue.title?.ko || '').trim();
  const isGeneric = rawLead.includes('오늘의 로컬·클라우드 AI 핵심 뉴스') || rawLead.length < 8;
  const cleanLead = shortLine(isGeneric ? (s1?.headline?.ko || `${dateStr} AI 핵심 속보`) : rawLead, 34);
  const titleKo = `${cleanLead} — 3초 팩트체크`;
  const hwLine = crispSentence(
    s0.hardwareTakeaway?.ko || issue.communityPulse?.bottomLine?.ko || '내 PC 사양별 최적 모델은 무료 3초 진단으로 바로 확인하세요.',
    58
  );

  return {
    id: `news-${dateStr}-briefing-ko`,
    lang: 'ko',
    archetype: `V6 35초 단일 속보 팩트체크 · 제${issue.issueNumber}호`,
    durationSec: 34,
    title: titleKo,
    targetUrl,
    hashtags: ['#AI뉴스', '#로컬AI', '#AI팩트체크', '#무료AI', '#AISpecLab'],
    pinnedCommentText: `${dateStr} AI 브리핑 제${issue.issueNumber}호 전문 & 내 PC 3초 무료 진단 👉 프로필 링크 또는 아래 관련 동영상(${SITE_DOMAIN})! 이번 이슈, 여러분은 어떻게 보시나요?`,
    beats: [
      {
        phase: `${dateStr} AI 핵심 속보`,
        centerCaption: shortLine(cleanLead, 22),
        cameraMotion: 'hook-punch',
        transition: 'smoothleft',
        highlightWords: ['속보', '3초', '핵심'],
        nb3Prompt:
          `Vertical 9:16 ultra-sharp 3D studio product render, Apple keynote style illustrating '${s0.headline?.en || issue.title?.en}': sleek glowing obsidian and electric-cyan futuristic AI hardware monolith with dramatic volumetric rim lighting, deep midnight slate background, clean negative space top and bottom, zero text, zero letters, no watermark.`,
        visualCard: {
          type: 'nb3-float',
          tag: `${dateStr} AI 속보 · 3초 팩트체크`,
          headline: shortLine(cleanLead, 24),
          sub: shortLine(s0.sourceName || '글로벌 AI 핵심 화제', 28),
          accent: 'red',
        },
        narration: `오늘 AI 판도를 흔든 핵심 속보! ${shortLine(cleanLead, 32)}, 딱 30초 만에 팩트체크했습니다.`,
      },
      {
        phase: '무슨 일인가?',
        centerCaption: '핵심 내용 1줄 정리',
        cameraMotion: 'pan-right-dolly',
        transition: 'fadewhite',
        highlightWords: ['핵심', '공개', '무료'],
        nb3Prompt:
          `Vertical 9:16 ultra-sharp 3D studio render illustrating '${s0.headline?.en}': futuristic translucent crystal data core and glowing emerald neural circuits floating over dark glass, high contrast studio lighting, clean negative space top and bottom, zero text, zero numbers, no watermark.`,
        visualCard: {
          type: 'nb3-float',
          tag: shortLine(s0.sourceName || '핵심 내용 요약', 24),
          headline: shortLine(s0.headline?.ko, 22),
          sub: shortLine(crispSentence(s0.summary?.ko, 34), 34),
          accent: 'emerald',
        },
        narration: crispSentence(s0.summary?.ko, 58),
      },
      {
        phase: '내 PC·실사용자 영향',
        centerCaption: '내 PC·맥북 영향은?',
        cameraMotion: 'dramatic-pullout',
        transition: 'smoothup',
        highlightWords: ['내 PC', '로컬', 'VRAM', '무료'],
        nb3Prompt:
          `Vertical 9:16 ultra-sharp 3D isometric tech showcase: glowing electric-blue AI processor and sleek consumer workstation modules connected by emerald neon light streams, deep dark background, clean negative space top and bottom, zero text, zero letters, no watermark.`,
        visualCard: {
          type: 'nb3-float',
          tag: '실사용자 · 내 PC 영향 분석',
          headline: '내 PC·맥북에서는 어떻게 써야 할까?',
          sub: shortLine(hwLine, 34),
          accent: 'blue',
        },
        narration: hwLine,
      },
      {
        phase: '브리핑 원문 & 3초 진단',
        centerCaption: '프로필 · 관련영상 링크',
        cameraMotion: 'tilt-up-glide',
        transition: 'fadeblack',
        highlightWords: ['3초', '무료', '댓글'],
        nb3Prompt:
          'Vertical 9:16 ultra-sharp 3D studio render: a compact glowing emerald edge AI microchip sitting on a minimalist dark glass desk with subtle blue and green aura rays, clean negative space top and bottom, zero text, zero letters, no watermark.',
        visualCard: {
          type: 'nb3-float',
          tag: `제${issue.issueNumber}호 · 내 PC 3초 진단`,
          headline: '브리핑 원문 & 내 기기 무료 진단!',
          sub: '프로필·관련영상 클릭 · 의견 댓글!',
          accent: 'emerald',
        },
        narration: '오늘 브리핑 원문과 내 PC 3초 무료 진단은 프로필과 아래 관련 영상에서 바로 확인하세요! 여러분의 생각은 댓글로 남겨주세요.',
      },
    ],
  };
}

function buildGeminiCarbonHeliumShort(lang) {
  const targetUrl = `${SITE_URL}/${lang}/rankings/`;
  if (lang === 'ko') {
    return {
      id: 'news-2026-12-20-gemini-carbon-helium-ko',
      lang: 'ko',
      archetype: 'V6 우승 공식 · 신작 모델 3초 팩트체크 (제미나이 카본 & 헬륨)',
      durationSec: 34,
      title: '구글 제미나이 헬륨 기습 출시! Pro도 카본 쓴다? 3초 팩트체크',
      targetUrl,
      hashtags: ['#제미나이헬륨', '#제미나이카본', '#GoogleAIPro', '#AI뉴스', '#로컬AI'],
      pinnedCommentText: `Gemini 4 Carbon · Gemini Helium 최신 랭킹 & Google AI Pro 비교 👉 프로필 링크 또는 아래 관련 동영상(${SITE_DOMAIN})! 여러분은 제미나이 헬륨 vs 카본 써보셨나요?`,
      beats: [
        {
          phase: '2026.12 구글 AI 속보',
          centerCaption: '제미나이 헬륨 출시 · 카본 확대!',
          cameraMotion: 'hook-punch',
          transition: 'smoothleft',
          highlightWords: ['헬륨', '카본', 'Pro', '3초'],
          nb3Prompt:
            'Vertical 9:16 ultra-sharp 3D studio product render, Apple keynote style: two luminous futuristic crystalline spheres — a sleek dark-diamond Carbon core and a blazing weightless cyan-blue Helium orb — orbiting above dark obsidian glass with neon light trails, clean negative space top and bottom, zero text, zero letters, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: '2026.12.18 구글 기습 업데이트',
            headline: '제미나이 헬륨 출시 + Pro 카본 개방?',
            sub: '구글 AI 라인업 3초 만에 팩트체크!',
            accent: 'red',
          },
          subtitles: [
            '구글이 제미나이 헬륨을 기습 출시하고',
            'Pro 유저도 카본을 쓸 수 있게 됐다?',
            '진짜 어떻게 바뀌었는지',
            '딱 3초 만에 팩트체크했습니다!',
          ],
          narration: '구글이 제미나이 헬륨을 기습 출시하고 Google AI Pro도 카본을 쓸 수 있게 됐다고요? 딱 3초 만에 팩트체크했습니다!',
        },
        {
          phase: '신작 제미나이 헬륨',
          centerCaption: '토큰 40% 절감 · 최대 2배 고속!',
          cameraMotion: 'pan-right-dolly',
          transition: 'fadewhite',
          highlightWords: ['헬륨', '40%', '2배', '55점', '무료'],
          nb3Prompt:
            'Vertical 9:16 ultra-sharp 3D studio render: a blazing fast radiant cyan crystal prism firing 5 ascending translucent energy rings through a dark obsidian chamber at lightning speed, clean negative space top and bottom, zero text, zero numbers, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: '12/18 신작 Gemini Helium (Hydrogen 후속)',
            headline: '출력 토큰 40% 절감 · 최대 2배 고속!',
            sub: '100만 컨텍스트 · 5단계 추론 · AA 55점 · 무료 티어',
            accent: 'emerald',
          },
          subtitles: [
            '12월 18일 공개된 제미나이 헬륨은',
            '100만 컨텍스트에 5단계 추론 지원!',
            '출력 토큰은 40% 줄이고 속도는 2배,',
            '무료와 AI Pro 모두 바로 쓸 수 있습니다.',
          ],
          narration: '12월 18일 출시된 Gemini Helium은 100만 컨텍스트와 5단계 추론을 지원하며, 토큰은 40% 아끼고 속도는 2배 빨라졌습니다. 무료와 Pro 모두 지원합니다!',
        },
        {
          phase: '제미나이 4 카본 Pro 개방',
          centerCaption: '카본(AA 59점) 에이전트 개방!',
          cameraMotion: 'dramatic-pullout',
          transition: 'smoothup',
          highlightWords: ['카본', '59점', 'Pro', 'Ultra'],
          nb3Prompt:
            'Vertical 9:16 ultra-sharp 3D isometric tech render: a dense glowing obsidian-emerald carbon diamond core unlocking holographic golden multi-file code shields inside a sleek developer studio, dark background, clean negative space top and bottom, zero text, zero letters, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: '최상위 Gemini 4 Carbon (AA 지수 59)',
            headline: 'Pro 유저도 Antigravity에서 카본 사용!',
            sub: '초대형 코딩·보안 패치 특화 · 앱 기본은 헬륨·네온',
            accent: 'blue',
          },
          subtitles: [
            '최상위 제미나이 4 카본은 원래 Ultra 전용이었지만,',
            'Google AI Pro도 안티그래비티 등',
            '에이전트 개발 도구에서 개방됐습니다!',
            '일반 앱 기본 모델은 헬륨·네온입니다.',
          ],
          narration: '원래 Ultra 전용이던 최상위 Gemini 4 Carbon도 Google AI Pro의 Antigravity 같은 에이전트 개발 환경으로 확대 개방됐습니다!',
        },
        {
          phase: '최신 랭킹 & 무료 확인',
          centerCaption: '최신 AI 순위 · 3초 PC 진단',
          cameraMotion: 'tilt-up-glide',
          transition: 'fadeblack',
          highlightWords: ['순위', '무료', '프로필', '댓글'],
          nb3Prompt:
            'Vertical 9:16 minimalist 3D studio render: a glowing emerald-blue podium prism hovering over dark obsidian glass with crisp light beams, clean negative space top and bottom, zero text, zero letters, no watermark.',
          visualCard: {
            type: 'nb3-float',
            tag: '2026.12.20 최신 반영 완료',
            headline: '카본·헬륨·GPT-6.3 전체 순위 비교!',
            sub: '프로필·관련영상 클릭 · 써보신 소감 댓글!',
            accent: 'emerald',
          },
          subtitles: [
            '클로드 페이블·GPT-6.3·카본·헬륨',
            '최신 통합 순위와 내 PC 로컬 AI 진단은',
            '프로필·관련영상에서 무료 확인하세요!',
            '헬륨과 카본, 여러분 체감은 어떠셨나요?',
          ],
          narration: '클로드 페이블, GPT-6.3, 카본, 헬륨 최신 순위와 내 PC 무료 진단은 프로필과 아래 관련 영상에서 바로 확인하세요! 여러분 체감은 어떠셨나요?',
        },
      ],
    };
  }
  return {
    id: 'news-2026-12-20-gemini-carbon-helium-en',
    lang: 'en',
    archetype: 'V6 Winning Formula · Breaking Model 3s Fact-Check',
    durationSec: 33,
    title: 'Google Gemini Helium Just Dropped + Carbon on AI Pro? 3s Fact-Check',
    targetUrl,
    hashtags: ['#GeminiHelium', '#GeminiCarbon', '#GoogleAIPro', '#AINews', '#LocalAI'],
    pinnedCommentText: `Updated Dec 2026 rankings (Gemini 4 Carbon, Gemini Helium, GPT-6.3, Claude Fable) 👉 Profile link or Related Video (${SITE_DOMAIN})!`,
    beats: [
      {
        phase: 'GOOGLE AI BREAKING',
        centerCaption: 'Gemini Helium + Carbon on Pro!',
        cameraMotion: 'hook-punch',
        transition: 'smoothleft',
        highlightWords: ['Helium', 'Carbon', 'Pro'],
        nb3Prompt:
          'Vertical 9:16 3D studio render: a dark glowing diamond Carbon core orbiting a bright cyan Helium energy orb over obsidian glass, clean top and bottom negative space, zero text, zero letters, no watermark.',
        visualCard: {
          type: 'nb3-float',
          tag: 'DEC 18 GOOGLE AI UPDATE',
          headline: 'Gemini Helium Launched + Carbon on AI Pro?',
          sub: '3-Second Fact-Check on Specs & Pricing',
          accent: 'red',
        },
        narration: 'Google just dropped Gemini Helium—and Google AI Pro users are seeing Gemini Carbon too? Let us fact-check in 3 seconds!',
      },
      {
        phase: 'GEMINI HELIUM SPECS',
        centerCaption: '40% Fewer Tokens · 2x Faster',
        cameraMotion: 'pan-right-dolly',
        transition: 'fadewhite',
        highlightWords: ['40%', '2x', '55.0', 'Free'],
        nb3Prompt:
          'Vertical 9:16 3D studio render: a radiant cyan crystal prism firing 5 ascending energy rings at lightning speed on dark glass, zero text, zero numbers, no watermark.',
        visualCard: {
          type: 'nb3-float',
          tag: 'DEC 18 RELEASE · 1M CONTEXT',
          headline: '40% Fewer Output Tokens · Up to 2x Faster!',
          sub: '5 Thinking Levels · AA 55.0 · Free Tier & $1.50/$7.50 API',
          accent: 'emerald',
        },
        narration: 'Gemini Helium brings a one-million context window and five thinking levels—cutting output tokens 40 percent, running twice as fast, with a free tier included.',
      },
      {
        phase: 'GEMINI 4 CARBON ACCESS',
        centerCaption: 'Carbon (AA 59) on AI Pro Dev',
        cameraMotion: 'dramatic-pullout',
        transition: 'smoothup',
        highlightWords: ['Carbon', '59', 'Pro'],
        nb3Prompt:
          'Vertical 9:16 3D isometric render: an obsidian-emerald carbon diamond unlocking holographic code shields on a dark desk, zero text, zero letters, no watermark.',
        visualCard: {
          type: 'nb3-float',
          tag: 'GEMINI 4 CARBON · AA INDEX 59',
          headline: 'Unlocked for AI Pro in Antigravity + Ultra/API!',
          sub: 'Long-decode coding & security · App defaults to Helium/Neon',
          accent: 'blue',
        },
        narration: 'Meanwhile flagship Gemini 4 Carbon—scoring 59 on Artificial Analysis—expanded into Google AI Pro agentic developer tools like Antigravity alongside Ultra.',
      },
      {
        phase: 'FULL RANKING',
        centerCaption: 'Compare All Models Free',
        cameraMotion: 'tilt-up-glide',
        transition: 'fadeblack',
        highlightWords: ['Rankings', 'Comment'],
        nb3Prompt:
          'Vertical 9:16 minimalist 3D studio render: a glowing emerald-blue podium prism over dark glass, zero text, zero letters, no watermark.',
        visualCard: {
          type: 'nb3-float',
          tag: 'UPDATED DEC 20, 2026',
          headline: 'Full Local + Cloud Rankings & 3s PC Scan',
          sub: 'Profile Link & Related Video Below',
          accent: 'emerald',
        },
        narration: 'Compare Carbon, Helium, GPT-6.3, and local AI models via our profile link below! Have you tried Gemini Helium yet?',
      },
    ],
  };
}

function buildStarterViralPack() {
  // V6 Data-Driven Priority Order (based on live @AISpecLab channel performance):
  // #1 Proven Winner (1,245 views / 37s): Concrete consumer device 3-second fact-checks & head-to-head GPU/Mac battles!
  // #2 Proven Winner (410 views): Crisp single-story frontier AI breaking news (capped at ~34s, clean title)!
  const priorityDeviceSlugs = [
    'mac-mini-m4-24gb',
    'rtx-4060-8gb',
    'rtx-5080-16gb',
    'mac-mini-m4-pro-64gb',
    'galaxy-s25-ultra',
    'rtx-5090-32gb',
    'iphone-16-pro',
    'rtx-3060-12gb',
    'nvidia-dgx-spark-128gb',
    'macbook-air-m4-16gb',
  ];
  const priorityDevices = priorityDeviceSlugs
    .map((slug) => devices.find((d) => d.slug === slug))
    .filter(Boolean);

  const scripts = [];

  // 1. Flagship Breaking Update + Search-Intent Head-to-Head Battles & Top Consumer Device Series (KO first for auto-pilot!)
  scripts.push(buildGeminiCarbonHeliumShort('ko'));
  scripts.push(buildRtx5090vs5080Short('ko'));
  if (priorityDevices[0]) scripts.push(buildDeviceCheckShort(priorityDevices[0], 'ko')); // Mac mini M4 24GB
  scripts.push(buildMacStudioVsDgxSparkShort('ko'));
  if (priorityDevices[1]) scripts.push(buildDeviceCheckShort(priorityDevices[1], 'ko')); // RTX 4060 8GB

  // 2. Fresh V6 Crisp Daily News Issues (34s single-story format, skip generic empty fallback titles)
  const dynamicIssues = (newsCatalog.issues || [])
    .filter((iss) => iss.date && iss.date >= '2026-12-11')
    .slice(0, 6);
  for (const iss of dynamicIssues) {
    const dyn = buildDynamicNewsShortFromIssue(iss);
    if (dyn) scripts.push(dyn);
  }

  // 3. Remaining High-Demand Consumer Device 3-Second Fact-Check Series (KO)
  for (const dev of priorityDevices.slice(2)) {
    scripts.push(buildDeviceCheckShort(dev, 'ko'));
  }

  // 4. Core Evergreen Guides & Rankings (KO + EN) + English Flagship Battles/Devices
  const news10Ko = buildDailyNewsDec10Short('ko');
  if (news10Ko) scripts.push(news10Ko);
  const newsKo = buildDailyNewsDec09Short('ko');
  if (newsKo) scripts.push(newsKo);
  for (const lang of ['ko', 'en']) {
    scripts.push(buildDec2026RankingsShort(lang));
    scripts.push(buildRtx4060vs3060Short(lang));
    scripts.push(buildFreeGoldenComboShort(lang));
    scripts.push(buildAntiScamShort(lang));
    scripts.push(buildKoreanLocalAiTop3Short(lang));
  }
  scripts.push(buildGeminiCarbonHeliumShort('en'));
  scripts.push(buildRtx5090vs5080Short('en'));
  scripts.push(buildMacStudioVsDgxSparkShort('en'));
  for (const dev of priorityDevices.slice(0, 4)) {
    scripts.push(buildDeviceCheckShort(dev, 'en'));
  }

  return scripts;
}

function parseArgs(argv) {
  const opts = { device: null, lang: 'ko', outDir: 'shorts-scripts' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--device' && argv[i + 1]) opts.device = argv[++i];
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
    console.error(`Device not found: "${opts.device}"`);
    process.exit(1);
  }
  generated = [buildDeviceCheckShort(dev, opts.lang)];
} else {
  generated = buildStarterViralPack();
}

const jsonPath = path.join(outDirPath, 'shorts-pack.json');
fs.writeFileSync(
  jsonPath,
  JSON.stringify({ generatedAt: new Date().toISOString(), version: 2, count: generated.length, scripts: generated }, null, 2),
  'utf8'
);

console.log(`Generated ${generated.length} V2 viral Shorts scripts in ${outDirPath}:`);
for (const s of generated) {
  console.log(`  - [${s.lang.toUpperCase()}] ${s.id} (~${s.durationSec}s) -> ${s.title}`);
}
