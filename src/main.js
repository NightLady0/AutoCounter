const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const http = require("node:http");
const {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  ipcMain,
  Menu,
  Notification,
  safeStorage,
  shell
} = require("electron");
const { autoUpdater } = require("electron-updater");
const AccountLogic = require("./account-logic.js");
const BotCounterLogic = require("./discord-bot-logic.js");
const DiscordBotCounter = require("./discord-bot.js");
const ShortcutLogic = require("./shortcut-logic.js");
const WorkspaceLogic = require("./workspace-logic.js");

const workspaceWindows = new Map();
const trustedContents = new Set();
const windowContexts = new WeakMap();
const windowShortcuts = new WeakMap();
const oauthConnections = new Set();
const botCounters = new Map();
let alwaysOnTopMenuItem = null;
let activeShortcuts = ShortcutLogic.defaultShortcutPreferences();
let isQuitting = false;
let updateDownloaded = false;
let updateCheckPromise = null;
let updateStatus = {
  state: "checking",
  message: "Chargement de l’état des mises à jour…",
  currentVersion: app.getVersion(),
  percent: 0
};
const OAUTH_REDIRECT_URI = "http://127.0.0.1:32178/oauth/callback";
const OAUTH_CALLBACK_PORT = 32178;
const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

function publishUpdateStatus(state, message, extra = {}) {
  updateStatus = {
    state,
    message,
    currentVersion: app.getVersion(),
    percent: 0,
    ...extra
  };
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed() && trustedContents.has(window.webContents)) {
      window.webContents.send("app:update-status", updateStatus);
    }
  }
}

function checkForUpdates() {
  if (!app.isPackaged) {
    publishUpdateStatus("development", "La recherche de mises à jour est active dans la version installée.");
    return Promise.resolve(updateStatus);
  }
  if (updateCheckPromise) return updateCheckPromise;

  publishUpdateStatus("checking", "Recherche d’une nouvelle version…");
  updateCheckPromise = autoUpdater.checkForUpdates()
    .then(() => updateStatus)
    .catch((error) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`AutoCounter update check failed: ${message}`);
      publishUpdateStatus("error", `Vérification impossible : ${message}`);
      return updateStatus;
    })
    .finally(() => {
      updateCheckPromise = null;
    });
  return updateCheckPromise;
}

function initializeAutoUpdater() {
  if (!app.isPackaged) {
    publishUpdateStatus("development", "Les mises à jour automatiques s’activent dans l’application installée.");
    return;
  }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;
  autoUpdater.on("checking-for-update", () => {
    publishUpdateStatus("checking", "Recherche d’une nouvelle version…");
  });
  autoUpdater.on("update-available", (info) => {
    publishUpdateStatus("available", `La version ${info.version} est disponible; téléchargement automatique en cours.`, {
      version: info.version
    });
  });
  autoUpdater.on("update-not-available", () => {
    publishUpdateStatus("current", "AutoCounter est à jour.");
  });
  autoUpdater.on("download-progress", (progress) => {
    const percent = Number.isFinite(progress.percent) ? Math.max(0, Math.min(100, progress.percent)) : 0;
    publishUpdateStatus("downloading", `Téléchargement de la version ${updateStatus.version || "suivante"}…`, {
      version: updateStatus.version || "",
      percent
    });
  });
  autoUpdater.on("update-downloaded", (info) => {
    updateDownloaded = true;
    publishUpdateStatus("downloaded", `La version ${info.version} est prête à être installée.`, {
      version: info.version,
      percent: 100
    });
  });
  autoUpdater.on("error", (error) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`AutoCounter updater error: ${message}`);
    publishUpdateStatus("error", `Mise à jour indisponible : ${message}`);
  });

  const startupCheck = setTimeout(() => {
    checkForUpdates();
  }, 5000);
  startupCheck.unref();
  const periodicCheck = setInterval(() => {
    checkForUpdates();
  }, UPDATE_CHECK_INTERVAL_MS);
  periodicCheck.unref();
}

