import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  ipcMain,
  Menu,
  nativeTheme,
  screen,
  session,
  shell,
} from "electron";
import { DEFAULT_SERVER, decide, serverOrigin } from "./address.js";
import { texts } from "./text.js";

/**
 * Sofa in a window of its own. The app shows the web app of a Sofa server and adds a menu;
 * pages get no access to Node or the computer, and other sites open in the browser.
 *
 * @typedef {{ server?: string, lang?: "en" | "tr", bounds?: Electron.Rectangle, maximized?: boolean }} Settings
 */

const HERE = import.meta.dirname;
const REPO = "https://github.com/sudoeren/sofa";
/** Pages shipped with the app, loaded when the server cannot be. */
const LOCAL_PAGES = pathToFileURL(path.join(HERE, "pages")).href;
const smokeTest = process.env.SOFA_SMOKE_TEST === "1";
if (smokeTest) app.setPath("userData", fs.mkdtempSync(path.join(app.getPath("temp"), "sofa-")));

const settingsFile = path.join(app.getPath("userData"), "settings.json");
/** @type {Settings} */
let settings = {};
try {
  settings = JSON.parse(fs.readFileSync(settingsFile, "utf8")) ?? {};
} catch {
  // first start, or a damaged file: defaults
}

/** @param {Settings} patch */
function save(patch) {
  settings = { ...settings, ...patch };
  try {
    fs.writeFileSync(settingsFile, JSON.stringify(settings));
  } catch {
    // settings then last until the app is closed
  }
}

const server = () => serverOrigin(settings.server ?? "") ?? DEFAULT_SERVER;
/** @returns {"en" | "tr"} */
const lang = () =>
  settings.lang ?? (/^tr\b/i.test(app.getPreferredSystemLanguages()[0] ?? "") ? "tr" : "en");

/** @type {BrowserWindow | null} */
let win = null;

/** @param {string} url */
const isLocalPage = (url) => url.startsWith(`${LOCAL_PAGES}/`);

/** @param {"offline" | "server"} name */
function showLocalPage(name) {
  win?.loadFile(path.join(HERE, "pages", `${name}.html`), {
    query: { lang: lang(), server: server() },
  });
}

/** @param {string} url */
function open(url) {
  const where = decide(url, server());
  if (where === "here") win?.loadURL(url);
  else if (where === "download") win?.webContents.downloadURL(url);
  else if (where === "browser") shell.openExternal(url);
}

/** Bounds of the last session, unless that screen is gone. */
function lastBounds() {
  const bounds = settings.bounds;
  if (!bounds || typeof bounds.x !== "number" || typeof bounds.width !== "number") return {};
  const { workArea } = screen.getDisplayMatching(bounds);
  const visible =
    bounds.x < workArea.x + workArea.width - 80 &&
    bounds.x + bounds.width > workArea.x + 80 &&
    bounds.y >= workArea.y - 20 &&
    bounds.y < workArea.y + workArea.height - 80;
  return visible ? bounds : { width: bounds.width, height: bounds.height };
}

