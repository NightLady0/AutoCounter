(function exposeShortcutLogic(root) {
  const DEFINITIONS = [
    { id: "copy-next", label: "Copier le prochain nombre", defaultAccelerator: "Ctrl+Shift+C" },
    { id: "confirm-count", label: "Confirmer le compte copié", defaultAccelerator: "Ctrl+Return" },
    { id: "new-session", label: "Démarrer une nouvelle session", defaultAccelerator: "Ctrl+N" },
    { id: "create-workspace", label: "Créer une nouvelle instance", defaultAccelerator: "Ctrl+Shift+N" },
    { id: "export-history", label: "Exporter l’historique", defaultAccelerator: "Ctrl+E" },
    { id: "toggle-pause", label: "Mettre en pause / reprendre", defaultAccelerator: "Ctrl+Shift+P" },
    { id: "dashboard", label: "Vue d’ensemble", defaultAccelerator: "Ctrl+1" },
    { id: "session", label: "Session et règles", defaultAccelerator: "Ctrl+2" },
    { id: "history", label: "Historique", defaultAccelerator: "Ctrl+3" },
    { id: "profiles", label: "Profils", defaultAccelerator: "Ctrl+4" },
    { id: "workspaces", label: "Espaces de comptage", defaultAccelerator: "Ctrl+5" },
    { id: "settings", label: "Préférences", defaultAccelerator: "Ctrl+6" },
    { id: "stats", label: "Statistiques", defaultAccelerator: "Ctrl+7" }
  ];

  const MODIFIERS = ["Ctrl", "Alt", "Shift"];
  const SPECIAL_KEYS = new Map([
    ["ENTER", "Return"],
    ["RETURN", "Return"],
    ["SPACE", "Space"],
    [" ", "Space"],
    ["ARROWUP", "Up"],
    ["ARROWDOWN", "Down"],
    ["ARROWLEFT", "Left"],
    ["ARROWRIGHT", "Right"]
  ]);
  const ALLOWED_KEYS = new Set([
    "Return", "Space", "Tab", "Backspace", "Delete", "Insert",
    "Home", "End", "PageUp", "PageDown", "Up", "Down", "Left", "Right"
  ]);

  function defaultShortcutPreferences() {
    return Object.fromEntries(DEFINITIONS.map(({ id, defaultAccelerator }) => [
      id,
      { enabled: true, accelerator: defaultAccelerator }
    ]));
  }

  function canonicalizeAccelerator(value) {
    if (typeof value !== "string" || value.length > 50) return null;
    const parts = value.split("+").map((part) => part.trim());
    if (parts.length < 2 || parts.some((part) => !part)) return null;

    const keyPart = parts.pop();
    const modifiers = parts.map((part) => {
      const normalized = part.toLowerCase();
      if (normalized === "ctrl" || normalized === "control") return "Ctrl";
      if (normalized === "alt" || normalized === "option") return "Alt";
      if (normalized === "shift") return "Shift";
      return null;
    });
    if (modifiers.some((modifier) => modifier === null)
      || new Set(modifiers).size !== modifiers.length
      || !modifiers.length) {
      return null;
    }

    const upperKey = keyPart.toUpperCase();
    const key = SPECIAL_KEYS.get(upperKey)
      || (/^[a-z]$/i.test(keyPart) ? upperKey : keyPart);
    if (!/^[A-Z0-9]$/.test(key) && !/^F(?:[1-9]|1[0-2])$/.test(key) && !ALLOWED_KEYS.has(key)) {
      return null;
    }

    const has = (modifier) => modifiers.includes(modifier);
    if ((key === "F4" && has("Alt"))
      || (key === "Tab" && has("Alt"))
      || (key === "Delete" && has("Ctrl") && has("Alt"))
      || (key === "Escape" && has("Ctrl") && has("Shift"))) {
      return null;
    }

    const orderedModifiers = MODIFIERS.filter((modifier) => modifiers.includes(modifier));
    return [...orderedModifiers, key].join("+");
  }

  function validateShortcutPreferences(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new TypeError("La configuration des raccourcis est invalide.");
    }

    const defaults = defaultShortcutPreferences();
    const result = {};
    for (const { id, label } of DEFINITIONS) {
      const entry = value[id] === undefined ? defaults[id] : value[id];
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
        throw new TypeError(`Le raccourci « ${label} » est invalide.`);
      }
      if (entry.enabled !== undefined && typeof entry.enabled !== "boolean") {
        throw new TypeError(`L’activation du raccourci « ${label} » est invalide.`);
      }
      const accelerator = entry.accelerator === undefined
        ? defaults[id].accelerator
        : canonicalizeAccelerator(entry.accelerator);
      if (!accelerator) {
        throw new TypeError(`La combinaison du raccourci « ${label} » est invalide.`);
      }
      result[id] = {
        enabled: entry.enabled === undefined ? true : entry.enabled,
        accelerator
      };
    }

    const activeAccelerators = new Map();
    for (const { id, label } of DEFINITIONS) {
      const shortcut = result[id];
      if (!shortcut.enabled) continue;
      const previousLabel = activeAccelerators.get(shortcut.accelerator);
      if (previousLabel) {
        throw new TypeError(`« ${label} » et « ${previousLabel} » utilisent le même raccourci.`);
      }
      activeAccelerators.set(shortcut.accelerator, label);
    }
    return result;
  }

  function acceleratorFromKeyboardEvent(event) {
    if (!event || (!event.ctrlKey && !event.altKey && !event.shiftKey)) return null;
    const modifierKeys = ["Control", "Alt", "Shift", "Meta"];
    if (modifierKeys.includes(event.key)) return null;
    const modifiers = [];
    if (event.ctrlKey) modifiers.push("Ctrl");
    if (event.altKey) modifiers.push("Alt");
    if (event.shiftKey) modifiers.push("Shift");
    return canonicalizeAccelerator([...modifiers, event.key].join("+"));
  }

  function formatAccelerator(value) {
    const accelerator = canonicalizeAccelerator(value);
    if (!accelerator) return "Non défini";
    return accelerator.split("+").map((part) => ({
      Shift: "⇧",
      Return: "↵",
      Space: "Espace",
      Backspace: "Retour arrière",
      PageUp: "Page préc.",
      PageDown: "Page suiv."
    }[part] || part)).join(" ");
  }

  function toElectronAccelerator(shortcut) {
    if (!shortcut || shortcut.enabled !== true) return undefined;
    const accelerator = canonicalizeAccelerator(shortcut.accelerator);
    return accelerator
      ? accelerator.replace(/^Ctrl(?=\+)/, "CommandOrControl")
      : undefined;
  }

  root.AutoCounterShortcutLogic = Object.freeze({
    DEFINITIONS: Object.freeze(DEFINITIONS.map((definition) => Object.freeze({ ...definition }))),
    defaultShortcutPreferences,
    canonicalizeAccelerator,
    validateShortcutPreferences,
    acceleratorFromKeyboardEvent,
    formatAccelerator,
    toElectronAccelerator
  });

  if (typeof module !== "undefined" && module.exports) {
    module.exports = root.AutoCounterShortcutLogic;
  }
})(globalThis);