function getTrustedWindow(event) {
  if (!event || !trustedContents.has(event.sender)) {
    throw new Error("Action refusée : fenêtre de l’application non reconnue.");
  }
  const window = BrowserWindow.fromWebContents(event.sender);
  if (!window || window.isDestroyed()) {
    throw new Error("La fenêtre de l’application n’est plus disponible.");
  }
  return window;
}

function getActiveWindow() {
  const focusedWindow = BrowserWindow.getFocusedWindow();
  if (focusedWindow && !focusedWindow.isDestroyed()) return focusedWindow;
  return [...workspaceWindows.values()].find((window) => !window.isDestroyed()) || null;
}

function getWindowKey(accountId, workspaceId) {
  return `${accountId}:${workspaceId}`;
}

function getWindowContext(event) {
  getTrustedWindow(event);
  const context = windowContexts.get(event.sender);
  if (!context) throw new Error("Le contexte de cette fenêtre n’est pas disponible.");
  return context;
}

function accountsFilePath() {
  return path.join(app.getPath("userData"), "discord-accounts.json");
}

function botConfigFilePath(accountId) {
  const normalizedId = AccountLogic.normalizeAccountId(accountId);
  if (!normalizedId) throw new TypeError("L’identifiant du compte est invalide.");
  return path.join(app.getPath("userData"), `discord-bot-${normalizedId}.bin`);
}

function requireSecureStorage() {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error("Le chiffrement système n’est pas disponible. Le jeton du bot ne sera pas enregistré.");
  }
}

async function readBotSecretData(accountId) {
  requireSecureStorage();
  let contents;
  try {
    contents = await fs.readFile(botConfigFilePath(accountId));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw new Error(`Impossible de lire la configuration du bot : ${error.message}`);
  }

  let payload;
  try {
    payload = JSON.parse(safeStorage.decryptString(contents));
  } catch (error) {
    throw new Error(`La configuration chiffrée du bot est illisible : ${error.message}`);
  }
  if (!payload || payload.version !== 1 || typeof payload.token !== "string") {
    throw new Error("La configuration chiffrée du bot a un format non reconnu.");
  }
  return {
    token: payload.token ? BotCounterLogic.validateToken(payload.token) : "",
    config: BotCounterLogic.validateConfig(payload.config)
  };
}

async function writeBotSecretData(accountId, token, config) {
  requireSecureStorage();
  const destination = botConfigFilePath(accountId);
  const temporary = `${destination}.${process.pid}.tmp`;
  const encrypted = safeStorage.encryptString(JSON.stringify({ version: 1, token, config }));
  try {
    await fs.writeFile(temporary, encrypted, { mode: 0o600 });
    await fs.rename(temporary, destination);
  } catch (error) {
    try {
      await fs.rm(temporary, { force: true });
    } catch (cleanupError) {
      throw new Error(
        `Impossible d’enregistrer la configuration du bot : ${error.message}. Le fichier temporaire n’a pas pu être nettoyé : ${cleanupError.message}`
      );
    }
    throw new Error(`Impossible d’enregistrer la configuration du bot : ${error.message}`);
  }
}

function botCounterFor(accountId) {
  let counter = botCounters.get(accountId);
  if (counter) return counter;

  counter = new DiscordBotCounter();
  counter.on("status", (status) => {
    for (const window of BrowserWindow.getAllWindows()) {
      if (!window.isDestroyed()
        && trustedContents.has(window.webContents)
        && windowContexts.get(window.webContents)?.accountId === accountId) {
        window.webContents.send("bot:status", status);
      }
    }
  });
  counter.on("log", (entry) => {
    for (const window of BrowserWindow.getAllWindows()) {
      if (!window.isDestroyed()
        && trustedContents.has(window.webContents)
        && windowContexts.get(window.webContents)?.accountId === accountId) {
        window.webContents.send("bot:log", entry);
      }
    }
    if (entry.writeToFile) {
      const logPath = path.join(app.getPath("logs"), `AutoCounter-bot-${accountId}.log`);
      void fs.mkdir(path.dirname(logPath), { recursive: true })
        .then(() => fs.appendFile(logPath, `[${entry.at}] [${entry.level}] ${entry.message}\n`, "utf8"))
        .catch((error) => console.error(`AutoCounter bot log write failed: ${error.message}`));
    }
  });
  botCounters.set(accountId, counter);
  return counter;
}

