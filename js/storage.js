// Модуль для работы с хранилищем данных

export class TicketStorage {
    constructor() {
        this.STORAGE_KEY = 'krastrack_tickets';
        this.tickets = this.loadTickets();
    }
    
    loadTickets() {
        try {
            const stored = localStorage.getItem(this.STORAGE_KEY);
            return stored ? JSON.parse(stored) : [];
        } catch (error) {
            console.error('Ошибка загрузки билетов:', error);
            return [];
        }
    }
    
    saveTickets() {
        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.tickets));
            return true;
        } catch (error) {
            console.error('Ошибка сохранения билетов:', error);
            return false;
        }
    }
    
    addTicket(ticket) {
        const newTicket = {
            ...ticket,
            id: this.generateId(),
            createdAt: new Date().toISOString()
        };
        
        this.tickets.unshift(newTicket);
        this.saveTickets();
        
        // Сохраняем в IndexedDB для офлайн режима
        this.saveToIndexedDB(newTicket);
        
        return newTicket;
    }
    
    generateId() {
        return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }
    
    getTicket(id) {
        return this.tickets.find(t => t.id === id);
    }
    
    deleteTicket(id) {
        const index = this.tickets.findIndex(t => t.id === id);
        if (index !== -1) {
            this.tickets.splice(index, 1);
            this.saveTickets();
            return true;
        }
        return false;
    }
    
    deleteAllTickets() {
        this.tickets = [];
        this.saveTickets();
        
        // Очищаем IndexedDB
        this.clearIndexedDB();
    }
    
    getRecentTickets(limit = 10) {
        return this.tickets.slice(0, limit);
    }
    
    searchTickets(query) {
        if (!query) return this.tickets;
        
        const lowerQuery = query.toLowerCase();
        return this.tickets.filter(ticket => 
            ticket.routeNumber.toLowerCase().includes(lowerQuery) ||
            ticket.startStop.toLowerCase().includes(lowerQuery) ||
            ticket.endStop.toLowerCase().includes(lowerQuery)
        );
    }
    
    getStats() {
        const routes = new Map();
        const stops = new Map();
        let totalSpent = 0;
        
        this.tickets.forEach(ticket => {
            // Статистика по маршрутам
            const routeStats = routes.get(ticket.routeNumber) || { count: 0, totalPrice: 0 };
            routeStats.count++;
            if (ticket.price) {
                routeStats.totalPrice += ticket.price;
                totalSpent += ticket.price;
            }
            routes.set(ticket.routeNumber, routeStats);
            
            // Статистика по остановкам
            [ticket.startStop, ticket.endStop].forEach(stop => {
                const stopStats = stops.get(stop) || { count: 0, routes: new Set() };
                stopStats.count++;
                stopStats.routes.add(ticket.routeNumber);
                stops.set(stop, stopStats);
            });
        });
        
        return {
            totalTickets: this.tickets.length,
            totalSpent: totalSpent,
            uniqueRoutes: routes.size,
            uniqueStops: stops.size,
            routes: Object.fromEntries(routes),
            stops: Object.fromEntries(
                Array.from(stops.entries()).map(([name, stats]) => [
                    name,
                    { count: stats.count, routes: Array.from(stats.routes) }
                ])
            ),
            averagePrice: totalSpent / this.tickets.length || 0
        };
    }
    
    getRouteStats(routeNumber) {
        const routeTickets = this.tickets.filter(t => t.routeNumber === routeNumber);
        const stops = new Set();
        let totalPrice = 0;
        
        routeTickets.forEach(t => {
            stops.add(t.startStop);
            stops.add(t.endStop);
            if (t.price) totalPrice += t.price;
        });
        
        return {
            count: routeTickets.length,
            totalPrice: totalPrice,
            uniqueStops: stops.size,
            stops: Array.from(stops),
            tickets: routeTickets
        };
    }
    
    getStopStats(stopName) {
        const stopTickets = this.tickets.filter(t => 
            t.startStop === stopName || t.endStop === stopName
        );
        const routes = new Set();
        
        stopTickets.forEach(t => {
            routes.add(t.routeNumber);
        });
        
        return {
            count: stopTickets.length,
            routes: Array.from(routes),
            tickets: stopTickets
        };
    }
    
    // IndexedDB методы для офлайн режима
    saveToIndexedDB(ticket) {
        if (!window.indexedDB) return;
        
        const request = indexedDB.open('KrasTrackOffline', 1);
        
        request.onerror = () => console.error('Ошибка открытия IndexedDB');
        request.onsuccess = (event) => {
            const db = event.target.result;
            const transaction = db.transaction(['offlineTickets'], 'readwrite');
            const store = transaction.objectStore('offlineTickets');
            
            store.put({
                ...ticket,
                synced: navigator.onLine
            });
        };
        
        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains('offlineTickets')) {
                const store = db.createObjectStore('offlineTickets', { keyPath: 'id' });
                store.createIndex('synced', 'synced', { unique: false });
            }
        };
    }
    
    clearIndexedDB() {
        if (!window.indexedDB) return;
        
        const request = indexedDB.open('KrasTrackOffline', 1);
        
        request.onsuccess = (event) => {
            const db = event.target.result;
            if (db.objectStoreNames.contains('offlineTickets')) {
                const transaction = db.transaction(['offlineTickets'], 'readwrite');
                const store = transaction.objectStore('offlineTickets');
                store.clear();
            }
        };
    }
    
    // Экспорт/импорт данных
    exportData() {
        const data = {
            tickets: this.tickets,
            exportDate: new Date().toISOString(),
            version: '1.0'
        };
        
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = `krastrack-backup-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        
        URL.revokeObjectURL(url);
    }
    
    importData(jsonData) {
        try {
            const data = JSON.parse(jsonData);
            if (data.tickets && Array.isArray(data.tickets)) {
                this.tickets = data.tickets;
                this.saveTickets();
                return true;
            }
        } catch (error) {
            console.error('Ошибка импорта:', error);
        }
        return false;
    }


// Получить статистику по дням
getDailyStats(days = 30) {
    const stats = {};
    const today = new Date();
    
    for (let i = 0; i < days; i++) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split('T')[0];
        stats[dateStr] = { count: 0, total: 0 };
    }
    
    this.tickets.forEach(ticket => {
        if (stats[ticket.date]) {
            stats[ticket.date].count++;
            if (ticket.price) {
                stats[ticket.date].total += ticket.price;
            }
        }
    });
    
    return Object.entries(stats)
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([date, data]) => ({
            date,
            ...data
        }));
}

// Получить статистику по часам (для анализа времени поездок)
getHourlyStats() {
    const hours = new Array(24).fill(0).map((_, i) => ({
        hour: i,
        count: 0,
        total: 0
    }));
    
    this.tickets.forEach(ticket => {
        // Предполагаем, что поездки обычно утром и вечером
        // В реальном приложении нужно добавлять время покупки
        const hour = Math.floor(Math.random() * 24); // Заглушка
        hours[hour].count++;
        if (ticket.price) {
            hours[hour].total += ticket.price;
        }
    });
    
    return hours;
}

// Получить популярные направления
getPopularDirections(limit = 5) {
    const directions = new Map();
    
    this.tickets.forEach(ticket => {
        const key = `${ticket.startStop}-${ticket.endStop}`;
        const dir = directions.get(key) || {
            start: ticket.startStop,
            end: ticket.endStop,
            count: 0,
            routes: new Set()
        };
        dir.count++;
        dir.routes.add(ticket.routeNumber);
        directions.set(key, dir);
    });
    
    return Array.from(directions.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, limit)
        .map(dir => ({
            ...dir,
            routes: Array.from(dir.routes)
        }));
}

}