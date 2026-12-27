import { fillUi } from './fill-ui';
import { mapUiStrings, translateUi } from './ui-text';

export function pickLang<T>(
  locale: string,
  values: Record<'en' | 'ko' | 'ja' | 'es', T>,
  fields?: Record<string, string | number>
): T {
  const copy = locale === 'ko' || locale === 'ja' || locale === 'es'
    ? values[locale]
    : translateUi(locale, values.en);
  return fields ? mapUiStrings(copy, text => fillUi(text, fields)) : copy;
}
