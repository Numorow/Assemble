import { app, BrowserWindow, Tray, Menu, ipcMain, Notification, nativeImage } from "electron";
import { autoUpdater } from "electron-updater";
import path from "node:path";

const APP_URL = "https://kyronassemble.app/";
const ICON_PATH = path.join(__dirname, "../build/icon.png");

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 600,
    icon: ICON_PATH,
    show: false,
    // No `partition` set: Electron's default session persists cookies to
    // disk across restarts, which is what keeps the Supabase auth session
    // alive between launches. Don't add a `partition` option here without
    // re-checking that assumption.
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.once("ready-to-show", () => mainWindow?.show());
  mainWindow.loadURL(APP_URL);

  // Close-to-tray: the window hides instead of quitting the app, so
  // realtime presence/notifications/chat connections stay alive in the
  // background. Only the tray's "Quit" item (and before-quit) actually exit.
  mainWindow.on("close", (event) => {
    if (isQuitting) return;
    event.preventDefault();
    mainWindow?.hide();
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

function createTray() {
  const trayIcon = nativeImage.createFromPath(ICON_PATH).resize({ width: 16, height: 16 });
  tray = new Tray(trayIcon);
  tray.setToolTip("Assemble");

  const menu = Menu.buildFromTemplate([
    {
      label: "Show Assemble",
      click: () => {
        mainWindow?.show();
        mainWindow?.focus();
      },
    },
    { type: "separator" },
    {
      label: "Quit",
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(menu);

  tray.on("click", () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function showNativeNotification(title: string, body: string, url?: string) {
  if (!Notification.isSupported()) return;
  const notification = new Notification({ title, body });
  notification.on("click", () => {
    mainWindow?.show();
    mainWindow?.focus();
    if (url) mainWindow?.webContents.send("navigate", url);
  });
  notification.show();
}

app.whenReady().then(() => {
  // Guarded: in dev this would register the bare node_modules Electron
  // binary as a macOS/Windows login item.
  if (app.isPackaged) {
    app.setLoginItemSettings({ openAtLogin: true });
  }

  createWindow();
  createTray();

  ipcMain.on(
    "show-notification",
    (_event, payload: { title: string; body: string; url?: string }) => {
      showNativeNotification(payload.title, payload.body, payload.url);
    },
  );

  // No-op until a signed, published release exists (see electron-builder.yml's
  // `publish` config) — checkForUpdatesAndNotify() requires a packaged app
  // with update metadata baked in, so skip it in unpackaged dev runs.
  if (app.isPackaged) {
    autoUpdater.checkForUpdatesAndNotify();
  }

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else {
      mainWindow?.show();
    }
  });
});

app.on("before-quit", () => {
  isQuitting = true;
});

app.on("window-all-closed", () => {
  // Intentionally no-op: the `close` handler above hides the window rather
  // than destroying it, so this only fires via the tray/menu Quit path,
  // where `before-quit` has already set `isQuitting`.
});
