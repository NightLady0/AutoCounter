const WorkspaceLogic = window.AutoCounterWorkspaceLogic;
const AccountLogic = window.AutoCounterAccountLogic;
const WORKSPACE_ID = WorkspaceLogic.normalizeWorkspaceId(
  new URLSearchParams(window.location.search).get("workspace")
) || WorkspaceLogic.DEFAULT_WORKSPACE_ID;
const ACCOUNT_ID = AccountLogic.normalizeAccountId(
  new URLSearchParams(window.location.search).get("account")
) || AccountLogic.LOCAL_ACCOUNT_ID;
const ACCOUNT_CLIENT_ID_KEY = "autocounter.discord-oauth-client-id.v1";
const PROFILES_KEY = AccountLogic.storageKey("autocounter.profiles.v1", ACCOUNT_ID);
const PREFERENCES_KEY = AccountLogic.storageKey("autocounter.preferences.v1", ACCOUNT_ID);
const WORKSPACES_KEY = AccountLogic.storageKey("autocounter.workspaces.v1", ACCOUNT_ID);
const DISCORD_CONFIG_KEY = AccountLogic.storageKey("autocounter.discord-config.v1", ACCOUNT_ID);
const MAX_WORKSPACES = WorkspaceLogic.MAX_WORKSPACES;
const STORAGE_KEY = AccountLogic.storageKey(WorkspaceLogic.stateStorageKey(WORKSPACE_ID), ACCOUNT_ID);
const Logic = window.AutoCounterLogic;
const ShortcutLogic = window.AutoCounterShortcutLogic;
const StatsLogic = window.AutoCounterStatsLogic;
const DiscordConfigLogic = window.AutoCounterDiscordConfigLogic;

const DEFAULT_PREFERENCES = {
  theme: "dark",
  accent: "blue",
  compact: false,
  effects: true,
  alwaysOnTop: false,
  notifications: false,
  shortcuts: ShortcutLogic.defaultShortcutPreferences()
};

const PAGE_TITLES = {
  dashboard: "Vue d’ensemble",
  session: "Session & règles",
  history: "Historique",
  stats: "Statistiques",
  profiles: "Profils",
  workspaces: "Espaces de comptage",
  accounts: "Comptes Discord",
  bot: "Bot de comptage",
  settings: "Préférences"
};

const FORMAT_LABELS = {
  none: "Normal",
  random: "Aléatoire",
  addition: "Addition",
  sqrt: "Racine carrée",
  binary: "Binaire",
  hex: "Hexadécimal",
  sixseven: "Décomposition par 67"
};

const ACCENT_COLORS = ["blue", "violet", "mint", "amber", "rose", "cyan", "indigo", "coral", "lime", "teal"];

const APPEARANCE_PRESETS = Object.freeze({
  midnight: { label: "Minuit", theme: "dark", accent: "blue" },
  amethyst: { label: "Améthyste", theme: "dark", accent: "violet" },
  forest: { label: "Forêt", theme: "dark", accent: "mint" },
  ocean: { label: "Océan", theme: "dark", accent: "cyan" },
  sunrise: { label: "Aurore", theme: "light", accent: "amber" },
  sakura: { label: "Sakura", theme: "light", accent: "rose" },
  coral: { label: "Corail", theme: "light", accent: "coral" },
  nebula: { label: "Nébuleuse", theme: "dark", accent: "indigo" }
});

const EVENT_LABELS = {
  copy: "Copie",
  confirm: "Confirmation",
  mistake: "Erreur",
  session: "Session",
  settings: "Réglage",
  activity: "Activité"
};

const elements = {
  pages: [...document.querySelectorAll(".page")],
  navItems: [...document.querySelectorAll(".nav-item[data-page]")],
  pageTitle: document.querySelector("#page-title"),
  notice: document.querySelector("#notice"),
  nextCount: document.querySelector("#counter-heading"),
  dashboardLastCount: document.querySelector("#dashboard-last-count"),
  preview: document.querySelector("#preview"),
  formatLabel: document.querySelector("#format-label"),
  counterHint: document.querySelector("#counter-hint"),
  sessionState: document.querySelector("#session-state"),
  copyButton: document.querySelector("#copy-button"),
  confirmButton: document.querySelector("#confirm-button"),
  pauseButton: document.querySelector("#pause-button"),
  errorButton: document.querySelector("#error-button"),
  newSessionButton: document.querySelector("#new-session-button"),
  resetSequenceButton: document.querySelector("#reset-sequence-button"),
  lastCount: document.querySelector("#last-count"),
  step: document.querySelector("#step"),
  resetTo: document.querySelector("#reset-to"),
  stopAt: document.querySelector("#stop-at"),
  maxCopies: document.querySelector("#max-copies"),
  mathMode: document.querySelector("#math-mode"),
  probability: document.querySelector("#probability"),
  probabilityValue: document.querySelector("#probability-value"),
  continueAfterError: document.querySelector("#continue-after-error"),
  statLast: document.querySelector("#stat-last"),
  statCopies: document.querySelector("#stat-copies"),
  statConfirmed: document.querySelector("#stat-confirmed"),
  statMistakes: document.querySelector("#stat-mistakes"),
  goalLabel: document.querySelector("#goal-label"),
  goalProgress: document.querySelector("#goal-progress"),
  goalRemaining: document.querySelector("#goal-remaining"),
  quickStep: document.querySelector("#quick-step"),
  quickLimit: document.querySelector("#quick-limit"),
  quickFormat: document.querySelector("#quick-format"),
  sessionDuration: document.querySelector("#session-duration"),
  historyList: document.querySelector("#history-list"),
  historyEmpty: document.querySelector("#history-empty"),
  historySearch: document.querySelector("#history-search"),
  historyFilter: document.querySelector("#history-filter"),
  historyCount: document.querySelector("#history-count"),
  exportHistoryButton: document.querySelector("#export-history-button"),
  exportStatsButton: document.querySelector("#export-stats-button"),
  statsPeriod: document.querySelector("#stats-period"),
  statsEventFilter: document.querySelector("#stats-event-filter"),
  statsChart: document.querySelector("#stats-chart"),
  statsEmpty: document.querySelector("#stats-empty"),
  statsActivityCaption: document.querySelector("#stats-activity-caption"),
  statsTotalCopies: document.querySelector("#stats-total-copies"),
  statsTotalConfirmed: document.querySelector("#stats-total-confirmed"),
  statsConfirmationRate: document.querySelector("#stats-confirmation-rate"),
  statsTotalMistakes: document.querySelector("#stats-total-mistakes"),
  statsSessions: document.querySelector("#stats-sessions"),
  statsBestCount: document.querySelector("#stats-best-count"),
  statsBestStreak: document.querySelector("#stats-best-streak"),
  statsTotalTime: document.querySelector("#stats-total-time"),
  statsActiveDays: document.querySelector("#stats-active-days"),
  statsDailyAverage: document.querySelector("#stats-daily-average"),
  statsCurrentStreak: document.querySelector("#stats-current-streak"),
  statsAverageSession: document.querySelector("#stats-average-session"),
  statsErrorRate: document.querySelector("#stats-error-rate"),
  statsCurrentDuration: document.querySelector("#stats-current-duration"),
  statsBusiestDay: document.querySelector("#stats-busiest-day"),
  statsBusiestHour: document.querySelector("#stats-busiest-hour"),
  statsVisibleEvents: document.querySelector("#stats-visible-events"),
  statsHourChart: document.querySelector("#stats-hour-chart"),
  statsHourPeak: document.querySelector("#stats-hour-peak"),
  statsHourCaption: document.querySelector("#stats-hour-caption"),
  clearHistoryButton: document.querySelector("#clear-history-button"),
  profileName: document.querySelector("#profile-name"),
  saveProfileButton: document.querySelector("#save-profile-button"),
  profileList: document.querySelector("#profile-list"),
  profilesEmpty: document.querySelector("#profiles-empty"),
  workspaceCurrentName: document.querySelector("#workspace-current-name"),
  activeWorkspaceLabel: document.querySelector("#active-workspace-label"),
  activeAccountLabel: document.querySelector("#active-account-label"),
  workspaceList: document.querySelector("#workspace-list"),
  workspacesEmpty: document.querySelector("#workspaces-empty"),
  createWorkspaceButton: document.querySelector("#create-workspace-button"),
  syncTargetWorkspace: document.querySelector("#sync-target-workspace"),
  syncWorkspaceButton: document.querySelector("#sync-workspace-button"),
  accountClientId: document.querySelector("#account-client-id"),
  connectAccountButton: document.querySelector("#connect-account-button"),
  accountConnectStatus: document.querySelector("#account-connect-status"),
  accountsList: document.querySelector("#accounts-list"),
  accountsEmpty: document.querySelector("#accounts-empty"),
  accountCount: document.querySelector("#account-count"),
  openLocalAccountButton: document.querySelector("#open-local-account-button"),
  dashboardShortcuts: document.querySelector("#dashboard-shortcuts"),
  shortcutSettingsList: document.querySelector("#shortcut-settings-list"),
  themeQuickToggle: document.querySelector("#theme-quick-toggle"),
  compactMode: document.querySelector("#compact-mode"),
  ambientEffects: document.querySelector("#ambient-effects"),
  alwaysOnTop: document.querySelector("#always-on-top"),
  notificationsEnabled: document.querySelector("#notifications-enabled"),
  themeChoices: [...document.querySelectorAll("[data-theme-choice]")],
  accentChoices: [...document.querySelectorAll("[data-accent-choice]")],
  appearancePresets: [...document.querySelectorAll("[data-appearance-preset]")],
  healthStatus: document.querySelector("#health-status"),
  healthStatusLabel: document.querySelector("#health-status-label"),
  healthSummary: document.querySelector("#health-summary"),
  healthChecks: document.querySelector("#health-checks"),
  healthLastRun: document.querySelector("#health-last-run"),
  healthTestButton: document.querySelector("#health-test-button"),
  appVersion: document.querySelector("#app-version"),
  globalAppVersion: document.querySelector("#global-app-version"),
  updateStatus: document.querySelector("#update-status"),
  updateStatusLabel: document.querySelector("#update-status-label"),
  updateMessage: document.querySelector("#update-message"),
  updateProgress: document.querySelector("#update-progress"),
  updateProgressBar: document.querySelector("#update-progress-bar"),
  updateProgressLabel: document.querySelector("#update-progress-label"),
  updateCheckButton: document.querySelector("#update-check-button"),
  updateInstallButton: document.querySelector("#update-install-button"),
  discordGuildId: document.querySelector("#discord-guild-id"),
  discordChannelId: document.querySelector("#discord-channel-id"),
  saveDiscordConfigButton: document.querySelector("#save-discord-config"),
  clearDiscordConfigButton: document.querySelector("#clear-discord-config"),
  botProfilesList: document.querySelector("#bot-profiles-list"),
  botProfileName: document.querySelector("#bot-profile-name"),
  botNewProfileButton: document.querySelector("#bot-new-profile-button"),
  botDeleteProfileButton: document.querySelector("#bot-delete-profile-button"),
  botStartSelectedButton: document.querySelector("#bot-start-selected-button"),
  botStopSelectedButton: document.querySelector("#bot-stop-selected-button"),
  botSelectionCount: document.querySelector("#bot-selection-count"),
  botToken: document.querySelector("#bot-token"),
  botTokenState: document.querySelector("#bot-token-state"),
  botGuildId: document.querySelector("#bot-guild-id"),
  botChannelId: document.querySelector("#bot-channel-id"),
  botCounterIds: document.querySelector("#bot-counter-ids"),
  botIgnoreUsers: document.querySelector("#bot-ignore-users"),
  botTimeout: document.querySelector("#bot-timeout"),
  botDelayTime: document.querySelector("#bot-delay-time"),
  botDelaySd: document.querySelector("#bot-delay-sd"),
  botTypingTime: document.querySelector("#bot-typing-time"),
  botTypingSd: document.querySelector("#bot-typing-sd"),
  botTypingGrace: document.querySelector("#bot-typing-grace"),
  botMinInterval: document.querySelector("#bot-min-interval"),
  botStartAt: document.querySelector("#bot-start-at"),
  botStopAt: document.querySelector("#bot-stop-at"),
  botMaxSends: document.querySelector("#bot-max-sends"),
  botRunFor: document.querySelector("#bot-run-for"),
  botMaxMistakes: document.querySelector("#bot-max-mistakes"),
  botMathMode: document.querySelector("#bot-math-mode"),
  botMathProbability: document.querySelector("#bot-math-probability"),
  botFollowMe: document.querySelector("#bot-follow-me"),
  botNoVerify: document.querySelector("#bot-no-verify"),
  botDryRun: document.querySelector("#bot-dry-run"),
  botLogLevel: document.querySelector("#bot-log-level"),
  botNoLogFile: document.querySelector("#bot-no-log-file"),
  botStatusChip: document.querySelector("#bot-status-chip"),
  botStatusLabel: document.querySelector("#bot-status-label"),
  botStatusMessage: document.querySelector("#bot-status-message"),
  botIdentity: document.querySelector("#bot-identity"),
  botLastCount: document.querySelector("#bot-last-count"),
  botSentTotal: document.querySelector("#bot-sent-total"),
  botCorrectTotal: document.querySelector("#bot-correct-total"),
  botMistakes: document.querySelector("#bot-mistakes"),
  botStartButton: document.querySelector("#bot-start-button"),
  botStopButton: document.querySelector("#bot-stop-button"),
  botSaveButton: document.querySelector("#bot-save-button"),
  botForgetButton: document.querySelector("#bot-forget-button"),
  botLogList: document.querySelector("#bot-log-list"),
  botLogCount: document.querySelector("#bot-log-count"),
  botLogEmpty: document.querySelector("#bot-log-empty")
};

