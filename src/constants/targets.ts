export const DEFAULT_WEEKLY_TARGET = 150000;

/**
 * Calculates the total number of calendar weeks spanning a given month.
 * @param date Any Date within the month (defaults to current date)
 */
export function getWeeksInMonth(date: Date = new Date()): number {
  const year = date.getFullYear();
  const month = date.getMonth(); // 0-indexed
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);

  // Monday-based start of week (0 = Mon, 1 = Tue, ..., 6 = Sun)
  const dayOfWeek = (firstDay.getDay() + 6) % 7;
  const totalDays = lastDay.getDate();

  return Math.ceil((dayOfWeek + totalDays) / 7);
}

/**
 * Calculates the monthly revenue target based on the number of weeks in the current month.
 * @param date Any Date within the month (defaults to current date)
 */
export function getMonthlyTarget(date: Date = new Date()): number {
  return getWeeksInMonth(date) * DEFAULT_WEEKLY_TARGET;
}