async function readLinkedAccounts() {
  try {
    const contents = await fs.readFile(accountsFilePath(), "utf8");
    return AccountLogic.validateAccountList(JSON.parse(contents));
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw new Error(`Impossible de lire les comptes Discord locaux : ${error.message}`);
  }
}

async function writeLinkedAccounts(accounts) {
  const validatedAccounts = AccountLogic.validateAccountList(accounts);
  const destination = accountsFilePath();
  const temporary = `${destination}.${process.pid}.tmp`;
  try {
    await fs.writeFile(temporary, JSON.stringify(validatedAccounts, null, 2), {
      encoding: "utf8",
      mode: 0o600
    });
    await fs.rename(temporary, destination);
  } catch (error) {
    try {
      await fs.rm(temporary, { force: true });
    } catch (cleanupError) {
      throw new Error(
        `Impossible d’enregistrer les comptes Discord : ${error.message}. Le fichier temporaire n’a pas pu être nettoyé : ${cleanupError.message}`
      );
    }
    throw new Error(`Impossible d’enregistrer les comptes Discord : ${error.message}`);
  }
  return validatedAccounts;
}

async function exchangeDiscordCode(clientId, code, verifier, signal) {
  const response = await fetch("https://discord.com/api/v10/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      grant_type: "authorization_code",
      code,
      redirect_uri: OAUTH_REDIRECT_URI,
      code_verifier: verifier
    }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)])
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload || typeof payload.access_token !== "string") {
    throw new Error("Discord n’a pas pu terminer l’autorisation OAuth2.");
  }
  return payload.access_token;
}

async function fetchDiscordProfile(accessToken, signal) {
  const response = await fetch("https://discord.com/api/v10/users/@me", {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)])
  });
  const profile = await response.json().catch(() => null);
  if (!response.ok || !profile || typeof profile.id !== "string") {
    throw new Error("Discord n’a pas renvoyé un profil utilisateur valide.");
  }
  return AccountLogic.validateAccount({
    id: profile.id,
    username: profile.username,
    displayName: profile.global_name || profile.username,
    avatar: profile.avatar,
    linkedAt: new Date().toISOString()
  });
}

