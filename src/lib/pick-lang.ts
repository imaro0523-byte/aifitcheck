export function pickLang<T>(locale: string, values: Record<'en' | 'ko' | 'ja' | 'es', T>): T {
  return locale === 'ko' || locale === 'ja' || locale === 'es'
    ? values[locale]
    : values.en;
}
