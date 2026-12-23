(function exposeWorkspaceLogic(root) {
  const DEFAULT_WORKSPACE_ID = "default";
  const MAX_WORKSPACES = 16;
  const WORKSPACE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  function normalizeWorkspaceId(value) {
    if (value === DEFAULT_WORKSPACE_ID) return value;
    return typeof value === "string" && WORKSPACE_ID_PATTERN.test(value)
      ? value.toLowerCase()
      : null;
  }

  function stateStorageKey(workspaceId) {
    const normalizedId = normalizeWorkspaceId(workspaceId);
    if (!normalizedId) throw new TypeError("L’identifiant de l’espace est invalide.");
    return normalizedId === DEFAULT_WORKSPACE_ID
      ? "autocounter.state.v1"
      : `autocounter.state.v1.${normalizedId}`;
  }

  function normalizeWorkspaceName(value) {
    if (typeof value !== "string") return null;
    const name = value.trim();
    if (!name || name.length > 40 || /[\u0000-\u001f\u007f]/.test(name)) return null;
    return name;
  }

  function synchronizeCounterState(source, target) {
    if (!source || typeof source !== "object" || Array.isArray(source)
      || !target || typeof target !== "object" || Array.isArray(target)) {
      throw new TypeError("Les données des espaces à synchroniser sont invalides.");
    }
    if (source.pendingCount !== null && source.pendingCount !== undefined) {
      throw new Error("Confirmez ou annulez d’abord le nombre en attente dans l’espace source.");
    }
    if (target.pendingCount !== null && target.pendingCount !== undefined) {
      throw new Error("Confirmez ou annulez d’abord le nombre en attente dans l’espace cible.");
    }

    return {
      ...target,
      lastCount: source.lastCount,
      step: source.step,
      resetTo: source.resetTo,
      stopAt: source.stopAt,
      maxCopies: source.maxCopies,
      mathMode: source.mathMode,
      probability: source.probability,
      continueAfterError: source.continueAfterError
    };
  }

  function validateWorkspaceList(value) {
    if (!Array.isArray(value) || value.length > MAX_WORKSPACES) {
      throw new TypeError(`Le catalogue doit contenir au plus ${MAX_WORKSPACES} espaces.`);
    }

    const ids = new Set();
    const names = new Set();
    const workspaces = value.map((workspace) => {
      if (!workspace || typeof workspace !== "object") {
        throw new TypeError("Un espace enregistré est invalide.");
      }
      const id = normalizeWorkspaceId(workspace.id);
      const name = normalizeWorkspaceName(workspace.name);
      if (!id || !name) throw new TypeError("Un espace enregistré est invalide.");
      const normalizedName = name.toLocaleLowerCase("fr");
      if (ids.has(id) || names.has(normalizedName)) {
        throw new TypeError("Les identifiants et noms des espaces doivent être uniques.");
      }
      ids.add(id);
      names.add(normalizedName);
      return { id, name };
    });

    if (!ids.has(DEFAULT_WORKSPACE_ID)) {
      if (workspaces.length >= MAX_WORKSPACES) {
        throw new RangeError(`L’espace principal doit être conservé parmi les ${MAX_WORKSPACES} espaces maximum.`);
      }
      workspaces.unshift({ id: DEFAULT_WORKSPACE_ID, name: "Principal" });
    }
    return workspaces;
  }

  root.AutoCounterWorkspaceLogic = Object.freeze({
    DEFAULT_WORKSPACE_ID,
    MAX_WORKSPACES,
    normalizeWorkspaceId,
    stateStorageKey,
    normalizeWorkspaceName,
    synchronizeCounterState,
    validateWorkspaceList
  });

  if (typeof module !== "undefined" && module.exports) {
    module.exports = root.AutoCounterWorkspaceLogic;
  }
})(globalThis);
