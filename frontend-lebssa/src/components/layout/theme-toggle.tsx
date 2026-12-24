"use client";

import { useSyncExternalStore } from "react";
import { useI18n } from "@/i18n/provider";
import { Moon, Sun } from "@/components/ui/icons";

const STORAGE_KEY = "lebassti-theme";
const CHANGE_EVENT = "lebassti-theme-change";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

function getSnapshot() {
  return document.documentElement.classList.contains("dark");
}

function getServerSnapshot() {
  return false;
}

/**
 * Bascule clair / sombre : classe `dark` sur `<html>` (jetons redéfinis dans
 * `globals.css`), choix mémorisé dans localStorage. Le script du layout
 * applique la classe avant le premier rendu pour éviter tout flash.
 */
export function ThemeToggle() {
  const { dict } = useI18n();
  const dark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const toggle = () => {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? "dark" : "light");
    } catch {
      // Stockage indisponible (navigation privée) : le thème reste actif pour la page.
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  };

  const label = dark ? dict.nav.themeLight : dict.nav.themeDark;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      aria-pressed={dark}
      title={label}
      className="relative inline-flex size-9 shrink-0 items-center justify-center rounded-xs text-current transition-opacity duration-200 hover:opacity-60"
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}
