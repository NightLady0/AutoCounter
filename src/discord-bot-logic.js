const KNOWN_COUNTING_BOT_IDS = ["318312854816161792"];
const MATH_MODES = ["none", "random", "binary", "hex", "addition", "sqrt", "sixseven"];
const RANDOM_STYLES = ["binary", "hex", "addition", "sqrt"];

const DEFAULT_CONFIG = Object.freeze({
  guildId: "",
  channelId: "",
  botIds: [],
  ignoreUserIds: [],
  timeout: 10,
  delayTimeMean: 0.5,
  delayTimeSd: 0.5,
  typingTimeMean: 0.2,
  typingTimeSd: 0.1,
  typingGrace: 10,
  minInterval: 2,
  startAt: 0,
  stopAt: 0,
  maxSends: 100,
  runFor: 60,
  maxMistakes: 1,
  mathMode: "none",
  mathProbability: 1,
  followMe: false,
  noVerify: false,
  dryRun: false,
  logLevel: "INFO",
  noLogFile: false
});

function safeFactorial(value) {
  if (!Number.isInteger(value) || value < 0 || value > 100) {
    throw new RangeError("La factorielle accepte uniquement un entier de 0 à 100.");
  }
  let result = 1;
  for (let factor = 2; factor <= value; factor += 1) result *= factor;
  return result;
}

function roundLikePython(value) {
  const lower = Math.floor(value);
  const fraction = value - lower;
  if (Math.abs(fraction - 0.5) < Number.EPSILON * Math.max(1, Math.abs(value))) {
    return lower % 2 === 0 ? lower : lower + 1;
  }
  return Math.round(value);
}

const SAFE_MATH_FUNCTIONS = new Map([
  ...[
    "abs", "acos", "acosh", "asin", "asinh", "atan", "atanh", "atan2", "cbrt",
    "ceil", "cos", "cosh", "exp", "expm1", "floor", "hypot", "log", "log10",
    "log1p", "log2", "max", "min", "pow", "sign", "sin", "sinh", "sqrt",
    "tan", "tanh", "trunc"
  ].map((name) => [name, Math[name].bind(Math)]),
  ["fabs", Math.abs],
  ["factorial", safeFactorial],
  ["fac", safeFactorial],
  ["round", roundLikePython],
  ["degrees", (value) => value * 180 / Math.PI],
  ["radians", (value) => value * Math.PI / 180],
  ["isfinite", Number.isFinite],
  ["isinf", (value) => !Number.isFinite(value) && !Number.isNaN(value)],
  ["isnan", Number.isNaN],
  ["copysign", (value, sign) => Math.abs(value) * (sign < 0 ? -1 : 1)]
]);

