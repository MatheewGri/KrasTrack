// Вспомогательные функции

// Форматирование даты
export function formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) {
        return 'Сегодня';
    } else if (diffDays === 1) {
        return 'Вчера';
    } else if (diffDays < 7) {
        return `${diffDays} дня назад`;
    } else {
        return date.toLocaleDateString('ru-RU', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    }
}

// Форматирование цены
export function formatPrice(price) {
    if (!price) return '—';
    return new Intl.NumberFormat('ru-RU', {
        style: 'currency',
        currency: 'RUB',
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    }).format(price);
}

// Показ тостов
export function showToast(message, type = 'info', duration = 3000) {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <span>${message}</span>
        <button onclick="this.parentElement.remove()" style="background: none; border: none; color: inherit; cursor: pointer;">
            <i class="fas fa-times"></i>
        </button>
    `;
    
    document.body.appendChild(toast);
    
    // Анимация появления
    setTimeout(() => toast.classList.add('show'), 10);
    
    // Автоматическое скрытие
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, duration);
}

// Дебаунс для оптимизации поиска
export function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Троттлинг для событий скролла
export function throttle(func, limit) {
    let inThrottle;
    return function(...args) {
        if (!inThrottle) {
            func.apply(this, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}

// Группировка билетов по датам
export function groupTicketsByDate(tickets) {
    const groups = {};
    
    tickets.forEach(ticket => {
        const date = ticket.date.split('T')[0];
        if (!groups[date]) {
            groups[date] = [];
        }
        groups[date].push(ticket);
    });
    
    return Object.entries(groups)
        .sort((a, b) => new Date(b[0]) - new Date(a[0]))
        .map(([date, tickets]) => ({
            date,
            tickets,
            count: tickets.length,
            totalPrice: tickets.reduce((sum, t) => sum + (t.price || 0), 0)
        }));
}

// Получение координат остановки (заглушка, в реальном проекте нужно геокодирование)
export async function getStopCoordinates(stopName) {
    // Здесь должен быть запрос к геокодеру (например, Яндекс.Карты или OpenStreetMap Nominatim)
    // Возвращаем случайные координаты в пределах Красноярска для демо
    const center = { lat: 56.0153, lng: 92.8932 };
    const radius = 0.1;
    
    return {
        lat: center.lat + (Math.random() - 0.5) * radius,
        lng: center.lng + (Math.random() - 0.5) * radius
    };
}

// Генерация цвета для маршрута
export function getRouteColor(routeNumber, frequency) {
    // Чем чаще маршрут, тем темнее цвет
    const intensity = Math.min(0.9, 0.3 + frequency * 0.6);
    
    // Базовые цвета для разных маршрутов
    const colors = [
        { h: 120, s: 70 }, // зеленый
        { h: 200, s: 70 }, // синий
        { h: 30, s: 70 },  // оранжевый
        { h: 300, s: 70 }, // фиолетовый
        { h: 0, s: 70 }    // красный
    ];
    
    const colorIndex = parseInt(routeNumber) % colors.length || 0;
    const baseColor = colors[colorIndex];
    
    return `hsl(${baseColor.h}, ${baseColor.s}%, ${intensity * 60}%)`;
}

// Валидация номера маршрута
export function validateRouteNumber(routeNumber) {
    return /^[0-9]+[а-яА-Я]?$/.test(routeNumber);
}

// Валидация названия остановки
export function validateStopName(stopName) {
    return stopName.length >= 3 && stopName.length <= 100;
}

// Копирование в буфер обмена
export async function copyToClipboard(text) {
    try {
        await navigator.clipboard.writeText(text);
        showToast('Скопировано в буфер обмена', 'success');
        return true;
    } catch (err) {
        console.error('Ошибка копирования:', err);
        showToast('Не удалось скопировать', 'error');
        return false;
    }
}

// Скачивание файла
export function downloadFile(content, fileName, contentType = 'text/plain') {
    const blob = new Blob([content], { type: contentType });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    
    URL.revokeObjectURL(url);
}

// Экспорт данных в CSV
export function exportToCSV(tickets) {
    const headers = ['ID', 'Маршрут', 'Откуда', 'Куда', 'Дата', 'Цена', 'Время создания'];
    const rows = tickets.map(t => [
        t.id,
        t.routeNumber,
        t.startStop,
        t.endStop,
        t.date,
        t.price || '',
        t.createdAt || ''
    ]);
    
    const csvContent = [
        headers.join(','),
        ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');
    
    return csvContent;
}

// Форматирование периода для отображения
export function formatPeriod(period) {
    const periods = {
        week: 'за последнюю неделю',
        month: 'за последний месяц',
        year: 'за последний год',
        all: 'за всё время'
    };
    return periods[period] || period;
}

// Получение цветов для градиента
export function getGradientColors(count, maxCount) {
    const intensity = count / maxCount;
    return {
        backgroundColor: `rgba(11, 59, 44, ${0.1 + intensity * 0.4})`,
        borderColor: `rgba(11, 59, 44, ${0.5 + intensity * 0.5})`
    };
}

// Анимация счетчиков
export function animateValue(element, start, end, duration = 1000) {
    const range = end - start;
    const increment = range / (duration / 16);
    let current = start;
    
    const timer = setInterval(() => {
        current += increment;
        if (current >= end) {
            current = end;
            clearInterval(timer);
        }
        element.textContent = Math.round(current);
    }, 16);
}