let state = { ...Logic.DEFAULT_STATE, events: [] };
let preferences = defaultPreferences();
let stateStoreError = "";
let preferencesStoreError = "";
let profileStoreError = "";
let workspaceStoreError = "";
let discordConfigStoreError = "";
let discordConfig = { guildId: "", channelId: "" };
let copyInProgress = false;
let noticeTimer = null;
let activeShortcutId = "";
let activeAccountName = "Compte local";
let rendererRuntimeError = "";
let healthCheckRunning = false;
let botConfigLoaded = false;
let botProfiles = [];
let selectedBotProfileId = "";
let selectedBotProfileIds = new Set();
let botProfileStatuses = new Map();
let botProfileLogs = new Map();
let botProfileDirty = false;
let botMaxConcurrent = 5;
let botHasToken = false;
let botStatusState = { state: "disconnected", message: "Bot déconnecté" };

function defaultPreferences() {
  return {
    ...DEFAULT_PREFERENCES,
    shortcuts: ShortcutLogic.defaultShortcutPreferences()
  };
}

function loadState() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return Logic.cleanState(Logic.DEFAULT_STATE);
    return Logic.cleanState(JSON.parse(stored));
  } catch (error) {
    stateStoreError = `Impossible de lire les données locales : ${error.message}`;
    return Logic.cleanState(Logic.DEFAULT_STATE);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    stateStoreError = "";
  } catch (error) {
    stateStoreError = `Impossible d’enregistrer la session : ${error.message}`;
  }
}

function loadPreferences() {
  preferencesStoreError = "";
  try {
    const stored = localStorage.getItem(PREFERENCES_KEY);
    if (!stored) return defaultPreferences();
    const value = JSON.parse(stored);
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new TypeError("Le format des préférences est invalide.");
    }
    const loadedPreferences = {
      theme: ["system", "light", "dark"].includes(value.theme) ? value.theme : "dark",
      accent: ACCENT_COLORS.includes(value.accent) ? value.accent : "blue",
      compact: value.compact === true,
      effects: value.effects !== false,
      alwaysOnTop: value.alwaysOnTop === true,
      notifications: value.notifications === true,
      shortcuts: ShortcutLogic.defaultShortcutPreferences()
    };
    if (value.shortcuts !== undefined) {
      try {
        loadedPreferences.shortcuts = ShortcutLogic.validateShortcutPreferences(value.shortcuts);
      } catch (error) {
        preferencesStoreError = `Les raccourcis enregistrés sont invalides : ${error.message}`;
      }
    }
    return loadedPreferences;
  } catch (error) {
    preferencesStoreError = `Impossible de lire les préférences : ${error.message}`;
    return defaultPreferences();
  }
}

function savePreferences() {
  try {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
    preferencesStoreError = "";
  } catch (error) {
    preferencesStoreError = `Impossible d’enregistrer les préférences : ${error.message}`;
  }
}

function loadDiscordConfig() {
  discordConfigStoreError = "";
  try {
    const stored = localStorage.getItem(DISCORD_CONFIG_KEY);
    return stored
      ? DiscordConfigLogic.validateConfig(JSON.parse(stored))
      : { guildId: "", channelId: "" };
  } catch (error) {
    discordConfigStoreError = `Impossible de lire la configuration locale Discord : ${error.message}`;
    return { guildId: "", channelId: "" };
  }
}

function syncDiscordConfigInputs() {
  elements.discordGuildId.value = discordConfig.guildId;
  elements.discordChannelId.value = discordConfig.channelId;
}

function saveDiscordConfig() {
  let nextConfig;
  try {
    nextConfig = DiscordConfigLogic.validateConfig({
      guildId: elements.discordGuildId.value,
      channelId: elements.discordChannelId.value
    });
  } catch (error) {
    showNotice(error.message, "warning");
    return;
  }

  try {
    localStorage.setItem(DISCORD_CONFIG_KEY, JSON.stringify(nextConfig));
    discordConfig = nextConfig;
    discordConfigStoreError = "";
    syncDiscordConfigInputs();
    showNotice("Identifiants enregistrés localement. Aucune connexion Discord n’a été effectuée.", "success");
  } catch (error) {
    discordConfigStoreError = `Impossible d’enregistrer les identifiants : ${error.message}`;
    showNotice(discordConfigStoreError, "error");
  }
}

function clearDiscordConfig() {
  if (!elements.discordGuildId.value.trim() && !elements.discordChannelId.value.trim()) {
    showNotice("Aucun identifiant à effacer.", "warning");
    return;
  }
  if (!window.confirm("Effacer les identifiants de serveur et de salon enregistrés sur cet appareil ?")) return;

  try {
    localStorage.removeItem(DISCORD_CONFIG_KEY);
    discordConfig = { guildId: "", channelId: "" };
    discordConfigStoreError = "";
    syncDiscordConfigInputs();
    showNotice("Identifiants locaux effacés.", "success");
  } catch (error) {
    discordConfigStoreError = `Impossible d’effacer les identifiants : ${error.message}`;
    showNotice(discordConfigStoreError, "error");
  }
}

function collectBotConfig() {
  const numericInputs = [...document.querySelectorAll("#page-bot input[type='number']")];
  const invalidInput = numericInputs.find((input) => !input.checkValidity());
  if (invalidInput) {
    invalidInput.reportValidity();
    throw new Error("Corrigez les valeurs numériques signalées avant de continuer.");
  }
  return {
    guildId: elements.botGuildId.value.trim(),
    channelId: elements.botChannelId.value.trim(),
    botIds: elements.botCounterIds.value.split(",").map((id) => id.trim()).filter(Boolean),
    ignoreUserIds: elements.botIgnoreUsers.value.split(",").map((id) => id.trim()).filter(Boolean),
    timeout: Number(elements.botTimeout.value),
    delayTimeMean: Number(elements.botDelayTime.value),
    delayTimeSd: Number(elements.botDelaySd.value),
    typingTimeMean: Number(elements.botTypingTime.value),
    typingTimeSd: Number(elements.botTypingSd.value),
    typingGrace: Number(elements.botTypingGrace.value),
    minInterval: Number(elements.botMinInterval.value),
    startAt: Number(elements.botStartAt.value),
    stopAt: Number(elements.botStopAt.value),
    maxSends: Number(elements.botMaxSends.value),
    runFor: Number(elements.botRunFor.value),
    maxMistakes: Number(elements.botMaxMistakes.value),
    mathMode: elements.botMathMode.value,
    mathProbability: Number(elements.botMathProbability.value),
    followMe: elements.botFollowMe.checked,
    noVerify: elements.botNoVerify.checked,
    dryRun: elements.botDryRun.checked,
    logLevel: elements.botLogLevel.value,
    noLogFile: elements.botNoLogFile.checked
  };
}

function syncBotConfigInputs(config) {
  const values = {
    botGuildId: config.guildId,
    botChannelId: config.channelId,
    botCounterIds: config.botIds.join(", "),
    botIgnoreUsers: config.ignoreUserIds.join(", "),
    botTimeout: config.timeout,
    botDelayTime: config.delayTimeMean,
    botDelaySd: config.delayTimeSd,
    botTypingTime: config.typingTimeMean,
    botTypingSd: config.typingTimeSd,
    botTypingGrace: config.typingGrace,
    botMinInterval: config.minInterval,
    botStartAt: config.startAt,
    botStopAt: config.stopAt,
    botMaxSends: config.maxSends,
    botRunFor: config.runFor,
    botMaxMistakes: config.maxMistakes,
    botMathMode: config.mathMode,
    botMathProbability: config.mathProbability
  };
  for (const [key, value] of Object.entries(values)) elements[key].value = String(value);
  elements.botFollowMe.checked = config.followMe;
  elements.botNoVerify.checked = config.noVerify;
  elements.botDryRun.checked = config.dryRun;
  elements.botLogLevel.value = config.logLevel;
  elements.botNoLogFile.checked = config.noLogFile;
}

function botStatusIsActive(status) {
  return ["connecting", "running", "paused", "complete"].includes(status?.state);
}

function currentBotProfile() {
  return botProfiles.find((profile) => profile.id === selectedBotProfileId) || null;
}

function replaceBotProfile(profile) {
  const index = botProfiles.findIndex((item) => item.id === profile.id);
  if (index < 0) botProfiles.push(profile);
  else botProfiles[index] = profile;
  if (profile.status) botProfileStatuses.set(profile.id, profile.status);
}

function renderBotProfiles() {
  elements.botProfilesList.replaceChildren();
  for (const profile of botProfiles) {
    const status = botProfileStatuses.get(profile.id) || profile.status;
    const row = document.createElement("div");
    row.className = "bot-profile-row";
    row.dataset.selected = String(profile.id === selectedBotProfileId);

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = selectedBotProfileIds.has(profile.id);
    checkbox.setAttribute("aria-label", `Sélectionner ${profile.name} pour une action groupée`);
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) selectedBotProfileIds.add(profile.id);
      else selectedBotProfileIds.delete(profile.id);
      renderBotProfiles();
    });

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "bot-profile-edit";
    editButton.setAttribute("aria-current", String(profile.id === selectedBotProfileId));
    editButton.addEventListener("click", () => selectBotProfile(profile.id));

    const name = document.createElement("strong");
    name.textContent = profile.name;
    const summary = document.createElement("small");
    const location = status?.channelName
      ? `#${status.channelName} · ${status.guildName || "Serveur"}`
      : profile.hasToken ? "Configuration enregistrée" : "À configurer";
    summary.textContent = `${location} · ${status?.sentTotal || 0} envoi(s)`;
    editButton.append(name, summary);

    const state = document.createElement("span");
    state.className = "bot-profile-state";
    state.dataset.state = status?.state || "disconnected";
    state.textContent = status?.state === "running" ? "Actif"
      : status?.state === "connecting" ? "Connexion"
        : status?.state === "paused" ? "Reconnexion"
          : status?.state === "complete" ? "Terminé"
            : status?.state === "error" ? "Erreur"
              : "Arrêté";
    row.append(checkbox, editButton, state);
    elements.botProfilesList.append(row);
  }

  const selectedIds = [...selectedBotProfileIds];
  const stoppable = selectedIds.some((id) => botStatusIsActive(botProfileStatuses.get(id)));
  elements.botSelectionCount.textContent = `${selectedIds.length} sélectionné(s) · limite globale ${botMaxConcurrent}`;
  elements.botStartSelectedButton.disabled = selectedIds.length === 0;
  elements.botStopSelectedButton.disabled = !stoppable;
  elements.botDeleteProfileButton.disabled = botProfiles.length <= 1
    || botStatusIsActive(botProfileStatuses.get(selectedBotProfileId));
}

function renderBotLogs() {
  elements.botLogList.replaceChildren();
  for (const entry of botProfileLogs.get(selectedBotProfileId) || []) {
    const row = document.createElement("li");
    const time = document.createElement("time");
    const level = document.createElement("span");
    const message = document.createElement("span");
    const date = new Date(entry.at);
    time.textContent = Number.isNaN(date.getTime()) ? "--:--:--" : date.toLocaleTimeString("fr-FR");
    level.textContent = String(entry.level || "INFO");
    level.dataset.level = level.textContent;
    message.textContent = entry.message;
    row.append(time, level, message);
    elements.botLogList.append(row);
  }
  const count = elements.botLogList.childElementCount;
  elements.botLogCount.textContent = `${count} entrée${count === 1 ? "" : "s"}`;
  elements.botLogEmpty.hidden = count > 0;
}

function showBotProfile(profile) {
  if (!profile) return;
  selectedBotProfileId = profile.id;
  elements.botProfileName.value = profile.name;
  syncBotConfigInputs(profile.config);
  botHasToken = profile.hasToken === true;
  elements.botToken.value = "";
  elements.botTokenState.textContent = botHasToken
    ? "Jeton chiffré enregistré pour ce profil. Laissez vide pour le conserver."
    : "Aucun jeton enregistré pour ce profil.";
  botProfileDirty = false;
  renderBotStatus({ profileId: profile.id, status: botProfileStatuses.get(profile.id) || profile.status });
  renderBotLogs();
  renderBotProfiles();
}

async function selectBotProfile(profileId) {
  if (profileId === selectedBotProfileId) return;
  if (botProfileDirty && !window.confirm("Abandonner les modifications non enregistrées de ce profil ?")) {
    renderBotProfiles();
    return;
  }
  const profile = botProfiles.find((item) => item.id === profileId);
  if (profile) showBotProfile(profile);
}

async function loadBotConfiguration() {
  try {
    const saved = await window.counterApp.getBotProfiles();
    botProfiles = saved.profiles;
    botMaxConcurrent = saved.maxConcurrent;
    botProfileStatuses = new Map(botProfiles.map((profile) => [profile.id, profile.status]));
    if (!selectedBotProfileId || !botProfiles.some((profile) => profile.id === selectedBotProfileId)) {
      selectedBotProfileId = botProfiles[0]?.id || "";
    }
    if (selectedBotProfileId) showBotProfile(currentBotProfile());
    else renderBotProfiles();
    botConfigLoaded = true;
  } catch (error) {
    showNotice(`Impossible de charger les profils de bot : ${error.message}`, "error");
  }
}

