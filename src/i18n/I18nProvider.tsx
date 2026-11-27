"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import type { ApartmentStatus } from "@/types";
import { dictionaries, LOCALE_COOKIE, translate, type DictKey, type Locale } from "./dictionaries";
import { floorName } from "./floor";

interface I18nValue {
  locale: Locale;
  t: (key: DictKey, vars?: Record<string, string | number>) => string;
  /** Translates a key if it is one, otherwise returns the text unchanged (e.g. validation messages). */
  tMaybe: (text: string | undefined) => string | undefined;
  floor: (level: number) => string;
  status: (s: ApartmentStatus) => string;
  setLocale: (l: Locale) => void;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const router = useRouter();
  const setLocale = useCallback(
    (l: Locale) => {
      document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
      document.documentElement.lang = l;
      router.refresh();
    },
    [router],
  );
  const value = useMemo<I18nValue>(() => {
    const dict = dictionaries[locale];
    const t = (key: DictKey, vars?: Record<string, string | number>) => translate(dict, key, vars);
    return {
      locale,
      t,
      tMaybe: (text) => (text && text in dict ? t(text as DictKey) : text),
      floor: (level) => floorName(t, level),
      status: (s) => t(`status.${s}` as DictKey),
      setLocale,
    };
  }, [locale, setLocale]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useT() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useT must be used inside <I18nProvider>");
  return ctx;
}
