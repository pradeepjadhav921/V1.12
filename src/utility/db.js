// db.js
export function initDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('SettlementDB', 1);
  
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains('settlementHistory')) {
          db.createObjectStore('settlementHistory', { keyPath: 'id' });
        }
      };
  
      request.onsuccess = () => {
        resolve(request.result);
      };
  
      request.onerror = () => {
        reject('Error initializing IndexedDB');
      };
    });
  }
  