function connectDiscordAccount(clientIdValue) {
  const clientId = AccountLogic.validateClientId(clientIdValue);
  const state = crypto.randomBytes(32).toString("base64url");
  const verifier = crypto.randomBytes(48).toString("base64url");
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");

  return new Promise((resolve, reject) => {
    const server = http.createServer();
    const controller = new AbortController();
    let settled = false;
    let timeout;
    let cancel;

    const finish = (error, account) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (cancel) oauthConnections.delete(cancel);
      if (error || account === null) controller.abort();
      if (server.listening) server.close();
      if (account === null) server.closeAllConnections();
      if (error) reject(error);
      else resolve(account);
    };
    cancel = () => finish(null, null);
    oauthConnections.add(cancel);

    server.on("error", (error) => {
      finish(new Error(
        error.code === "EADDRINUSE"
          ? `Le port OAuth ${OAUTH_CALLBACK_PORT} est déjà utilisé. Fermez l’application qui l’utilise et réessayez.`
          : `Impossible de démarrer le retour OAuth local : ${error.message}`
      ));
    });

    let callbackReceived = false;
    server.on("request", async (request, response) => {
      let requestUrl;
      try {
        requestUrl = new URL(request.url, OAUTH_REDIRECT_URI);
      } catch {
        response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("Adresse de retour invalide.");
        return;
      }
      if (request.method !== "GET" || requestUrl.pathname !== "/oauth/callback") {
        response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("Adresse de retour invalide.");
        return;
      }

      const returnedState = requestUrl.searchParams.get("state") || "";
      const expectedState = Buffer.from(state);
      const receivedState = Buffer.from(returnedState);
      const validState = expectedState.length === receivedState.length
        && crypto.timingSafeEqual(expectedState, receivedState);
      if (!validState || requestUrl.searchParams.get("iss") !== "https://discord.com") {
        response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("La réponse OAuth n’a pas pu être vérifiée. Retournez dans AutoCounter.");
        finish(new Error("La vérification de sécurité OAuth a échoué."));
        return;
      }

      if (callbackReceived) {
        response.writeHead(409, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("Cette réponse OAuth est déjà en cours de traitement.");
        return;
      }
      callbackReceived = true;

      const authorizationError = requestUrl.searchParams.get("error");
      if (authorizationError) {
        response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("Autorisation annulée. Vous pouvez fermer cette fenêtre.");
        finish(new Error("L’autorisation Discord a été refusée ou annulée."));
        return;
      }

      const code = requestUrl.searchParams.get("code");
      if (!code || code.length > 4096) {
        response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("Code OAuth absent ou invalide. Retournez dans AutoCounter.");
        finish(new Error("Discord n’a pas renvoyé de code d’autorisation valide."));
        return;
      }

      try {
        const accessToken = await exchangeDiscordCode(clientId, code, verifier, controller.signal);
        const profile = await fetchDiscordProfile(accessToken, controller.signal);
        const accounts = await readLinkedAccounts();
        const existing = accounts.find((account) => account.id === profile.id);
        const savedProfile = { ...profile, linkedAt: existing?.linkedAt || profile.linkedAt };
        const nextAccounts = existing
          ? accounts.map((account) => account.id === profile.id ? savedProfile : account)
          : [...accounts, savedProfile];
        const validatedAccounts = await writeLinkedAccounts(nextAccounts);
        response.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
          "Cache-Control": "no-store"
        });
        response.end("<!doctype html><meta charset=utf-8><title>AutoCounter</title><p>Compte associé. Vous pouvez revenir dans AutoCounter.</p>");
        finish(null, validatedAccounts);
      } catch (error) {
        if (!response.destroyed && !response.headersSent) {
          response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
          response.end("Échec de l’association. Retournez dans AutoCounter pour consulter le détail.");
        }
        finish(error);
      }
    });

    server.listen(OAUTH_CALLBACK_PORT, "127.0.0.1", async () => {
      timeout = setTimeout(() => {
        finish(new Error("Le délai de connexion OAuth a expiré."));
      }, 180000);

      try {
        await shell.openExternal(
          AccountLogic.buildAuthorizationUrl(clientId, OAUTH_REDIRECT_URI, state, challenge)
        );
      } catch (error) {
        finish(new Error(`Impossible d’ouvrir la page d’autorisation Discord : ${error.message}`));
      }
    });
  });
}

function sendMenuAction(action) {
  const window = getActiveWindow();
  if (window) window.webContents.send("app:menu-action", action);
}

function acceleratorFor(action) {
  return ShortcutLogic.toElectronAccelerator(activeShortcuts[action]);
}

function refreshAlwaysOnTopMenu(window = getActiveWindow()) {
  if (alwaysOnTopMenuItem) {
    alwaysOnTopMenuItem.checked = Boolean(window && !window.isDestroyed() && window.isAlwaysOnTop());
  }
}

function setAlwaysOnTop(window, value) {
  if (typeof value !== "boolean") {
    throw new TypeError("La préférence de fenêtre doit être booléenne.");
  }
  if (!window || window.isDestroyed()) {
    throw new Error("La fenêtre de l’application n’est pas disponible.");
  }
  window.setAlwaysOnTop(value);
  refreshAlwaysOnTopMenu(window);
  return value;
}

