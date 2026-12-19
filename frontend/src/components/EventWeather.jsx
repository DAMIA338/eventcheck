import { useEffect, useState } from "react";

export default function EventWeather({ eventId }) {
  const [weather, setWeather] = useState(null);

  useEffect(() => {
    fetch(`http://127.0.0.1:8000/events/${eventId}/weather`)
      .then((res) => res.json())
      .then((data) => setWeather(data))
      .catch(() => setWeather(null));
  }, [eventId]);

  if (!weather) return null;

  if (!weather.available) {
    return (
      <p className="text-xs text-gray-400 mt-1">
        🌡️ {weather.message}
      </p>
    );
  }

  return (
    <div className="inline-flex items-center gap-2 text-xs bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full mt-2">
      <span>{weather.condition}</span>
      <span className="font-semibold">
        {Math.round(weather.temp_min)}° / {Math.round(weather.temp_max)}°C
      </span>
    </div>
  );
}