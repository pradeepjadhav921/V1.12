// Store logs in memory and localStorage
const MAX_LOG_ENTRIES = 1000;
let logs = JSON.parse(localStorage.getItem('appLogs')) || [];

export const captureLogs = () => {
  const originalConsole = {
    log: console.log,
    error: console.error,
    warn: console.warn,
    info: console.info,
    debug: console.debug
  };

  // Override console methods
  ['log', 'error', 'warn', 'info', 'debug'].forEach((type) => {
    console[type] = (...args) => {
      originalConsole[type](...args); // Keep original behavior
      
      const message = args.map(arg => 
        typeof arg === 'object' ? JSON.stringify(arg) : String(arg)
      ).join(' ');
      
      const newLog = {
        id: Date.now(),
        type: type.toUpperCase(),
        message,
        timestamp: new Date().toISOString(),
        page: window.location.href
      };

      logs.push(newLog);
      logs = logs.slice(-MAX_LOG_ENTRIES); // Limit stored logs
      localStorage.setItem('appLogs', JSON.stringify(logs));
    };
  });

  // Capture unhandled errors
  window.addEventListener('error', (event) => {
    const errorLog = {
      id: Date.now(),
      type: 'ERROR',
      message: event.message,
      timestamp: new Date().toISOString(),
      page: window.location.href
    };
    logs.push(errorLog);
    localStorage.setItem('appLogs', JSON.stringify(logs));
  });

  // Capture fetch requests
  const originalFetch = window.fetch;
  window.fetch = async (...args) => {
    const startTime = Date.now();
    try {
      const response = await originalFetch(...args);
      const duration = Date.now() - startTime;
      
      const fetchLog = {
        id: Date.now(),
        type: 'FETCH',
        url: args[0],
        method: args[1]?.method || 'GET',
        status: response.status,
        duration: `${duration}ms`,
        timestamp: new Date().toISOString()
      };
      
      logs.push(fetchLog);
      localStorage.setItem('appLogs', JSON.stringify(logs));
      return response;
    } catch (error) {
      const errorLog = {
        id: Date.now(),
        type: 'FETCH_ERROR',
        message: error.message,
        timestamp: new Date().toISOString()
      };
      logs.push(errorLog);
      localStorage.setItem('appLogs', JSON.stringify(logs));
      throw error;
    }
  };
};

export const getLogs = () => [...logs];
export const clearLogs = () => {
  logs = [];
  localStorage.removeItem('appLogs');
};