function installApplicationMenu(shortcuts = activeShortcuts) {
  activeShortcuts = ShortcutLogic.validateShortcutPreferences(shortcuts);
  const template = [
    {
      label: "Fichier",
      submenu: [
        {
          label: "Nouvelle session",
          accelerator: acceleratorFor("new-session"),
          click: () => sendMenuAction("new-session")
        },
        {
          label: "Nouvelle instance",
          accelerator: acceleratorFor("create-workspace"),
          click: () => sendMenuAction("create-workspace")
        },
        {
          label: "Exporter l’historique…",
          accelerator: acceleratorFor("export-history"),
          click: () => sendMenuAction("export-history")
        },
        { type: "separator" },
        { role: "quit", label: "Quitter AutoCounter" }
      ]
    },
    {
      label: "Compteur",
      submenu: [
        {
          label: "Copier le prochain nombre",
          accelerator: acceleratorFor("copy-next"),
          click: () => sendMenuAction("copy-next")
        },
        {
          label: "Confirmer le compte copié",
          accelerator: acceleratorFor("confirm-count"),
          click: () => sendMenuAction("confirm-count")
        },
        {
          label: "Mettre en pause / reprendre",
          accelerator: acceleratorFor("toggle-pause"),
          click: () => sendMenuAction("toggle-pause")
        }
      ]
    },
    {
      label: "Navigation",
      submenu: [
        { label: "Vue d’ensemble", accelerator: acceleratorFor("dashboard"), click: () => sendMenuAction("dashboard") },
        { label: "Session et règles", accelerator: acceleratorFor("session"), click: () => sendMenuAction("session") },
        { label: "Historique", accelerator: acceleratorFor("history"), click: () => sendMenuAction("history") },
        { label: "Profils", accelerator: acceleratorFor("profiles"), click: () => sendMenuAction("profiles") },
        { label: "Espaces de comptage", accelerator: acceleratorFor("workspaces"), click: () => sendMenuAction("workspaces") },
        { label: "Statistiques", accelerator: acceleratorFor("stats"), click: () => sendMenuAction("stats") },
        { label: "Comptes Discord", click: () => sendMenuAction("accounts") },
        { label: "Bot de comptage", click: () => sendMenuAction("bot") },
        { label: "Préférences", accelerator: acceleratorFor("settings"), click: () => sendMenuAction("settings") }
      ]
    },
    {
      label: "Fenêtre",
      submenu: [
        {
          label: "Toujours au premier plan",
          type: "checkbox",
          checked: false,
          click: (item) => {
            const window = getActiveWindow();
            if (window) {
              setAlwaysOnTop(window, item.checked);
              sendMenuAction(item.checked ? "pin-enabled" : "pin-disabled");
            }
          }
        },
        { type: "separator" },
        { role: "minimize", label: "Réduire" },
        { role: "close", label: "Fermer la fenêtre" }
      ]
    },
    {
      label: "Aide",
      submenu: [
        { label: "Raccourcis clavier", click: () => sendMenuAction("show-shortcuts") },
        { type: "separator" },
        { label: "À propos d’AutoCounter", click: () => sendMenuAction("show-about") }
      ]
    }
  ];

  const applicationMenu = Menu.buildFromTemplate(template);
  alwaysOnTopMenuItem = applicationMenu.items
    .find((item) => item.label === "Fenêtre")
    ?.submenu.items.find((item) => item.label === "Toujours au premier plan") || null;
  Menu.setApplicationMenu(applicationMenu);
  refreshAlwaysOnTopMenu();
}

ipcMain.handle("counter:copy", (event, text) => {
  getTrustedWindow(event);
  if (typeof text !== "string" || text.length > 5000) {
    throw new TypeError("Le texte à copier est invalide.");
  }
  clipboard.writeText(text);
});

ipcMain.handle("history:export", async (event, csv) => {
  const window = getTrustedWindow(event);
  if (typeof csv !== "string" || Buffer.byteLength(csv, "utf8") > 5_000_000) {
    throw new TypeError("Le fichier d’historique est invalide ou trop volumineux.");
  }

  const result = await dialog.showSaveDialog(window, {
    title: "Exporter l’historique AutoCounter",
    defaultPath: path.join(app.getPath("documents"), "AutoCounter-historique.csv"),
    filters: [{ name: "Fichier CSV", extensions: ["csv"] }]
  });
  if (result.canceled || !result.filePath) return { canceled: true };

  await fs.writeFile(result.filePath, csv, { encoding: "utf8" });
  return { canceled: false, filePath: result.filePath };
});

