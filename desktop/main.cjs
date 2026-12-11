const {
  app,
  BrowserWindow,
  protocol,
  net,
  shell,
  session,
  Menu,
  ipcMain,
  dialog,
  nativeTheme,
} = require("electron");
const path = require("node:path");
const fs = require("node:fs/promises");
const { pathToFileURL } = require("node:url");
const { resolveAsset } = require("./paths.cjs");
protocol.registerSchemesAsPrivileged([
  {
    scheme: "zipizy",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);
const smoke = process.argv.includes("--smoke-test");
let mainWindow;
async function openExternal(address) {
  try {
    const url = new URL(address);
    if (url.protocol === "https:" || url.protocol === "mailto:")
      await shell.openExternal(url.href);
  } catch {}
}
app.whenReady().then(async () => {
  const root = app.isPackaged
    ? path.join(process.resourcesPath, "site")
    : path.join(__dirname, "../dist");
  protocol.handle("zipizy", async (request) => {
    try {
      let filename = resolveAsset(root, request.url);
      const stat = await fs.stat(filename);
      if (stat.isDirectory()) filename = path.join(filename, "index.html");
      return await net.fetch(pathToFileURL(filename).href);
    } catch {
      return new Response("Page not found", { status: 404 });
    }
  });
  // Only the app's own pages may use the camera (QR and document scanners)
  // and write to the clipboard. Everything else is refused.
  const allowed = new Set(["media", "clipboard-sanitized-write"]);
  const isAppUrl = (url) => typeof url === "string" && url.startsWith("zipizy://app/");
  session.defaultSession.setPermissionRequestHandler(
    (contents, permission, callback, details) => {
      const video = !details?.mediaTypes || details.mediaTypes.every((t) => t === "video");
      callback(
        allowed.has(permission) &&
          isAppUrl(details?.requestingUrl || contents.getURL()) &&
          (permission !== "media" || video),
      );
    },
  );
  session.defaultSession.setPermissionCheckHandler(
    (_contents, permission, origin) =>
      allowed.has(permission) && String(origin).startsWith("zipizy://app"),
  );
  ipcMain.handle("zipizy:save-file", async (event, input) => {
    if (!isAppUrl(event.senderFrame?.url)) return { saved: false, error: "Not allowed" };
    const name = path.basename(String(input?.name || "file")).replace(/[<>:"|?*\x00-\x1f]/g, "_") || "file";
    if (!(input?.bytes instanceof Uint8Array)) return { saved: false, error: "No data" };
    const result = await dialog.showSaveDialog(mainWindow, {
      defaultPath: path.join(app.getPath("downloads"), name),
    });
    if (result.canceled || !result.filePath) return { saved: false };
    try {
      await fs.writeFile(result.filePath, input.bytes);
      const valid = (n) => typeof n === "number" && Number.isFinite(n) && n > 0;
      if (valid(input.modified)) {
        const modified = new Date(input.modified);
        const accessed = valid(input.accessed) ? new Date(input.accessed) : modified;
        await fs.utimes(result.filePath, accessed, modified);
      }
      return { saved: true, path: result.filePath };
    } catch (error) {
      return { saved: false, error: String(error?.message || error) };
    }
  });
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 820,
    minWidth: 380,
    minHeight: 500,
    show: !smoke,
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#0a0a0a" : "#ffffff",
    title: "Zipizy",
    icon: path.join(__dirname, "icon.png"),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      preload: path.join(__dirname, "preload.cjs"),
    },
  });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void openExternal(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith("zipizy://app/")) {
      event.preventDefault();
      void openExternal(url);
    }
  });
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: "Zipizy",
        submenu: [
          {
            label: "All tools",
            click: () => mainWindow.loadURL("zipizy://app/tools/"),
          },
          { type: "separator" },
          { role: "quit" },
        ],
      },
      { role: "editMenu" },
      { role: "viewMenu" },
      {
        label: "Help",
        submenu: [
          {
            label: "Report a problem",
            click: () =>
              openExternal(
                "https://github.com/denethraveesha-spec/Zipizy/issues",
              ),
          },
          {
            label: "Releases",
            click: () =>
              openExternal(
                "https://github.com/denethraveesha-spec/Zipizy/releases",
              ),
          },
        ],
      },
    ]),
  );
  if (smoke) {
    const timer = setTimeout(() => {
      console.error("Desktop load timed out");
      app.exit(1);
    }, 20000);
    mainWindow.webContents.once("did-finish-load", async () => {
      clearTimeout(timer);
      // Check the bridge to the app and that a tool page with a heavy engine loads too.
      const contents = mainWindow.webContents;
      const errors = [];
      contents.on("console-message", (details) => {
        if (details.level === "error") errors.push(details.message);
      });
      const bridge = await contents.executeJavaScript(
        "typeof window.zipizyDesktop?.saveFile === 'function'",
      );
      await contents.loadURL("zipizy://app/tools/pdf-organize/");
      const tool = await contents.executeJavaScript(
        "document.querySelector('h1')?.textContent || ''",
      );
      if (!bridge || !tool || errors.length) {
        console.error("Desktop smoke test failed", { bridge, tool, errors });
        app.exit(1);
        return;
      }
      console.log("Desktop smoke test passed: " + contents.getTitle());
      app.exit(0);
    });
    mainWindow.webContents.once(
      "did-fail-load",
      (_event, code, description) => {
        console.error(code, description);
        app.exit(1);
      },
    );
  }
  await mainWindow.loadURL("zipizy://app/tools/");
});
app.on("window-all-closed", () => app.quit());
