import 'server-only';
import zhcn from '@/i18n-ui/zh-cn.json';
import zhtw from '@/i18n-ui/zh-tw.json';
import vi from '@/i18n-ui/vi.json';
import id from '@/i18n-ui/id.json';
import th from '@/i18n-ui/th.json';
import hi from '@/i18n-ui/hi.json';
import ar from '@/i18n-ui/ar.json';
import fr from '@/i18n-ui/fr.json';
import de from '@/i18n-ui/de.json';
import pt from '@/i18n-ui/pt.json';
import it from '@/i18n-ui/it.json';

const dictionaries: Partial<Record<string, Record<string, string>>> = {
  'zh-cn': zhcn,
  'zh-tw': zhtw,
  vi, id, th, hi, ar, fr, de, pt, it,
};

export function mapUiStrings<T>(value: T, transform: (text: string) => string): T {
  if (typeof value === 'string') return transform(value) as T;
  if (Array.isArray(value)) return value.map(item => mapUiStrings(item, transform)) as T;
  if (value && typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto === Object.prototype || proto === null) {
      return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [key, mapUiStrings(item, transform)])
      ) as T;
    }
  }
  return value;
}

export function translateUi<T>(locale: string, value: T): T {
  const dictionary = dictionaries[locale];
  if (!dictionary) return value;
  return mapUiStrings(value, text =>
    Object.prototype.hasOwnProperty.call(dictionary, text) ? dictionary[text] : text
  );
}
