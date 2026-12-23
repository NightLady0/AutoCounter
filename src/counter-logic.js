(function exposeCounterLogic(root) {
  const MATH_MODES = ["none", "random", "addition", "sqrt", "binary", "hex", "sixseven"];
  const RANDOM_STYLES = ["binary", "hex", "addition", "sqrt"];

  const DEFAULT_STATE = {
    lastCount: 0,
    step: 1,
    resetTo: 0,
    stopAt: 0,
    maxCopies: 0,
    mathMode: "none",
    probability: 1,
    continueAfterError: false,
    copies: 0,
    confirmed: 0,
    mistakes: 0,
    lifetimeCopies: 0,
    lifetimeConfirmed: 0,
    lifetimeMistakes: 0,
    sessionsStarted: 1,
    bestCount: 0,
    currentStreak: 0,
    bestStreak: 0,
    totalSessionSeconds: 0,
    events: [],
    pendingCount: null,
    paused: false,
    sessionStartedAt: new Date().toISOString()
  };

  function safeInteger(value, fallback = 0, minimum = 0) {
    const parsed = Number(value);
    return Number.isSafeInteger(parsed) && parsed >= minimum ? parsed : fallback;
  }

  function cleanState(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return { ...DEFAULT_STATE, events: [] };
    }

    const probability = Number(value.probability);
    const startedAt = typeof value.sessionStartedAt === "string"
      && !Number.isNaN(Date.parse(value.sessionStartedAt))
      ? value.sessionStartedAt
      : DEFAULT_STATE.sessionStartedAt;
    const events = Array.isArray(value.events)
      ? value.events
          .filter((event) => event && typeof event.label === "string" && typeof event.at === "string")
          .slice(0, 500)
          .map((event) => ({
            type: ["copy", "confirm", "mistake", "session", "settings", "activity"].includes(event.type)
              ? event.type
              : "activity",
            label: event.label.slice(0, 180),
            count: Number.isSafeInteger(event.count) && event.count >= 0 ? event.count : null,
            value: typeof event.value === "string" ? event.value.slice(0, 180) : "",
            at: event.at
          }))
      : [];
    const copies = safeInteger(value.copies);
    const confirmed = safeInteger(value.confirmed);
    const mistakes = safeInteger(value.mistakes);
    const copyEvents = events.filter((event) => event.type === "copy").length;
    const confirmEvents = events.filter((event) => event.type === "confirm");
    const mistakeEvents = events.filter((event) => event.type === "mistake").length;
    const previousSessions = events.filter((event) =>
      event.type === "session" && event.label === "Nouvelle session démarrée"
    ).length;
    let derivedCurrentStreak = 0;
    for (const event of events) {
      if (event.type === "mistake"
        || (event.type === "session" && event.label === "Nouvelle session démarrée")) break;
      if (event.type === "confirm") derivedCurrentStreak += 1;
    }
    let derivedBestStreak = 0;
    let currentDerivedStreak = 0;
    for (const event of events.slice().reverse()) {
      if (event.type === "confirm") {
        currentDerivedStreak += 1;
        derivedBestStreak = Math.max(derivedBestStreak, currentDerivedStreak);
      } else if (event.type === "mistake"
        || (event.type === "session" && event.label === "Nouvelle session démarrée")) {
        currentDerivedStreak = 0;
      }
    }
    const bestEventCount = confirmEvents.reduce((best, event) => Math.max(best, event.count || 0), 0);

    return {
      lastCount: safeInteger(value.lastCount),
      step: safeInteger(value.step, 1, 1),
      resetTo: safeInteger(value.resetTo),
      stopAt: safeInteger(value.stopAt),
      maxCopies: safeInteger(value.maxCopies),
      mathMode: MATH_MODES.includes(value.mathMode) ? value.mathMode : "none",
      probability: Number.isFinite(probability) ? Math.min(1, Math.max(0, probability)) : 1,
      continueAfterError: value.continueAfterError === true,
      copies,
      confirmed,
      mistakes,
      lifetimeCopies: safeInteger(value.lifetimeCopies, Math.max(copies, copyEvents)),
      lifetimeConfirmed: safeInteger(value.lifetimeConfirmed, Math.max(confirmed, confirmEvents.length)),
      lifetimeMistakes: safeInteger(value.lifetimeMistakes, Math.max(mistakes, mistakeEvents)),
      sessionsStarted: safeInteger(value.sessionsStarted, Math.max(1, previousSessions + 1), 1),
      bestCount: safeInteger(value.bestCount, Math.max(safeInteger(value.lastCount), bestEventCount)),
      currentStreak: safeInteger(value.currentStreak, derivedCurrentStreak),
      bestStreak: safeInteger(value.bestStreak, derivedBestStreak),
      totalSessionSeconds: safeInteger(value.totalSessionSeconds),
      events,
      pendingCount: value.pendingCount === null || value.pendingCount === undefined
        ? null
        : safeInteger(value.pendingCount, null),
      paused: value.paused === true,
      sessionStartedAt: startedAt
    };
  }

  function nextCount(state) {
    return state.lastCount + state.step;
  }

  function canCopy(state) {
    const count = nextCount(state);
    return !state.paused
      && state.pendingCount === null
      && Number.isSafeInteger(count)
      && (state.stopAt === 0 || count <= state.stopAt)
      && (state.maxCopies === 0 || state.copies < state.maxCopies);
  }

  function formatStyle(count, style) {
    switch (style) {
      case "binary":
        return `0b${count.toString(2)}`;
      case "hex":
        return `0x${count.toString(16)}`;
      case "addition":
        return `${Math.floor(count / 2)}+${count - Math.floor(count / 2)}`;
      case "sqrt": {
        const integer = BigInt(count);
        return `sqrt(${integer * integer})`;
      }
      case "sixseven": {
        const groups = Math.floor(count / 67);
        if (groups > 2000) {
          throw new RangeError("Ce format créerait un texte trop long (maximum : 2 000 groupes).");
        }
        const parts = Array(groups).fill("67");
        const remainder = count % 67;
        if (remainder > 0) parts.push(String(remainder));
        return parts.join("+") || "0";
      }
      default:
        return String(count);
    }
  }

  function formatCount(count, state, randomize = false, random = Math.random) {
    if (!Number.isSafeInteger(count) || count < 0) {
      throw new RangeError("Le nombre à formater doit être un entier positif valide.");
    }
    if (state.mathMode === "none") return String(count);
    if (randomize && random() >= state.probability) return String(count);

    const mode = state.mathMode === "random"
      ? RANDOM_STYLES[Math.min(RANDOM_STYLES.length - 1, Math.floor(random() * RANDOM_STYLES.length))]
      : state.mathMode;
    return formatStyle(count, mode);
  }

  root.AutoCounterLogic = Object.freeze({
    DEFAULT_STATE,
    MATH_MODES,
    cleanState,
    safeInteger,
    nextCount,
    canCopy,
    formatCount
  });

  if (typeof module !== "undefined" && module.exports) {
    module.exports = root.AutoCounterLogic;
  }
})(globalThis);
