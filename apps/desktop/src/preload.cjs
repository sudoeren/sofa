// The only bridge between the web app and the desktop app. It carries no access to the
// computer: the page learns that it runs in the app and tells which language it shows.
const { contextBridge, ipcRenderer } = require("electron");

const version = process.argv.find((arg) => arg.startsWith("--sofa-version="))?.split("=")[1] ?? "";

contextBridge.exposeInMainWorld("sofaDesktop", {
  platform: process.platform,
  version,
  setLanguage: (/** @type {unknown} */ lang) => ipcRenderer.send("language", lang),
});