ipcMain.handle("stats:export", async (event, csv) => {
  const window = getTrustedWindow(event);
  if (typeof csv !== "string" || Buffer.byteLength(csv, "utf8") > 5_000_000) {
    throw new TypeError("Le fichier de statistiques est invalide ou trop volumineux.");
  }

  const result = await dialog.showSaveDialog(window, {
    title: "Exporter les statistiques AutoCounter",
    defaultPath: path.join(app.getPath("documents"), "AutoCounter-statistiques.csv"),
    filters: [{ name: "Fichier CSV", extensions: ["csv"] }]
  });
  if (result.canceled || !result.filePath) return { canceled: true };

  await fs.writeFile(result.filePath, csv, { encoding: "utf8" });
  return { canceled: false, filePath: result.filePath };
});

ipcMain.handle("window:set-always-on-top", (event, value) => {
  const window = getTrustedWindow(event);
  return setAlwaysOnTop(window, value);
});

ipcMain.handle("app:get-version", (event) => {
  getTrustedWindow(event);
  return app.getVersion();
});

ipcMain.handle("app:get-update-status", (event) => {
  getTrustedWindow(event);
  return updateStatus;
});

ipcMain.handle("app:check-for-updates", (event) => {
  getTrustedWindow(event);
  return checkForUpdates();
});

ipcMain.handle("app:install-update", (event) => {
  getTrustedWindow(event);
  if (!updateDownloaded) {
    throw new Error("Aucune mise à jour téléchargée n’est prête à installer.");
  }
  setImmediate(() => autoUpdater.quitAndInstall(false, true));
  return true;
});

ipcMain.handle("window:set-title", (event, title) => {
  const window = getTrustedWindow(event);
  if (typeof title !== "string" || !title.trim() || title.length > 100) {
    throw new TypeError("Le titre de la fenêtre est invalide.");
  }
  window.setTitle(title.trim());
});

ipcMain.handle("app:update-shortcuts", (event, shortcuts) => {
  const window = getTrustedWindow(event);
  const validatedShortcuts = ShortcutLogic.validateShortcutPreferences(shortcuts);
  windowShortcuts.set(event.sender, validatedShortcuts);
  if (window.isFocused()) installApplicationMenu(validatedShortcuts);
  return validatedShortcuts;
});

ipcMain.handle("app:open-workspace", (event, workspaceId) => {
  const context = getWindowContext(event);
  const normalizedId = WorkspaceLogic.normalizeWorkspaceId(workspaceId);
  if (!normalizedId) {
    throw new TypeError("L’identifiant de l’espace est invalide.");
  }
  const windowKey = getWindowKey(context.accountId, normalizedId);
  const existingWindow = workspaceWindows.get(windowKey);
  if (existingWindow && !existingWindow.isDestroyed()) {
    existingWindow.show();
    existingWindow.focus();
    return { opened: false };
  }
  createWindow(normalizedId, context.accountId);
  return { opened: true };
});

ipcMain.handle("app:close-workspace", (event, workspaceId) => {
  const context = getWindowContext(event);
  const requestingWindow = BrowserWindow.fromWebContents(event.sender);
  const normalizedId = WorkspaceLogic.normalizeWorkspaceId(workspaceId);
  if (!normalizedId || normalizedId === WorkspaceLogic.DEFAULT_WORKSPACE_ID) {
    throw new TypeError("Cet espace ne peut pas être fermé.");
  }
  const targetWindow = workspaceWindows.get(getWindowKey(context.accountId, normalizedId));
  if (targetWindow && targetWindow !== requestingWindow && !targetWindow.isDestroyed()) {
    targetWindow.close();
    return true;
  }
  return false;
});

