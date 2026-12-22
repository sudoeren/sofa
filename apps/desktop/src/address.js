export const DEFAULT_SERVER = "https://sofa.erencakar.com";

/**
 * The origin of a server address typed by a person ("sofa.example.com"), or null.
 * Plain http is only for this computer and addresses without a public name.
 * @param {string} text
 * @returns {string | null}
 */
export function serverOrigin(text) {
  const value = text.trim();
  if (!value) return null;
  const local = /^(https?:\/\/)?(localhost|\d+\.\d+\.\d+\.\d+|[\w-]+\.local)(:\d+)?(\/|$)/i;
  const guess = `${local.test(value) ? "http" : "https"}://${value}`;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : guess);
    if (url.protocol === "https:" || (url.protocol === "http:" && local.test(value))) {
      return url.origin;
    }
  } catch {
    // not an address
  }
  return null;
}

/**
 * What to do when something in the window wants to open an address.
 * @param {string} target
 * @param {string} server origin of the Sofa server in use
 * @returns {"here" | "download" | "browser" | "block"}
 */
export function decide(target, server) {
  let url;
  try {
    url = new URL(target);
  } catch {
    return "block";
  }
  if (url.origin === server) return url.pathname.startsWith("/api/files/") ? "download" : "here";
  return ["https:", "http:", "mailto:"].includes(url.protocol) ? "browser" : "block";
}
