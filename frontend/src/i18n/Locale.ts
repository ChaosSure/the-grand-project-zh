import { useSyncExternalStore } from "react";
import zhCN from "./zh-CN.json";
import zhTW from "./zh-TW.json";

export const localeOptions = [
	{ value: "en", label: "English" },
	{ value: "zh-CN", label: "简体中文" },
	{ value: "zh-TW", label: "繁體中文" },
] as const;

export type Locale = (typeof localeOptions)[number]["value"];

const catalogs: Record<Locale, Record<string, string>> = {
	en: {},
	"zh-CN": zhCN,
	"zh-TW": zhTW,
};

const storageKey = "grand-project.locale";
const listeners = new Set<() => void>();

function initialLocale(): Locale {
	if (typeof window === "undefined") return "en";
	try {
		const saved = window.localStorage.getItem(storageKey);
		const option = localeOptions.find(({ value }) => value === saved);
		if (option) return option.value;
	} catch {
		// Language can still be changed for this session when local storage is unavailable.
	}
	const browserLanguage = window.navigator.language.toLowerCase();
	if (!browserLanguage.startsWith("zh")) return "en";
	return /-(?:hant|tw|hk|mo)\b/.test(browserLanguage) ? "zh-TW" : "zh-CN";
}

let locale = initialLocale();

function syncDocumentLanguage() {
	if (typeof document !== "undefined") document.documentElement.lang = locale;
}

syncDocumentLanguage();

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

function getLocale() {
	return locale;
}

export function setLocale(next: Locale) {
	if (next === locale) return;
	locale = next;
	syncDocumentLanguage();
	try {
		window.localStorage.setItem(storageKey, next);
	} catch {
		// Keep the selection for the current session.
	}
	for (const listener of listeners) listener();
}

function translator(language: Locale) {
	const catalog = catalogs[language];
	return (source: string, ...values: unknown[]) => {
		const message = Object.hasOwn(catalog, source) ? catalog[source] : source;
		return values.length
			? message.replace(/\{(\d+)\}/g, (placeholder, index) =>
					Number(index) <= values.length ? String(values[Number(index) - 1]) : placeholder,
				)
			: message;
	};
}

const translators = {
	en: translator("en"),
	"zh-CN": translator("zh-CN"),
	"zh-TW": translator("zh-TW"),
};

export function translate(source: string, ...values: unknown[]) {
	return translators[locale](source, ...values);
}

export function useTranslation() {
	const language = useSyncExternalStore(subscribe, getLocale, getLocale);
	return { language, t: translators[language] };
}
