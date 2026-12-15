const christmasStartsAt = Date.parse("2026-12-01T00:00:00-03:00");
const christmasEndsAt = Date.parse("2026-12-26T00:00:00-03:00");

export function isChristmasThemeActive(now = Date.now()) {
  return now >= christmasStartsAt && now < christmasEndsAt;
}
