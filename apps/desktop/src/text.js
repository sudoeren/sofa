/** @typedef {"en" | "tr"} Lang */

const EN = {
  file: "File",
  home: "Start page",
  copyLink: "Copy link to this page",
  openLink: "Open copied invite link",
  server: "Use another server...",
  edit: "Edit",
  view: "View",
  help: "Help",
  website: "Sofa on the web",
  updates: "Newest version",
  report: "Report a problem",
  noLinkTitle: "No invite link copied",
  noLinkText: "Copy the link of a space first, then try again.",
};

/** @type {typeof EN} */
const TR = {
  file: "Dosya",
  home: "Başlangıç sayfası",
  copyLink: "Bu sayfanın bağlantısını kopyala",
  openLink: "Kopyalanan davet bağlantısını aç",
  server: "Başka sunucu kullan...",
  edit: "Düzen",
  view: "Görünüm",
  help: "Yardım",
  website: "Web'de Sofa",
  updates: "En yeni sürüm",
  report: "Sorun bildir",
  noLinkTitle: "Kopyalanmış davet bağlantısı yok",
  noLinkText: "Önce bir alanın bağlantısını kopyala, sonra tekrar dene.",
};

/** @param {Lang} lang */
export const texts = (lang) => (lang === "tr" ? TR : EN);
