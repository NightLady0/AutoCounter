const Logic = require("./discord-bot-logic.js");

const MAX_SAVED_PROFILES = 20;
const MAX_CONCURRENT_BOTS = 5;

function validateProfileId(value) {
  if (value === "default") return value;
  if (typeof value !== "string" || !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(value)) {
    throw new TypeError("L’identifiant du profil bot est invalide.");
  }
  return value;
}

function validateProfileName(value) {
  if (typeof value !== "string") {
    throw new TypeError("Le nom du profil doit être du texte.");
  }
  const name = value.trim();
  if (!name || name.length > 40 || /[\u0000-\u001f\u007f]/.test(name)) {
    throw new TypeError("Le nom du profil doit contenir de 1 à 40 caractères.");
  }
  return name;
}

function assertCanStartProfile(channelId, activeChannelIds) {
  if (activeChannelIds.length >= MAX_CONCURRENT_BOTS) {
    throw new Error(`La limite de ${MAX_CONCURRENT_BOTS} bots connectés simultanément est atteinte.`);
  }
  if (activeChannelIds.includes(channelId)) {
    throw new Error(`Un autre bot est déjà actif dans le salon ${channelId}. Chaque salon ne peut avoir qu’une session active.`);
  }
}

function validateProfileList(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_SAVED_PROFILES) {
    throw new TypeError(`Il faut conserver entre 1 et ${MAX_SAVED_PROFILES} profils de bot.`);
  }
  const ids = new Set();
  const names = new Set();
  return value.map((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw new TypeError("Un profil de bot enregistré est invalide.");
    }
    const id = validateProfileId(entry.id);
    const name = validateProfileName(entry.name);
    const normalizedName = name.toLocaleLowerCase("fr-FR");
    if (ids.has(id) || names.has(normalizedName)) {
      throw new TypeError("Les identifiants et noms de profils doivent être uniques.");
    }
    ids.add(id);
    names.add(normalizedName);
    const token = entry.token ? Logic.validateToken(entry.token) : "";
    const config = entry.config === null ? null : Logic.validateConfig(entry.config);
    return { id, name, token, config };
  });
}

function decodeSavedPayload(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new TypeError("La configuration chiffrée des bots a un format non reconnu.");
  }
  if (payload.version === 1) {
    if (typeof payload.token !== "string") {
      throw new TypeError("La configuration chiffrée du bot a un format non reconnu.");
    }
    return validateProfileList([{
      id: "default",
      name: "Bot 1",
      token: payload.token,
      config: payload.config
    }]);
  }
  if (payload.version !== 2) {
    throw new TypeError("La configuration chiffrée des bots a un format non reconnu.");
  }
  return validateProfileList(payload.profiles);
}

function createDefaultProfile() {
  return { id: "default", name: "Bot 1", token: "", config: null };
}

function toPublicProfile(profile, status) {
  return {
    id: profile.id,
    name: profile.name,
    config: profile.config ? { ...profile.config } : { ...Logic.DEFAULT_CONFIG },
    hasToken: Boolean(profile.token),
    status: status ? { ...status } : {
      state: "disconnected",
      message: "Bot déconnecté",
      username: "",
      guildName: "",
      channelName: "",
      lastCount: 0,
      sentTotal: 0,
      correctTotal: 0,
      mistakes: 0,
      startedAt: null
    }
  };
}

module.exports = Object.freeze({
  MAX_CONCURRENT_BOTS,
  MAX_SAVED_PROFILES,
  assertCanStartProfile,
  createDefaultProfile,
  decodeSavedPayload,
  toPublicProfile,
  validateProfileId,
  validateProfileList,
  validateProfileName
});
