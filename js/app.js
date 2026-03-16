// Основной файл приложения

import { TicketStorage } from './storage.js';
import { showToast, formatDate, debounce } from './utils.js';

class KrasTrackApp {
    constructor() {
        this.storage = new TicketStorage();
        this.init();
    }
    
    init() {
        this.checkOnlineStatus();
        this.initEventListeners();
        this.updateUI();
        this.initOfflineSync();
    }
    
    checkOnlineStatus() {
        const updateStatus = () => {
            const indicator = document.getElementById('offlineIndicator');
            if (!navigator.onLine) {
                indicator.classList.add('show');
                showToast('Вы работаете в офлайн режиме', 'warning');
            } else {
                indicator.classList.remove('show');
            }
        };
        
        window.addEventListener('online', updateStatus);
        window.addEventListener('offline', updateStatus);
        updateStatus();
    }
    
    initEventListeners() {
        // Форма добавления билета
        const form = document.getElementById('ticketForm');
        if (form) {
            form.addEventListener('submit', this.handleTicketSubmit.bind(this));
        }
        
        // Кнопка очистки
        const clearBtn = document.getElementById('clearAllBtn');
        if (clearBtn) {
            clearBtn.addEventListener('click', this.showClearModal.bind(this));
        }
        
        // Поиск (если есть)
        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', debounce(this.handleSearch.bind(this), 300));
        }
    }
    
    handleTicketSubmit(e) {
        e.preventDefault();
        
        const formData = new FormData(e.target);
        const ticket = {
            routeNumber: formData.get('routeNumber').trim(),
            startStop: formData.get('startStop').trim(),
            endStop: formData.get('endStop').trim(),
            date: formData.get('date'),
            price: formData.get('price') ? parseFloat(formData.get('price')) : null,
            timestamp: Date.now()
        };
        
        // Валидация
        if (!ticket.routeNumber || !ticket.startStop || !ticket.endStop) {
            showToast('Пожалуйста, заполните все обязательные поля', 'error');
            return;
        }
        
        // Сохраняем билет
        const saved = this.storage.addTicket(ticket);
        
        if (saved) {
            showToast('Билет успешно добавлен', 'success');
            e.target.reset();
            
            // Сброс даты на сегодня
            const dateInput = document.getElementById('date');
            if (dateInput) {
                dateInput.value = new Date().toISOString().split('T')[0];
            }
            
            this.updateUI();
        } else {
            showToast('Ошибка при сохранении билета', 'error');
        }
    }
    
    showClearModal() {
        const modal = document.getElementById('confirmModal');
        if (modal) {
            modal.classList.remove('hidden');
        }
    }
    
    handleSearch(query) {
        const tickets = this.storage.searchTickets(query);
        this.renderTickets(tickets);
    }
    
    updateUI() {
        this.updateStats();
        this.renderRecentTickets();
    }
    
    updateStats() {
        const stats = this.storage.getStats();
        
        const totalEl = document.getElementById('totalTickets');
        const routesEl = document.getElementById('uniqueRoutes');
        const stopsEl = document.getElementById('uniqueStops');
        
        if (totalEl) totalEl.textContent = stats.totalTickets;
        if (routesEl) routesEl.textContent = stats.uniqueRoutes;
        if (stopsEl) stopsEl.textContent = stats.uniqueStops;
    }
    
    renderRecentTickets() {
        const listElement = document.getElementById('recentTicketsList');
        if (!listElement) return;
        
        const recent = this.storage.getRecentTickets(5);
        
        if (recent.length === 0) {
            listElement.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-ticket-alt"></i>
                    <h3>Нет билетов</h3>
                    <p>Добавьте первый билет, чтобы начать отслеживание</p>
                </div>
            `;
            return;
        }
        
        listElement.innerHTML = recent.map(ticket => `
            <div class="ticket-item hover:bg-gray-50 transition cursor-pointer" onclick="app.showTicketDetails('${ticket.id}')">
                <div class="flex items-center space-x-3">
                    <div class="route-badge text-sm">${ticket.routeNumber}</div>
                    <div>
                        <div class="font-medium">
                            ${ticket.startStop} → ${ticket.endStop}
                        </div>
                        <div class="text-xs text-gray-500">
                            <i class="far fa-calendar-alt mr-1"></i>${formatDate(ticket.date)}
                            ${ticket.price ? `<span class="mx-1">•</span><i class="fas fa-ruble-sign mr-1"></i>${ticket.price}` : ''}
                        </div>
                    </div>
                </div>
                <i class="fas fa-chevron-right text-gray-400"></i>
            </div>
        `).join('');
    }
    
    showTicketDetails(ticketId) {
        const ticket = this.storage.getTicket(ticketId);
        if (ticket) {
            // Здесь можно открыть модальное окно с деталями
            console.log('Ticket details:', ticket);
            showToast(`Маршрут ${ticket.routeNumber}`, 'info');
        }
    }
    
    initOfflineSync() {
        // Регистрация для фоновой синхронизации
        if ('serviceWorker' in navigator && 'SyncManager' in window) {
            navigator.serviceWorker.ready.then(registration => {
                return registration.sync.register('sync-tickets');
            }).catch(err => {
                console.log('Фоновая синхронизация не поддерживается:', err);
            });
        }
    }
}

// Глобальный экземпляр приложения
window.app = new KrasTrackApp();