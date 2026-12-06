"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import {
  translateViToEn,
  type AppLanguage,
} from "@/lib/i18n/vi-en-dictionary";

const STORAGE_KEY = "assignmart_lang";
const COOKIE_KEY = "am_lang";
const TRANSLATABLE_ATTRS = ["placeholder", "title", "aria-label"] as const;

const SKIP_TAG_NAMES = new Set([
  "SCRIPT",
  "STYLE",
  "NOSCRIPT",
  "CODE",
  "PRE",
]);

interface TextTranslationRecord {
  vi: string;
  en: string;
}

type AttrTranslationMap = Partial<
  Record<(typeof TRANSLATABLE_ATTRS)[number], TextTranslationRecord>
>;

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  toggleLang: () => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "vi",
  setLang: () => undefined,
  toggleLang: () => undefined,
});

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

function readInitialStoredLang(): AppLanguage {
  if (typeof window === "undefined") return "vi";
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "vi") return saved;
  } catch {
    // Ignore storage restriction
  }
  if (typeof document !== "undefined") {
    const cookieMatch = document.cookie.match(
      new RegExp(`(?:^|;\\s*)${COOKIE_KEY}=(en|vi)(?:;|$)`)
    );
    if (cookieMatch?.[1] === "en" || cookieMatch?.[1] === "vi") {
      return cookieMatch[1];
    }
  }
  return "vi";
}

function persistStoredLang(lang: AppLanguage) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Ignore storage restriction
  }
  if (typeof document !== "undefined") {
    document.cookie = `${COOKIE_KEY}=${lang}; path=/; max-age=31536000; SameSite=Lax`;
    document.documentElement.lang = lang;
    document.documentElement.dataset.lang = lang;
  }
}

