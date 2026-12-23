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
const BotProfileLogic = require("./discord-bot-profiles.js");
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

async function readBotProfiles(accountId) {
  requireSecureStorage();
  let contents;
  try {
    contents = await fs.readFile(botConfigFilePath(accountId));
  } catch (error) {
    if (error.code === "ENOENT") return [BotProfileLogic.createDefaultProfile()];
    throw new Error(`Impossible de lire la configuration du bot : ${error.message}`);
  }

  try {
    const payload = JSON.parse(safeStorage.decryptString(contents));
    return BotProfileLogic.decodeSavedPayload(payload);
  } catch (error) {
    throw new Error(`La configuration chiffrée des bots est illisible : ${error.message}`);
  }
}

async function writeBotProfiles(accountId, profiles) {
  requireSecureStorage();
  const destination = botConfigFilePath(accountId);
  const temporary = `${destination}.${process.pid}.tmp`;
  const validatedProfiles = BotProfileLogic.validateProfileList(profiles);
  const encrypted = safeStorage.encryptString(JSON.stringify({ version: 2, profiles: validatedProfiles }));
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

function botCounterKey(accountId, profileId) {
  return `${accountId}:${profileId}`;
}

function botCounterFor(accountId, profileId) {
  const key = botCounterKey(accountId, profileId);
  let counter = botCounters.get(key);
  if (counter) return counter;

  counter = new DiscordBotCounter();
  counter.on("status", (status) => {
    for (const window of BrowserWindow.getAllWindows()) {
      if (!window.isDestroyed()
        && trustedContents.has(window.webContents)
        && windowContexts.get(window.webContents)?.accountId === accountId) {
        window.webContents.send("bot:status", { profileId, status });
      }
    }
  });
  counter.on("log", (entry) => {
    for (const window of BrowserWindow.getAllWindows()) {
      if (!window.isDestroyed()
        && trustedContents.has(window.webContents)
        && windowContexts.get(window.webContents)?.accountId === accountId) {
        window.webContents.send("bot:log", { profileId, entry });
      }
    }
    if (entry.writeToFile) {
      const logPath = path.join(app.getPath("logs"), `AutoCounter-bot-${accountId}-${profileId}.log`);
      void fs.mkdir(path.dirname(logPath), { recursive: true })
        .then(() => fs.appendFile(logPath, `[${entry.at}] [${entry.level}] ${entry.message}\n`, "utf8"))
        .catch((error) => console.error(`AutoCounter bot log write failed: ${error.message}`));
    }
  });
  botCounters.set(key, counter);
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

function publicBotProfiles(accountId, profiles) {
  return profiles.map((profile) => {
    const counter = botCounters.get(botCounterKey(accountId, profile.id));
    return BotProfileLogic.toPublicProfile(profile, counter?.getStatus());
  });
}

async function startBotProfile(accountId, profileId) {
  const normalizedProfileId = BotProfileLogic.validateProfileId(profileId);
  const profiles = await readBotProfiles(accountId);
  const profile = profiles.find((item) => item.id === normalizedProfileId);
  if (!profile) throw new Error("Le profil de bot sélectionné n’existe plus.");
  if (!profile.token) throw new Error(`Enregistrez le jeton de « ${profile.name} » avant de démarrer.`);
  if (!profile.config) throw new Error(`Enregistrez la configuration de « ${profile.name} » avant de démarrer.`);

  const counter = botCounterFor(accountId, profile.id);
  if (counter.client) throw new Error(`« ${profile.name} » est déjà connecté.`);
  const activeCounters = [...botCounters.values()].filter((item) => item.client);
  BotProfileLogic.assertCanStartProfile(
    profile.config.channelId,
    activeCounters.map((item) => item.config?.channelId).filter(Boolean)
  );
  return counter.start(profile.token, profile.config);
}

function requestedProfileIds(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > BotProfileLogic.MAX_SAVED_PROFILES) {
    throw new TypeError("Sélectionnez entre 1 et 20 profils de bot.");
  }
  return [...new Set(value.map(BotProfileLogic.validateProfileId))];
}

ipcMain.handle("bot:profiles:get", async (event) => {
  const context = getWindowContext(event);
  const profiles = await readBotProfiles(context.accountId);
  return {
    profiles: publicBotProfiles(context.accountId, profiles),
    maxConcurrent: BotProfileLogic.MAX_CONCURRENT_BOTS
  };
});

ipcMain.handle("bot:profile:create", async (event, rawName) => {
  const context = getWindowContext(event);
  const profiles = await readBotProfiles(context.accountId);
  if (profiles.length >= BotProfileLogic.MAX_SAVED_PROFILES) {
    throw new Error(`Vous pouvez enregistrer au maximum ${BotProfileLogic.MAX_SAVED_PROFILES} profils.`);
  }
  const name = BotProfileLogic.validateProfileName(rawName);
  const profile = { id: crypto.randomUUID(), name, token: "", config: null };
  const updatedProfiles = BotProfileLogic.validateProfileList([...profiles, profile]);
  await writeBotProfiles(context.accountId, updatedProfiles);
  return BotProfileLogic.toPublicProfile(profile);
});

ipcMain.handle("bot:profile:save", async (event, payload) => {
  const context = getWindowContext(event);
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new TypeError("La configuration du bot est invalide.");
  }
  const profileId = BotProfileLogic.validateProfileId(payload.profileId);
  const profiles = await readBotProfiles(context.accountId);
  const index = profiles.findIndex((profile) => profile.id === profileId);
  if (index < 0) throw new Error("Le profil de bot sélectionné n’existe plus.");
  if (botCounters.get(botCounterKey(context.accountId, profileId))?.client) {
    throw new Error("Arrêtez ce bot avant de modifier sa configuration.");
  }
  const name = BotProfileLogic.validateProfileName(payload.name);
  const config = BotCounterLogic.validateConfig(payload.config);
  const inputToken = typeof payload.token === "string" ? payload.token.trim() : "";
  const token = inputToken ? BotCounterLogic.validateToken(inputToken) : profiles[index].token;
  const updatedProfile = { id: profileId, name, token, config };
  const updatedProfiles = [...profiles];
  updatedProfiles[index] = updatedProfile;
  const validatedProfiles = BotProfileLogic.validateProfileList(updatedProfiles);
  await writeBotProfiles(context.accountId, validatedProfiles);
  return BotProfileLogic.toPublicProfile(validatedProfiles[index]);
});