function createWindow() {
  win = new BrowserWindow({
    width: 1240,
    height: 840,
    ...lastBounds(),
    minWidth: 360,
    minHeight: 480,
    title: "Sofa",
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#18181b" : "#ffffff",
    autoHideMenuBar: true,
    ...(process.platform === "linux" ? { icon: path.join(HERE, "icon.png") } : {}),
    webPreferences: {
      preload: path.join(HERE, "preload.cjs"),
      additionalArguments: [`--sofa-version=${app.getVersion()}`],
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  if (settings.maximized) win.maximize();
  const contents = win.webContents;

  contents.setWindowOpenHandler(({ url }) => {
    open(url);
    return { action: "deny" };
  });
  contents.on("will-frame-navigate", (event) => {
    if (!event.isMainFrame) {
      // Generated tools live in a frame of their own and have no business anywhere else.
      if (!event.url.startsWith("about:")) event.preventDefault();
      return;
    }
    const fromLocalPage = isLocalPage(contents.getURL());
    if (fromLocalPage && event.url.startsWith("sofa-app://server")) {
      event.preventDefault();
      useServer(new URL(event.url).searchParams.get("address") ?? "");
      return;
    }
    if (decide(event.url, server()) === "here") return;
    event.preventDefault();
    open(event.url);
  });
  contents.on("will-redirect", (event) => {
    if (!event.isMainFrame || decide(event.url, server()) === "here") return;
    event.preventDefault();
    open(event.url);
  });
  contents.on("did-fail-load", (_event, code, _text, url, isMainFrame) => {
    // -3: replaced by another navigation
    if (isMainFrame && code !== -3 && !isLocalPage(url)) showLocalPage("offline");
  });
  contents.on("context-menu", (_event, { isEditable, selectionText, linkURL }) => {
    /** @type {Electron.MenuItemConstructorOptions[]} */
    const items = [];
    if (isEditable) items.push({ role: "cut" }, { role: "copy" }, { role: "paste" });
    else if (selectionText.trim()) items.push({ role: "copy" });
    if (linkURL && decide(linkURL, server()) !== "block") {
      items.push({ label: linkURL.slice(0, 60), click: () => open(linkURL) });
    }
    if (items.length > 0) Menu.buildFromTemplate(items).popup();
  });

  win.on("close", () => {
    if (win) save({ bounds: win.getNormalBounds(), maximized: win.isMaximized() });
  });
  win.on("closed", () => {
    win = null;
  });
  win.loadURL(server()).catch(() => {
    // did-fail-load has shown the offline page
  });
}

/** @param {string} address */
function useServer(address) {
  const origin = address.trim() ? serverOrigin(address) : DEFAULT_SERVER;
  if (!origin) return showLocalPage("server");
  save({ server: origin });
  win?.loadURL(origin).catch(() => {});
}

async function openCopiedLink() {
  const link = (await clipboard.readText()).trim();
  if (decide(link, server()) === "here") return open(link);
  const text = texts(lang());
  if (win) dialog.showMessageBox(win, { message: text.noLinkTitle, detail: text.noLinkText });
}

function buildMenu() {
  const text = texts(lang());
  const mac = process.platform === "darwin";
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      ...(mac ? [/** @type {const} */ ({ role: "appMenu" })] : []),
      {
        label: text.file,
        submenu: [
          {
            label: text.home,
            accelerator: "CmdOrCtrl+Shift+H",
            click: () => win?.loadURL(server()).catch(() => {}),
          },
          {
            label: text.openLink,
            accelerator: "CmdOrCtrl+Shift+O",
            click: openCopiedLink,
          },
          {
            label: text.copyLink,
            accelerator: "CmdOrCtrl+Shift+C",
            click: () => {
              const url = win?.webContents.getURL() ?? "";
              if (decide(url, server()) === "here") clipboard.writeText(url);
            },
          },
          { type: "separator" },
          { label: text.server, click: () => showLocalPage("server") },
          { type: "separator" },
          { role: mac ? "close" : "quit" },
        ],
      },
      { label: text.edit, role: "editMenu" },
      {
        label: text.view,
        submenu: [
          { role: "reload" },
          { type: "separator" },
          { role: "resetZoom" },
          { role: "zoomIn" },
          { role: "zoomOut" },
          { type: "separator" },
          { role: "togglefullscreen" },
        ],
      },
      {
        label: text.help,
        role: "help",
        submenu: [
          { label: text.website, click: () => shell.openExternal(DEFAULT_SERVER) },
          {
            label: `${text.updates} (${app.getVersion()})`,
            click: () => shell.openExternal(`${REPO}/releases/latest`),
          },
          { label: text.report, click: () => shell.openExternal(`${REPO}/issues`) },
        ],
      },
    ]),
  );
}

/** Starts the packaged app for real and leaves: exit code 0 when the start page is there. */
function runSmokeTest() {
  const contents = win?.webContents;
  const quit = (/** @type {number} */ code, /** @type {unknown} */ note) => {
    console.log(`smoke test ${code === 0 ? "passed" : "failed"}: ${note}`);
    app.exit(code);
  };
  setTimeout(() => quit(1, "timed out"), 50_000);
  contents?.on("dom-ready", async () => {
    if (isLocalPage(contents.getURL())) return quit(1, "the server could not be reached");
    const probe = `new Promise((done) => { const look = () => document.querySelector("h1")
      ? done([document.querySelector("h1").innerText, window.sofaDesktop?.version, typeof require])
      : setTimeout(look, 100); look(); })`;
    const [title, version, node] = await contents.executeJavaScript(probe);
    quit(version === app.getVersion() && node === "undefined" ? 0 : 1, `${title} (${version})`);
  });
}

if (!smokeTest && !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (win?.isMinimized()) win.restore();
    win?.focus();
  });
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
  app.on("activate", () => {
    if (!win && app.isReady()) createWindow();
  });
  ipcMain.on("language", (event, value) => {
    if (event.senderFrame?.origin !== server()) return;
    if ((value !== "en" && value !== "tr") || value === settings.lang) return;
    save({ lang: value });
    buildMenu();
  });
  app.whenReady().then(() => {
    // Pages may put text on the clipboard ("Copy link") and nothing else.
    const allowed = (/** @type {string} */ permission, /** @type {string} */ origin) =>
      permission === "clipboard-sanitized-write" && serverOrigin(origin) === server();
    session.defaultSession.setPermissionRequestHandler((contents, permission, done) =>
      done(allowed(permission, contents.getURL())),
    );
    session.defaultSession.setPermissionCheckHandler((_contents, permission, origin) =>
      allowed(permission, origin),
    );
    buildMenu();
    createWindow();
    if (smokeTest) runSmokeTest();
  });
}
