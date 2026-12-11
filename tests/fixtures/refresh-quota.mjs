// Offline review fixture. No network, timers, or persistent storage.
// Count simulated refresh attempts. Never exceed the daily cap, including retries.
export function simulateRefresh(usedToday, dailyCap, outcomes) {
  let attempts = 0;
  for (const success of outcomes) {
    if (usedToday + attempts > dailyCap) break;
    attempts += 1;
    if (success) break;
  }
  return { attempts, usedToday: usedToday + attempts };
}
