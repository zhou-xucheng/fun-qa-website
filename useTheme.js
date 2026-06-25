import { useState, useEffect, useCallback } from 'react'

const STORAGE_KEY = 'fun-qa-theme'
const THEME_DARK = 'dark'
const THEME_LIGHT = 'light'

export function useTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      return saved || THEME_DARK
    } catch {
      return THEME_DARK
    }
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try {
      localStorage.setItem(STORAGE_KEY, theme)
    } catch {}
  }, [theme])

  const toggleTheme = useCallback(() => {
    setTheme(prev => prev === THEME_DARK ? THEME_LIGHT : THEME_DARK)
  }, [])

  const setDark = useCallback(() => setTheme(THEME_DARK), [])
  const setLight = useCallback(() => setTheme(THEME_LIGHT), [])

  return {
    theme,
    isDark: theme === THEME_DARK,
    isLight: theme === THEME_LIGHT,
    toggleTheme,
    setDark,
    setLight
  }
}

export default useTheme