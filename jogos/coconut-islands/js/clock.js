// Game clock. Daytime hours run slower than night ones (CONFIG.time).
const gameTime = { day: 1, hour: CONFIG.time.start }; // saved state

function isDaytime(hour) {
  return hour >= CONFIG.time.sunrise && hour < CONFIG.time.sunset;
}

// Sun direction at a given hour: rises at +x (east), peaks toward -z, sets at -x; below the horizon at night.
function sunDirAt(hour, out) {
  const T = CONFIG.time;
  const day = T.sunset - T.sunrise;
  const h = (hour - T.sunrise + 24) % 24; // hours since sunrise
  // Day maps to 0..π, night to π..2π.
  const a = h < day ? h / day * Math.PI : Math.PI * (1 + (h - day) / (24 - day));
  const up = Math.sin(a);
  return out.set(Math.cos(a), up * Math.sin(T.sunPeak), -up * Math.cos(T.sunPeak)).normalize();
}

function updateClock(dt) {
  const T = CONFIG.time;
  const day = T.sunset - T.sunrise;
  const hoursPerSecond = isDaytime(gameTime.hour) ? day / (T.dayMinutes * 60) : (24 - day) / (T.nightMinutes * 60);
  const rate = keysDown.has('KeyT') ? T.debugRate : 1;
  advanceClock(hoursPerSecond * rate * dt);
}

function advanceClock(hours) {
  gameTime.hour += hours;
  if (gameTime.hour >= 24) {
    gameTime.hour -= 24;
    gameTime.day++;
  }
}
