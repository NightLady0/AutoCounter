(function exposeDiscordConfigLogic(root) {
  const SNOWFLAKE_PATTERN = /^\d{17,20}$/;

  function cleanId(value, label) {
    if (typeof value !== "string") {
      throw new TypeError(`L’identifiant ${label} doit être du texte.`);
    }

    const id = value.trim();
    if (id && !SNOWFLAKE_PATTERN.test(id)) {
      throw new TypeError(`L’identifiant ${label} doit contenir 17 à 20 chiffres.`);
    }
    return id;
  }

  function validateConfig(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new TypeError("La configuration locale Discord est invalide.");
    }
    return {
      guildId: cleanId(value.guildId, "du serveur"),
      channelId: cleanId(value.channelId, "du salon")
    };
  }

  root.AutoCounterDiscordConfigLogic = Object.freeze({ validateConfig });

  if (typeof module !== "undefined" && module.exports) {
    module.exports = root.AutoCounterDiscordConfigLogic;
  }
})(globalThis);