function evaluateArithmetic(source) {
  const tokens = [];
  let offset = 0;
  while (offset < source.length) {
    const remaining = source.slice(offset);
    const match = /^\s*(?:(\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|([A-Za-z_]\w*)|(\*\*|\/\/|[()+\-*/%^,]))/.exec(remaining);
    if (!match) throw new SyntaxError("Expression mathématique non reconnue.");
    offset += match[0].length;
    const token = match[1] !== undefined
      ? { type: "number", value: match[0].trim() }
      : match[2] !== undefined
        ? { type: "name", value: match[2] }
        : { type: "operator", value: match[3] };
    tokens.push(token);
    if (tokens.length > 100) throw new RangeError("Expression mathématique trop complexe.");
  }

  let index = 0;
  let depth = 0;
  const current = () => tokens[index];
  const accept = (value) => {
    if (current()?.value !== value) return false;
    index += 1;
    return true;
  };
  const requireToken = (value) => {
    if (!accept(value)) throw new SyntaxError(`Opérateur « ${value} » attendu.`);
  };
  const enterDepth = () => {
    depth += 1;
    if (depth > 32) throw new RangeError("Expression mathématique trop imbriquée.");
  };
  const leaveDepth = () => {
    depth -= 1;
  };

  function parsePrimary() {
    const token = current();
    if (!token) throw new SyntaxError("Valeur manquante dans l’expression.");
    if (token.type === "number") {
      index += 1;
      return Number(token.value);
    }
    if (accept("(")) {
      enterDepth();
      const value = parseAdditive();
      requireToken(")");
      leaveDepth();
      return value;
    }
    if (token.type !== "name") throw new SyntaxError("Valeur mathématique attendue.");
    index += 1;
    if (accept("(")) {
      enterDepth();
      const args = [];
      if (!accept(")")) {
        do {
          args.push(parseAdditive());
          if (args.length > 10) throw new RangeError("Trop d’arguments dans l’expression.");
        } while (accept(","));
        requireToken(")");
      }
      leaveDepth();
      const fn = SAFE_MATH_FUNCTIONS.get(token.value.toLowerCase());
      if (!fn) throw new SyntaxError(`Fonction mathématique inconnue : ${token.value}.`);
      return fn(...args);
    }
    if (token.value.toLowerCase() === "pi") return Math.PI;
    if (token.value.toLowerCase() === "e") return Math.E;
    throw new SyntaxError(`Nom mathématique inconnu : ${token.value}.`);
  }

  function parseUnary() {
    if (accept("+")) {
      enterDepth();
      const value = parseUnary();
      leaveDepth();
      return value;
    }
    if (accept("-")) {
      enterDepth();
      const value = -parseUnary();
      leaveDepth();
      return value;
    }
    return parsePower();
  }

  function parsePower() {
    const base = parsePrimary();
    if (accept("^") || accept("**")) {
      const exponent = parseUnary();
      if (Math.abs(exponent) > 1024) throw new RangeError("Exposant trop grand.");
      return Math.pow(base, exponent);
    }
    return base;
  }

  function parseMultiplicative() {
    let value = parseUnary();
    while (["*", "/", "//", "%"].includes(current()?.value)) {
      const operator = current().value;
      index += 1;
      const right = parseUnary();
      if (operator === "*") value *= right;
      else if (operator === "/") value /= right;
      else if (operator === "//") value = Math.floor(value / right);
      else value %= right;
    }
    return value;
  }

  function parseAdditive() {
    let value = parseMultiplicative();
    while (current()?.value === "+" || current()?.value === "-") {
      const operator = current().value;
      index += 1;
      const right = parseMultiplicative();
      value = operator === "+" ? value + right : value - right;
    }
    return value;
  }

  const result = parseAdditive();
  if (index !== tokens.length) throw new SyntaxError("Caractères inattendus dans l’expression.");
  return result;
}

function normalizeIdList(value, label) {
  const values = Array.isArray(value) ? value : String(value || "").split(",");
  const normalized = [...new Set(values.map((item) => String(item).trim()).filter(Boolean))];
  if (normalized.length > 20 || normalized.some((item) => !/^\d{17,20}$/.test(item))) {
    throw new TypeError(`${label} : utilisez au maximum 20 identifiants Discord de 17 à 20 chiffres, séparés par des virgules.`);
  }
  return normalized;
}

function boundedNumber(value, name, minimum, maximum, integer = false) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < minimum || parsed > maximum || (integer && !Number.isInteger(parsed))) {
    throw new TypeError(`${name} doit être compris entre ${minimum} et ${maximum}${integer ? " (entier)" : ""}.`);
  }
  return parsed;
}