ipcMain.handle("accounts:list", async (event) => {
  getTrustedWindow(event);
  return readLinkedAccounts();
});

ipcMain.handle("accounts:connect", async (event, clientId) => {
  getTrustedWindow(event);
  const result = await connectDiscordAccount(clientId);
  if (result === null) return { cancelled: true };
  return readLinkedAccounts();
});

ipcMain.handle("accounts:open", async (event, accountId) => {
  getTrustedWindow(event);
  const normalizedId = AccountLogic.normalizeAccountId(accountId);
  if (!normalizedId) throw new TypeError("L’identifiant du compte est invalide.");
  if (normalizedId !== AccountLogic.LOCAL_ACCOUNT_ID) {
    const accounts = await readLinkedAccounts();
    if (!accounts.some((account) => account.id === normalizedId)) {
      throw new Error("Ce compte Discord n’est plus associé à AutoCounter.");
    }
  }
  createWindow(WorkspaceLogic.DEFAULT_WORKSPACE_ID, normalizedId);
  return { opened: true };
});

ipcMain.handle("accounts:disconnect", async (event, accountId) => {
  const context = getWindowContext(event);
  const normalizedId = AccountLogic.normalizeAccountId(accountId);
  if (!normalizedId || normalizedId === AccountLogic.LOCAL_ACCOUNT_ID) {
    throw new TypeError("L’identifiant du compte Discord est invalide.");
  }
  if (context.accountId === normalizedId) {
    throw new Error("Ouvrez d’abord le compte local pour dissocier ce compte.");
  }
  const accounts = await readLinkedAccounts();
  if (!accounts.some((account) => account.id === normalizedId)) {
    throw new Error("Ce compte Discord n’est plus associé à AutoCounter.");
  }
  const updatedAccounts = await writeLinkedAccounts(
    accounts.filter((account) => account.id !== normalizedId)
  );
  for (const [windowKey, window] of workspaceWindows) {
    if (windowContexts.get(window.webContents)?.accountId === normalizedId && !window.isDestroyed()) {
      window.close();
      workspaceWindows.delete(windowKey);
    }
  }
  return updatedAccounts;
});

ipcMain.handle("bot:config:get", async (event) => {
  const context = getWindowContext(event);
  const saved = await readBotSecretData(context.accountId);
  return {
    config: saved?.config || { ...BotCounterLogic.DEFAULT_CONFIG },
    hasToken: Boolean(saved?.token)
  };
});

ipcMain.handle("bot:config:save", async (event, payload) => {
  const context = getWindowContext(event);
  if (botCounters.get(context.accountId)?.client) {
    throw new Error("Arrêtez le bot avant de modifier sa configuration.");
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new TypeError("La configuration du bot est invalide.");
  }
  const config = BotCounterLogic.validateConfig(payload.config);
  const saved = await readBotSecretData(context.accountId);
  const inputToken = typeof payload.token === "string" ? payload.token.trim() : "";
  const token = inputToken ? BotCounterLogic.validateToken(inputToken) : saved?.token || "";
  await writeBotSecretData(context.accountId, token, config);
  return { config, hasToken: Boolean(token) };
});

ipcMain.handle("bot:config:forget-token", async (event) => {
  const context = getWindowContext(event);
  if (botCounters.get(context.accountId)?.client) {
    throw new Error("Arrêtez le bot avant d’effacer son jeton.");
  }
  const saved = await readBotSecretData(context.accountId);
  const config = saved?.config || { ...BotCounterLogic.DEFAULT_CONFIG };
  await writeBotSecretData(context.accountId, "", config);
  return { config, hasToken: false };
});

ipcMain.handle("bot:start", async (event) => {
  const context = getWindowContext(event);
  const saved = await readBotSecretData(context.accountId);
  if (!saved?.token) {
    throw new Error("Enregistrez le jeton du bot avant de démarrer.");
  }
  return botCounterFor(context.accountId).start(saved.token, saved.config);
});

