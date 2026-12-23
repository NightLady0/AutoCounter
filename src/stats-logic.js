(function exposeStatsLogic(root) {
  const ACTIVITY_TYPES = ["copy", "confirm", "mistake"];

  function nonNegativeInteger(value) {
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
  }

  function secondsSince(startedAt, now = Date.now()) {
    const start = Date.parse(startedAt);
    if (Number.isNaN(start)) return 0;
    return Math.max(0, Math.floor((now - start) / 1000));
  }

  function summarize(state, now = Date.now()) {
    const lifetimeCopies = nonNegativeInteger(state.lifetimeCopies);
    const lifetimeConfirmed = nonNegativeInteger(state.lifetimeConfirmed);
    const lifetimeMistakes = nonNegativeInteger(state.lifetimeMistakes);
    const sessionsStarted = Math.max(1, nonNegativeInteger(state.sessionsStarted));
    const totalSessionSeconds = nonNegativeInteger(state.totalSessionSeconds) + secondsSince(state.sessionStartedAt, now);
    return {
      lifetimeCopies,
      lifetimeConfirmed,
      lifetimeMistakes,
      sessionsStarted,
      bestCount: nonNegativeInteger(state.bestCount),
      bestStreak: nonNegativeInteger(state.bestStreak),
      currentStreak: nonNegativeInteger(state.currentStreak),
      currentSessionSeconds: secondsSince(state.sessionStartedAt, now),
      totalSessionSeconds,
      confirmationRate: lifetimeCopies === 0 ? 0 : Math.round((lifetimeConfirmed / lifetimeCopies) * 100),
      errorRate: lifetimeCopies === 0 ? 0 : Math.round((lifetimeMistakes / lifetimeCopies) * 100),
      averageConfirmationsPerSession: Math.round((lifetimeConfirmed / sessionsStarted) * 10) / 10
    };
  }

  function buildActivity(events, days = 7, filter = "all", now = Date.now()) {
    if (![7, 30, 90].includes(days)) {
      throw new RangeError("La période doit être de 7, 30 ou 90 jours.");
    }
    if (!["all", ...ACTIVITY_TYPES].includes(filter)) {
      throw new TypeError("Le filtre d’activité est invalide.");
    }

    const end = new Date(now);
    end.setHours(0, 0, 0, 0);
    const start = new Date(end);
    start.setDate(start.getDate() - days + 1);
    const buckets = new Map();
    const series = [];
    const hours = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      label: `${String(hour).padStart(2, "0")} h`,
      copies: 0,
      confirmations: 0,
      mistakes: 0,
      total: 0
    }));
    for (let offset = 0; offset < days; offset += 1) {
      const date = new Date(start);
      date.setDate(start.getDate() + offset);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      const bucket = {
        key,
        label: new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short" }).format(date),
        copies: 0,
        confirmations: 0,
        mistakes: 0,
        total: 0
      };
      buckets.set(key, bucket);
      series.push(bucket);
    }

    const filteredEvents = [];
    for (const event of Array.isArray(events) ? events : []) {
      if (!event || !ACTIVITY_TYPES.includes(event.type)) continue;
      if (filter !== "all" && event.type !== filter) continue;
      const timestamp = Date.parse(event.at);
      if (Number.isNaN(timestamp) || timestamp > now || timestamp < start.getTime()) continue;
      const date = new Date(timestamp);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      const bucket = buckets.get(key);
      if (!bucket) continue;
      if (event.type === "copy") bucket.copies += 1;
      if (event.type === "confirm") bucket.confirmations += 1;
      if (event.type === "mistake") bucket.mistakes += 1;
      bucket.total += 1;
      const hourBucket = hours[date.getHours()];
      if (event.type === "copy") hourBucket.copies += 1;
      if (event.type === "confirm") hourBucket.confirmations += 1;
      if (event.type === "mistake") hourBucket.mistakes += 1;
      hourBucket.total += 1;
      filteredEvents.push({ ...event, timestamp });
    }

    const totals = series.reduce((result, bucket) => ({
      copies: result.copies + bucket.copies,
      confirmations: result.confirmations + bucket.confirmations,
      mistakes: result.mistakes + bucket.mistakes,
      total: result.total + bucket.total
    }), { copies: 0, confirmations: 0, mistakes: 0, total: 0 });
    const busiestDay = series.reduce((best, bucket) => bucket.total > best.total ? bucket : best, series[0] || null);
    const activeDays = series.filter((bucket) => bucket.total > 0).length;
    const busiestHourCount = Math.max(...hours.map((bucket) => bucket.total));
    const busiestHour = busiestHourCount === 0
      ? null
      : hours.find((bucket) => bucket.total === busiestHourCount).hour;

    return {
      series,
      totals,
      hours,
      activeDays,
      dailyAverage: Math.round((totals.total / days) * 10) / 10,
      busiestDay: busiestDay && busiestDay.total > 0 ? busiestDay : null,
      busiestHour,
      visibleEvents: filteredEvents.length
    };
  }

  root.AutoCounterStatsLogic = Object.freeze({ summarize, buildActivity, secondsSince });

  if (typeof module !== "undefined" && module.exports) {
    module.exports = root.AutoCounterStatsLogic;
  }
})(globalThis);
