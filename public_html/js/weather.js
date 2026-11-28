document.addEventListener("DOMContentLoaded", async () => {
    const app = document.getElementById("weather-app");

    if (!app) return;

    app.innerHTML = "<p>Загрузка прогноза погоды...</p>";

    try {
        // Координаты Архыза
        const lat = 43.5608;
        const lon = 41.2808;

        const url =
            `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&timezone=Europe/Moscow`;

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Ошибка получения данных");
        }

        const data = await response.json();

        const current = data.current;

        const descriptions = {
            0: "☀️ Ясно",
            1: "🌤 Малооблачно",
            2: "⛅ Переменная облачность",
            3: "☁️ Пасмурно",
            45: "🌫 Туман",
            48: "🌫 Туман",
            51: "🌦 Морось",
            53: "🌦 Морось",
            55: "🌦 Морось",
            61: "🌧 Дождь",
            63: "🌧 Дождь",
            65: "🌧 Сильный дождь",
            71: "❄️ Снег",
            73: "❄️ Снег",
            75: "❄️ Сильный снег",
            80: "🌦 Ливень",
            81: "🌦 Ливень",
            82: "⛈ Сильный ливень",
            95: "⛈ Гроза"
        };

        const weather =
            descriptions[current.weather_code] || "🌤 Погода";

        app.innerHTML = `
        <div class="weather-card">

            <div class="weather-header">

                <div class="weather-location">
                    📍 Архыз
                </div>

                <div class="weather-date">
                    ${new Date().toLocaleDateString("ru-RU",{
                        weekday:"long",
                        day:"numeric",
                        month:"long"
                    })}
                </div>

            </div>

            <div class="weather-main">

                <div class="weather-icon">
                    ${weather.split(" ")[0]}
                </div>

                <div>

                    <div class="weather-temp">
                        ${Math.round(current.temperature_2m)}°
                    </div>

                    <div class="weather-desc">
                        ${weather.replace(/^[^\s]+\s/,"")}
                    </div>

                    <div class="weather-info">

                        <div class="weather-item">
                            <strong>${current.relative_humidity_2m}%</strong>
                            <span>Влажность</span>
                        </div>

                        <div class="weather-item">
                            <strong>${current.wind_speed_10m} м/с</strong>
                            <span>Ветер</span>
                        </div>

                    </div>

                </div>

            </div>

            <div class="weather-footer">

                <div class="weather-update">
                    Обновлено ${new Date().toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"})}
                </div>

                <a class="btn btn--primary weather-btn"
                   href="https://www.gismeteo.ru/weather-arkhyz-10920/10-days/"
                   target="_blank"
                   rel="noopener noreferrer">
                    Полный прогноз →
                </a>

            </div>

        </div>
        `;

    } catch (error) {

        app.innerHTML = `
            <div class="weather-card">

                <p>Не удалось получить текущую погоду.</p>

                <a class="btn btn--primary"
                   href="https://www.gismeteo.ru/weather-arkhyz-10920/10-days/"
                   target="_blank"
                   rel="noopener noreferrer">
                    Открыть прогноз на Gismeteo
                </a>

            </div>
        `;

        console.error(error);
    }
});