ipcMain.handle("bot:stop", async (event) => {
  const context = getWindowContext(event);
  return botCounterFor(context.accountId).stop();
});

ipcMain.handle("bot:status", (event) => {
  const context = getWindowContext(event);
  return botCounterFor(context.accountId).getStatus();
});

ipcMain.handle("app:show-notification", (event, title, body) => {
  getTrustedWindow(event);
  if (typeof title !== "string" || typeof body !== "string") {
    throw new TypeError("Le contenu de la notification est invalide.");
  }
  if (!Notification.isSupported()) {
    throw new Error("Les notifications ne sont pas prises en charge sur cet appareil.");
  }
  new Notification({ title: title.slice(0, 80), body: body.slice(0, 200), silent: true }).show();
});

ipcMain.handle("app:report-renderer-error", (event, message) => {
  const window = getTrustedWindow(event);
  if (typeof message !== "string") {
    throw new TypeError("Le détail de l’erreur est invalide.");
  }
  dialog.showErrorBox("Erreur dans AutoCounter", message.slice(0, 8000));
  return !window.isDestroyed();
});

function reportFatalError(error) {
  const message = error instanceof Error ? error.stack || error.message : String(error);
  console.error(message);
  if (isQuitting) return;
  if (app.isReady()) {
    dialog.showErrorBox("AutoCounter n’a pas pu démarrer", message.slice(0, 8000));
    app.quit();
  }
}

process.on("uncaughtException", reportFatalError);
process.on("unhandledRejection", reportFatalError);

app.on("before-quit", () => {
  isQuitting = true;
  for (const cancel of [...oauthConnections]) cancel();
  for (const counter of botCounters.values()) {
    void counter.stop("AutoCounter fermé.").catch((error) => {
      console.error(`AutoCounter bot shutdown failed: ${error.message}`);
    });
  }
});

function createWindow(workspaceId = "default", accountId = AccountLogic.LOCAL_ACCOUNT_ID) {
  const normalizedId = WorkspaceLogic.normalizeWorkspaceId(workspaceId);
  const normalizedAccountId = AccountLogic.normalizeAccountId(accountId);
  if (!normalizedId || !normalizedAccountId) throw new TypeError("L’identifiant de l’espace ou du compte est invalide.");
  workspaceId = normalizedId;
  accountId = normalizedAccountId;
  const windowKey = getWindowKey(accountId, workspaceId);
  const existingWindow = workspaceWindows.get(windowKey);
  if (existingWindow && !existingWindow.isDestroyed()) {
    existingWindow.show();
    existingWindow.focus();
    return existingWindow;
  }

  const window = new BrowserWindow({
    width: 1360,
    height: 920,
    minWidth: 1020,
    minHeight: 700,
    backgroundColor: "#11141d",
    title: "AutoCounter",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  workspaceWindows.set(windowKey, window);
  trustedContents.add(window.webContents);
  windowContexts.set(window.webContents, { accountId, workspaceId });
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.on("focus", () => {
    const shortcuts = windowShortcuts.get(window.webContents);
    if (shortcuts) installApplicationMenu(shortcuts);
    else installApplicationMenu(ShortcutLogic.defaultShortcutPreferences());
    refreshAlwaysOnTopMenu(window);
  });
  window.on("closed", () => {
    workspaceWindows.delete(windowKey);
    trustedContents.delete(window.webContents);
    refreshAlwaysOnTopMenu();
  });
  window.loadFile(path.join(__dirname, "index.html"), {
    query: { workspace: workspaceId, account: accountId }
  }).catch(reportFatalError);
  return window;
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.whenReady().then(() => {
    app.setAppUserModelId("com.autocounter.local");
    installApplicationMenu();
    createWindow();
    initializeAutoUpdater();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  }).catch(reportFatalError);

  app.on("second-instance", () => {
    const window = workspaceWindows.get(WorkspaceLogic.DEFAULT_WORKSPACE_ID) || getActiveWindow();
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.show();
    window.focus();
  });
}

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
