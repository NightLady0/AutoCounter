const { EventEmitter } = require("node:events");
const {
  Client,
  Events,
  GatewayIntentBits,
  Partials,
  PermissionFlagsBits
} = require("discord.js");
const Logic = require("./discord-bot-logic.js");

const LOG_LEVELS = { DEBUG: 10, INFO: 20, WARNING: 30, ERROR: 40 };
const MAX_REACTION_CACHE = 200;

function gaussian(mean, standardDeviation) {
  if (standardDeviation === 0) return mean;
  const first = Math.max(Number.EPSILON, Math.random());
  const second = Math.random();
  return mean + standardDeviation * Math.sqrt(-2 * Math.log(first)) * Math.cos(2 * Math.PI * second);
}

function sleep(milliseconds, signal) {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve(false);
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", cancel);
      resolve(true);
    }, milliseconds);
    const cancel = () => {
      clearTimeout(timer);
      resolve(false);
    };
    signal.addEventListener("abort", cancel, { once: true });
  });
}

function withTimeout(promise, seconds) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("Le délai d’attente Discord a expiré.")), seconds * 1000);
    })
  ]).finally(() => clearTimeout(timer));
}

function safeErrorMessage(error, token) {
  const message = error instanceof Error ? error.message : String(error);
  return message.split(token).join("[jeton masqué]").slice(0, 500);
}

class DiscordBotCounter extends EventEmitter {
  constructor() {
    super();
    this.client = null;
    this.channel = null;
    this.config = null;
    this.started = false;
    this.pendingTask = null;
    this.stopTimer = null;
    this.reactionWaiters = new Map();
    this.reactionResults = new Map();
    this.ownTexts = [];
    this.knownBotIds = new Set();
    this.token = "";
    this.lastCount = 0;
    this.lastCountedByUserId = null;
    this.latestMessageId = "";
    this.lastSendTime = 0;
    this.status = this.#emptyStatus();
  }

