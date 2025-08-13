import { fetchTablesFromStorage } from './tableUtils';
import {BillPrint} from './../utility/Bill_print.jsx';
import React, { useState, useEffect } from 'react';
let sections = [];
let webSocket = null;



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


export function startOrderListener() {
  // console.log("inside start order listner")
  const hotel_name = localStorage.getItem('hotel_name') || 'default_hotel';
  const role = localStorage.getItem('role');
  let reconnectAttempts = 0;
  let MAX_RECONNECT_ATTEMPTS = 100;
  const RECONNECT_DELAY = 3000;
  let shouldReconnect = true; // Flag to control reconnection behavior
  let isReloading = true;


  // console.log(hotel_name,role,shouldReconnect)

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



  window.addEventListener('orderAccepted', (event) => {
  const { popupId, orderData } = event.detail;
  console.log('Order accepted from window listener:', orderData);
   handleOrderUpdate(orderData.data);

   console.log(orderData.data)
  
  // Process the accepted order
  //processAcceptedOrder(orderData);
  
  // You can also call your existing acceptorder function
  // acceptorder(popupId, orderData);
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
    const role =localStorage.getItem("role")
    updateConnectionStatus('connecting');
    webSocket = new WebSocket(`wss://server1.nextorbitals.in/receive?hotel_name=${hotel_name}&role=${role}`);
    // webSocket = new WebSocket(`wss://server1.nextorbitals.in/receive?hotel_name=${hotel_name}&role=${role}`);

    webSocket.onopen = () => {
      reconnectAttempts = 0;
      updateConnectionStatus('connected');
      showNotification('order service connected');
      localStorage.removeItem('orderHistory');
      if (role === 'captain'){
        localStorage.removeItem('tableTotals');
      }
      isReloading = false;
    };

    let previousorderid =null;

    webSocket.onmessage = (event) => {
      try {
        const orderData = JSON.parse(event.data);
        //console.log('New order received:', event.data);
        if(previousorderid === orderData.order_id)
          {
          //  console.log("duplicate order received")
          return
          }
          const role = localStorage.getItem('role');
          if (role === 'cashier') {
            showNotification(`New order received for ${orderData.section}-${orderData.table}`);
          }

          // if(orderData.section=="online_order")
          // {
          // showOrderConfirmationPopup(orderData);
          // return;

          // }
          if(orderData.section !== "online_order") {
                handleOrderUpdate(orderData);
            }
         

          console.log("orderData",orderData)

         const [name, mobile, address] = orderData.table.split(',');

         console.log(name);    // "Ganesh"
        console.log(mobile);  // "1234567890"
        console.log(address); // "Some Address"



          fetchTablesFromStorage();
          const newOrderEvent = new CustomEvent('new-order', {
            detail: {
              section: orderData.section,
              table: orderData.table,
              data: orderData, // send the whole order if needed
              total:orderData.total,
              customer_name: name || '',
              customer_mobile: mobile || '',
              customer_address: address || ''
            }
          });

          window.dispatchEvent(newOrderEvent);
    }catch (error) {
        console.error('Error parsing WebSocket message:', error);
      }
    };

    webSocket.onerror = (error) => {
      console.error('WebSocket error:', error);
      updateConnectionStatus('disconnected');
    };

    webSocket.onclose = () => {
      
      if (isReloading) {
        console.log('WebSocket disconnected');
        updateConnectionStatus('disconnected');
        
        if (shouldReconnect && reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
          reconnectAttempts++;
          console.log(`Attempting to reconnect order listener  (${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})...`);
          setTimeout(connectWebSocket, RECONNECT_DELAY);
        }
      }
      // else{

      //   window.location.reload();
      // }
    };
    return webSocket;
  };




//   function showOrderConfirmationPopup(orderData) {
//   // Create popup container
//   const popup = document.createElement('div');
//   popup.style.position = 'fixed';
//   popup.style.top = '50%';
//   popup.style.left = '50%';
//   popup.style.transform = 'translate(-50%, -50%)';
//   popup.style.backgroundColor = 'white';
//   popup.style.padding = '20px';
//   popup.style.borderRadius = '8px';
//   popup.style.boxShadow = '0 4px 8px rgba(0,0,0,0.2)';
//   popup.style.zIndex = '1000';
//   popup.style.maxWidth = '500px';
//   popup.style.width = '90%';

//   // Create popup content
//   popup.innerHTML = `
//     <h3>New Online Order Received</h3>
//     <p><strong>Order ID:</strong> ${orderData.order_id}</p>
//     <p><strong>Customer:</strong> ${orderData.customer_name || 'N/A'}</p>
//     <p><strong>Items:</strong></p>
//     <ul>
//       ${orderData.items.map(item => `<li>${item.name} (x${item.quantity}) - $${item.price}</li>`).join('')}
//     </ul>
//     <p><strong>Total:</strong> $${orderData.total || '0.00'}</p>
//     <div style="display: flex; justify-content: space-between; margin-top: 20px;">
//       <button id="rejectOrderBtn" style="padding: 8px 16px; background-color: #ff4444; color: white; border: none; border-radius: 4px;">Reject</button>
//       <button id="acceptOrderBtn" style="padding: 8px 16px; background-color: #00C851; color: white; border: none; border-radius: 4px;">Accept</button>
//     </div>
//   `;

//   // Add event listeners
//   popup.querySelector('#acceptOrderBtn').addEventListener('click', () => {
//     // Handle order acceptance
//     handleOrderAcceptance(orderData, true);
//     document.body.removeChild(popup);
//   });

//   popup.querySelector('#rejectOrderBtn').addEventListener('click', () => {
//     // Handle order rejection
//     handleOrderAcceptance(orderData, false);
//     document.body.removeChild(popup);
//   });

//   // Add overlay
//   const overlay = document.createElement('div');
//   overlay.style.position = 'fixed';
//   overlay.style.top = '0';
//   overlay.style.left = '0';
//   overlay.style.width = '100%';
//   overlay.style.height = '100%';
//   overlay.style.backgroundColor = 'rgba(0,0,0,0.5)';
//   overlay.style.zIndex = '999';

//   // Append elements to body
//   document.body.appendChild(overlay);
//   document.body.appendChild(popup);

//   // Close when clicking outside
//   overlay.addEventListener('click', () => {
//     document.body.removeChild(overlay);
//     document.body.removeChild(popup);
//   });
// }

// function handleOrderAcceptance(orderData, isAccepted) {
//   // Send response to server
//   fetch('/api/orders/confirm', {
//     method: 'POST',
//     headers: {
//       'Content-Type': 'application/json',
//     },
//     body: JSON.stringify({
//       orderId: orderData.order_id,
//       status: isAccepted ? 'accepted' : 'rejected'
//     })
//   })
//   .then(response => response.json())
//   .then(data => {
//     console.log('Order status updated:', data);
//     if (isAccepted) {
//       showNotification('Order accepted successfully');
//     } else {
//       showNotification('Order rejected');
//     }
//   })
//   .catch(error => {
//     console.error('Error updating order status:', error);
//     showNotification('Failed to update order status');
//   });
// }


  function getISTDateTimeString() {
    const now = new Date();
 
    // Get UTC time in milliseconds
    const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
 
    // Offset for IST is +5:30, so add 19800000 ms
    const istTime = new Date(utc + 19800000); // 5.5 hours in ms
 
    const year = istTime.getFullYear();
    const month = String(istTime.getMonth() + 1).padStart(2, '0');
    const day = String(istTime.getDate()).padStart(2, '0');
    const hours = String(istTime.getHours()).padStart(2, '0');
    const minutes = String(istTime.getMinutes()).padStart(2, '0');
    const seconds = String(istTime.getSeconds()).padStart(2, '0');
 
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
  }


  
  function processOrder(order) {
      // Create a map to track items by id and portion
      const itemMap = new Map();
     
      order.order_details.forEach(item => {
        const key = `${item.id}-${item.portion}`; // Unique key combining id and portion
       
        if (itemMap.has(key)) {
          // If item exists, increment quantity
          const existingItem = itemMap.get(key);
          existingItem.quantity += 1;
        } else {
          // If new item, add with quantity 1
          itemMap.set(key, {
            ...item,
            quantity: 1
          });
        }
      });
     
      // Convert map back to array
      const uniqueItems = Array.from(itemMap.values());
     
      // Return new order object with consolidated items
      return {
        ...order,
        order_details: uniqueItems
      };
  }
  
  
  //   function generateReceiptHTMLKOT(orderData, itemsArray) {
      
  //     let hotelData = JSON.parse(localStorage.getItem("hoteldata")) || { hotelName: orderData.hotel_name };
  //     // console.log("inside generateReceiptHTMLKOT",hotelData.hotelName)
  //     // Helper function to format timestamp
  //     // function formatTimestamp(timestamp) {
  //     //   const date = new Date(timestamp * 1000);
  //     //   return date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
  //     // }

  //     function getCurrentTimeInKolkata() {
  //     const options = {
  //       timeZone: 'Asia/Kolkata',
  //       hour: '2-digit',
  //       minute: '2-digit',
  //       hour12: true // 12-hour format (e.g., 02:30 PM)
  //     };
    
  //   return new Date().toLocaleTimeString('en-IN', options);
  // }

  //     return  ` <!DOCTYPE html>
  //       <html>
  //       <head>
  //         <meta charset="UTF-8">
  //         <title>Receipt</title>
  //         <style>
  //           @page { size: 75mm auto; margin: 0; }
  //           body {
  //             font-family: 'Arial Black';
  //             font-size: 12px;
  //             width: 75mm;
  //             margin: 0 0;
  //             padding: 5px;
  //           }
  //           .center { text-align: center; }
  //           .left { text-align: left; }
  //           .right { text-align: right; }
  //           .divider { border-top: 1px dashed #000; margin: 5px 0; }
  //           table { width: 100%; border-collapse: collapse; }
  //           th, td { padding: 1px 2px; }
  //           .order-info p { margin: 2px 0; }
  //           .footer { margin-top: 8px; font-size: 10px; text-align: center; }
  //         </style>
  //       </head>
  //       <body>
  //         <h2 style="font-family: 'Arial Black', sans-serif; text-align: center; font-weight: bold; font-size: 12px;">${hotelData.hotelName}</h2>
  //         <div class="order-info">
  //           <p>Section: ${orderData.section}</p>
  //           <p>Table: ${orderData.table}</p>
  //           <p>Time: ${getCurrentTimeInKolkata()}</p>
  //           <p>Order ID: ${orderData.order_id}</p>
  //           <p><strong>Remark: ${orderData.note}</strong></p>
  //         </div>
  //         <div class="divider"></div>
  //         <table>
  //           <thead>
  //             <tr>
  //               <th class="left">Item</th>
  //               <th class="right">Qty</th>
  //             </tr>
  //           </thead>
  //           <tbody>
  //             ${itemsArray.map(item => {
  //               // Start the row with submenu and quantity details
  //               let row = `
  //                 <tr>
  //                   <td style="text-align: left; font-weight: bold; font-size: 13px;"><strong>${item.submenu}(${item.portion})</strong></td>
  //                   <td style="text-align: right; font-weight: bold; font-size: 13px;"><strong>${item.quantity}</strong></td>
  //                 </tr>
  //               `;

  //               // Only add this row if the note is not blank
  //               if (item.note) {
  //                 row += `
  //                   <tr>
  //                     <td style="text-align: left; font-weight: bold; font-size: 13px; padding-left: 50px;"><strong>${item.note}</strong></td>
  //                   </tr>
  //                 `;
  //               }

  //               // Return the constructed row
  //               return row;
  //             }).join("")}
  //           </tbody>
  //         </table>
  //         <div class="divider"></div>
  //         <div class="footer">Powered by NextOrbitals.in</div>
  //         <script>
  //           window.onload = () => {
  //             setTimeout(() => {
  //               window.print();
  //               setTimeout(() => window.close(), 500);
  //             }, 200);
  //           };
  //         </script>
  //       </body>
  //       </html>`;
  //    };
  


  const handleOrderUpdate = (orderData) => {
    // console.log("kot_printing ",orderData)
    const consolidatedOrder = processOrder(orderData);
    //const receiptHTML = generateReceiptHTMLKOT(orderData, consolidatedOrder.order_details);
    console.log("consolidatedOrder.order_details",consolidatedOrder.order_details)
    console.log("consolidatedOrder.order_details",orderData)
    
    const receiptHTML = BillPrint.generateKitchenTicketHTML({
      orderData: orderData, 
      itemsArray: consolidatedOrder?.order_details || []
    }
      );
    console.log("sendinfg data to kot print ",receiptHTML)

    try {
      if (window.electronAPI && typeof window.electronAPI.kot_printing === 'function') {
        if(orderData.note.includes("transfer")) {

          console.log("table tranfered so skipping printing")
          
        }else{
          console.log("going to printing")
        window.electronAPI.kot_printing(receiptHTML);
        // console.log("Order sent successfully");
        }
      } else {
        console.log("Electron API or kot_printing method not available");

      }
    } catch (error) {
      console.error("Failed to send order to Electron:", error);
    }

   

  const getTableIdentifier = (orderData) => {
  // For online orders, extract first part before comma
  const tableNumber = orderData.section === "online_order" 
    ? orderData.table.split(',')[0].trim() 
    : orderData.table;
  
  return `table-${orderData.section}-${tableNumber}-bill`;
};

// Usage:
const storageKey = getTableIdentifier(orderData);
    const currentBill = JSON.parse(localStorage.getItem(storageKey)) || [];
    
    const updatedBill = [
      ...currentBill,
      ...orderData.order_details.map(item => ({
        ...item,
        portion: item.portion || 'Full',
        quantity: item.quantity || 1,
        timestamp: new Date().toISOString()
      }))
    ];

    localStorage.setItem(storageKey, JSON.stringify(updatedBill));
    // console.log("Updated bill with new items:", updatedBill);

    const tableTotal = updatedBill.reduce((sum, item) => {
      return sum + (item.price * (item.quantity || 1));
    }, 0);

    const tableTotalsKey = 'tableTotals';
    const currentTableTotals = JSON.parse(localStorage.getItem(tableTotalsKey)) || {};
   const tableIdentifier = orderData.section === "online_order"
  ? `${orderData.section}-${orderData.table.split(',')[0].trim()}`
  : `${orderData.section}-${orderData.table}`;
    // console.log('before tableTotals',tableIdentifier,currentTableTotals)
    const updatedTableTotals = {
      ...currentTableTotals,
      [tableIdentifier]: {
        section: orderData.section,
        tableNumber: orderData.section === "online_order" 
          ? (orderData.table.includes(',') 
            ? orderData.table.split(',')[0] 
            : orderData.table)  // Fallback if no comma exists
          : orderData.table,
        total: tableTotal,
        status: "busy",
        lastUpdated: getISTDateTimeString()
      }
    };

    // console.log('updated tableTotals',updatedTableTotals)
    localStorage.setItem(tableTotalsKey, JSON.stringify(updatedTableTotals));

    sections = sections.map(section => {
      if (section.section === orderData.section) {
        return {
          ...section,
          table_status: {
            ...section.table_status,
            [orderData.table]: "busy"
          }
        };
      }
      return section;
    });

    window.dispatchEvent(new CustomEvent('order-updated', {
      detail: {
        // orderData,
        // updatedBill,
        // updatedSections: sections
      }
    }));


    if(role === "captain")
      {
        const storageKey = `table-${orderData.section}-${orderData.table}-bill`;
        localStorage.removeItem(storageKey)

        const billItems = orderData.order_details

        const key = `${orderData.section}-${orderData.table}`;
        const existingHistory = JSON.parse(localStorage.getItem("orderHistory")) || {};
        const previousOrders = existingHistory[key] || [];
        const updatedOrders = [...previousOrders, ...billItems];

        localStorage.setItem("orderHistory", JSON.stringify({
          ...existingHistory,
          [key]: updatedOrders
        }));

      }
    };

    connectWebSocket();
    

    return () => {
      window.removeEventListener('user-logged-out', handleLogout);
      if (webSocket) {
        webSocket.close();
        webSocket = null;
      }
    };
  };




