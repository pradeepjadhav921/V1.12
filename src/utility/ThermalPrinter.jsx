import React, { useState, useEffect,useRef } from 'react';
import QRCode from 'qrcode';
import './styles/thermal-printer.css';
import { useNavigate } from "react-router-dom";
import {BillPrint} from './../utility/Bill_print.jsx';
import { common_methods }  from "./../utility/common_methods.jsx"

const ThermalPrinter = ({
  billItems,
  section,
  tableNumber,
  calculateSubtotal,
  calculateTax,
  calculateTotal,
  note,
  discount
}) => {
  const [hotelInfo, setHotelInfo] = useState({});
  const [isPrinting, setIsPrinting] = useState(false);
  const [role, setRole] = useState("");
  const navigate = useNavigate();
  // Dialog Component
  const [alertDialog, setAlertDialog] = useState({ open: false, title: '', message: '' });
  const [confirmDialog, setConfirmDialog] = useState({ open: false, title: '', message: '', onConfirm: null, onCancel: null });
    

  useEffect(() => {
    const storedRole = localStorage.getItem("role");
    setRole(storedRole);
  }, []);

 
  function getBusinessDateTime() {
    const businessDate = JSON.parse(localStorage.getItem('business_date'));
    const storedDate = businessDate.business_date;

    const storedData = JSON.parse(localStorage.getItem(`${section}-${tableNumber}-dateid`));
    const billNumber = storedData?.id || "N/A";
    // console.log("tharmalbillnumber",billNumber,(billNumber === "N/A"))
    if (billNumber === "N/A") {
      if (!storedDate) return new Date().toISOString();
    
      const now = new Date();
      const timePart = [
        String(now.getHours()).padStart(2, '0'),
        String(now.getMinutes()).padStart(2, '0'),
        String(now.getSeconds()).padStart(2, '0')
      ].join(':') + `.${String(now.getMilliseconds()).padStart(3, '0')}`;

      const id = Date.now().toString().slice(-4);
      const DateTime = `${storedDate} ${timePart}`;
      const key = `${section}-${tableNumber}-dateid`;
      // console.log('dfgh',id,DateTime,key)
      localStorage.setItem(key, JSON.stringify({ id, DateTime }));
    }
  }

  
  // Function to combine duplicate items and add quantity
  function combineItems(items) {
    const combined = {};
    
    items.forEach(item => {
      const key = `${item.id}-${item.portion}`; // Create unique key
      
      if (combined[key]) {
        // If item exists, increment quantity
        combined[key].quantity += 1;
      } else {
        // If new item, add with quantity 1
        combined[key] = {
          ...item,
          quantity: 1
        };
      }
    });
    
    // Convert object back to array
    return Object.values(combined);
  }


  //cashier print bill
  // const generateReceiptHTML = async () => {

  //   const billItems2 = combineItems(billItems)
  //   const { name, address, phone, email, logo, gstin, footer, license, upi_id } = getBusinessInfo(); 
  //   const storedData = JSON.parse(localStorage.getItem(`${section}-${tableNumber}-dateid`));
  //   const dateStr = storedData?.DateTime || "N/A";;
  //   const billNumber = storedData?.id || "N/A";
  //   const totalAmount = calculateTotal();
  //   const subtotal = calculateSubtotal();
  //   const qrCodeHTML = await generateQRCode();

  //   const logoHtml = logo
  //     ? `<img src="${logo}" style="max-width: 200px; max-height: 80px; display: block; margin: 5px auto;" />`
  //     : `<div class="header center bold"></div>`;

  //   return  `
  //     <!DOCTYPE html>
  //     <html>
  //     <head>
  //       <meta charset="UTF-8">
  //       <title>Receipt</title>
  //       <style>
  //         @page { size: 75mm auto; margin: 0; }
  //         body {
  //           font-family: 'Arial Black', 'Courier New', monospace;
  //           font-size: 12px;
  //           width: 75mm;
  //           margin: 0 auto;
  //           padding: 5px;
  //         }
  //         .center { text-align: center; }
  //         .left { text-align: left; }
  //         .right { text-align: right; }
  //         .bold { font-weight: bold; }
  //         .divider { border-top: 1px dashed #000; margin: 8px 0; }
  //         table { width: 100%; border-collapse: collapse; }
  //         th, td { padding: 2px; }
  //         .footer { margin-top: 10px; font-size: 10px; text-align: center; }
  //         .qr-code { text-align: center; margin: 10px 0; }
  //       </style>
  //     </head>
  //     <body>
  //       <div class="receipt">
  //         ${logoHtml || ''}
  //         <div style="font-family: 'Arial Black', sans-serif; text-align: center; font-weight: bold; font-size: 14px;">${name}</div>
  //         ${address ? `<div class="left">Address: ${address}</div>` : ''}
  //         ${phone ? `<div class="left">Phone: ${phone}</div>` : ''}
  //         ${email ? `<div class="left">Email: ${email}</div>` : ''}
  //         ${gstin ? `<div class="left">GSTIN: ${gstin}</div>` : ''}
  //         ${license ? `<div class="left">License: ${license}</div>` : ''}
  //         <div class="divider"></div>
  //         <div class="left">BillNo: ${billNumber} | TableNo: ${tableNumber}</div>
  //         <div class="left">Date: ${dateStr}</div>
  //         <div class="divider"></div>
  //         <table>
  //           <thead>
  //             <tr>
  //               <th class="left">Item</th>
  //               <th>Qty</th>
  //               <th class="right">Price</th>
  //               <th class="right">Amt</th>
  //             </tr>
  //           </thead>
  //           <tbody>
  //             ${billItems2.map(item => `
  //               <tr>
  //                 <td style="text-align: left; font-weight: bold; font-size: 12px;"><strong>${item.submenu}${item.portion === 'Half' ? ' (H)' : ''}</strong></td>
  //                 <td style="text-align: center; font-weight: bold; font-size: 12px;"><strong>${item.quantity}</strong></td>
  //                 <td style="text-align: center; font-weight: bold; font-size: 12px;"><strong>${item.price}</strong></td>
  //                 <td style="text-align: right; font-weight: bold; font-size: 12px;"><strong>${(item.price * item.quantity)}</strong></td>
  //               </tr>
  //             `).join('')}
  //           </tbody>
  //         </table>
  //         <div class="divider"></div>
  //         <div style="display: flex; justify-content: space-between; width: 100%;">
  //           <div style="flex: 0.5;">Discount: ${Number(discount).toFixed(1)}%</div>
  //           <div style="flex: 0.3; text-align: center;">Tax: ₹${calculateTax()}</div>
  //           <div style="flex: 0.6; text-align: right;">Subtotal: ₹${subtotal}</div>
  //         </div>
  //         <div class="divider"></div>
  //         <div style="display: flex; justify-content: space-between; width: 100%;">
  //           <div style="flex: 1; text-align: right; font-weight: bold; font-size: 13px;"><strong>TOTAL: ₹${totalAmount}</strong></div>
  //         </div>
  //         ${qrCodeHTML ? `<div class="qr-code"><div>Scan to Pay</div>${qrCodeHTML}</div>` : ''}
  //         <div class="footer">${footer}</div>
  //       </div>
  //       <script>
  //         window.onload = () => {
  //           setTimeout(() => {
  //             window.print();
  //             setTimeout(() => window.close(), 500);
  //           }, 200);
  //         };
  //       </script>
  //     </body>
  //     </html>
  //   `;
  // };


  function updateTableStatus(section1, tableNumber1, newStatus1) {
    try {
        // Retrieve existing data from localStorage
        const existingData = JSON.parse(localStorage.getItem('tableTotals') || '{}');
        const tableKey = `${section1}-${tableNumber1}`;

        // Check if the table exists
        if (existingData[tableKey]) {
            // Update status and lastUpdated timestamp
            existingData[tableKey].status = newStatus1;
            existingData[tableKey].lastUpdated = new Date().toISOString();

            // Save back to localStorage
            localStorage.setItem('tableTotals', JSON.stringify(existingData));
            return true; // Success
        }
        return false; // Table not found
    } catch (error) {
        console.error("Error updating table status:", error);
        return false; // Failed due to error
    }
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

  
  const placeOrder = async () => {
    // Define removeLoadingState at the top level of the function
    const removeLoadingState = (interactiveElements, loadingOverlay) => {
      // Remove loading overlay
      if (loadingOverlay && document.body.contains(loadingOverlay)) {
        document.body.removeChild(loadingOverlay);
      }
      
      // Re-enable all interactive elements
      interactiveElements.forEach(el => {
        el.removeAttribute('disabled');
        el.style.opacity = '';
        el.style.cursor = '';
      });
    };
    let ws = null;
    try {
      // Show loading state
      const loadingOverlay = document.createElement('div');
      loadingOverlay.style.position = 'fixed';
      loadingOverlay.style.top = '0';
      loadingOverlay.style.left = '0';
      loadingOverlay.style.width = '100%';
      loadingOverlay.style.height = '100%';
      loadingOverlay.style.backgroundColor = 'rgba(0,0,0,0.7)';
      loadingOverlay.style.display = 'flex';
      loadingOverlay.style.justifyContent = 'center';
      loadingOverlay.style.alignItems = 'center';
      loadingOverlay.style.zIndex = '9999';
      
      const loadingText = document.createElement('div');
      loadingText.textContent = 'Please wait, placing order...';
      loadingText.style.color = 'white';
      loadingText.style.fontSize = '24px';
      loadingText.style.fontWeight = 'bold';
      
      loadingOverlay.appendChild(loadingText);
      document.body.appendChild(loadingOverlay);
      
      // Disable all buttons and inputs
      const interactiveElements = document.querySelectorAll('button, input, select, textarea');
      interactiveElements.forEach(el => {
        el.setAttribute('disabled', 'true');
        el.style.opacity = '0.5';
        el.style.cursor = 'not-allowed';
      });
  
      const hotel_name = localStorage.getItem("hotel_name");
      if (!hotel_name) {
        
        // Dialog Component
        setAlertDialog({ open: true, title: "not found!" , message: "Hotel name not found!" });
        removeLoadingState(interactiveElements, loadingOverlay);
        return;
      }

      let retryCount = 0;
      let MAX_RETRIES = 5;
      const RETRY_DELAY_MS = 10000;
      let currentOrder = null;
      
      function sendOrder(ws, order) {
        currentOrder = order;
        ws.send(JSON.stringify(order));
      }
  
      const payload = {
        hotel_name: hotel_name,
        section: section ?? "",
        table: tableNumber ? tableNumber.toString() : "",
        note: note ?? "",
        order_items: (billItems || []).map(item => ({
          available: item.available ?? 1,
          full_price: item.full_price ?? item.price,
          half_price: item.half_price ?? 0,
          id: item.id ?? "",
          menu: item.menu ?? "",
          portion: item.portion ?? "",
          price: item.price ?? 0,
          submenu: item.submenu ?? "",
          note: item.note ?? ""
        }))
      };
  
      // console.log("Sending order:", payload);
      const role =localStorage.getItem("role")

      // Establish WebSocket connection
      ws = new WebSocket(`wss://server1.nextorbitals.in/send?hotel_name=${hotel_name}&role=${role}`);
  
      // Set timeout for WebSocket connection
      const connectionTimeout = setTimeout(() => {
        ws.close();
        
        // Dialog Component
        setAlertDialog({ open: true, title: 'Connection timeout' , message: "Connection timeout. Please try again." });
        removeLoadingState(interactiveElements, loadingOverlay);
      }, 10000); // 10 seconds timeout
  
      ws.onopen = () => {
        clearTimeout(connectionTimeout);
        // console.log("WebSocket connected!");
        ws.send(JSON.stringify(payload));        

      };


      ws.onmessage = (event) => {
        clearTimeout(connectionTimeout);
        const data = JSON.parse(event.data);
        // console.log("Received WebSocket data: ", data);
      
        if (data.status === "success") {
          // Success: reset everything
          retryCount = 0;
      
          removeLoadingState(interactiveElements, loadingOverlay);
          
          // Dialog Component
          setAlertDialog({ open: true, title: 'Order' , message: "Order placed successfully!" });

          ws.close();
          common_methods.navigate_to_home(navigate);
        } else if (data.status === "error" && data.message === "Order not delivered: no cashier connected") {
          // Retry logic
          retryCount++;
      
          if (retryCount > MAX_RETRIES) {
            removeLoadingState(interactiveElements, loadingOverlay);
            // Dialog Component
            setAlertDialog({ open: true, title: 'Order' , message: "Failed to place order Cashier is not connected."});
            ws.close();
            MAX_RETRIES=0;
          } else {
            console.warn(`⚠️ Cashier not connected. Retrying in 10 second... (Attempt ${retryCount}/${MAX_RETRIES})`);
            setTimeout(() => {
              let currentOrder = payload
              sendOrder(ws, currentOrder);
 
            }, RETRY_DELAY_MS);
          }
        } else {
         
          removeLoadingState(interactiveElements, loadingOverlay);
          // Dialog Component
          setAlertDialog({ open: true, title: 'Order' , message: "Failed to place order ,Try again later" });
          ws.close();
          
        }
      };
      
  
      ws.onerror = (error) => {
        clearTimeout(connectionTimeout);
        console.error("WebSocket error:", error);
        removeLoadingState(interactiveElements, loadingOverlay);
        // Dialog Component
        setAlertDialog({ open: true, title: 'Order' , message: "Network error occurred. Please try again." });
      };
  
      ws.onclose = () => {
        clearTimeout(connectionTimeout);
        // console.log("WebSocket connection closed");
      };
  
    } catch (err) {
      console.error("Order error:", err);
      // We can't call removeLoadingState here because we don't have access to the elements
      // Instead, we'll find and remove any existing loading overlay
      const existingOverlay = document.querySelector('div[style*="position: fixed;"]');
      if (existingOverlay) {
        document.body.removeChild(existingOverlay);
      }
      
      // Re-enable all interactive elements
      document.querySelectorAll('button, input, select, textarea').forEach(el => {
        el.removeAttribute('disabled');
        el.style.opacity = '';
        el.style.cursor = '';
      });

      // Dialog Component
      setAlertDialog({ open: true, title: 'Order' , message: "Network error while placing order." });
    }
    // finally{
    //   if (ws) {
    //     ws.close();
    //   }
    // }
  };

  //cashier print
  const printReceipt = async () => {
    
    getBusinessDateTime()
    setIsPrinting(true);
    updateTableStatus(section, tableNumber, 'pending')
    const storedData = JSON.parse(localStorage.getItem(`${section}-${tableNumber}-dateid`));
    const dateStr = storedData?.DateTime || "N/A";;
    const billNumber = storedData?.id || "N/A";
    try {
        const html = await BillPrint.generateCashierReceiptHTML({
          GroupedItems: combineItems(billItems),
          tableNumber,
          totalAmount: calculateTotal(),
          subtotal: calculateSubtotal(),
          discount,
          billNumber,
          BusinessDate: dateStr
        });
      if (window?.electronAPI?.printReceiptHTML) {
        //console.log("print receipt send to electron",html)
        window.electronAPI.printReceiptHTML(html);
      }
      else {
        const printWindow = window.open('', '_blank');
        printWindow.document.write(html);
        printWindow.document.close();
      }
    } catch (err) {
      console.error("Print error:", err);
    } finally {
      setIsPrinting(false);
    }
  };

  function sendToKot(){
    const hotel_name =localStorage.getItem("hotel_name")
    const transform_order={
      created_at: 1748851893161,
      hotel_name,
      note:  note || "NA",
      order_details: billItems,
      order_id: 41,
      ordercount: 1,
      section: section,
      status: "pending",
      table: tableNumber,
      timestamp: 1748851893,
    }

    const consolidatedOrder = processOrder(transform_order);
    const receiptHTML = BillPrint.generateKitchenTicketHTML({
      orderData: transform_order, 
      itemsArray: consolidatedOrder?.order_details || []
    });
    //console.log("sendinfg data to kot print ",receiptHTML)
    try {
      if (window.electronAPI && typeof window.electronAPI.kot_printing === 'function') {
        window.electronAPI.kot_printing(receiptHTML);
        // console.log("Order sent successfully");
      } else {
        const printWindow = window.open('', '_blank');
        printWindow.document.write(receiptHTML);
        printWindow.document.close();
      }
    } catch (error) {
      console.error("Failed to send order to Electron:", error);
    }
  }



  return (
    <>
     {role === "cashier" && (
        <>
          <button
            onClick={printReceipt}
            disabled={billItems.length === 0}
            id="print-btn"
            className="payment-btn"
          >
            {isPrinting ? "Printing..." : "Print Receipt"}
          </button>
          <button
            id="kot-btn"
            onClick={sendToKot} // assuming you have this function
            disabled={billItems.length === 0}
            className="payment-btn"
          >
            Send to KOT
          </button>
        </>
      )}
      {role === "captain" && (
        <button
          onClick={placeOrder}
          disabled={billItems.length === 0}
          className="payment-btn"
        >
          Place Order
        </button>
      )}

      
      {/* // Dialog Component*/}
      <AlertDialog
        open={alertDialog.open}
        title={alertDialog.title}
        message={alertDialog.message}
        onClose={() => setAlertDialog({ open: false })}
      />
      {/* // Dialog Component */}
      <ConfirmDialog
        open={confirmDialog.open}
        title={confirmDialog.title}
        message={confirmDialog.message}
        onConfirm={confirmDialog.onConfirm}
        onCancel={confirmDialog.onCancel}
      />
    </>
  );
};

// Alert Dialog Component
function AlertDialog({ open, title, message, onClose }) {
  const okButtonRef = useRef();

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'Enter') {
        // Also allow Enter to trigger the OK action
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    
    // Focus the OK button when dialog opens
    okButtonRef.current?.focus();

    // Prevent background scrolling when dialog is open
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div 
      className="dialog-overlay"
      role="alertdialog"  // ARIA role for accessibility
      aria-labelledby="alert-dialog-title"
      aria-describedby="alert-dialog-description"
    >
      <div className="dialog-container">
        <h3 id="alert-dialog-title">{title}</h3>
        <p id="alert-dialog-description">{message}</p>
        <div className="dialog-buttons">
          <button 
            ref={okButtonRef}
            onClick={onClose}
            autoFocus  // Ensures focus even if ref fails
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
}

// Confirm Dialog Component
function ConfirmDialog({ open, title, message, onConfirm, onCancel }) {
  const confirmButtonRef = useRef();

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onCancel();
      } else if (e.key === 'Enter') {
        onConfirm();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    
    // Focus the confirm button when dialog opens (for better keyboard navigation)
    confirmButtonRef.current?.focus();

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onConfirm, onCancel]);

  if (!open) return null;

  return (
    <div className="dialog-overlay">
      <div className="dialog-container">
        <h3>{title}</h3>
        <p>{message}</p>
        <div className="dialog-buttons">
          <button onClick={onCancel}>Cancel</button>
          <button onClick={onConfirm}>Confirm</button>
        </div>
      </div>
    </div>
  );
}

export default ThermalPrinter;