function validateConfig(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError("La configuration du bot Discord est invalide.");
  }
  const source = { ...DEFAULT_CONFIG, ...value };

  const config = {
    guildId: String(source.guildId || "").trim(),
    channelId: String(source.channelId || "").trim(),
    botIds: normalizeIdList(source.botIds, "IDs des bots de comptage"),
    ignoreUserIds: normalizeIdList(source.ignoreUserIds, "IDs des utilisateurs ignorés"),
    timeout: boundedNumber(source.timeout, "Le délai d’attente", 1, 120),
    delayTimeMean: boundedNumber(source.delayTimeMean, "Le délai moyen", 0, 60),
    delayTimeSd: boundedNumber(source.delayTimeSd, "L’écart du délai", 0, 60),
    typingTimeMean: boundedNumber(source.typingTimeMean, "La durée de saisie", 0, 60),
    typingTimeSd: boundedNumber(source.typingTimeSd, "L’écart de saisie", 0, 60),
    typingGrace: boundedNumber(source.typingGrace, "Le délai de report", 0, 300),
    minInterval: boundedNumber(source.minInterval, "L’intervalle minimum", 2, 600),
    startAt: boundedNumber(source.startAt, "Le nombre de départ", 0, Number.MAX_SAFE_INTEGER, true),
    stopAt: boundedNumber(source.stopAt, "L’objectif d’arrêt", 0, Number.MAX_SAFE_INTEGER, true),
    maxSends: boundedNumber(source.maxSends, "La limite d’envois", 0, 500, true),
    runFor: boundedNumber(source.runFor, "La durée de session", 0, 240),
    maxMistakes: boundedNumber(source.maxMistakes, "La limite d’erreurs", 0, 100, true),
    mathMode: String(source.mathMode || "none"),
    mathProbability: boundedNumber(source.mathProbability, "La probabilité de format mathématique", 0, 1),
    followMe: source.followMe === true,
    noVerify: source.noVerify === true,
    dryRun: source.dryRun === true,
    logLevel: String(source.logLevel || "INFO"),
    noLogFile: source.noLogFile === true
  };

  if (!/^\d{17,20}$/.test(config.guildId) || !/^\d{17,20}$/.test(config.channelId)) {
    throw new TypeError("Les IDs du serveur et du salon doivent contenir de 17 à 20 chiffres.");
  }
  if (!MATH_MODES.includes(config.mathMode)) {
    throw new TypeError("Le format mathématique sélectionné n’est pas reconnu.");
  }
  if (!["DEBUG", "INFO", "WARNING", "ERROR"].includes(config.logLevel)) {
    throw new TypeError("Le niveau de journalisation sélectionné n’est pas reconnu.");
  }
  if (config.stopAt === 0 && config.maxSends === 0 && config.runFor === 0) {
    throw new TypeError("Définissez au moins une limite : objectif, nombre d’envois ou durée.");
  }
  return config;
}

function validateToken(value) {
  if (typeof value !== "string" || value.trim().length < 20 || value.trim().length > 512 || /\s/.test(value.trim())) {
    throw new TypeError("Le jeton de bot Discord est absent ou invalide.");
  }
  return value.trim();
}

function parseCount(content) {
  const firstWord = String(content || "").trim().split(/\s+/, 1)[0] || "";
  if (!firstWord || firstWord.length > 200) return null;

  try {
    let value;
    if (/^0b[01]+$/i.test(firstWord)) value = Number.parseInt(firstWord.slice(2), 2);
    else if (/^0x[\da-f]+$/i.test(firstWord)) value = Number.parseInt(firstWord.slice(2), 16);
    else value = evaluateArithmetic(firstWord);
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > Number.MAX_SAFE_INTEGER) {
      return null;
    }
    const rounded = roundLikePython(value);
    return Number.isSafeInteger(rounded) ? rounded : null;
  } catch {
    return null;
  }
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
      if (groups > 2000) throw new RangeError("Le format par 67 dépasserait 2 000 groupes.");
      const parts = Array(groups).fill("67");
      const remainder = count % 67;
      if (remainder > 0) parts.push(String(remainder));
      return parts.join("+") || "0";
    }
    default:
      return String(count);
  }
}

function formatCount(count, config, random = Math.random) {
  if (!Number.isSafeInteger(count) || count < 0) {
    throw new RangeError("Le nombre à formater doit être un entier positif valide.");
  }
  if (config.mathMode === "none" || random() >= config.mathProbability) return String(count);
  const mode = config.mathMode === "random"
    ? RANDOM_STYLES[Math.min(RANDOM_STYLES.length - 1, Math.floor(random() * RANDOM_STYLES.length))]
    : config.mathMode;
  return formatStyle(count, mode);
}

function reactionResult(emoji) {
  const normalized = String(emoji).replace(/\uFE0F/g, "");
  if (["✅", "☑", "💯"].includes(normalized)) return "correct";
  if (normalized === "❌") return "wrong";
  if (normalized === "⚠") return "warning";
  return null;
}

function isNewerSnowflake(candidate, previous) {
  if (!previous) return true;
  return BigInt(candidate) > BigInt(previous);
}

module.exports = Object.freeze({
  DEFAULT_CONFIG,
  KNOWN_COUNTING_BOT_IDS,
  MATH_MODES,
  formatCount,
  isNewerSnowflake,
  normalizeIdList,
  parseCount,
  reactionResult,
  validateConfig,
  validateToken
});
