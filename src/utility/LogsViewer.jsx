import React, { useState, useEffect } from 'react';
 
const LogsViewer = () => {
  const [logs, setLogs] = useState([]);
  const [open, setOpen] = useState(false); // <-- NEW: toggle
 
  useEffect(() => {
    const originalLog = console.log;
    const originalError = console.error;
    const originalWarn = console.warn;
 
    console.log = (...args) => {
      setLogs(prev => [...prev, { type: 'log', message: args.join(' ') }]);
      originalLog(...args);
    };
 
    console.error = (...args) => {
      setLogs(prev => [...prev, { type: 'error', message: args.join(' ') }]);
      originalError(...args);
    };
 
    console.warn = (...args) => {
      setLogs(prev => [...prev, { type: 'warn', message: args.join(' ') }]);
      originalWarn(...args);
    };
 
    return () => {
      console.log = originalLog;
      console.error = originalError;
      console.warn = originalWarn;
    };
  }, []);
 
  return (
    <div>
      {/* Toggle Button */}
      <button
        onClick={() => setOpen(!open)}
        style={{
          position: 'fixed',
          bottom: '20px',
          right: '20px',
          zIndex: 9999,
          padding: '10px 20px',
          background: '#333',
          color: '#fff',
          border: 'none',
          borderRadius: '8px'
        }}
      >
        {open ? 'Hide Console' : 'Show Console'}
      </button>
 
      {/* Log Panel */}
      {open && (
        <div style={{
          position: 'fixed',
          bottom: '70px',
          right: '20px',
          width: '90%',
          maxHeight: '300px',
          overflowY: 'auto',
          backgroundColor: 'black',
          color: 'white',
          padding: '10px',
          fontSize: '12px',
          zIndex: 9999,
          borderRadius: '8px',
        }}>
          {logs.map((log, index) => (
            <div key={index} style={{ color: getColor(log.type) }}>
              {log.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
 
const getColor = (type) => {
  switch (type) {
    case 'error': return 'red';
    case 'warn': return 'yellow';
    default: return 'white';
  }
};
 
export default LogsViewer;