import type { Lang } from "@sofa/shared";

declare global {
  interface Window {
    /** set by the desktop app's preload script (apps/desktop/src/preload.cjs) */
    sofaDesktop?: { platform: string; version: string; setLanguage?: (lang: Lang) => void };
  }
}

export type Platform = "windows" | "mac" | "linux";

const DOWNLOADS = "https://github.com/sudoeren/sofa/releases/latest/download";

/** File names are fixed in apps/desktop/electron-builder.yml. */
export const DESKTOP_FILES: { platform: Platform; label: string; url: string }[] = [
  { platform: "windows", label: "Windows", url: `${DOWNLOADS}/Sofa-windows-x64.exe` },
  { platform: "mac", label: "macOS (Apple silicon)", url: `${DOWNLOADS}/Sofa-mac-arm64.dmg` },
  { platform: "mac", label: "macOS (Intel)", url: `${DOWNLOADS}/Sofa-mac-x64.dmg` },
  { platform: "linux", label: "Linux (AppImage)", url: `${DOWNLOADS}/Sofa-linux-x86_64.AppImage` },
  { platform: "linux", label: "Linux (deb)", url: `${DOWNLOADS}/Sofa-linux-amd64.deb` },
  { platform: "linux", label: "Linux (rpm)", url: `${DOWNLOADS}/Sofa-linux-x86_64.rpm` },
];

/** The desktop system of this visitor, null on phones and tablets. */
export function visitorPlatform(agent = navigator.userAgent): Platform | null {
  if (/Android|iPhone|iPad|Mobile/i.test(agent)) return null;
  // iPads ask for desktop pages and call themselves a Mac
  if (/Macintosh/.test(agent)) return navigator.maxTouchPoints > 1 ? null : "mac";
  if (/Windows/.test(agent)) return "windows";
  return /Linux|X11/.test(agent) ? "linux" : null;
}

/** Space id in a pasted invite link of this server, null for anything else. */
export function spaceIdFromLink(text: string, origin = location.origin): string | null {
  const value = text.trim();
  const path = value.startsWith(`${origin}/`) ? value.slice(origin.length) : value;
  return /^(?:\/s\/)?([\w-]{21})(?:[/?#].*)?$/.exec(path)?.[1] ?? null;
}
