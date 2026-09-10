import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './locales/en.js'
import ar from './locales/ar.js'

const STORAGE_KEY = 'clinic-language'

export const LANGUAGES = {
  en: { dir: 'ltr', label: 'English' },
  ar: { dir: 'rtl', label: 'العربية' },
}

function initialLanguage() {
  const stored = localStorage.getItem(STORAGE_KEY)
  return stored && LANGUAGES[stored] ? stored : 'en'
}

export function applyDirection(lng) {
  const dir = LANGUAGES[lng]?.dir || 'ltr'
  document.documentElement.dir = dir
  document.documentElement.lang = lng
}

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    ar: { translation: ar },
  },
  lng: initialLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
})

i18n.on('languageChanged', (lng) => {
  localStorage.setItem(STORAGE_KEY, lng)
  applyDirection(lng)
})

applyDirection(i18n.language)

export default i18n