  #emptyStatus(state = "disconnected", message = "Bot déconnecté") {
    return {
      state,
      message,
      username: "",
      guildName: "",
      channelName: "",
      lastCount: 0,
      sentTotal: 0,
      correctTotal: 0,
      mistakes: 0,
      startedAt: null
    };
  }

  getStatus() {
    return { ...this.status };
  }

  #setStatus(state, message, extra = {}) {
    this.status = { ...this.status, state, message, ...extra };
    this.emit("status", this.getStatus());
  }

  #log(level, message) {
    if (this.config && LOG_LEVELS[level] < LOG_LEVELS[this.config.logLevel]) return;
    const safeMessage = this.token ? String(message).split(this.token).join("[jeton masqué]") : String(message);
    const entry = {
      at: new Date().toISOString(),
      level,
      message: safeMessage.slice(0, 500),
      writeToFile: !this.config?.noLogFile
    };
    this.emit("log", entry);
  }

  async start(tokenValue, configValue) {
    if (this.client) throw new Error("Un bot est déjà connecté pour ce compte Discord.");
    const config = Logic.validateConfig(configValue);
    const token = Logic.validateToken(tokenValue);
    this.config = config;
    this.token = token;
    this.knownBotIds = new Set(config.botIds.length ? config.botIds : Logic.KNOWN_COUNTING_BOT_IDS);
    this.status = this.#emptyStatus("connecting", "Connexion au bot Discord…");
    this.emit("status", this.getStatus());

    const client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildMessageReactions,
        GatewayIntentBits.GuildMessageTyping,
        GatewayIntentBits.MessageContent
      ],
      partials: [Partials.Channel, Partials.Message, Partials.Reaction, Partials.User]
    });
    this.client = client;

    client.on(Events.ClientReady, () => {
      void this.#onReady().catch((error) => this.#fail(error, token));
    });
    client.on(Events.MessageCreate, (message) => {
      void this.#onMessage(message).catch((error) => this.#log("ERROR", `Traitement du message impossible : ${safeErrorMessage(error, token)}`));
    });
    client.on(Events.MessageReactionAdd, (reaction, user) => {
      void this.#onReaction(reaction, user).catch((error) => this.#log("WARNING", `Réaction ignorée : ${safeErrorMessage(error, token)}`));
    });
    client.on(Events.TypingStart, (typing) => this.#onTyping(typing));
    client.on(Events.Error, (error) => this.#log("ERROR", `Erreur de connexion Discord : ${safeErrorMessage(error, token)}`));
    client.on(Events.ShardDisconnect, () => {
      if (this.client === client) this.#setStatus("paused", "Connexion Discord interrompue; reconnexion automatique en cours.");
    });
    client.on(Events.ShardResume, () => {
      if (this.client === client) this.#setStatus("running", "Connexion Discord rétablie.");
    });

    try {
      await client.login(token);
      this.#log("INFO", "Authentification Discord acceptée; attente de la disponibilité du bot.");
      return this.getStatus();
    } catch (error) {
      await this.#destroyConnection();
      this.#setStatus("error", `Connexion impossible : ${safeErrorMessage(error, token)}`);
      this.#log("ERROR", this.status.message);
      throw new Error(this.status.message);
    }
  }

  async #onReady() {
    if (this.started || !this.client || !this.config) return;
    if (!this.client.user.bot) {
      throw new Error("Le jeton fourni appartient à un compte utilisateur. Seuls les comptes bot Discord officiels sont acceptés.");
    }
    const channel = await this.client.channels.fetch(this.config.channelId);
    if (!channel || !channel.isTextBased() || !channel.guild) {
      throw new Error("Salon introuvable ou non textuel; vérifiez son ID et l’accès du bot.");
    }
    if (channel.guild.id !== this.config.guildId) {
      throw new Error("Le salon n’appartient pas au serveur configuré.");
    }

    const permissions = channel.permissionsFor(this.client.user);
    const requiredPermissions = [
      PermissionFlagsBits.ViewChannel,
      PermissionFlagsBits.ReadMessageHistory
    ];
    if (!this.config.dryRun) requiredPermissions.push(PermissionFlagsBits.SendMessages);
    if (!permissions || requiredPermissions.some((permission) => !permissions.has(permission))) {
      throw new Error("Le bot doit avoir accès au salon, lire l’historique et, hors simulation, envoyer des messages.");
    }

    this.channel = channel;
    this.started = true;
    this.latestMessageId = "";
    this.lastCount = 0;
    this.lastCountedByUserId = null;
    const user = this.client.user;
    this.#setStatus("running", `Prêt dans #${channel.name}.`, {
      username: user?.tag || user?.username || "Bot Discord",
      guildName: channel.guild.name,
      channelName: channel.name,
      startedAt: new Date().toISOString(),
      lastCount: 0
    });
    this.#log("INFO", `Prêt : ${this.status.username} sur #${channel.name} (${channel.guild.name}).`);

    if (this.config.runFor > 0) {
      this.stopTimer = setTimeout(() => {
        this.#log("INFO", "Durée maximale écoulée; arrêt du bot.");
        void this.stop("Durée maximale écoulée.");
      }, this.config.runFor * 60_000);
    }

    if (this.config.startAt > 0) {
      this.lastCount = this.config.startAt - 1;
      this.#publishCount();
      this.#schedule(this.config.startAt);
    } else {
      try {
        await this.#resumeFromHistory();
      } catch (error) {
        this.#log("ERROR", `Lecture de l’historique impossible : ${safeErrorMessage(error, this.token)}`);
      }
    }
  }

  async #findBotResult(message) {
    for (const reaction of message.reactions.cache.values()) {
      const result = Logic.reactionResult(reaction.emoji.toString());
      if (!result || result === "warning") continue;
      const users = await reaction.users.fetch({ limit: 100 });
      for (const user of users.values()) {
        if (this.knownBotIds.has(user.id) || (!this.config.botIds.length && user.bot)) {
          if (!this.knownBotIds.has(user.id)) {
            this.knownBotIds.add(user.id);
            this.#log("INFO", `Bot de comptage détecté : ${user.username} (${user.id}).`);
          }
          return result;
        }
      }
    }
    return null;
  }

  async #resumeFromHistory() {
    const messages = await this.channel.messages.fetch({ limit: 30 });
    for (const message of messages.values()) {
      const count = Logic.parseCount(message.content);
      if (count === null || (this.config.noVerify && message.content.trim().split(/\s+/).length !== 1)) continue;
      const result = this.config.noVerify ? "correct" : await this.#findBotResult(message);
      if (!result) continue;
      if (this.latestMessageId && !Logic.isNewerSnowflake(message.id, this.latestMessageId)) return;
      this.latestMessageId = message.id;
      const wrong = result === "wrong";
      this.lastCount = wrong ? 0 : count;
      this.lastCountedByUserId = wrong ? null : message.author.id;
      if (this.lastCountedByUserId === this.client.user.id && !this.config.followMe) {
        this.#log("INFO", `Le dernier nombre (${count}) appartient au bot; attente d’un autre participant.`);
        return;
      }
      this.#log("INFO", `Reprise de l’historique; prochain nombre ${this.lastCount + 1}.`);
      this.#publishCount();
      this.#schedule(this.lastCount + 1);
      return;
    }
    this.#log("WARNING", "Aucun nombre reconnu dans les 30 derniers messages; définissez un nombre de départ ou activez le mode sans vérification.");
  }

  #publishCount() {
    this.#setStatus(this.status.state, this.status.message, { lastCount: this.lastCount });
  }

  #cancelPending() {
    if (!this.pendingTask) return;
    clearTimeout(this.pendingTask.timer);
    this.pendingTask.controller.abort();
    this.pendingTask = null;
    this.#log("INFO", "Envoi en attente annulé.");
  }

  #schedule(count, extraWait = 0) {
    this.#cancelPending();
    if (this.config.stopAt > 0 && count > this.config.stopAt) {
      this.#setStatus("complete", `Objectif ${this.config.stopAt} atteint.`);
      this.#log("INFO", `Objectif ${this.config.stopAt} atteint; aucun nouvel envoi programmé.`);
      return;
    }

    const delay = Math.max(0.01, gaussian(this.config.delayTimeMean, this.config.delayTimeSd));
    const typingTime = Math.max(0.01, gaussian(this.config.typingTimeMean, this.config.typingTimeSd));
    const cooldown = this.lastSendTime + this.config.minInterval * 1000 - Date.now();
    const wait = Math.max(extraWait * 1000 + delay * 1000, cooldown, 0);
    const controller = new AbortController();
    const task = { controller, timer: null, typingTime, sent: false };
    task.timer = setTimeout(() => {
      void this.#sendCount(count, task).catch((error) => this.#log("ERROR", `Envoi impossible : ${error.message}`));
    }, wait);
    this.pendingTask = task;
    this.#setStatus("running", `Prochain envoi préparé : ${count}.`);
  }

  async #sendCount(count, task) {
    if (task.controller.signal.aborted || this.pendingTask !== task) return;
    if (this.config.dryRun) {
      try {
        const text = Logic.formatCount(count, this.config);
        this.#log("INFO", `[SIMULATION] Envoi simulé : ${text}.`);
        this.pendingTask = null;
      } catch (error) {
        if (this.pendingTask === task) this.pendingTask = null;
        throw error;
      }
      return;
    }

    let text = "";
    try {
      text = Logic.formatCount(count, this.config);
      this.ownTexts.push(text);
      await withTimeout(this.channel.sendTyping(), this.config.timeout);
      const readyToSend = await sleep(task.typingTime * 1000, task.controller.signal);
      if (!readyToSend || this.pendingTask !== task) {
        this.#removeOwnText(text);
        return;
      }
      const sent = await withTimeout(this.channel.send(text), this.config.timeout);
      task.sent = true;
      this.pendingTask = null;
      this.lastCountedByUserId = this.client.user.id;
      this.lastSendTime = Date.now();
      this.status.sentTotal += 1;
      this.#setStatus("running", `Envoyé : ${text}.`, { sentTotal: this.status.sentTotal });
      this.#log("INFO", `Envoyé : ${text}.`);

      const result = await this.#waitForResult(sent);
      if (result === "correct") {
        this.status.correctTotal += 1;
        this.lastCount = Math.max(this.lastCount, count);
        this.#log("INFO", `${count} validé.`);
      } else if (result === "wrong") {
        this.status.mistakes += 1;
        this.lastCount = 0;
        this.lastCountedByUserId = null;
        this.#log("WARNING", `${count} refusé (${this.status.mistakes} erreur(s)).`);
      } else if (!result) {
        this.#log("WARNING", `Aucune réaction reconnue après ${this.config.timeout} seconde(s). Vérifiez les IDs des bots de comptage.`);
      }
      this.#publishCount();

      if (result === "wrong" && this.config.maxMistakes > 0 && this.status.mistakes >= this.config.maxMistakes) {
        await this.stop(`Arrêt après ${this.status.mistakes} erreur(s).`);
        return;
      }
      if (this.config.maxSends > 0 && this.status.sentTotal >= this.config.maxSends) {
        await this.stop(`Limite de ${this.config.maxSends} envois atteinte.`);
      }
    } catch (error) {
      if (text) this.#removeOwnText(text);
      if (this.pendingTask === task) this.pendingTask = null;
      throw error;
    }
  }

  #removeOwnText(text) {
    const index = this.ownTexts.indexOf(text);
    if (index >= 0) this.ownTexts.splice(index, 1);
  }

  #waitForResult(message) {
    if (this.config.noVerify) {
      return Promise.resolve("correct");
    }
    const cached = this.reactionResults.get(message.id);
    if (cached) {
      this.reactionResults.delete(message.id);
      return Promise.resolve(cached);
    }
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.reactionWaiters.delete(message.id);
        resolve(null);
      }, this.config.timeout * 1000);
      this.reactionWaiters.set(message.id, {
        resolve: (result) => {
          clearTimeout(timer);
          this.reactionWaiters.delete(message.id);
          resolve(result);
        }
      });
    });
  }

  async #onReaction(reaction, user) {
    if (reaction.partial) await reaction.fetch();
    if (reaction.message.partial) await reaction.message.fetch();
    if (user.partial) user = await user.fetch();
    if (!this.config || reaction.message.channelId !== this.config.channelId) return;
    const result = Logic.reactionResult(reaction.emoji.toString());
    if (!result) return;
    const isConfiguredBot = this.knownBotIds.has(user.id);
    const isDetectedBot = !this.config.botIds.length && user.bot;
    if (!isConfiguredBot && !isDetectedBot) return;
    if (isDetectedBot && !isConfiguredBot) {
      this.knownBotIds.add(user.id);
      this.#log("INFO", `Bot de comptage détecté : ${user.username} (${user.id}).`);
    }

    const waiter = this.reactionWaiters.get(reaction.message.id);
    if (waiter) {
      waiter.resolve(result);
      return;
    }
    this.reactionResults.set(reaction.message.id, result);
    while (this.reactionResults.size > MAX_REACTION_CACHE) {
      this.reactionResults.delete(this.reactionResults.keys().next().value);
    }
  }

  async #onMessage(message) {
    if (!this.config || message.channelId !== this.config.channelId) return;
    if (message.author.id === this.client.user.id) {
      const ownIndex = this.ownTexts.indexOf(message.content);
      if (ownIndex >= 0) {
        this.ownTexts.splice(ownIndex, 1);
        return;
      }
      if (!this.config.followMe) return;
    } else if (this.config.ignoreUserIds.includes(message.author.id)) {
      this.#log("DEBUG", `Message de l’utilisateur ignoré ${message.author.id}.`);
      return;
    }

    const count = Logic.parseCount(message.content);
    if (count === null || (this.config.noVerify && message.content.trim().split(/\s+/).length !== 1)) return;
    const result = this.config.noVerify ? "correct" : await this.#waitForResult(message);
    if (!result || result === "warning") return;
    if (this.latestMessageId && !Logic.isNewerSnowflake(message.id, this.latestMessageId)) return;
    this.latestMessageId = message.id;

    if (result === "wrong") {
      this.lastCount = 0;
      this.lastCountedByUserId = null;
    } else {
      this.lastCount = count;
      this.lastCountedByUserId = message.author.id;
    }
    this.#log("INFO", `Prochain nombre : ${this.lastCount + 1}.`);
    this.#publishCount();
    this.#schedule(this.lastCount + 1);
  }

  #onTyping(typing) {
    if (!this.config || typing.channel.id !== this.config.channelId) return;
    const userId = typing.user.id;
    if (userId === this.client.user.id
      || userId === this.lastCountedByUserId
      || this.config.ignoreUserIds.includes(userId)) return;
    if (this.pendingTask && !this.pendingTask.sent) {
      this.#log("INFO", "Un participant écrit; report de l’envoi.");
      this.#schedule(this.lastCount + 1, this.config.typingGrace);
    }
  }

  async #fail(error, token) {
    const message = `Connexion au salon impossible : ${safeErrorMessage(error, token)}`;
    this.#log("ERROR", message);
    await this.#destroyConnection();
    this.#setStatus("error", message);
  }

  async #destroyConnection() {
    this.#cancelPending();
    if (this.stopTimer) clearTimeout(this.stopTimer);
    this.stopTimer = null;
    for (const waiter of this.reactionWaiters.values()) waiter.resolve(null);
    this.reactionWaiters.clear();
    this.reactionResults.clear();
    const client = this.client;
    this.client = null;
    this.channel = null;
    this.started = false;
    this.token = "";
    this.ownTexts = [];
    if (client) {
      client.removeAllListeners();
      client.destroy();
    }
  }

  async stop(message = "Bot arrêté.") {
    const hadConnection = Boolean(this.client);
    await this.#destroyConnection();
    if (hadConnection) this.#log("INFO", message);
    this.#setStatus("disconnected", message);
    return this.getStatus();
  }
}

module.exports = DiscordBotCounter;
