// settlementListenerService.js
let webSocket = null;
let reconnectAttempts = 0;



const notificationStyles = `
  .floating-notification {
    position: fixed;
    top: 20px;
    right: 20px;
    background-color: #4CAF50;
    color: white;
    padding: 15px 25px;
    border-radius: 5px;
    box-shadow: 0 4px 8px rgba(0,0,0,0.2);
    z-index: 9999;
    animation: slideIn 0.5s, fadeOut 0.5s 2.5s forwards;
    max-width: 300px;
  }
  @keyframes slideIn {
    from { transform: translateX(100%); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
  }
  @keyframes fadeOut {
    from { opacity: 1; }
    to { opacity: 0; }
  }
`;

// Create style element
const styleElement = document.createElement('style');
styleElement.innerHTML = notificationStyles;
document.head.appendChild(styleElement);

function showNotification(message) {
  // Create notification element
  const notification = document.createElement('div');
  notification.className = 'floating-notification';
  notification.textContent = message;
  
  // Add to DOM
  document.body.appendChild(notification);
  
  // Auto-remove after animation completes
  setTimeout(() => {
    notification.remove();
  }, 5000);
}




export function startSettlementListener(setSections) {
  
  const hotel_name = localStorage.getItem('hotel_name');
  const role = localStorage.getItem('role');
  let MAX_RECONNECT_ATTEMPTS = 100;
  const RECONNECT_DELAY = 3000;
  let shouldReconnect = true; // Flag to control reconnection behavior
  let isReloading = true;



  const updateConnectionStatus = (status) => {
    window.dispatchEvent(new CustomEvent('ws-status-change', {
      detail: { status }
    }));
  };

  // Listen for logout event to disable reconnection
  const handleLogout = () => {
    shouldReconnect = false; // Disable future reconnection attempts
    if (webSocket) {
      webSocket.close();
      webSocket = null;
      // console.log('WebSocket reconnection disabled due to logout');
      showNotification("WebSocket reconnection disabled due to logout");
    }
    
  };

  // Listen for logout event to disable reconnection
  const handleLogout1 = () => {
  shouldReconnect = false; // Disable future reconnection attempts
  if (webSocket) {
    webSocket.close();
    webSocket = null;
    // console.log('WebSocket reconnection disabled due to network issue!!!!');
    showNotification("Disconnected due to network issue!!!");
  }
  };

  window.addEventListener('user-logged-out', handleLogout);
  window.addEventListener('user-logged-out1', handleLogout1);


  if (navigator.onLine) {

  }else{

    shouldReconnect = false;
  }

  // Add this to your WebSocket service
  window.addEventListener('get-ws-status', () => {
    let status = 'disconnected';
    if (webSocket) {
      status = webSocket.readyState === WebSocket.OPEN 
        ? 'connected' 
        : 'connecting';
    }
    window.dispatchEvent(new CustomEvent('ws-status-change', {
      detail: { status }
    }));
  });


  const connectWebSocket = () => {

    // Check if a connection already exists and is open
    if (webSocket && (webSocket.readyState === WebSocket.OPEN || webSocket.readyState === WebSocket.CONNECTING)) {
      console.log('WebSocket already exists with state:', webSocket.readyState);
      return;
    }

    if (webSocket) {
      webSocket.close();
    }

    updateConnectionStatus('connecting');
    webSocket = new WebSocket(`wss://server1.nextorbitals.in/settlement?hotel_name=${hotel_name}&role=${role}`);
    // webSocket = new WebSocket(`wss://server1.nextorbitals.in/settlement?hotel_name=${hotel_name}&role=${role}`);

    webSocket.onopen = () => {
      // console.log('Settlement WebSocket connected');
      reconnectAttempts = 0;
      updateConnectionStatus('connected');
      showNotification('Settlement service connected');
      isReloading = false;
    };

    webSocket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        //console.log('Settlement received:', data);

        showNotification(`Table ${data.tableNumber} in ${data.section} settled successfully`);

        handleSettlement(data, setSections);
        try{
          if (role === 'captain') {
            const dateOnly = data.business_date.split(' ')[0];
            const date = { 'business_date': dateOnly, 'autoselect': false };
            localStorage.setItem('business_date', JSON.stringify(date));
            // console.log('Business date set in localStorage:',dateOnly,localStorage.getItem('business_date') );
          }
        } catch (error) {
          console.error('business date not found', error);
        }
        //window.location.reload();
      } catch (error) {
        console.error('Error processing settlement:', error);
      }
    };

    webSocket.onerror = (error) => {
      console.error('Settlement WebSocket error:', error);
      updateConnectionStatus('disconnected');
    };

    webSocket.onclose = () => {
      
      if (isReloading) {
        console.log('Settlement WebSocket disconnected');
        updateConnectionStatus('disconnected');
        if (shouldReconnect && reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
          reconnectAttempts++;
          console.log(`Reconnecting... (Attempt ${reconnectAttempts})`);
          setTimeout(connectWebSocket, RECONNECT_DELAY);
        }
      }
      // else{

      //   window.location.reload();
      // }
    };
  };

  const handleSettlement = (data, setSections) => {
    
    const key = `${data.section}-${data.tableNumber}`;


        const existingHistory = JSON.parse(localStorage.getItem("orderHistory")) || {};
    
        if (existingHistory[key]) {
            delete existingHistory[key]; // Remove the entry
    
            // Save the updated history back to localStorage
            localStorage.setItem("orderHistory", JSON.stringify(existingHistory));

            const key1 = `table-${data.section}-${data.tableNumber}-bill`;

            localStorage.removeItem(key1);
    
            // console.log(`Cleared local history for table: ${key}`);
            
            
        }

        const existingData = JSON.parse(localStorage.getItem('tableTotals') || '{}');
        delete existingData[`${data.section}-${data.tableNumber}`];
        localStorage.setItem('tableTotals', JSON.stringify(existingData));

        // console.log("table total removed for table ",`${data.section}-${data.tableNumber}`)



          // Optionally clear total
    const totals = JSON.parse(localStorage.getItem("tableTotals")) || {};
    delete totals[key];
    localStorage.setItem("tableTotals", JSON.stringify(totals));

















    // const key = `${data.section}-${data.tableNumber}`;

    // // Update order history
    // const existingHistory = JSON.parse(localStorage.getItem('orderHistory')) || {};
    // if (existingHistory[key]) {
    //   delete existingHistory[key];
    //   localStorage.setItem('orderHistory', JSON.stringify(existingHistory));
      
      
    // }



    // // Update table totals
    // const totals = JSON.parse(localStorage.getItem('tableTotals')) || {};
    // delete totals[key];
    // localStorage.setItem('tableTotals', JSON.stringify(totals));

    // // Update UI state
    // if (setSections) {
    //   setSections(prevSections =>
    //     prevSections.map(section => {
    //       if (section.section === data.section) {
    //         return {
    //           ...section,
    //           table_status: {
    //             ...section.table_status,
    //             [data.tableNumber]: 'free'
    //           }
    //         };
    //       }
    //       return section;
    //     })
    //   );
    // }

    // Dispatch event for other components
    window.dispatchEvent(new CustomEvent('settlement-updated', {
      detail: { ...data, clearedKey: key }
    }));
  };

  // Initial connection
  connectWebSocket();

  // Return cleanup function
  // Return cleanup function
  return () => {
    window.removeEventListener('user-logged-out', handleLogout);
    if (webSocket) {
      webSocket.close();
      webSocket = null;
    }
  };
}


// Initialize when imported
// const cleanup = startSettlementListener();

// Cleanup on page unload
// if (typeof window !== 'undefined') {
//   window.addEventListener('beforeunload', cleanup);
// }


// Usage in your component:
/*


// Optional: Listen for settlements elsewhere
window.addEventListener('settlement-updated', (event) => {
  console.log('Settlement processed:', event.detail);
});
*/
// Listen for the logout event to reset reconnectAttempts
// window.addEventListener('user-logged-out', () => {
//   MAX_RECONNECT_ATTEMPTS = 0;  // Reset reconnect attempts to 0 on logout
//   console.log('User logged out. Reconnect attempts set to 0.');
// });

// export function settlementdisconnectWebSocket() {
//   shouldReconnect = false; // Disable reconnection
//   if (webSocket) {
//     webSocket.close();
//     webSocket = null;
//     console.log('from logout WebSocket disconnected due to logout');
//     showNotification("from logout WebSocket disconnected due to logout");
//   }
// }