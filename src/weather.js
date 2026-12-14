const KOLKATA = { latitude: 22.5726, longitude: 88.3639, label: "Kolkata, West Bengal" };
const API_URL = "https://api.open-meteo.com/v1/forecast?latitude=22.5726&longitude=88.3639&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m&temperature_unit=celsius&wind_speed_unit=kmh&precipitation_unit=mm&timezone=Asia%2FKolkata";

const weatherDescriptions = {
  0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
  45: "Fog", 48: "Depositing rime fog",
  51: "Light drizzle", 53: "Moderate drizzle", 55: "Dense drizzle",
  56: "Light freezing drizzle", 57: "Dense freezing drizzle",
  61: "Slight rain", 63: "Moderate rain", 65: "Heavy rain",
  66: "Light freezing rain", 67: "Heavy freezing rain",
  71: "Slight snowfall", 73: "Moderate snowfall", 75: "Heavy snowfall",
  77: "Snow grains", 80: "Slight rain showers", 81: "Moderate rain showers",
  82: "Violent rain showers", 85: "Slight snow showers", 86: "Heavy snow showers",
  95: "Thunderstorm", 96: "Thunderstorm with slight hail", 99: "Thunderstorm with heavy hail"
};

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value;
}

function formatObservationTime(value) {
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
  setText("weather-observed", `Model time: ${formatObservationTime(current.time)} IST`);
  setText("weather-status", "CONNECTED · OPEN-METEO");
  setText("weather-refresh", `Updated ${new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit"
  }).format(new Date())} IST`);
}

async function refreshKolkataWeather() {
  setText("weather-status", "UPDATING…");
  try {
    const response = await fetch(API_URL, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`Weather service returned HTTP ${response.status}`);
    const data = await response.json();
    if (!data.current) throw new Error("Weather response did not contain current conditions");
    showWeather(data);
  } catch (error) {
    console.error("Aether weather update failed:", error);
    setText("weather-status", "OFFLINE · RETRYING");
    setText("weather-refresh", "Could not refresh weather data");
  }
}

export function startWeatherFeed() {
  // This first feed is anchored to Kolkata until Aether's world coordinates
  // are connected to geographic coordinates in a later milestone.
  setText("weather-location", KOLKATA.label.toUpperCase());
  refreshKolkataWeather();
  window.setInterval(refreshKolkataWeather, 10 * 60 * 1000);
}
