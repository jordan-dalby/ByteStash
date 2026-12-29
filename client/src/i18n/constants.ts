import { Locale } from './types'

export const LOCALE_ISO_CODES: Record<Locale, string> = {
  [Locale.en]: 'en-US',
  [Locale.ru]: 'ru-RU',
  [Locale.es]: 'es-ES',
  [Locale.ca]: 'ca-ES',
  [Locale.ja]: 'ja-JP',
  [Locale.zh]: 'zh-CN',
  [Locale.it]: 'it-IT',
  [Locale.id]: 'id-ID',
  [Locale.de]: 'de-DE',
  [Locale.tr]: 'tr-TR',
};
export const DEFAULT_LOCALE: Locale = Locale.en;
export const DEFAULT_LOCALE_ISO_CODE = LOCALE_ISO_CODES[Locale.en];