function shouldSkipElement(el: Element | null): boolean {
  let cur: Element | null = el;
  while (cur) {
    if (SKIP_TAG_NAMES.has(cur.tagName)) return true;
    if (
      cur instanceof HTMLElement &&
      (cur.dataset.noTranslate === "true" || cur.isContentEditable)
    ) {
      return true;
    }
    if (
      cur instanceof HTMLInputElement &&
      (cur.type === "password" || cur.type === "hidden")
    ) {
      return true;
    }
    cur = cur.parentElement;
  }
  return false;
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [lang, setLangState] = useState<AppLanguage>("vi");
  const [hydrated, setHydrated] = useState(false);

  const textRecordsRef = useRef(new WeakMap<Text, TextTranslationRecord>());
  const attrRecordsRef = useRef(new WeakMap<Element, AttrTranslationMap>());
  const applyingRef = useRef(false);

  const translateSingleTextNode = useCallback((node: Text) => {
    const parent = node.parentElement;
    if (!parent || parent.tagName === "TEXTAREA" || shouldSkipElement(parent)) {
      return;
    }

    const current = node.nodeValue;
    if (!current || !current.trim()) return;

    const existing = textRecordsRef.current.get(node);
    if (existing && current === existing.en) {
      // Already showing our translated English output
      return;
    }

    const sourceVi =
      existing && current === existing.vi ? existing.vi : current;
    const nextEn = translateViToEn(sourceVi);
    if (nextEn !== sourceVi) {
      textRecordsRef.current.set(node, { vi: sourceVi, en: nextEn });
      node.nodeValue = nextEn;
    }
  }, []);

  const translateElementAttributes = useCallback((el: Element) => {
    if (shouldSkipElement(el)) return;
    let map = attrRecordsRef.current.get(el);

    for (const attr of TRANSLATABLE_ATTRS) {
      const current = el.getAttribute(attr);
      if (!current || !current.trim()) continue;

      const existing = map?.[attr];
      if (existing && current === existing.en) continue;

      const sourceVi =
        existing && current === existing.vi ? existing.vi : current;
      const nextEn = translateViToEn(sourceVi);
      if (nextEn !== sourceVi) {
        if (!map) {
          map = {};
          attrRecordsRef.current.set(el, map);
        }
        map[attr] = { vi: sourceVi, en: nextEn };
        el.setAttribute(attr, nextEn);
      }
    }
  }, []);

  const applyEnglishToSubtree = useCallback(
    (root: Node) => {
      if (applyingRef.current) return;
      applyingRef.current = true;
      try {
        if (root.nodeType === Node.TEXT_NODE) {
          translateSingleTextNode(root as Text);
          return;
        }
        if (root.nodeType !== Node.ELEMENT_NODE && root !== document.body) {
          return;
        }

        if (root.nodeType === Node.ELEMENT_NODE) {
          translateElementAttributes(root as Element);
        }

        const textWalker = document.createTreeWalker(
          root,
          NodeFilter.SHOW_TEXT
        );
        let tNode = textWalker.nextNode();
        while (tNode) {
          translateSingleTextNode(tNode as Text);
          tNode = textWalker.nextNode();
        }

        const elWalker = document.createTreeWalker(
          root,
          NodeFilter.SHOW_ELEMENT
        );
        let eNode = elWalker.nextNode();
        while (eNode) {
          translateElementAttributes(eNode as Element);
          eNode = elWalker.nextNode();
        }
      } finally {
        applyingRef.current = false;
      }
    },
    [translateSingleTextNode, translateElementAttributes]
  );

  const restoreVietnameseToDocument = useCallback(() => {
    if (typeof document === "undefined" || !document.body) return;
    if (applyingRef.current) return;
    applyingRef.current = true;
    try {
      const textWalker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT
      );
      let tNode = textWalker.nextNode();
      while (tNode) {
        const textNode = tNode as Text;
        const rec = textRecordsRef.current.get(textNode);
        if (rec && textNode.nodeValue === rec.en) {
          textNode.nodeValue = rec.vi;
        }
        tNode = textWalker.nextNode();
      }

      const elWalker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_ELEMENT
      );
      let eNode = elWalker.nextNode();
      while (eNode) {
        const el = eNode as Element;
        const map = attrRecordsRef.current.get(el);
        if (map) {
          for (const attr of TRANSLATABLE_ATTRS) {
            const rec = map[attr];
            if (rec && el.getAttribute(attr) === rec.en) {
              el.setAttribute(attr, rec.vi);
            }
          }
        }
        eNode = elWalker.nextNode();
      }
    } finally {
      applyingRef.current = false;
    }
  }, []);

  const broadcastLangLayoutSync = useCallback((activeLang: AppLanguage) => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(
      new CustomEvent("assignmart:lang-changed", {
        detail: { lang: activeLang },
      })
    );
    window.requestAnimationFrame(() => {
      window.dispatchEvent(
        new CustomEvent("assignmart:lang-changed", {
          detail: { lang: activeLang },
        })
      );
    });
  }, []);

  // Hydrate persisted language preference once on client mount
  useEffect(() => {
    const initial = readInitialStoredLang();
    setLangState(initial);
    persistStoredLang(initial);
    setHydrated(true);
  }, []);

  // Synchronize DOM & live MutationObserver whenever language or route changes
  useEffect(() => {
    if (!hydrated || typeof document === "undefined" || !document.body) return;
    persistStoredLang(lang);

    if (lang === "vi") {
      restoreVietnameseToDocument();
      broadcastLangLayoutSync("vi");
      return;
    }

    // Apply English pass immediately + observe dynamic modals, menus & updates
    applyEnglishToSubtree(document.body);
    broadcastLangLayoutSync("en");

    let rafId: number | null = null;
    const pendingNodes = new Set<Node>();

    const flushPending = () => {
      rafId = null;
      if (pendingNodes.size === 0) return;
      const batch = Array.from(pendingNodes);
      pendingNodes.clear();
      for (const n of batch) {
        if (n.isConnected) {
          applyEnglishToSubtree(n);
        }
      }
      broadcastLangLayoutSync("en");
    };

    const observer = new MutationObserver((mutations) => {
      if (applyingRef.current) return;
      for (const m of mutations) {
        if (m.type === "characterData" && m.target) {
          pendingNodes.add(m.target);
        } else if (m.type === "attributes" && m.target) {
          pendingNodes.add(m.target);
        } else if (m.type === "childList") {
          m.addedNodes.forEach((added) => pendingNodes.add(added));
        }
      }
      if (pendingNodes.size > 0 && rafId === null) {
        rafId = window.requestAnimationFrame(flushPending);
      }
    });

    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...TRANSLATABLE_ATTRS],
    });

    return () => {
      observer.disconnect();
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [
    hydrated,
    lang,
    pathname,
    applyEnglishToSubtree,
    restoreVietnameseToDocument,
    broadcastLangLayoutSync,
  ]);

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === "vi" ? "en" : "vi"));
  }, []);

  const ctxValue = useMemo(
    () => ({ lang, setLang, toggleLang }),
    [lang, setLang, toggleLang]
  );

  return (
    <LanguageContext.Provider value={ctxValue}>
      {children}
    </LanguageContext.Provider>
  );
}
