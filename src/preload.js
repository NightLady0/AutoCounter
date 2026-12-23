const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("counterApp", Object.freeze({
  copyText: (text) => ipcRenderer.invoke("counter:copy", text),
  exportHistory: (csv) => ipcRenderer.invoke("history:export", csv),
  exportStatistics: (csv) => ipcRenderer.invoke("stats:export", csv),
  getAppVersion: () => ipcRenderer.invoke("app:get-version"),
  getUpdateStatus: () => ipcRenderer.invoke("app:get-update-status"),
  checkForUpdates: () => ipcRenderer.invoke("app:check-for-updates"),
  installUpdate: () => ipcRenderer.invoke("app:install-update"),
  setAlwaysOnTop: (value) => ipcRenderer.invoke("window:set-always-on-top", value),
  setWindowTitle: (title) => ipcRenderer.invoke("window:set-title", title),
  updateShortcuts: (shortcuts) => ipcRenderer.invoke("app:update-shortcuts", shortcuts),
  openWorkspace: (workspaceId) => ipcRenderer.invoke("app:open-workspace", workspaceId),
  closeWorkspace: (workspaceId) => ipcRenderer.invoke("app:close-workspace", workspaceId),
  listAccounts: () => ipcRenderer.invoke("accounts:list"),
  connectDiscordAccount: (clientId) => ipcRenderer.invoke("accounts:connect", clientId),
  openAccount: (accountId) => ipcRenderer.invoke("accounts:open", accountId),
  disconnectAccount: (accountId) => ipcRenderer.invoke("accounts:disconnect", accountId),
  getBotProfiles: () => ipcRenderer.invoke("bot:profiles:get"),
  createBotProfile: (name) => ipcRenderer.invoke("bot:profile:create", name),
  saveBotProfile: (payload) => ipcRenderer.invoke("bot:profile:save", payload),
  deleteBotProfile: (profileId) => ipcRenderer.invoke("bot:profile:delete", profileId),
  forgetBotToken: (profileId) => ipcRenderer.invoke("bot:profile:forget-token", profileId),
  startBot: (profileId) => ipcRenderer.invoke("bot:start", profileId),
  startBots: (profileIds) => ipcRenderer.invoke("bot:start-many", profileIds),
  stopBot: (profileId) => ipcRenderer.invoke("bot:stop", profileId),
  stopBots: (profileIds) => ipcRenderer.invoke("bot:stop-many", profileIds),
  showNotification: (title, body) => ipcRenderer.invoke("app:show-notification", title, body),
  reportRendererError: (message) => ipcRenderer.invoke("app:report-renderer-error", message),
  onMenuAction: (callback) => {
    if (typeof callback !== "function") {
      throw new TypeError("Le rappel de menu doit être une fonction.");
    }
    const listener = (_event, action) => callback(action);
    ipcRenderer.on("app:menu-action", listener);
    return () => ipcRenderer.removeListener("app:menu-action", listener);
  },
  onUpdateStatus: (callback) => {
    if (typeof callback !== "function") {
      throw new TypeError("Le rappel de mise à jour doit être une fonction.");
    }
    const listener = (_event, status) => callback(status);
    ipcRenderer.on("app:update-status", listener);
    return () => ipcRenderer.removeListener("app:update-status", listener);
  },
  onBotStatus: (callback) => {
    if (typeof callback !== "function") {
      throw new TypeError("Le rappel d’état du bot doit être une fonction.");
    }
    const listener = (_event, status) => callback(status);
    ipcRenderer.on("bot:status", listener);
    return () => ipcRenderer.removeListener("bot:status", listener);
  },
  onBotLog: (callback) => {
    if (typeof callback !== "function") {
      throw new TypeError("Le rappel de journal du bot doit être une fonction.");
    }
    const listener = (_event, entry) => callback(entry);
    ipcRenderer.on("bot:log", listener);
    return () => ipcRenderer.removeListener("bot:log", listener);
  }
}));
