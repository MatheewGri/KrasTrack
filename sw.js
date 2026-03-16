const CACHE_NAME = 'krastrack-v2';
const API_CACHE_NAME = 'krastrack-api-v1';

// Ресурсы, которые должны быть доступны офлайн
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/dashboard.html',
  '/map-routes.html',
  '/map-stops.html',
  '/manifest.json',
  '/css/style.css',
  '/js/app.js',
  '/js/storage.js',
  '/js/utils.js',
  '/js/charts.js',
  '/js/maps.js'
];

// Внешние ресурсы (CDN) - кэшируем отдельно
const EXTERNAL_ASSETS = [
  'https://cdn.tailwindcss.com',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap',
  'https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500&display=swap',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/webfonts/fa-solid-900.woff2',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/webfonts/fa-regular-400.woff2',
  'https://cdn.jsdelivr.net/npm/ol@v9.2.4/ol.css',
  'https://cdn.jsdelivr.net/npm/ol@v9.2.4/dist/ol.js',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
];

// Иконки (ваши локальные файлы)
const ICON_ASSETS = [
  '/assets/icons/web/icon-192.png',
  '/assets/icons/web/icon-192-maskable.png',
  '/assets/icons/web/icon-512.png',
  '/assets/icons/web/icon-512-maskable.png',
  '/assets/icons/web/apple-touch-icon.png',
  '/assets/icons/web/favicon.ico'
];

// Все ресурсы для кэширования
const ASSETS_TO_CACHE = [
  ...STATIC_ASSETS,
  ...ICON_ASSETS
];

// Установка Service Worker
self.addEventListener('install', event => {
  console.log('[SW] Установка...');
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('[SW] Кэширование статических ресурсов');
        return cache.addAll(ASSETS_TO_CACHE);
      })
      .then(() => {
        console.log('[SW] Кэширование внешних ресурсов');
        return caches.open(API_CACHE_NAME).then(cache => {
          // Кэшируем внешние ресурсы по одному, чтобы избежать ошибок
          const cachePromises = EXTERNAL_ASSETS.map(url => {
            return fetch(url)
              .then(response => {
                if (response.ok) {
                  return cache.put(url, response);
                }
              })
              .catch(err => console.warn(`[SW] Не удалось закэшировать ${url}:`, err));
          });
          return Promise.allSettled(cachePromises);
        });
      })
      .then(() => {
        console.log('[SW] Установка завершена');
        return self.skipWaiting();
      })
  );
});

// Активация и очистка старого кэша
self.addEventListener('activate', event => {
  console.log('[SW] Активация...');
  
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME && cacheName !== API_CACHE_NAME) {
            console.log('[SW] Удаление старого кэша:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      console.log('[SW] Активация завершена, управление перехвачено');
      return self.clients.claim();
    })
  );
});

// Стратегия: Cache First для статики, Network First для API
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  
  // Игнорируем запросы к аналитике и chrome-extension
  if (request.url.includes('chrome-extension') || 
      request.url.includes('analytics') ||
      request.url.includes('doubleclick')) {
    return;
  }
  
  // Для HTML навигации - сначала сеть, потом кэш (чтобы всегда видеть новые билеты)
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          // Если успешно, кэшируем новую версию
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then(cache => {
            cache.put(request, responseClone);
          });
          return response;
        })
        .catch(() => {
          // Если нет сети, показываем закэшированную версию
          return caches.match(request).then(cached => {
            if (cached) {
              return cached;
            }
            // Если нет в кэше, показываем офлайн страницу
            return caches.match('/index.html');
          });
        })
    );
    return;
  }
  
  // Для статических ресурсов (CSS, JS, иконки) - Cache First
  if (request.url.startsWith(self.location.origin) && 
      (request.url.includes('.css') || 
       request.url.includes('.js') || 
       request.url.includes('.png') || 
       request.url.includes('.ico') ||
       request.url.includes('.json'))) {
    
    event.respondWith(
      caches.match(request).then(cached => {
        if (cached) {
          // Обновляем кэш в фоне
          fetch(request)
            .then(response => {
              caches.open(CACHE_NAME).then(cache => {
                cache.put(request, response);
              });
            })
            .catch(() => {});
          return cached;
        }
        
        // Если нет в кэше, грузим из сети
        return fetch(request).then(response => {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then(cache => {
            cache.put(request, responseClone);
          });
          return response;
        });
      })
    );
    return;
  }
  
  // Для внешних ресурсов (CDN) - Cache First с обновлением
  if (EXTERNAL_ASSETS.some(asset => request.url.includes(asset))) {
    event.respondWith(
      caches.match(request).then(cached => {
        if (cached) {
          // Обновляем в фоне
          fetch(request)
            .then(response => {
              caches.open(API_CACHE_NAME).then(cache => {
                cache.put(request, response);
              });
            })
            .catch(() => {});
          return cached;
        }
        
        return fetch(request).then(response => {
          const responseClone = response.clone();
          caches.open(API_CACHE_NAME).then(cache => {
            cache.put(request, responseClone);
          });
          return response;
        });
      })
    );
    return;
  }
  
  // Для всего остального - Network First
  event.respondWith(
    fetch(request)
      .then(response => response)
      .catch(() => caches.match(request))
  );
});

// Обработка фоновой синхронизации
self.addEventListener('sync', event => {
  if (event.tag === 'sync-tickets') {
    console.log('[SW] Запуск фоновой синхронизации билетов');
    event.waitUntil(syncTickets());
  }
});

// Функция синхронизации билетов (если есть сервер)
async function syncTickets() {
  try {
    const cache = await caches.open('offline-tickets');
    const requests = await cache.keys();
    
    for (const request of requests) {
      if (request.url.includes('/api/tickets')) {
        const response = await cache.match(request);
        const ticket = await response.json();
        
        // Отправляем на сервер
        try {
          const fetchResponse = await fetch('/api/tickets', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(ticket)
          });
          
          if (fetchResponse.ok) {
            await cache.delete(request);
            console.log('[SW] Билет синхронизирован:', ticket);
          }
        } catch (err) {
          console.log('[SW] Ошибка синхронизации, повторим позже');
        }
      }
    }
  } catch (err) {
    console.error('[SW] Ошибка синхронизации:', err);
  }
}