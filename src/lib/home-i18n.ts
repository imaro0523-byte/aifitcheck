import type { Locale } from '@/types/schema';
import { getUiEnhancementsCopy } from './ui-enhancements-i18n';
import { pickLang } from './pick-lang';
import { translateUi } from './ui-text';

export function getHomeCopy(locale: Locale) {
  const { picker, modelControls, homeComboPreview } = getUiEnhancementsCopy(locale);
  return {
    ...translateUi(locale, { picker, modelControls, homeComboPreview }),
    workflowTitle: pickLang(locale, {
      ko: '선택한 AI 작업 기준 · 내 PC 적합도 판정',
      en: 'Target Workflow Hardware Fit Check',
      ja: '選択した作業にハードウェアが適しているか確認',
      es: 'Comprueba si tu equipo es adecuado para la tarea elegida',
    }),
    safeMemory: pickLang(locale, {
      ko: '작업 권장 안전 메모리',
      en: 'Recommended Safe Memory',
      ja: '余裕を見込んだ推奨メモリ容量',
      es: 'Memoria recomendada con margen de seguridad',
    }),
    minimum: pickLang(locale, {
      ko: '최소',
      en: 'min',
      ja: '最低',
      es: 'mín.',
    }),
    yourDevice: pickLang(locale, {
      ko: '현재 선택/측정된 내 기기',
      en: 'Your Scanned / Selected Device',
      ja: 'スキャンまたは選択したデバイス',
      es: 'Tu dispositivo analizado o seleccionado',
    }),
    verdict: pickLang(locale, {
      ko: '즉시 적합도 판정',
      en: 'Instant Fit Verdict',
      ja: '適合性の即時判定',
      es: 'Resultado inmediato de compatibilidad',
    }),
    recommended: pickLang(locale, {
      ko: '권장 사양 충족 · 로컬 AI 쾌적 실행!',
      en: 'Meets Recommended Spec — Smooth Local Run!',
      ja: '推奨要件を満たしています。ローカルで快適に動きます！',
      es: 'Cumples los requisitos recomendados. ¡Funciona con fluidez en local!',
    }),
    minimumMet: pickLang(locale, {
      ko: '최소 사양 충족 · 경량 모델/클라우드 병행 권장',
      en: 'Meets Minimum — Use Lighter Models or Hybrid',
      ja: '最低要件を満たしています。軽量モデルかクラウドとの併用をおすすめします。',
      es: 'Cumples los requisitos mínimos. Usa modelos más ligeros o combina el uso local con la nube.',
    }),
    insufficient: pickLang(locale, {
      ko: '로컬 단독 부족 · 무료 클라우드 조합/장비 비교 추천',
      en: 'Under Local Spec — Pair Free Cloud or Check Gear',
      ja: 'ローカル実行の要件を満たしていません。無料のクラウドを併用するか、機器を確認してください。',
      es: 'No cumples los requisitos locales. Combina tu equipo con la nube gratuita o revisa el hardware.',
    }),
    viewGear: pickLang(locale, {
      ko: '권장 장비 사양 보기 ({device})',
      en: 'View Recommended Gear ({device})',
      ja: '推奨機器を見る（{device}）',
      es: 'Ver equipo recomendado ({device})',
    }),
    compare: pickLang(locale, {
      ko: '장비 vs 구독 비교하기',
      en: 'Compare PC vs Cloud',
      ja: 'PCとクラウドを比較',
      es: 'Compara tu PC con la nube',
    }),
    back: pickLang(locale, {
      ko: '← AI 트렌드 플레이북으로',
      en: '← Back to AI Trends',
      ja: '← AIトレンドに戻る',
      es: '← Volver a las tendencias de IA',
    }),
  };
}

export type HomeCopy = ReturnType<typeof getHomeCopy>;
