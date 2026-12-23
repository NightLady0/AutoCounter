(function exposeAccountLogic(root) {
  const LOCAL_ACCOUNT_ID = "local";
  const ACCOUNT_ID_PATTERN = /^\d{17,20}$/;

  function normalizeAccountId(value) {
    if (value === LOCAL_ACCOUNT_ID) return value;
    return typeof value === "string" && ACCOUNT_ID_PATTERN.test(value) ? value : null;
  }

  function validateClientId(value) {
    if (typeof value !== "string" || !ACCOUNT_ID_PATTERN.test(value.trim())) {
      throw new TypeError("Le Client ID Discord doit contenir 17 à 20 chiffres.");
    }
    return value.trim();
  }

  function buildAuthorizationUrl(clientIdValue, redirectUri, state, codeChallenge) {
    const clientId = validateClientId(clientIdValue);
    if (typeof redirectUri !== "string" || !redirectUri.startsWith("http://127.0.0.1:")
      || typeof state !== "string" || !/^[A-Za-z0-9_-]{32,128}$/.test(state)
      || typeof codeChallenge !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(codeChallenge)) {
      throw new TypeError("Les paramètres de sécurité OAuth sont invalides.");
    }
    const authorizationUrl = new URL("https://discord.com/oauth2/authorize");
    authorizationUrl.search = new URLSearchParams({
      client_id: clientId,
      response_type: "code",
      redirect_uri: redirectUri,
      scope: "identify",
      state,
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
      prompt: "consent"
    }).toString();
    return authorizationUrl.toString();
  }

  function validateAccount(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new TypeError("Un compte Discord enregistré est invalide.");
    }
    const id = normalizeAccountId(value.id);
    if (!id || id === LOCAL_ACCOUNT_ID) {
      throw new TypeError("L’identifiant du compte Discord est invalide.");
    }
    if (typeof value.username !== "string" || !value.username.trim() || value.username.length > 100) {
      throw new TypeError("Le nom du compte Discord est invalide.");
    }
    const displayName = typeof value.displayName === "string" && value.displayName.trim()
      ? value.displayName.trim().slice(0, 100)
      : value.username;
    const avatar = typeof value.avatar === "string" && /^[a-z0-9_-]{1,128}$/i.test(value.avatar)
      ? value.avatar
      : null;
    const linkedAt = typeof value.linkedAt === "string" && !Number.isNaN(Date.parse(value.linkedAt))
      ? new Date(value.linkedAt).toISOString()
      : new Date(0).toISOString();
    return { id, username: value.username.trim(), displayName, avatar, linkedAt };
  }

  function validateAccountList(value) {
    if (!Array.isArray(value) || value.length > 50) {
      throw new TypeError("La liste des comptes Discord est invalide.");
    }
    const ids = new Set();
    return value.map((account) => {
      const validated = validateAccount(account);
      if (ids.has(validated.id)) throw new TypeError("Un compte Discord est enregistré plusieurs fois.");
      ids.add(validated.id);
      return validated;
    });
  }

  function storageKey(key, accountId) {
    if (typeof key !== "string" || !key || key.length > 120) {
      throw new TypeError("La clé de stockage est invalide.");
    }
    const normalizedId = normalizeAccountId(accountId);
    if (!normalizedId) throw new TypeError("L’identifiant du compte est invalide.");
    return normalizedId === LOCAL_ACCOUNT_ID ? key : `${key}.account.${normalizedId}`;
  }

  root.AutoCounterAccountLogic = Object.freeze({
    LOCAL_ACCOUNT_ID,
    normalizeAccountId,
    validateClientId,
    buildAuthorizationUrl,
    validateAccount,
    validateAccountList,
    storageKey
  });

  if (typeof module !== "undefined" && module.exports) {
    module.exports = root.AutoCounterAccountLogic;
  }
})(globalThis);