async function saveBotConfiguration() {
  const profile = await window.counterApp.saveBotProfile({
    profileId: selectedBotProfileId,
    name: elements.botProfileName.value,
    token: elements.botToken.value,
    config: collectBotConfig()
  });
  replaceBotProfile(profile);
  botHasToken = profile.hasToken;
  elements.botToken.value = "";
  elements.botTokenState.textContent = botHasToken
    ? "Jeton chiffré enregistré pour ce profil. Laissez vide pour le conserver."
    : "Configuration enregistrée; aucun jeton n’est associé à ce profil.";
  botProfileDirty = false;
  renderBotProfiles();
  return profile;
}

async function saveBotConfigurationFromButton() {
  try {
    await saveBotConfiguration();
    showNotice("Configuration de ce profil enregistrée et jeton chiffré.", "success");
  } catch (error) {
    showNotice(`Impossible d’enregistrer la configuration : ${error.message}`, "error");
  }
}

async function startBotCounter() {
  elements.botStartButton.disabled = true;
  try {
    await saveBotConfiguration();
    const status = await window.counterApp.startBot(selectedBotProfileId);
    renderBotStatus({ profileId: selectedBotProfileId, status });
    showNotice(`Démarrage de « ${currentBotProfile()?.name || "bot"} » demandé.`, "success");
  } catch (error) {
    showNotice(`Impossible de démarrer le bot : ${error.message}`, "error", 0);
    await loadBotConfiguration();
  }
}

async function stopBotCounter() {
  elements.botStopButton.disabled = true;
  try {
    const status = await window.counterApp.stopBot(selectedBotProfileId);
    renderBotStatus({ profileId: selectedBotProfileId, status });
    showNotice("Bot arrêté.", "success");
  } catch (error) {
    showNotice(`Impossible d’arrêter le bot : ${error.message}`, "error");
  }
}

async function startSelectedBots() {
  const profileIds = [...selectedBotProfileIds];
  if (!profileIds.length) return;
  try {
    if (botProfileDirty) {
      if (!profileIds.includes(selectedBotProfileId)) {
        throw new Error("Enregistrez ou abandonnez d’abord les changements du profil actuellement affiché.");
      }
      await saveBotConfiguration();
    }
    const results = await window.counterApp.startBots(profileIds);
    const started = results.filter((result) => result.started).length;
    const failures = results.filter((result) => !result.started);
    const details = failures.map((result) => {
      const profile = botProfiles.find((item) => item.id === result.profileId);
      return `${profile?.name || "Bot"} : ${result.message}`;
    }).join(" · ");
    showNotice(
      `${started} démarrage(s) demandé(s)${failures.length ? `, ${failures.length} échec(s) : ${details}` : "."}`,
      failures.length ? "warning" : "success",
      failures.length ? 0 : 3600
    );
    await loadBotConfiguration();
  } catch (error) {
    showNotice(`Impossible de démarrer la sélection : ${error.message}`, "error", 0);
  }
}

async function stopSelectedBots() {
  const profileIds = [...selectedBotProfileIds];
  if (!profileIds.length) return;
  try {
    const results = await window.counterApp.stopBots(profileIds);
    for (const result of results) {
      botProfileStatuses.set(result.profileId, result.status);
    }
    renderBotStatus({
      profileId: selectedBotProfileId,
      status: botProfileStatuses.get(selectedBotProfileId)
    });
    renderBotProfiles();
    showNotice(`${results.length} bot(s) arrêté(s).`, "success");
  } catch (error) {
    showNotice(`Impossible d’arrêter la sélection : ${error.message}`, "error");
  }
}

async function createBotProfile() {
  if (botProfileDirty && !window.confirm("Abandonner les modifications non enregistrées pour créer un profil ?")) return;
  try {
    const names = new Set(botProfiles.map((profile) => profile.name.toLocaleLowerCase("fr-FR")));
    let index = botProfiles.length + 1;
    while (names.has(`bot ${index}`.toLocaleLowerCase("fr-FR"))) index += 1;
    const profile = await window.counterApp.createBotProfile(`Bot ${index}`);
    replaceBotProfile(profile);
    showBotProfile(profile);
    showNotice(`Profil « ${profile.name} » créé.`, "success");
  } catch (error) {
    showNotice(`Impossible de créer le profil : ${error.message}`, "error");
  }
}

async function deleteCurrentBotProfile() {
  const profile = currentBotProfile();
  if (!profile || botProfiles.length <= 1) return;
  if (!window.confirm(`Supprimer « ${profile.name} » et son jeton chiffré ?`)) return;
  try {
    const result = await window.counterApp.deleteBotProfile(profile.id);
    botProfiles = result.profiles;
    selectedBotProfileIds.delete(profile.id);
    botProfileStatuses.delete(profile.id);
    botProfileLogs.delete(profile.id);
    selectedBotProfileId = botProfiles[0]?.id || "";
    if (selectedBotProfileId) showBotProfile(currentBotProfile());
    showNotice(`Profil « ${profile.name} » supprimé.`, "success");
  } catch (error) {
    showNotice(`Impossible de supprimer le profil : ${error.message}`, "error");
  }
}

async function forgetBotToken() {
  if (!botHasToken) {
    showNotice("Aucun jeton enregistré pour ce profil.", "warning");
    return;
  }
  if (!window.confirm("Effacer le jeton chiffré de ce profil ? Cette action ne révoque pas le jeton auprès de Discord.")) return;
  try {
    const profile = await window.counterApp.forgetBotToken(selectedBotProfileId);
    replaceBotProfile(profile);
    botHasToken = false;
    elements.botToken.value = "";
    elements.botTokenState.textContent = "Jeton supprimé de ce profil. Pour le révoquer, régénérez-le dans le portail développeur Discord.";
    renderBotProfiles();
    showNotice("Jeton effacé de ce profil.", "success");
  } catch (error) {
    showNotice(`Impossible d’effacer le jeton : ${error.message}`, "error");
  }
}

function renderBotStatus(payload) {
  if (!payload || typeof payload !== "object") return;
  const profileId = payload.profileId;
  let status = payload.status;
  if (profileId && status && typeof status === "object") {
    botProfileStatuses.set(profileId, status);
    if (profileId !== selectedBotProfileId) {
      renderBotProfiles();
      return;
    }
  } else if (typeof payload.state === "string") {
    botProfileStatuses.set(selectedBotProfileId, payload);
  } else {
    return;
  }
  botStatusState = status || botProfileStatuses.get(selectedBotProfileId);
  status = status || botStatusState;
  if (!status) return;
  const profile = currentBotProfile();
  if (profile) replaceBotProfile({ ...profile, status });
  const labels = {
    disconnected: ["paused", "Déconnecté"],
    connecting: ["checking", "Connexion"],
    running: ["ready", "En écoute"],
    paused: ["paused", "Reconnexion"],
    complete: ["complete", "Objectif atteint"],
    error: ["error", "Erreur"]
  };
  const [state, label] = labels[status.state] || labels.disconnected;
  elements.botStatusChip.dataset.state = state;
  elements.botStatusLabel.textContent = label;
  elements.botStatusMessage.textContent = status.message || "Bot déconnecté";
  const location = [status.username, status.channelName && `#${status.channelName}`, status.guildName]
    .filter(Boolean)
    .join(" · ");
  elements.botIdentity.textContent = location || "Aucune session Discord active.";
  elements.botLastCount.textContent = String(status.lastCount || 0);
  elements.botSentTotal.textContent = String(status.sentTotal || 0);
  elements.botCorrectTotal.textContent = String(status.correctTotal || 0);
  elements.botMistakes.textContent = String(status.mistakes || 0);
  const connected = botStatusIsActive(status);
  elements.botStartButton.disabled = connected;
  elements.botStopButton.disabled = !connected;
  renderBotProfiles();
}

function appendBotLog(payload) {
  if (!payload || typeof payload !== "object") return;
  const profileId = payload.profileId;
  const entry = payload.entry;
  if (!entry || typeof entry.message !== "string") return;
  const entries = botProfileLogs.get(profileId) || [];
  entries.unshift(entry);
  botProfileLogs.set(profileId, entries.slice(0, 100));
  if (profileId === selectedBotProfileId) renderBotLogs();
}

async function renderBotPage() {
  if (!botConfigLoaded) {
    await loadBotConfiguration();
  }
  if (selectedBotProfileId) {
    renderBotStatus({
      profileId: selectedBotProfileId,
      status: botProfileStatuses.get(selectedBotProfileId) || currentBotProfile()?.status
    });
  }
}

function showNotice(message, kind = "success", timeout = 3600) {
  clearTimeout(noticeTimer);
  elements.notice.textContent = message;
  elements.notice.dataset.kind = kind;
  if (message && timeout > 0) {
    noticeTimer = setTimeout(() => {
      elements.notice.textContent = "";
    }, timeout);
  }
}

function recordEvent(type, label, count = null, value = "") {
  state.events.unshift({
    type,
    label,
    count: Number.isSafeInteger(count) ? count : null,
    value: String(value).slice(0, 180),
    at: new Date().toISOString()
  });
  state.events = state.events.slice(0, 500);
}

function formatPreview(count) {
  if (state.mathMode === "random") {
    return state.probability === 0 ? String(count) : "Tiré au hasard à la copie";
  }
  try {
    const preview = Logic.formatCount(count, state);
    return state.probability < 1 && state.probability > 0
      ? `${preview}  ·  ou ${count}`
      : preview;
  } catch (error) {
    return error.message;
  }
}

function formatDuration(startedAt) {
  return formatDurationSeconds(StatsLogic.secondsSince(startedAt));
}

