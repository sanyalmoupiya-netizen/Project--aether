const weatherDescriptions = {
  0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
  45: "Fog", 48: "Depositing rime fog", 51: "Light drizzle", 53: "Moderate drizzle",
  55: "Dense drizzle", 61: "Slight rain", 63: "Moderate rain", 65: "Heavy rain",
  71: "Slight snowfall", 73: "Moderate snowfall", 75: "Heavy snowfall",
  80: "Slight rain showers", 81: "Moderate rain showers", 82: "Violent rain showers",
  95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Thunderstorm with heavy hail"
};

let lastRequested = { latitude: null, longitude: null, time: 0 };
let requestInProgress = false;

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value;
}

function formatTime(value) {
  if (!value) return "Time unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit",
    day: "2-digit", month: "short"
  }).format(date);
}

function showWeather(data) {
  const current = data.current;
  setText("weather-temperature", `${Math.round(current.temperature_2m)}°C`);
  setText("weather-condition", weatherDescriptions[current.weather_code] || "Conditions unavailable");
  setText("weather-feels-like", `${Math.round(current.apparent_temperature)}°C`);
  setText("weather-humidity", `${Math.round(current.relative_humidity_2m)}%`);
  setText("weather-wind", `${Math.round(current.wind_speed_10m)} km/h`);
  setText("weather-rain", `${Number(current.precipitation).toFixed(1)} mm`);
  setText("weather-cloud", `${Math.round(current.cloud_cover)}%`);
  setText("weather-observed", `Model time: ${formatTime(current.time)} IST`);
  setText("weather-status", "CONNECTED · OPEN-METEO");
  setText("weather-refresh", `Updated ${new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit"
  }).format(new Date())} IST`);
}

export async function updateWeatherForPosition(latitude, longitude, force = false) {
  const now = Date.now();
  const moved = lastRequested.latitude === null ||
    Math.hypot((latitude - lastRequested.latitude) * 111320,
      (longitude - lastRequested.longitude) * 111320 * Math.cos(latitude * Math.PI / 180)) > 1200;
  const elapsed = now - lastRequested.time > 10 * 60 * 1000;
  if (requestInProgress || (!force && !moved && !elapsed)) return;

  requestInProgress = true;
  setText("weather-status", "UPDATING…");
  try {
    const params = new URLSearchParams({
      latitude: latitude.toFixed(4), longitude: longitude.toFixed(4),
      current: "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,cloud_cover,wind_speed_10m",
      temperature_unit: "celsius", wind_speed_unit: "kmh", timezone: "Asia/Kolkata"
    });
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
    if (!response.ok) throw new Error(`Weather service returned HTTP ${response.status}`);
    const data = await response.json();
    if (!data.current) throw new Error("No current weather data");
    showWeather(data);
    lastRequested = { latitude, longitude, time: Date.now() };
  } catch (error) {
    console.error("Aether weather update failed:", error);
    setText("weather-status", "WEATHER UNAVAILABLE");
    setText("weather-refresh", "Could not refresh conditions for this area");
  } finally {
    requestInProgress = false;
  }
}

export function startWeatherFeed(latitude, longitude) {
  updateWeatherForPosition(latitude, longitude, true);
}