ipcMain.handle("bot:profile:delete", async (event, rawProfileId) => {
  const context = getWindowContext(event);
  const profileId = BotProfileLogic.validateProfileId(rawProfileId);
  const profiles = await readBotProfiles(context.accountId);
  if (profiles.length <= 1) throw new Error("Conservez au moins un profil de bot.");
  if (botCounters.get(botCounterKey(context.accountId, profileId))?.client) {
    throw new Error("Arrêtez ce bot avant de supprimer son profil.");
  }
  if (!profiles.some((profile) => profile.id === profileId)) {
    throw new Error("Le profil de bot sélectionné n’existe plus.");
  }
  const updatedProfiles = profiles.filter((profile) => profile.id !== profileId);
  await writeBotProfiles(context.accountId, updatedProfiles);
  return { profiles: publicBotProfiles(context.accountId, updatedProfiles) };
});

ipcMain.handle("bot:profile:forget-token", async (event, rawProfileId) => {
  const context = getWindowContext(event);
  const profileId = BotProfileLogic.validateProfileId(rawProfileId);
  if (botCounters.get(botCounterKey(context.accountId, profileId))?.client) {
    throw new Error("Arrêtez ce bot avant d’effacer son jeton.");
  }
  const profiles = await readBotProfiles(context.accountId);
  const index = profiles.findIndex((profile) => profile.id === profileId);
  if (index < 0) throw new Error("Le profil de bot sélectionné n’existe plus.");
  const updatedProfiles = [...profiles];
  updatedProfiles[index] = { ...updatedProfiles[index], token: "" };
  await writeBotProfiles(context.accountId, updatedProfiles);
  return BotProfileLogic.toPublicProfile(updatedProfiles[index]);
});

ipcMain.handle("bot:start", async (event, rawProfileId) => {
  const context = getWindowContext(event);
  return startBotProfile(context.accountId, rawProfileId);
});

ipcMain.handle("bot:start-many", async (event, rawProfileIds) => {
  const context = getWindowContext(event);
  const profileIds = requestedProfileIds(rawProfileIds);
  const results = [];
  for (const profileId of profileIds) {
    try {
      await startBotProfile(context.accountId, profileId);
      results.push({ profileId, started: true, message: "Connexion demandée." });
    } catch (error) {
      results.push({ profileId, started: false, message: error.message });
    }
  }
  return results;
});

ipcMain.handle("bot:stop", async (event, rawProfileId) => {
  const context = getWindowContext(event);
  const profileId = BotProfileLogic.validateProfileId(rawProfileId);
  return botCounterFor(context.accountId, profileId).stop();
});

ipcMain.handle("bot:stop-many", async (event, rawProfileIds) => {
  const context = getWindowContext(event);
  const profileIds = requestedProfileIds(rawProfileIds);
  const results = [];
  for (const profileId of profileIds) {
    const status = await botCounterFor(context.accountId, profileId).stop();
    results.push({ profileId, stopped: true, status });
  }
  return results;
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
