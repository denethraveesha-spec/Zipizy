// Exposes one narrow function to the pages: save a file through a native
// Save dialog and optionally set its "Date modified" on disk.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("zipizyDesktop", {
  saveFile: (input) => ipcRenderer.invoke("zipizy:save-file", input),
});
