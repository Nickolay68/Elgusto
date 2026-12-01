/**
 * Текущая погода в Архызе: температура воздуха и атмосферное давление.
 * Источник — Open-Meteo (бесплатно, без API-ключа).
 */
(() => {
  const tempEl = document.querySelector('[data-wx="temp"]');
  const pressureEl = document.querySelector('[data-wx="pressure"]');

  if (!tempEl || !pressureEl) return;

  // Координаты базы ElGusto
  const LAT = 43.574285;
  const LON = 41.303978;
  const MMHG_PER_HPA = 0.750064;

  const url =
    "https://api.open-meteo.com/v1/forecast" +
    `?latitude=${LAT}&longitude=${LON}` +
    "&current=temperature_2m,pressure_msl&timezone=Europe%2FMoscow";

  const formatTemp = (value) => (value > 0 ? `+${value}` : String(value));

  fetch(url)
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then((data) => {
      const current = data?.current;

      if (!current) throw new Error("В ответе нет блока current");

      const temp = Math.round(current.temperature_2m);
      const pressure = Math.round(current.pressure_msl * MMHG_PER_HPA);

      tempEl.textContent = formatTemp(temp);
      pressureEl.textContent = String(pressure);
    })
    .catch((error) => {
      tempEl.textContent = "—";
      pressureEl.textContent = "—";
      console.warn("Не удалось получить погоду:", error);
    });
})();