function formatDurationSeconds(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remaining = seconds % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`;
}

function applyPreferences() {
  document.body.dataset.theme = preferences.theme;
  document.body.dataset.accent = preferences.accent;
  document.body.dataset.effects = preferences.effects ? "on" : "off";
  document.body.classList.toggle("is-compact", preferences.compact);
  renderAppearanceControls();
  elements.compactMode.checked = preferences.compact;
  elements.ambientEffects.checked = preferences.effects;
  elements.alwaysOnTop.checked = preferences.alwaysOnTop;
  elements.notificationsEnabled.checked = preferences.notifications;

  window.counterApp.setAlwaysOnTop(preferences.alwaysOnTop).catch((error) => {
    showNotice(`Impossible d’appliquer le réglage de fenêtre : ${error.message}`, "error");
  });
  window.counterApp.updateShortcuts(preferences.shortcuts).catch((error) => {
    showNotice(`Impossible d’appliquer les raccourcis : ${error.message}`, "error");
  });
}

function renderAppearanceControls() {
  for (const button of elements.themeChoices) {
    const selected = button.dataset.themeChoice === preferences.theme;
    button.setAttribute("aria-pressed", String(selected));
    button.classList.toggle("is-selected", selected);
  }
  for (const button of elements.accentChoices) {
    const selected = button.dataset.accentChoice === preferences.accent;
    button.setAttribute("aria-pressed", String(selected));
    button.classList.toggle("is-selected", selected);
  }
  for (const button of elements.appearancePresets) {
    const preset = APPEARANCE_PRESETS[button.dataset.appearancePreset];
    const selected = Boolean(preset)
      && preset.theme === preferences.theme
      && preset.accent === preferences.accent;
    button.setAttribute("aria-pressed", String(selected));
    button.classList.toggle("is-selected", selected);
  }
}

function navigateTo(pageName) {
  if (!Object.prototype.hasOwnProperty.call(PAGE_TITLES, pageName)) return;
  for (const page of elements.pages) page.hidden = page.id !== `page-${pageName}`;
  for (const item of elements.navItems) {
    item.classList.toggle("is-active", item.dataset.page === pageName);
    item.setAttribute("aria-current", item.dataset.page === pageName ? "page" : "false");
  }
  elements.pageTitle.textContent = PAGE_TITLES[pageName];
  document.querySelector(".content-scroll").scrollTop = 0;
  if (pageName === "history") renderHistory();
  if (pageName === "stats") renderStatistics();
  if (pageName === "profiles") renderProfiles();
  if (pageName === "workspaces") renderWorkspaces();
  if (pageName === "accounts") renderAccounts();
  if (pageName === "bot") void renderBotPage();
  if (pageName === "settings") renderShortcutSettings();
}

function renderHistory() {
  const search = elements.historySearch.value.trim().toLocaleLowerCase("fr");
  const type = elements.historyFilter.value;
  const rows = state.events.filter((event) => {
    const matchesType = type === "all" || event.type === type;
    const searchable = `${event.label} ${event.count ?? ""} ${event.value}`.toLocaleLowerCase("fr");
    return matchesType && (!search || searchable.includes(search));
  });

  elements.historyList.replaceChildren();
  for (const event of rows) {
    const row = document.createElement("tr");
    const action = document.createElement("td");
    const badge = document.createElement("span");
    const count = document.createElement("td");
    const detail = document.createElement("td");
    const dateCell = document.createElement("td");
    const detailText = document.createElement("span");
    const time = document.createElement("time");
    const date = new Date(event.at);

    badge.className = "event-badge";
    badge.dataset.type = event.type;
    badge.textContent = EVENT_LABELS[event.type] || EVENT_LABELS.activity;
    action.append(badge);
    count.textContent = event.count === null ? "—" : String(event.count);
    detailText.className = "event-detail";
    detailText.textContent = event.value || event.label;
    detail.append(detailText);
    time.dateTime = Number.isNaN(date.getTime()) ? "" : date.toISOString();
    time.textContent = Number.isNaN(date.getTime())
      ? "Date invalide"
      : new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" }).format(date);
    dateCell.append(time);
    row.append(action, count, detail, dateCell);
    elements.historyList.append(row);
  }

  elements.historyCount.textContent = `${rows.length} action${rows.length === 1 ? "" : "s"}`;
  elements.historyEmpty.hidden = rows.length > 0;
  elements.historyList.hidden = rows.length === 0;
}

function renderStatistics() {
  const metrics = StatsLogic.summarize(state);
  const period = Number(elements.statsPeriod.value);
  const filter = elements.statsEventFilter.value;
  const activity = StatsLogic.buildActivity(state.events, period, filter);
  const numberFormat = new Intl.NumberFormat("fr-FR");
  const averageFormat = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

  elements.statsTotalCopies.textContent = numberFormat.format(metrics.lifetimeCopies);
  elements.statsTotalConfirmed.textContent = numberFormat.format(metrics.lifetimeConfirmed);
  elements.statsConfirmationRate.textContent = `${metrics.confirmationRate} %`;
  elements.statsTotalMistakes.textContent = numberFormat.format(metrics.lifetimeMistakes);
  elements.statsSessions.textContent = numberFormat.format(metrics.sessionsStarted);
  elements.statsBestCount.textContent = numberFormat.format(metrics.bestCount);
  elements.statsBestStreak.textContent = numberFormat.format(metrics.bestStreak);
  elements.statsTotalTime.textContent = formatDurationSeconds(metrics.totalSessionSeconds);
  elements.statsActiveDays.textContent = numberFormat.format(activity.activeDays);
  elements.statsDailyAverage.textContent = averageFormat.format(activity.dailyAverage);
  elements.statsCurrentStreak.textContent = numberFormat.format(metrics.currentStreak);
  elements.statsAverageSession.textContent = new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 1
  }).format(metrics.averageConfirmationsPerSession);
  elements.statsErrorRate.textContent = `${metrics.errorRate} %`;
  elements.statsCurrentDuration.textContent = formatDurationSeconds(metrics.currentSessionSeconds);
  elements.statsBusiestDay.textContent = activity.busiestDay
    ? `${activity.busiestDay.label} · ${activity.busiestDay.total}`
    : "—";
  elements.statsBusiestHour.textContent = activity.busiestHour === null
    ? "—"
    : `${String(activity.busiestHour).padStart(2, "0")} h`;
  elements.statsVisibleEvents.textContent = numberFormat.format(activity.visibleEvents);
  elements.statsActivityCaption.textContent =
    `${numberFormat.format(activity.visibleEvents)} action${activity.visibleEvents === 1 ? "" : "s"} visible${filter === "all" ? "" : ` · ${elements.statsEventFilter.selectedOptions[0].textContent.toLocaleLowerCase("fr")}`} sur ${period} jours. Données du journal local récent.`;

  const maximum = Math.max(1, ...activity.series.map((day) => day.total));
  elements.statsChart.replaceChildren();
  for (const day of activity.series) {
    const row = document.createElement("div");
    const label = document.createElement("span");
    const bar = document.createElement("div");
    const total = document.createElement("strong");
    row.className = "activity-row";
    row.setAttribute("role", "listitem");
    label.className = "activity-date";
    label.textContent = day.label;
    bar.className = "activity-stack";
    bar.setAttribute("role", "img");
    bar.setAttribute("aria-label", `${day.label} : ${day.total} action${day.total === 1 ? "" : "s"}`);
    bar.title = `${day.label} · ${day.copies} copie(s), ${day.confirmations} confirmation(s), ${day.mistakes} erreur(s)`;
    for (const segment of [
      { key: "copies", className: "activity-segment-copy" },
      { key: "confirmations", className: "activity-segment-confirm" },
      { key: "mistakes", className: "activity-segment-mistake" }
    ]) {
      if (day[segment.key] === 0) continue;
      const piece = document.createElement("span");
      piece.className = segment.className;
      piece.style.width = `${(day[segment.key] / maximum) * 100}%`;
      bar.append(piece);
    }
    total.textContent = numberFormat.format(day.total);
    row.append(label, bar, total);
    elements.statsChart.append(row);
  }

  const hourMaximum = Math.max(1, ...activity.hours.map((hour) => hour.total));
  elements.statsHourChart.replaceChildren();
  for (const hour of activity.hours) {
    const column = document.createElement("div");
    const bar = document.createElement("span");
    const label = document.createElement("small");
    const height = hour.total === 0 ? 0 : Math.max(4, (hour.total / hourMaximum) * 84);
    column.className = "hour-column";
    column.setAttribute("aria-label", `${hour.label} : ${hour.total} action${hour.total === 1 ? "" : "s"}`);
    column.title = `${hour.label} · ${hour.copies} copie(s), ${hour.confirmations} confirmation(s), ${hour.mistakes} erreur(s)`;
    bar.className = "hour-column-bar";
    bar.style.height = `${height}%`;
    label.textContent = hour.hour % 6 === 0 ? String(hour.hour).padStart(2, "0") : "";
    column.append(bar, label);
    elements.statsHourChart.append(column);
  }
  elements.statsHourPeak.textContent = activity.busiestHour === null
    ? "Pic : —"
    : `Pic : ${String(activity.busiestHour).padStart(2, "0")} h`;
  elements.statsHourChart.setAttribute(
    "aria-label",
    `${activity.visibleEvents} action${activity.visibleEvents === 1 ? "" : "s"} répartie${activity.visibleEvents === 1 ? "" : "s"} par heure locale${activity.busiestHour === null ? "" : `, pic à ${String(activity.busiestHour).padStart(2, "0")} heures`}.`
  );
  elements.statsHourCaption.textContent =
    `${numberFormat.format(activity.visibleEvents)} action${activity.visibleEvents === 1 ? "" : "s"} répartie${activity.visibleEvents === 1 ? "" : "s"} par heure locale.`;
  elements.statsChart.hidden = activity.visibleEvents === 0;
  elements.statsHourChart.hidden = activity.visibleEvents === 0;
  elements.statsEmpty.hidden = activity.visibleEvents > 0;
}

function renderUpdateStatus(status) {
  const labels = {
    checking: "Vérification",
    available: "Disponible",
    downloading: "Téléchargement",
    downloaded: "Prête",
    current: "À jour",
    error: "Indisponible",
    development: "Développement"
  };
  if (!status || typeof status !== "object" || !Object.hasOwn(labels, status.state)) return;

  elements.updateStatus.dataset.state = status.state;
  elements.updateStatusLabel.textContent = labels[status.state];
  elements.updateMessage.textContent = typeof status.message === "string"
    ? status.message
    : "État des mises à jour indisponible.";
  if (typeof status.currentVersion === "string") {
    elements.globalAppVersion.textContent = status.currentVersion;
    elements.appVersion.textContent = status.currentVersion;
  }

  const percent = Number.isFinite(status.percent) ? Math.max(0, Math.min(100, status.percent)) : 0;
  elements.updateProgress.hidden = status.state !== "downloading";
  elements.updateProgress.setAttribute("aria-valuenow", String(Math.round(percent)));
  elements.updateProgressBar.style.width = `${percent}%`;
  elements.updateProgressLabel.textContent = `${Math.round(percent)} %`;
  elements.updateInstallButton.hidden = status.state !== "downloaded";
  elements.updateCheckButton.disabled = ["checking", "available", "downloading", "downloaded"].includes(status.state);
}

async function runHealthCheck(announce = false) {
  if (healthCheckRunning) return;
  healthCheckRunning = true;
  elements.healthTestButton.disabled = true;
  elements.healthStatus.dataset.state = "checking";
  elements.healthStatusLabel.textContent = "Vérification";
  elements.healthSummary.textContent = "Test des fonctions locales essentielles…";

  const checks = [];
  const runCheck = async (label, action) => {
    try {
      checks.push({ label, passed: true, detail: await action() });
    } catch (error) {
      checks.push({
        label,
        passed: false,
        detail: error instanceof Error ? error.message : String(error)
      });
    }
  };

  try {
    await runCheck("Compteur", () => {
      const sample = Logic.cleanState({ ...Logic.DEFAULT_STATE, lastCount: 7, step: 2 });
      if (Logic.nextCount(sample) !== 9 || !Logic.canCopy(sample)) {
        throw new Error("Le calcul du prochain nombre a échoué.");
      }
      return "Calcul local validé.";
    });
    await runCheck("Statistiques", () => {
      const activity = StatsLogic.buildActivity([], 7, "all");
      if (activity.series.length !== 7 || activity.hours.length !== 24) {
        throw new Error("Les séries de jours ou d’heures sont incomplètes.");
      }
      return "Séries sur 7 jours et 24 heures disponibles.";
    });
    await runCheck("Raccourcis", () => {
      const defaults = ShortcutLogic.defaultShortcutPreferences();
      ShortcutLogic.validateShortcutPreferences(defaults);
      return `${Object.keys(defaults).length} actions validées.`;
    });
    await runCheck("Interface", () => {
      const required = [
        elements.healthStatus,
        elements.healthStatusLabel,
        elements.healthSummary,
        elements.healthChecks,
        elements.healthTestButton,
        elements.appVersion,
        elements.globalAppVersion,
        elements.updateStatus,
        elements.updateCheckButton,
        elements.updateInstallButton,
        elements.statsChart,
        elements.statsHourChart
      ];
      if (required.some((element) => !element)
        || elements.themeChoices.length !== 3
        || elements.accentChoices.length !== ACCENT_COLORS.length
        || elements.appearancePresets.length !== Object.keys(APPEARANCE_PRESETS).length) {
        throw new Error("Un composant d’interface ou une option d’apparence est absent.");
      }
      return `${elements.pages.length} pages, ${elements.accentChoices.length} couleurs et ${elements.appearancePresets.length} ambiances.`;
    });
    await runCheck("Stockage local", () => {
      const key = `autocounter.health-test.${Date.now()}.${Math.random().toString(36).slice(2)}`;
      try {
        localStorage.setItem(key, "ok");
        if (localStorage.getItem(key) !== "ok") {
          throw new Error("La valeur de test n’a pas été relue correctement.");
        }
      } finally {
        localStorage.removeItem(key);
      }
      return "Écriture, lecture et nettoyage temporaires réussis.";
    });
    await runCheck("Données de l’espace", () => {
      readProfiles();
      const errors = [stateStoreError, preferencesStoreError, profileStoreError, workspaceStoreError, discordConfigStoreError]
        .filter(Boolean);
      if (errors.length > 0) throw new Error(errors.join(" · "));
      const count = state.events.length;
      return `${count} action${count === 1 ? "" : "s"} locale${count === 1 ? "" : "s"} chargée${count === 1 ? "" : "s"}.`;
    });
    await runCheck("Application de bureau", async () => {
      const requiredMethods = [
        "getAppVersion",
        "getUpdateStatus",
        "checkForUpdates",
        "installUpdate",
        "onUpdateStatus",
        "setAlwaysOnTop",
        "updateShortcuts",
        "copyText",
        "openWorkspace"
      ];
      const missing = requiredMethods.filter((name) => typeof window.counterApp?.[name] !== "function");
      if (missing.length > 0) throw new Error(`Fonctions Electron indisponibles : ${missing.join(", ")}.`);
      const version = await window.counterApp.getAppVersion();
      if (typeof version !== "string" || !/^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/.test(version)) {
        throw new Error("La version renvoyée par Electron est invalide.");
      }
      elements.appVersion.textContent = version;
      elements.globalAppVersion.textContent = version;
      return `Version ${version} détectée.`;
    });
    await runCheck("Erreurs JavaScript", () => {
      if (rendererRuntimeError) throw new Error(rendererRuntimeError);
      return "Aucune erreur JavaScript signalée depuis l’ouverture.";
    });

    const passed = checks.filter((check) => check.passed).length;
    const healthy = passed === checks.length;
    elements.healthStatus.dataset.state = healthy ? "ready" : "error";
    elements.healthStatusLabel.textContent = healthy ? "Opérationnel" : "À vérifier";
    elements.healthSummary.textContent = healthy
      ? `Toutes les vérifications locales réussissent (${passed}/${checks.length}).`
      : `${passed}/${checks.length} vérifications réussies. Consulte les détails ci-dessous.`;
    elements.healthLastRun.textContent =
      `Dernier test : ${new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(new Date())} · test local, sans connexion Discord.`;
    elements.healthChecks.replaceChildren();
    for (const check of checks) {
      const row = document.createElement("div");
      const icon = document.createElement("span");
      const copy = document.createElement("div");
      const label = document.createElement("strong");
      const detail = document.createElement("small");
      row.className = "health-check";
      row.dataset.state = check.passed ? "ready" : "error";
      row.setAttribute("role", "listitem");
      icon.className = "health-check-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = check.passed ? "✓" : "!";
      label.textContent = check.label;
      detail.textContent = check.detail;
      copy.append(label, detail);
      row.append(icon, copy);
      elements.healthChecks.append(row);
    }
    if (announce) {
      showNotice(
        healthy ? "Diagnostic terminé : les tests locaux réussissent." : `Diagnostic terminé : ${passed}/${checks.length} tests réussis.`,
        healthy ? "success" : "warning",
        5000
      );
    }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    elements.healthStatus.dataset.state = "error";
    elements.healthStatusLabel.textContent = "Diagnostic interrompu";
    elements.healthSummary.textContent = `Le test n’a pas pu se terminer : ${detail}`;
    elements.healthLastRun.textContent = "Corrige le problème puis relance le test.";
    showNotice(`Diagnostic interrompu : ${detail}`, "error", 0);
  } finally {
    healthCheckRunning = false;
    elements.healthTestButton.disabled = false;
  }
}

function markRendererRuntimeError(message) {
  rendererRuntimeError = String(message).slice(0, 500);
  elements.healthStatus.dataset.state = "error";
  elements.healthStatusLabel.textContent = "Erreur détectée";
  elements.healthSummary.textContent = `Une erreur JavaScript a été détectée : ${rendererRuntimeError}`;
}

function workspaceStorageKey(workspaceId) {
  return AccountLogic.storageKey(WorkspaceLogic.stateStorageKey(workspaceId), ACCOUNT_ID);
}

function readWorkspaces() {
  try {
    const stored = localStorage.getItem(WORKSPACES_KEY);
    if (!stored) {
      const initial = [{ id: "default", name: "Principal" }];
      localStorage.setItem(WORKSPACES_KEY, JSON.stringify(initial));
      workspaceStoreError = "";
      return initial;
    }

    const workspaces = WorkspaceLogic.validateWorkspaceList(JSON.parse(stored));
    workspaceStoreError = "";
    return workspaces;
  } catch (error) {
    workspaceStoreError = `Impossible de lire les espaces : ${error.message}`;
    return [{ id: "default", name: "Principal" }];
  }
}

function writeWorkspaces(workspaces) {
  try {
    const validated = WorkspaceLogic.validateWorkspaceList(workspaces);
    localStorage.setItem(WORKSPACES_KEY, JSON.stringify(validated));
    workspaceStoreError = "";
    return true;
  } catch (error) {
    workspaceStoreError = `Impossible d’enregistrer les espaces : ${error.message}`;
    showNotice(workspaceStoreError, "error");
    return false;
  }
}

function renderWorkspaces() {
  const workspaces = readWorkspaces();
  const currentWorkspace = workspaces.find((workspace) => workspace.id === WORKSPACE_ID)
    || workspaces[0];
  const currentName = currentWorkspace.name;

  elements.workspaceCurrentName.textContent = currentName;
  elements.activeWorkspaceLabel.textContent = currentName;
  elements.createWorkspaceButton.disabled = workspaces.length >= MAX_WORKSPACES;
  window.counterApp.setWindowTitle(
    ACCOUNT_ID === AccountLogic.LOCAL_ACCOUNT_ID
      ? `AutoCounter — ${currentName}`
      : `AutoCounter — ${activeAccountName} · ${currentName}`
  ).catch((error) => {
    showNotice(`Impossible de nommer la fenêtre : ${error.message}`, "error");
  });
  elements.workspaceList.replaceChildren();
  elements.workspacesEmpty.hidden = workspaces.length > 0;
  const otherWorkspaces = workspaces.filter((workspace) => workspace.id !== WORKSPACE_ID);
  const previousTarget = elements.syncTargetWorkspace.value;
  elements.syncTargetWorkspace.replaceChildren();
  for (const workspace of otherWorkspaces) {
    const option = document.createElement("option");
    option.value = workspace.id;
    option.textContent = workspace.name;
    elements.syncTargetWorkspace.append(option);
  }
  if (otherWorkspaces.length === 0) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "Aucun autre espace disponible";
    elements.syncTargetWorkspace.append(option);
  } else if (otherWorkspaces.some((workspace) => workspace.id === previousTarget)) {
    elements.syncTargetWorkspace.value = previousTarget;
  }
  elements.syncTargetWorkspace.disabled = otherWorkspaces.length === 0;
  elements.syncWorkspaceButton.disabled = otherWorkspaces.length === 0;

  for (const workspace of workspaces) {
    const isCurrent = workspace.id === WORKSPACE_ID;
    const row = document.createElement("article");
    const icon = document.createElement("span");
    const copy = document.createElement("div");
    const title = document.createElement("strong");
    const details = document.createElement("small");
    const actions = document.createElement("div");
    const open = document.createElement("button");
    const rename = document.createElement("button");

    row.className = `workspace-row${isCurrent ? " is-current" : ""}`;
    icon.className = "workspace-row-icon";
    icon.textContent = workspace.id === "default" ? "01" : "↗";
    copy.className = "workspace-row-copy";
    title.textContent = workspace.name;
    details.textContent = isCurrent
      ? "Cette fenêtre · données isolées"
      : "Fenêtre indépendante · données isolées";
    copy.append(title, details);

    actions.className = "workspace-row-actions";
    open.type = "button";
    open.className = isCurrent ? "button button-soft" : "button button-primary";
    open.textContent = isCurrent ? "Espace actuel" : "Ouvrir";
    open.disabled = isCurrent;
    open.dataset.workspaceAction = "open";
    open.dataset.workspaceId = workspace.id;
    rename.type = "button";
    rename.className = "button button-outline";
    rename.textContent = "Renommer";
    rename.dataset.workspaceAction = "rename";
    rename.dataset.workspaceId = workspace.id;
    actions.append(open, rename);

    if (workspace.id !== "default" && !isCurrent) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "button button-danger-quiet";
      remove.textContent = "Supprimer";
      remove.dataset.workspaceAction = "delete";
      remove.dataset.workspaceId = workspace.id;
      actions.append(remove);
    }

    row.append(icon, copy, actions);
    elements.workspaceList.append(row);
  }

  if (workspaceStoreError) showNotice(workspaceStoreError, "error");
}

function syncWorkspaceCounter() {
  const targetId = WorkspaceLogic.normalizeWorkspaceId(elements.syncTargetWorkspace.value);
  const workspaces = readWorkspaces();
  const targetWorkspace = workspaces.find((workspace) => workspace.id === targetId);
  const sourceWorkspace = workspaces.find((workspace) => workspace.id === WORKSPACE_ID);
  if (!targetWorkspace || targetId === WORKSPACE_ID || !sourceWorkspace) {
    showNotice("Choisis un autre espace valide dans ce compte.", "warning");
    return;
  }
  if (state.pendingCount !== null) {
    showNotice("Confirme ou annule d’abord le nombre en attente dans l’espace actuel.", "warning");
    return;
  }
  if (!window.confirm(
    `Copier le dernier nombre et les règles de « ${sourceWorkspace.name} » vers « ${targetWorkspace.name} » ? L’historique et les statistiques de destination seront conservés.`
  )) return;

  try {
    const key = workspaceStorageKey(targetId);
    const stored = localStorage.getItem(key);
    const targetState = Logic.cleanState(stored ? JSON.parse(stored) : Logic.DEFAULT_STATE);
    const synchronizedState = WorkspaceLogic.synchronizeCounterState(state, targetState);
    localStorage.setItem(key, JSON.stringify(synchronizedState));
    showNotice(`Compteur synchronisé vers « ${targetWorkspace.name} ».`, "success");
  } catch (error) {
    showNotice(`La synchronisation a échoué : ${error.message}`, "error");
  }
}

function accountInitial(account) {
  const name = account === AccountLogic.LOCAL_ACCOUNT_ID ? "Local" : account.displayName;
  return Array.from(name.trim()).slice(0, 2).join("").toLocaleUpperCase("fr");
}

function createAccountRow(account, isCurrent) {
  const isLocal = account === AccountLogic.LOCAL_ACCOUNT_ID;
  const row = document.createElement("article");
  const icon = document.createElement("span");
  const copy = document.createElement("div");
  const title = document.createElement("strong");
  const details = document.createElement("small");
  const actions = document.createElement("div");
  const open = document.createElement("button");

  row.className = `account-row${isCurrent ? " is-current" : ""}`;
  icon.className = "account-row-icon";
  icon.textContent = isLocal ? "PC" : accountInitial(account);
  copy.className = "account-row-copy";
  title.textContent = isLocal ? "Compte local" : account.displayName;
  details.textContent = isLocal
    ? "Données historiques existantes · sans connexion Discord"
    : `${account.username} · ID ${account.id}`;
  copy.append(title, details);

  actions.className = "account-row-actions";
  open.type = "button";
  open.className = isCurrent ? "button button-soft" : "button button-primary";
  open.textContent = isCurrent ? "Compte actuel" : "Ouvrir";
  open.disabled = isCurrent;
  open.dataset.accountAction = "open";
  open.dataset.accountId = isLocal ? AccountLogic.LOCAL_ACCOUNT_ID : account.id;
  actions.append(open);

  if (!isLocal) {
    const disconnect = document.createElement("button");
    disconnect.type = "button";
    disconnect.className = "button button-danger-quiet";
    disconnect.textContent = "Dissocier";
    disconnect.disabled = isCurrent;
    disconnect.title = isCurrent
      ? "Ouvrez d’abord le compte local pour dissocier ce compte."
      : "Retirer le compte de l’application";
    disconnect.dataset.accountAction = "disconnect";
    disconnect.dataset.accountId = account.id;
    actions.append(disconnect);
  }

  row.append(icon, copy, actions);
  return row;
}

async function renderAccounts() {
  try {
    const accounts = AccountLogic.validateAccountList(await window.counterApp.listAccounts());
    const activeAccount = accounts.find((account) => account.id === ACCOUNT_ID);
    activeAccountName = activeAccount ? activeAccount.displayName : "Compte local";
    elements.activeAccountLabel.textContent = activeAccountName;
    window.counterApp.setWindowTitle(
      ACCOUNT_ID === AccountLogic.LOCAL_ACCOUNT_ID
        ? `AutoCounter — ${elements.workspaceCurrentName.textContent}`
        : `AutoCounter — ${activeAccountName} · ${elements.workspaceCurrentName.textContent}`
    ).catch((error) => {
      showNotice(`Impossible de nommer la fenêtre : ${error.message}`, "error");
    });

    elements.accountsList.replaceChildren();
    elements.accountsList.append(
      createAccountRow(AccountLogic.LOCAL_ACCOUNT_ID, ACCOUNT_ID === AccountLogic.LOCAL_ACCOUNT_ID)
    );
    for (const account of accounts) {
      elements.accountsList.append(createAccountRow(account, account.id === ACCOUNT_ID));
    }
    const count = accounts.length;
    elements.accountCount.textContent = `${count} compte${count === 1 ? "" : "s"}`;
    elements.accountsEmpty.hidden = count > 0;
  } catch (error) {
    elements.accountConnectStatus.textContent = `Impossible de charger les comptes : ${error.message}`;
    elements.accountConnectStatus.dataset.kind = "error";
  }
}

async function connectAccount() {
  let clientId;
  try {
    clientId = AccountLogic.validateClientId(elements.accountClientId.value);
    localStorage.setItem(ACCOUNT_CLIENT_ID_KEY, clientId);
  } catch (error) {
    showNotice(error.message, "warning");
    elements.accountClientId.focus();
    return;
  }

  elements.connectAccountButton.disabled = true;
  elements.accountConnectStatus.textContent = "En attente de l’autorisation Discord dans votre navigateur…";
  elements.accountConnectStatus.dataset.kind = "info";
  try {
    const result = await window.counterApp.connectDiscordAccount(clientId);
    if (result && result.cancelled) {
      elements.accountConnectStatus.textContent = "Connexion annulée.";
      elements.accountConnectStatus.dataset.kind = "info";
      return;
    }
    elements.accountConnectStatus.textContent = "Compte associé. Ses données sont isolées dans son espace.";
    elements.accountConnectStatus.dataset.kind = "success";
    await renderAccounts();
    showNotice("Compte Discord associé via OAuth2 officiel.", "success");
  } catch (error) {
    elements.accountConnectStatus.textContent = error.message;
    elements.accountConnectStatus.dataset.kind = "error";
    showNotice(`Connexion Discord impossible : ${error.message}`, "error");
  } finally {
    elements.connectAccountButton.disabled = false;
  }
}

async function handleAccountAction(event) {
  const button = event.target.closest("[data-account-action]");
  if (!button) return;
  const accountId = button.dataset.accountId;

  if (button.dataset.accountAction === "open") {
    try {
      await window.counterApp.openAccount(accountId);
      showNotice(
        accountId === AccountLogic.LOCAL_ACCOUNT_ID
          ? "Espace du compte local ouvert."
          : "Espace du compte Discord ouvert.",
        "success"
      );
    } catch (error) {
      showNotice(`Impossible d’ouvrir ce compte : ${error.message}`, "error");
    }
    return;
  }

  if (button.dataset.accountAction === "disconnect") {
    const account = AccountLogic.normalizeAccountId(accountId);
    if (!account || !window.confirm(
      "Dissocier ce compte Discord ? Ses fenêtres seront fermées, mais ses données locales resteront conservées."
    )) return;
    try {
      await window.counterApp.disconnectAccount(account);
      await renderAccounts();
      showNotice("Compte dissocié. Ses données locales ont été conservées.", "success");
    } catch (error) {
      showNotice(`Impossible de dissocier ce compte : ${error.message}`, "error");
    }
  }
}

async function createWorkspace() {
  const workspaces = readWorkspaces();
  if (workspaceStoreError) {
    showNotice(workspaceStoreError, "error");
    return;
  }
  if (workspaces.length >= MAX_WORKSPACES) {
    showNotice(`La limite de ${MAX_WORKSPACES} espaces est atteinte.`, "warning");
    return;
  }

  const name = window.prompt("Nom de cette nouvelle instance :", `Espace ${workspaces.length}`);
  if (name === null) return;
  const normalizedName = WorkspaceLogic.normalizeWorkspaceName(name);
  if (!normalizedName) {
    showNotice("Le nom doit contenir entre 1 et 40 caractères.", "warning");
    return;
  }
  if (workspaces.some((workspace) => workspace.name.toLocaleLowerCase("fr") === normalizedName.toLocaleLowerCase("fr"))) {
    showNotice("Un espace porte déjà ce nom. Choisissez un nom différent.", "warning");
    return;
  }
  if (!window.crypto || typeof window.crypto.randomUUID !== "function") {
    showNotice("Impossible de créer un identifiant sécurisé pour ce nouvel espace.", "error");
    return;
  }

  const workspace = { id: window.crypto.randomUUID(), name: normalizedName };
  if (!writeWorkspaces([...workspaces, workspace])) return;
  renderWorkspaces();
  try {
    await window.counterApp.openWorkspace(workspace.id);
    showNotice(`Instance « ${normalizedName} » ouverte dans une nouvelle fenêtre.`, "success");
  } catch (error) {
    const latest = readWorkspaces().filter((entry) => entry.id !== workspace.id);
    writeWorkspaces(latest);
    showNotice(`Impossible d’ouvrir cette instance : ${error.message}`, "error");
  }
}

async function handleWorkspaceAction(event) {
  const button = event.target.closest("[data-workspace-action]");
  if (!button) return;
  const action = button.dataset.workspaceAction;
  const workspaceId = button.dataset.workspaceId;
  const workspaces = readWorkspaces();
  const workspace = workspaces.find((entry) => entry.id === workspaceId);
  if (!workspace) {
    showNotice("Cet espace n’existe plus.", "warning");
    renderWorkspaces();
    return;
  }

  if (action === "open") {
    try {
      await window.counterApp.openWorkspace(workspaceId);
      showNotice(`Espace « ${workspace.name} » activé.`, "success");
    } catch (error) {
      showNotice(`Impossible d’ouvrir cet espace : ${error.message}`, "error");
    }
    return;
  }

  if (action === "rename") {
    const name = window.prompt("Nouveau nom de l’espace :", workspace.name);
    if (name === null) return;
    const normalizedName = WorkspaceLogic.normalizeWorkspaceName(name);
    if (!normalizedName) {
      showNotice("Le nom doit contenir entre 1 et 40 caractères.", "warning");
      return;
    }
    if (workspaces.some((entry) => entry.id !== workspaceId
      && entry.name.toLocaleLowerCase("fr") === normalizedName.toLocaleLowerCase("fr"))) {
      showNotice("Un espace porte déjà ce nom. Choisissez un nom différent.", "warning");
      return;
    }
    if (writeWorkspaces(workspaces.map((entry) => entry.id === workspaceId
      ? { ...entry, name: normalizedName }
      : entry))) {
      renderWorkspaces();
      showNotice(`Espace renommé « ${normalizedName} ».`, "success");
    }
    return;
  }

  if (action === "delete" && workspaceId !== "default" && workspaceId !== WORKSPACE_ID) {
    if (!window.confirm(`Supprimer « ${workspace.name} » et tout son historique ? Cette action est définitive.`)) return;
    try {
      await window.counterApp.closeWorkspace(workspaceId);
      const remaining = workspaces.filter((entry) => entry.id !== workspaceId);
      if (!writeWorkspaces(remaining)) return;
      localStorage.removeItem(workspaceStorageKey(workspaceId));
      renderWorkspaces();
      showNotice(`Espace « ${workspace.name} » supprimé.`, "success");
    } catch (error) {
      showNotice(`Impossible de supprimer cet espace : ${error.message}`, "error");
    }
  }
}

function copyShortcutPreferences(shortcuts = preferences.shortcuts) {
  return Object.fromEntries(ShortcutLogic.DEFINITIONS.map(({ id }) => [
    id,
    { ...shortcuts[id] }
  ]));
}

function renderShortcutSummaries() {
  const dashboardIds = ["copy-next", "confirm-count", "new-session", "create-workspace"];
  elements.dashboardShortcuts.replaceChildren();
  for (const id of dashboardIds) {
    const definition = ShortcutLogic.DEFINITIONS.find((entry) => entry.id === id);
    const shortcut = preferences.shortcuts[id];
    const row = document.createElement("div");
    const label = document.createElement("span");
    const key = document.createElement("kbd");
    row.className = "shortcut-row";
    label.textContent = definition.label;
    key.textContent = shortcut.enabled
      ? ShortcutLogic.formatAccelerator(shortcut.accelerator)
      : "Désactivé";
    row.append(label, key);
    elements.dashboardShortcuts.append(row);
  }

  for (const keyElement of document.querySelectorAll("[data-shortcut-key]")) {
    const shortcut = preferences.shortcuts[keyElement.dataset.shortcutKey];
    keyElement.textContent = shortcut && shortcut.enabled
      ? ShortcutLogic.formatAccelerator(shortcut.accelerator)
      : "";
  }
}

function renderShortcutSettings() {
  if (!elements.shortcutSettingsList) return;
  elements.shortcutSettingsList.replaceChildren();
  for (const definition of ShortcutLogic.DEFINITIONS) {
    const shortcut = preferences.shortcuts[definition.id];
    const row = document.createElement("div");
    const copy = document.createElement("div");
    const title = document.createElement("strong");
    const description = document.createElement("small");
    const enableLabel = document.createElement("label");
    const enabled = document.createElement("input");
    const enableText = document.createElement("span");
    const record = document.createElement("button");

    row.className = "shortcut-config-row";
    copy.className = "shortcut-config-copy";
    title.textContent = definition.label;
    description.textContent = "Fonctionne quand AutoCounter est actif";
    copy.append(title, description);
    enableLabel.className = "shortcut-enable";
    enabled.type = "checkbox";
    enabled.checked = shortcut.enabled;
    enabled.disabled = Boolean(activeShortcutId);
    enabled.dataset.shortcutEnabled = definition.id;
    enabled.setAttribute("aria-label", `Activer ${definition.label}`);
    enableText.textContent = "Actif";
    enableLabel.append(enabled, enableText);
    record.type = "button";
    record.className = "button button-outline shortcut-record";
    record.disabled = Boolean(activeShortcutId);
    record.textContent = activeShortcutId === definition.id
      ? "Appuyez sur une combinaison…"
      : ShortcutLogic.formatAccelerator(shortcut.accelerator);
    record.dataset.shortcutRecord = definition.id;
    record.setAttribute("aria-label", `Modifier le raccourci : ${definition.label}`);
    row.append(copy, enableLabel, record);
    elements.shortcutSettingsList.append(row);
  }
  renderShortcutSummaries();
}

async function saveShortcutPreferences(shortcuts) {
  const validated = ShortcutLogic.validateShortcutPreferences(shortcuts);
  const applied = await window.counterApp.updateShortcuts(validated);
  preferences = { ...preferences, shortcuts: applied };
  savePreferences();
  renderShortcutSettings();
  if (preferencesStoreError) {
    showNotice(preferencesStoreError, "error");
    return;
  }
}

async function setShortcutEnabled(id, enabled) {
  const next = copyShortcutPreferences();
  next[id].enabled = enabled;
  try {
    await saveShortcutPreferences(next);
    showNotice(`Raccourci ${enabled ? "activé" : "désactivé"}.`, "success");
  } catch (error) {
    renderShortcutSettings();
    showNotice(`Impossible de modifier ce raccourci : ${error.message}`, "error");
  }
}

async function beginShortcutRecording(id) {
  if (activeShortcutId) return;
  const temporary = copyShortcutPreferences();
  for (const shortcut of Object.values(temporary)) shortcut.enabled = false;
  try {
    await window.counterApp.updateShortcuts(ShortcutLogic.validateShortcutPreferences(temporary));
    activeShortcutId = id;
    renderShortcutSettings();
    showNotice("Appuyez sur une combinaison avec Ctrl, Alt ou Maj. Échap pour annuler.", "warning", 0);
  } catch (error) {
    showNotice(`Impossible de modifier ce raccourci : ${error.message}`, "error");
  }
}

async function stopShortcutRecording(nextShortcuts = null) {
  const recordedId = activeShortcutId;
  if (!recordedId) return;
  activeShortcutId = "";
  try {
    if (nextShortcuts) {
      await saveShortcutPreferences(nextShortcuts);
      showNotice(`Raccourci « ${ShortcutLogic.DEFINITIONS.find((entry) => entry.id === recordedId).label} » modifié.`, "success");
    } else {
      await window.counterApp.updateShortcuts(preferences.shortcuts);
      renderShortcutSettings();
      showNotice("Modification du raccourci annulée.", "success");
    }
  } catch (error) {
    await window.counterApp.updateShortcuts(preferences.shortcuts);
    renderShortcutSettings();
    showNotice(`Impossible d’enregistrer ce raccourci : ${error.message}`, "error");
  }
}

function handleShortcutRecording(event) {
  if (!activeShortcutId) return;
  event.preventDefault();
  event.stopPropagation();
  if (event.key === "Escape") {
    stopShortcutRecording();
    return;
  }

  const accelerator = ShortcutLogic.acceleratorFromKeyboardEvent(event);
  if (!accelerator) {
    showNotice("Combinaison non prise en charge. Ajoutez Ctrl, Alt ou Maj.", "warning", 0);
    return;
  }
  const next = copyShortcutPreferences();
  next[activeShortcutId] = { ...next[activeShortcutId], accelerator, enabled: true };
  try {
    const validated = ShortcutLogic.validateShortcutPreferences(next);
    stopShortcutRecording(validated);
  } catch (error) {
    showNotice(error.message, "warning", 0);
  }
}

function readProfiles() {
  try {
    const stored = localStorage.getItem(PROFILES_KEY);
    if (!stored) {
      profileStoreError = "";
      return {};
    }
    const profiles = JSON.parse(stored);
    if (!profiles || typeof profiles !== "object" || Array.isArray(profiles)) {
      throw new TypeError("Le format des profils est invalide.");
    }
    profileStoreError = "";
    return profiles;
  } catch (error) {
    profileStoreError = `Impossible de lire les profils : ${error.message}`;
    return {};
  }
}

function writeProfiles(profiles) {
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
    profileStoreError = "";
    return true;
  } catch (error) {
    profileStoreError = `Impossible d’enregistrer les profils : ${error.message}`;
    showNotice(profileStoreError, "error");
    return false;
  }
}

function profileSettings() {
  return {
    lastCount: state.resetTo,
    step: state.step,
    resetTo: state.resetTo,
    stopAt: state.stopAt,
    maxCopies: state.maxCopies,
    mathMode: state.mathMode,
    probability: state.probability,
    continueAfterError: state.continueAfterError
  };
}

function applyProfile(profile, label) {
  const clean = Logic.cleanState(profile);
  state.lastCount = clean.lastCount;
  state.step = clean.step;
  state.resetTo = clean.resetTo;
  state.stopAt = clean.stopAt;
  state.maxCopies = clean.maxCopies;
  state.mathMode = clean.mathMode;
  state.probability = clean.probability;
  state.continueAfterError = clean.continueAfterError;
  state.pendingCount = null;
  state.paused = false;
  syncSessionInputs();
  recordEvent("settings", label);
  render();
}

function renderProfiles() {
  const profiles = readProfiles();
  elements.profileList.replaceChildren();
  const names = Object.keys(profiles).sort((a, b) => a.localeCompare(b, "fr"));
  elements.profilesEmpty.hidden = names.length > 0;

  for (const name of names) {
    const profile = Logic.cleanState(profiles[name]);
    const card = document.createElement("article");
    const icon = document.createElement("span");
    const copy = document.createElement("div");
    const title = document.createElement("strong");
    const details = document.createElement("small");
    const load = document.createElement("button");
    const remove = document.createElement("button");

    card.className = "profile-card";
    icon.className = "profile-card-icon";
    icon.textContent = name.slice(0, 2).toLocaleUpperCase("fr");
    copy.className = "profile-card-copy";
    title.textContent = name;
    details.textContent = `Pas +${profile.step} · ${FORMAT_LABELS[profile.mathMode]} · ${profile.stopAt ? `objectif ${profile.stopAt}` : "sans objectif"}`;
    copy.append(title, details);
    load.type = "button";
    load.className = "button button-soft";
    load.textContent = "Utiliser";
    load.dataset.profileAction = "load";
    load.dataset.profileName = name;
    remove.type = "button";
    remove.className = "button button-danger-quiet";
    remove.textContent = "Supprimer";
    remove.dataset.profileAction = "delete";
    remove.dataset.profileName = name;
    card.append(icon, copy, load, remove);
    elements.profileList.append(card);
  }

  if (profileStoreError) showNotice(profileStoreError, "error");
}

function syncSessionInputs() {
  elements.dashboardLastCount.value = String(state.lastCount);
  elements.lastCount.value = String(state.lastCount);
  elements.step.value = String(state.step);
  elements.resetTo.value = String(state.resetTo);
  elements.stopAt.value = String(state.stopAt);
  elements.maxCopies.value = String(state.maxCopies);
  elements.mathMode.value = state.mathMode;
  elements.probability.value = String(Math.round(state.probability * 100));
  elements.continueAfterError.checked = state.continueAfterError;
}

function render() {
  const next = Logic.nextCount(state);
  const canCopy = Logic.canCopy(state) && !copyInProgress;
  const finished = state.stopAt > 0 && next > state.stopAt;
  const percentage = state.stopAt > state.resetTo
    ? Math.max(0, Math.min(100, ((state.lastCount - state.resetTo) / (state.stopAt - state.resetTo)) * 100))
    : state.lastCount >= state.stopAt && state.stopAt > 0 ? 100 : 0;

  elements.nextCount.textContent = Number.isSafeInteger(next) ? String(next) : "—";
  elements.preview.textContent = Number.isSafeInteger(next) ? formatPreview(next) : "Limite d’entier atteinte";
  elements.formatLabel.textContent = `${FORMAT_LABELS[state.mathMode]}${state.probability < 1 && state.mathMode !== "none" ? ` · ${Math.round(state.probability * 100)} %` : ""}`;
  elements.statLast.textContent = String(state.lastCount);
  elements.statCopies.textContent = String(state.copies);
  elements.statConfirmed.textContent = String(state.confirmed);
  elements.statMistakes.textContent = String(state.mistakes);
  elements.goalLabel.textContent = state.stopAt > 0 ? `${state.lastCount} / ${state.stopAt}` : "Aucun objectif";
  elements.goalProgress.value = percentage;
  elements.goalRemaining.textContent = state.stopAt > 0
    ? `${Math.max(0, state.stopAt - state.lastCount)} restant${state.stopAt - state.lastCount === 1 ? "" : "s"}`
    : "∞";
  elements.quickStep.textContent = `+${state.step}`;
  elements.quickLimit.textContent = state.stopAt > 0 ? String(state.stopAt) : "Aucune";
  elements.quickFormat.textContent = FORMAT_LABELS[state.mathMode];
  elements.sessionDuration.textContent = formatDuration(state.sessionStartedAt);
  elements.probabilityValue.value = `${Math.round(state.probability * 100)} %`;
  elements.probabilityValue.textContent = `${Math.round(state.probability * 100)} %`;
  elements.copyButton.disabled = !canCopy;
  elements.confirmButton.disabled = state.pendingCount === null;
  elements.pauseButton.textContent = state.paused ? "Reprendre" : "Mettre en pause";
  elements.errorButton.disabled = state.paused && state.pendingCount === null;

  if (state.paused) {
    elements.sessionState.dataset.state = "paused";
    elements.sessionState.innerHTML = "<i aria-hidden=\"true\"></i> En pause";
    elements.counterHint.textContent = "Le compteur est en pause. Reprenez quand vous êtes prêt.";
  } else if (finished) {
    elements.sessionState.dataset.state = "complete";
    elements.sessionState.innerHTML = "<i aria-hidden=\"true\"></i> Objectif atteint";
    elements.counterHint.textContent = `Objectif ${state.stopAt} atteint. Modifiez la limite ou démarrez une nouvelle session.`;
  } else if (state.pendingCount !== null) {
    elements.sessionState.dataset.state = "";
    elements.sessionState.innerHTML = "<i aria-hidden=\"true\"></i> À confirmer";
    elements.counterHint.textContent = `Le ${state.pendingCount} est copié. Envoyez-le manuellement, puis confirmez.`;
  } else {
    elements.sessionState.dataset.state = "";
    elements.sessionState.innerHTML = "<i aria-hidden=\"true\"></i> Prêt à compter";
    elements.counterHint.textContent = "Copiez, envoyez manuellement dans Discord, puis confirmez ici.";
  }

  if (!document.querySelector("#page-history").hidden) renderHistory();
  if (!document.querySelector("#page-stats").hidden) renderStatistics();
  saveState();
  if (stateStoreError) showNotice(stateStoreError, "error", 0);
}

function showSectionFromButton(button) {
  navigateTo(button.dataset.page);
}

function readInteger(input, minimum) {
  const value = input.valueAsNumber;
  if (!Number.isSafeInteger(value) || value < minimum) {
    input.setCustomValidity(`Saisissez un entier supérieur ou égal à ${minimum}.`);
    input.reportValidity();
    input.setCustomValidity("");
    return null;
  }
  return value;
}

function updateNumber(input, key, minimum = 0) {
  const value = readInteger(input, minimum);
  if (value === null) return;
  state[key] = value;
  if (["lastCount", "step", "resetTo"].includes(key)) state.pendingCount = null;
  syncSessionInputs();
  recordEvent("settings", `Réglage modifié : ${input.labels[0]?.textContent || key}`);
  render();
}

function csvEscape(value) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

function makeHistoryCsv() {
  const rows = [["Date", "Action", "Nombre", "Détail"]];
  for (const event of state.events.slice().reverse()) {
    rows.push([event.at, EVENT_LABELS[event.type] || "Activité", event.count ?? "", event.value || event.label]);
  }
  return `\uFEFF${rows.map((row) => row.map(csvEscape).join(";")).join("\r\n")}`;
}

function makeStatisticsCsv() {
  const metrics = StatsLogic.summarize(state);
  const activity = StatsLogic.buildActivity(state.events, 90, "all");
  const rows = [
    ["Statistique", "Valeur"],
    ["Copies cumulées", metrics.lifetimeCopies],
    ["Comptes confirmés", metrics.lifetimeConfirmed],
    ["Taux de confirmation", `${metrics.confirmationRate} %`],
    ["Erreurs signalées", metrics.lifetimeMistakes],
    ["Sessions lancées", metrics.sessionsStarted],
    ["Meilleur nombre confirmé", metrics.bestCount],
    ["Meilleure série", metrics.bestStreak],
    ["Série actuelle", metrics.currentStreak],
    ["Temps suivi", formatDurationSeconds(metrics.totalSessionSeconds)],
    ["Jours actifs sur 90 jours", activity.activeDays],
    ["Moyenne d’actions par jour sur 90 jours", activity.dailyAverage],
    ["Heure la plus active sur 90 jours", activity.busiestHour === null ? "" : `${String(activity.busiestHour).padStart(2, "0")} h`],
    [],
    ["Heure locale", "Copies", "Confirmations", "Erreurs", "Total"]
  ];
  for (const hour of activity.hours) {
    rows.push([hour.label, hour.copies, hour.confirmations, hour.mistakes, hour.total]);
  }
  rows.push(
    [],
    ["Date", "Copies", "Confirmations", "Erreurs", "Total"]
  );
  for (const day of activity.series) {
    rows.push([day.key, day.copies, day.confirmations, day.mistakes, day.total]);
  }
  return `\uFEFF${rows.map((row) => row.map(csvEscape).join(";")).join("\r\n")}`;
}

async function exportHistory() {
  try {
    const result = await window.counterApp.exportHistory(makeHistoryCsv());
    if (result.canceled) return;
    const filename = result.filePath.split(/[\\/]/).pop();
    showNotice(`Historique exporté : ${filename}`, "success");
  } catch (error) {
    showNotice(`L’export a échoué : ${error.message}`, "error");
  }
}

async function exportStatistics() {
  try {
    const result = await window.counterApp.exportStatistics(makeStatisticsCsv());
    if (result.canceled) return;
    const filename = result.filePath.split(/[\\/]/).pop();
    showNotice(`Statistiques exportées : ${filename}`, "success");
  } catch (error) {
    showNotice(`L’export des statistiques a échoué : ${error.message}`, "error");
  }
}

async function notifyIfEnabled(title, body) {
  if (!preferences.notifications) return;
  try {
    await window.counterApp.showNotification(title, body);
  } catch (error) {
    showNotice(`Notification non affichée : ${error.message}`, "warning");
  }
}

async function copyNext() {
  if (!Logic.canCopy(state) || copyInProgress) return;
  const count = Logic.nextCount(state);
  copyInProgress = true;
  render();
  try {
    const text = Logic.formatCount(count, state, true);
    await window.counterApp.copyText(text);
    state.pendingCount = count;
    state.copies += 1;
    state.lifetimeCopies += 1;
    recordEvent("copy", "Nombre copié", count, text);
    render();
    showNotice("Nombre copié. Envoyez-le manuellement, puis confirmez.", "success");
    await notifyIfEnabled("AutoCounter", `Le nombre ${count} est prêt à être envoyé.`);
  } catch (error) {
    showNotice(`La copie a échoué : ${error.message}`, "error");
  } finally {
    copyInProgress = false;
    render();
  }
}

function confirmCount() {
  if (state.pendingCount === null) return;
  const confirmed = state.pendingCount;
  state.lastCount = confirmed;
  state.pendingCount = null;
  state.confirmed += 1;
  state.lifetimeConfirmed += 1;
  state.bestCount = Math.max(state.bestCount, confirmed);
  state.currentStreak += 1;
  state.bestStreak = Math.max(state.bestStreak, state.currentStreak);
  recordEvent("confirm", "Compte confirmé manuellement", confirmed);
  render();
  showNotice(`Compte ${confirmed} confirmé.`, "success");
  notifyIfEnabled("AutoCounter", `Compte ${confirmed} confirmé.`);
}

function reportMistake() {
  state.lastCount = state.resetTo;
  state.pendingCount = null;
  state.mistakes += 1;
  state.lifetimeMistakes += 1;
  state.currentStreak = 0;
  state.paused = !state.continueAfterError;
  recordEvent("mistake", "Séquence réinitialisée après une erreur", state.resetTo);
  syncSessionInputs();
  render();
  showNotice(
    state.paused ? "Séquence réinitialisée et mise en pause." : "Séquence réinitialisée.",
    state.paused ? "warning" : "success"
  );
}

function togglePause() {
  state.paused = !state.paused;
  recordEvent("session", state.paused ? "Session mise en pause" : "Session reprise");
  render();
  showNotice(state.paused ? "Session mise en pause." : "Session reprise.", "success");
}

function startNewSession() {
  if (!window.confirm("Démarrer une nouvelle session ? Les statistiques de la session actuelle seront remises à zéro, mais l’historique sera conservé.")) {
    return;
  }
  state.totalSessionSeconds += StatsLogic.secondsSince(state.sessionStartedAt);
  state.sessionsStarted += 1;
  state.currentStreak = 0;
  state.lastCount = state.resetTo;
  state.copies = 0;
  state.confirmed = 0;
  state.mistakes = 0;
  state.pendingCount = null;
  state.paused = false;
  state.sessionStartedAt = new Date().toISOString();
  recordEvent("session", "Nouvelle session démarrée", state.resetTo);
  syncSessionInputs();
  render();
  showNotice("Nouvelle session prête.", "success");
  navigateTo("dashboard");
}

function resetSequence() {
  state.lastCount = state.resetTo;
  state.pendingCount = null;
  state.paused = false;
  recordEvent("session", "Séquence repartie de sa valeur de départ", state.resetTo);
  syncSessionInputs();
  render();
  showNotice(`Séquence repartie de ${state.resetTo}.`, "success");
}

function updatePreferences(patch) {
  preferences = { ...preferences, ...patch };
  savePreferences();
  applyPreferences();
  if (preferencesStoreError) {
    showNotice(preferencesStoreError, "error");
    return false;
  }
  recordEvent("settings", "Préférences de l’application modifiées");
  render();
  return true;
}

function applyThemeChoice(theme) {
  if (!["system", "light", "dark"].includes(theme)) {
    renderAppearanceControls();
    return;
  }
  if (theme === preferences.theme) {
    renderAppearanceControls();
    return;
  }
  if (updatePreferences({ theme })) showNotice("Thème appliqué et enregistré.", "success");
}

function applyAccentChoice(accent) {
  if (!ACCENT_COLORS.includes(accent)) {
    renderAppearanceControls();
    return;
  }
  if (accent === preferences.accent) {
    renderAppearanceControls();
    return;
  }
  if (updatePreferences({ accent })) showNotice("Couleur d’accent appliquée et enregistrée.", "success");
}

function applyAppearancePreset(name) {
  const preset = APPEARANCE_PRESETS[name];
  if (!preset) {
    renderAppearanceControls();
    return;
  }
  if (updatePreferences({ theme: preset.theme, accent: preset.accent })) {
    showNotice(`Ambiance « ${preset.label} » appliquée.`, "success");
  }
}

function saveProfile() {
  const name = elements.profileName.value.trim();
  if (!name) {
    showNotice("Donnez un nom au profil avant de l’enregistrer.", "warning");
    elements.profileName.focus();
    return;
  }
  const profiles = readProfiles();
  if (profileStoreError) {
    showNotice(profileStoreError, "error");
    return;
  }
  if (Object.prototype.hasOwnProperty.call(profiles, name)
    && !window.confirm(`Remplacer le profil « ${name} » ?`)) {
    return;
  }
  profiles[name] = profileSettings();
  if (!writeProfiles(profiles)) return;
  elements.profileName.value = "";
  renderProfiles();
  showNotice(`Profil « ${name} » enregistré.`, "success");
}

function applyPreset(name) {
  const presets = {
    classic: { step: 1, resetTo: 0, stopAt: 0, maxCopies: 0, mathMode: "none", probability: 1, continueAfterError: false },
    challenge: { step: 1, resetTo: 0, stopAt: 1000, maxCopies: 0, mathMode: "none", probability: 1, continueAfterError: false },
    expressions: { step: 1, resetTo: 0, stopAt: 0, maxCopies: 0, mathMode: "random", probability: 0.65, continueAfterError: false }
  };
  const preset = presets[name];
  if (!preset) return;
  Object.assign(state, preset, { lastCount: preset.resetTo, pendingCount: null, paused: false });
  syncSessionInputs();
  recordEvent("settings", `Configuration prête à l’emploi : ${name}`);
  render();
  navigateTo("dashboard");
  showNotice("Configuration appliquée. Vos profils enregistrés sont conservés.", "success");
}

function handleProfileAction(event) {
  const button = event.target.closest("[data-profile-action]");
  if (!button) return;
  const name = button.dataset.profileName;
  const profiles = readProfiles();
  if (profileStoreError) {
    showNotice(profileStoreError, "error");
    return;
  }
  if (!Object.prototype.hasOwnProperty.call(profiles, name)) {
    showNotice("Ce profil n’existe plus.", "warning");
    renderProfiles();
    return;
  }

  if (button.dataset.profileAction === "load") {
    applyProfile(profiles[name], `Profil chargé : ${name}`);
    navigateTo("dashboard");
    showNotice(`Profil « ${name} » chargé.`, "success");
    return;
  }

  if (button.dataset.profileAction === "delete"
    && window.confirm(`Supprimer définitivement le profil « ${name} » ?`)) {
    delete profiles[name];
    if (writeProfiles(profiles)) {
      renderProfiles();
      showNotice(`Profil « ${name} » supprimé.`, "success");
    }
  }
}

function clearHistory() {
  if (state.events.length === 0) {
    showNotice("L’historique est déjà vide.", "warning");
    return;
  }
  if (!window.confirm("Effacer toutes les actions de l’historique ? Cette action ne peut pas être annulée.")) return;
  state.events = [];
  render();
  showNotice("Historique effacé.", "success");
}

function handleMenuAction(action) {
  const commands = {
    "new-session": startNewSession,
    "export-history": exportHistory,
    "create-workspace": createWorkspace,
    "copy-next": copyNext,
    "confirm-count": confirmCount,
    "toggle-pause": togglePause,
    "pin-enabled": () => updatePreferences({ alwaysOnTop: true }),
    "pin-disabled": () => updatePreferences({ alwaysOnTop: false }),
    "show-shortcuts": () => navigateTo("settings"),
    "show-about": () => showNotice("AutoCounter Desktop · Données locales et OAuth2 officiel facultatif.", "success"),
    dashboard: () => navigateTo("dashboard"),
    session: () => navigateTo("session"),
    history: () => navigateTo("history"),
    profiles: () => navigateTo("profiles"),
    stats: () => navigateTo("stats"),
    workspaces: () => navigateTo("workspaces"),
    accounts: () => navigateTo("accounts"),
    bot: () => navigateTo("bot"),
    settings: () => navigateTo("settings")
  };
  commands[action]?.();
}

for (const item of elements.navItems) {
  item.addEventListener("click", () => showSectionFromButton(item));
}

for (const button of document.querySelectorAll("[data-page]:not(.nav-item)")) {
  button.addEventListener("click", () => navigateTo(button.dataset.page));
}

for (const [input, key, minimum] of [
  [elements.lastCount, "lastCount", 0],
  [elements.step, "step", 1],
  [elements.resetTo, "resetTo", 0],
  [elements.stopAt, "stopAt", 0],
  [elements.maxCopies, "maxCopies", 0]
]) {
  input.addEventListener("change", () => updateNumber(input, key, minimum));
}

elements.mathMode.addEventListener("change", () => {
  if (!Logic.MATH_MODES.includes(elements.mathMode.value)) return;
  state.mathMode = elements.mathMode.value;
  recordEvent("settings", `Format choisi : ${FORMAT_LABELS[state.mathMode]}`);
  render();
});

elements.probability.addEventListener("input", () => {
  state.probability = Number(elements.probability.value) / 100;
  render();
});
elements.probability.addEventListener("change", () => {
  recordEvent("settings", `Probabilité réglée à ${Math.round(state.probability * 100)} %`);
  render();
});

elements.continueAfterError.addEventListener("change", () => {
  state.continueAfterError = elements.continueAfterError.checked;
  recordEvent("settings", state.continueAfterError ? "Continuer après erreur activé" : "Pause après erreur activée");
  render();
});

elements.copyButton.addEventListener("click", copyNext);
elements.confirmButton.addEventListener("click", confirmCount);
elements.pauseButton.addEventListener("click", togglePause);
elements.errorButton.addEventListener("click", reportMistake);
elements.newSessionButton.addEventListener("click", startNewSession);
elements.resetSequenceButton.addEventListener("click", resetSequence);
elements.exportHistoryButton.addEventListener("click", exportHistory);
elements.exportStatsButton.addEventListener("click", exportStatistics);
elements.saveDiscordConfigButton.addEventListener("click", saveDiscordConfig);
elements.clearDiscordConfigButton.addEventListener("click", clearDiscordConfig);
elements.botNewProfileButton.addEventListener("click", createBotProfile);
elements.botDeleteProfileButton.addEventListener("click", deleteCurrentBotProfile);
elements.botStartSelectedButton.addEventListener("click", startSelectedBots);
elements.botStopSelectedButton.addEventListener("click", stopSelectedBots);
elements.botSaveButton.addEventListener("click", saveBotConfigurationFromButton);
elements.botStartButton.addEventListener("click", startBotCounter);
elements.botStopButton.addEventListener("click", stopBotCounter);
elements.botForgetButton.addEventListener("click", forgetBotToken);
document.querySelector("#page-bot").addEventListener("input", (event) => {
  if (event.target.closest(".bot-profiles-list")) return;
  if (event.target.matches("input, select")) botProfileDirty = true;
});
document.querySelector("#page-bot").addEventListener("change", (event) => {
  if (event.target.closest(".bot-profiles-list")) return;
  if (event.target.matches("input, select")) botProfileDirty = true;
});
elements.connectAccountButton.addEventListener("click", connectAccount);
elements.accountsList.addEventListener("click", handleAccountAction);
elements.openLocalAccountButton.addEventListener("click", async () => {
  try {
    await window.counterApp.openAccount(AccountLogic.LOCAL_ACCOUNT_ID);
    showNotice("Espace du compte local ouvert.", "success");
  } catch (error) {
    showNotice(`Impossible d’ouvrir l’espace local : ${error.message}`, "error");
  }
});
elements.clearHistoryButton.addEventListener("click", clearHistory);
elements.historySearch.addEventListener("input", renderHistory);
elements.historyFilter.addEventListener("change", renderHistory);
elements.statsPeriod.addEventListener("change", renderStatistics);
elements.statsEventFilter.addEventListener("change", renderStatistics);
elements.profileList.addEventListener("click", handleProfileAction);
elements.saveProfileButton.addEventListener("click", saveProfile);
elements.createWorkspaceButton.addEventListener("click", createWorkspace);
elements.syncWorkspaceButton.addEventListener("click", syncWorkspaceCounter);
elements.workspaceList.addEventListener("click", handleWorkspaceAction);
elements.dashboardLastCount.addEventListener("change", () => {
  updateNumber(elements.dashboardLastCount, "lastCount", 0);
});
elements.shortcutSettingsList.addEventListener("change", (event) => {
  const input = event.target.closest("[data-shortcut-enabled]");
  if (input) setShortcutEnabled(input.dataset.shortcutEnabled, input.checked);
});
elements.shortcutSettingsList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-shortcut-record]");
  if (button) beginShortcutRecording(button.dataset.shortcutRecord);
});

for (const button of document.querySelectorAll("[data-preset]")) {
  button.addEventListener("click", () => applyPreset(button.dataset.preset));
}

for (const button of elements.themeChoices) {
  button.addEventListener("click", () => applyThemeChoice(button.dataset.themeChoice));
}
for (const button of elements.accentChoices) {
  button.addEventListener("click", () => applyAccentChoice(button.dataset.accentChoice));
}
for (const button of elements.appearancePresets) {
  button.addEventListener("click", () => applyAppearancePreset(button.dataset.appearancePreset));
}

elements.themeQuickToggle.addEventListener("click", () => {
  updatePreferences({ theme: preferences.theme === "dark" ? "light" : "dark" });
});
elements.compactMode.addEventListener("change", () => updatePreferences({ compact: elements.compactMode.checked }));
elements.ambientEffects.addEventListener("change", () => updatePreferences({ effects: elements.ambientEffects.checked }));
elements.healthTestButton.addEventListener("click", () => runHealthCheck(true));
elements.updateCheckButton.addEventListener("click", async () => {
  try {
    await window.counterApp.checkForUpdates();
  } catch (error) {
    showNotice(`Impossible de rechercher les mises à jour : ${error.message}`, "error");
  }
});
elements.updateInstallButton.addEventListener("click", async () => {
  elements.updateInstallButton.disabled = true;
  try {
    await window.counterApp.installUpdate();
  } catch (error) {
    elements.updateInstallButton.disabled = false;
    showNotice(`Impossible d’installer la mise à jour : ${error.message}`, "error");
  }
});
elements.notificationsEnabled.addEventListener("change", () => updatePreferences({ notifications: elements.notificationsEnabled.checked }));
elements.alwaysOnTop.addEventListener("change", async () => {
  const value = elements.alwaysOnTop.checked;
  try {
    await window.counterApp.setAlwaysOnTop(value);
    updatePreferences({ alwaysOnTop: value });
  } catch (error) {
    elements.alwaysOnTop.checked = preferences.alwaysOnTop;
    showNotice(`Impossible de modifier l’affichage de la fenêtre : ${error.message}`, "error");
  }
});

document.addEventListener("keydown", handleShortcutRecording, true);
window.counterApp.onMenuAction(handleMenuAction);
window.counterApp.onUpdateStatus(renderUpdateStatus);
window.counterApp.onBotStatus(renderBotStatus);
window.counterApp.onBotLog(appendBotLog);
window.counterApp.getBotProfiles()
  .then((result) => {
    botProfiles = result.profiles;
    botMaxConcurrent = result.maxConcurrent;
    botProfileStatuses = new Map(botProfiles.map((profile) => [profile.id, profile.status]));
    selectedBotProfileId = botProfiles[0]?.id || "";
    if (selectedBotProfileId) showBotProfile(currentBotProfile());
    botConfigLoaded = true;
  })
  .catch((error) => showNotice(`Impossible de lire les profils de bot : ${error.message}`, "error"));
window.counterApp.getUpdateStatus()
  .then(renderUpdateStatus)
  .catch((error) => renderUpdateStatus({
    state: "error",
    message: `Impossible de lire l’état des mises à jour : ${error.message}`
  }));
window.addEventListener("storage", (event) => {
  if (event.key === STORAGE_KEY) {
    state = loadState();
    syncSessionInputs();
    render();
    if (stateStoreError) showNotice(stateStoreError, "error");
    else showNotice("Le compteur a été synchronisé depuis un autre espace local.", "success");
  }
  if (event.key === WORKSPACES_KEY) {
    if (!document.querySelector("#page-workspaces").hidden) renderWorkspaces();
    else {
      const current = readWorkspaces().find((workspace) => workspace.id === WORKSPACE_ID);
      if (current) {
        elements.workspaceCurrentName.textContent = current.name;
        elements.activeWorkspaceLabel.textContent = current.name;
        window.counterApp.setWindowTitle(`AutoCounter — ${current.name}`).catch((error) => {
          showNotice(`Impossible de nommer la fenêtre : ${error.message}`, "error");
        });
      }
    }
  }
  if (event.key === PREFERENCES_KEY) {
    activeShortcutId = "";
    preferences = loadPreferences();
    applyPreferences();
    renderShortcutSettings();
    if (preferencesStoreError) showNotice(preferencesStoreError, "error");
  }
  if (event.key === DISCORD_CONFIG_KEY) {
    discordConfig = loadDiscordConfig();
    syncDiscordConfigInputs();
    if (discordConfigStoreError) showNotice(discordConfigStoreError, "error");
  }
});
window.addEventListener("error", (event) => {
  markRendererRuntimeError(event.message);
  window.counterApp.reportRendererError(`${event.message}\n${event.filename}:${event.lineno}:${event.colno}`)
    .catch((error) => showNotice(`Impossible de signaler l’erreur : ${error.message}`, "error", 0));
});
window.addEventListener("unhandledrejection", (event) => {
  const reason = event.reason instanceof Error ? event.reason.stack || event.reason.message : String(event.reason);
  markRendererRuntimeError(reason);
  window.counterApp.reportRendererError(reason)
    .catch((error) => showNotice(`Impossible de signaler l’erreur : ${error.message}`, "error", 0));
});

state = loadState();
const initialStateError = stateStoreError;
preferences = loadPreferences();
const initialPreferencesError = preferencesStoreError;
discordConfig = loadDiscordConfig();
const initialDiscordConfigError = discordConfigStoreError;
syncDiscordConfigInputs();
syncSessionInputs();
readWorkspaces();
const initialWorkspaceError = workspaceStoreError;
try {
  const savedClientId = localStorage.getItem(ACCOUNT_CLIENT_ID_KEY);
  if (savedClientId) elements.accountClientId.value = AccountLogic.validateClientId(savedClientId);
} catch (error) {
  showNotice(`Impossible de charger le Client ID Discord : ${error.message}`, "error");
}
applyPreferences();
renderProfiles();
renderWorkspaces();
renderShortcutSettings();
renderAccounts();
render();
if (initialStateError) showNotice(initialStateError, "error", 0);
else if (initialPreferencesError) showNotice(initialPreferencesError, "error", 0);
else if (initialWorkspaceError) showNotice(initialWorkspaceError, "error", 0);
else if (initialDiscordConfigError) showNotice(initialDiscordConfigError, "error", 0);

runHealthCheck();

setInterval(() => {
  elements.sessionDuration.textContent = formatDuration(state.sessionStartedAt);
}, 60_000);
