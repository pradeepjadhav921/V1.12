import React, { useState, useEffect ,useMemo,useRef} from "react";
import { useNavigate, useParams,useLocation  } from "react-router-dom";
import ThermalPrinter from "../../utility/ThermalPrinter.jsx";
import "./table_kot.css";
import { startSettlementListener } from '../../utility/settlementListenerService'; // Import the disconnect func
import { startOrderListener} from '../../utility/orderListenerService.js'; // Import the disconnect func
import { saveSettlementData } from '../../utility/settlementdb.js';
import { fetchTablesFromStorage } from '../../utility/tableUtils';
import { isDocument } from "@testing-library/user-event/dist/utils/index.js";
import { common_methods } from '../../utility/common_methods.jsx';


const POSSystem = () => { 
  const idSearchRef = useRef(null); // Create a ref for the ID search input
  const wasOffline = useRef(false);
  const executedRef = useRef(false); // Transfer Table
  const location = useLocation();
  const [orderHistory, setOrderHistory] = useState([]);
  const [menuData, setMenuData] = useState([]);
  const [filteredMenu, setFilteredMenu] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [tableStatus, setTableStatus] = useState("Available");
  const [showPortionPopup, setShowPortionPopup] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const navigate = useNavigate();
  const [idSearch, setIdSearch] = useState("");
  const [nameSearch, setNameSearch] = useState("");
  const { section, tableNumber } = useParams();
  const decodedSection = decodeURIComponent(section);
  const [note, setnote] = useState("");
  const [taxRate] = useState(() => {
    try {
      const hotelData = JSON.parse(localStorage.getItem('hoteldata') || '{}');
      return hotelData && !isNaN(parseInt(hotelData.tax)) ? parseInt(hotelData.tax) : 0;
    } catch (error) {
      console.error('Error reading tax from localStorage:', error);
      return 0;
    }
  });
  let [bill, setBill] = useState(() => {
    try {
      const savedBill = localStorage.getItem(`table-${decodedSection}-${tableNumber}-bill`);
      return savedBill ? JSON.parse(savedBill) : [];
    } catch (error) {
      console.error("Error loading bill:", error);
      return [];
    }
  });
  const [itemName, setItemName] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [QTY, setQTY] = useState('');
  const [showOrderCodePopup, setShowOrderCodePopup] = useState(false);
  const [orderCode, setOrderCode] = useState("");
  const [orderCodeError, setOrderCodeError] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  // Dialog Component
  const [alertDialog, setAlertDialog] = useState({ open: false, title: '', message: '' });
  const [confirmDialog, setConfirmDialog] = useState({ open: false, title: '', message: '', onConfirm: null, onCancel: null });
  const [confirmDialogpymentmode, setConfirmDialogpymentmode] = useState({ open: false, title: '', message: '', onConfirm: null, onCancel: null,paymentmode:'' });
  const [hotel_name] = useState(localStorage.getItem("hotel_name") || "");
  const [role, setRole] = useState("");
  const [subtotal, setSubtotal] = useState(); // You need to have this from your order data
  const [discountRupees, setDiscountRupees] = useState(0); // Store rupees value
  const [discount, setDiscount] = useState(() => {
    try {
      const key = `${decodedSection}-${tableNumber}`;
      const savedTotals = localStorage.getItem("tableTotals");
      let saved = "0";
      if (savedTotals) {
        try {
          const totalsObj = JSON.parse(savedTotals);
          if (totalsObj && totalsObj[key] && typeof totalsObj[key].discount !== "undefined") {
            saved = totalsObj[key].discount;
          };
        } catch (e) {
          saved = "0";
        }
      };
      const num = parseFloat(saved);
      return isNaN(num) ? 0 : num; // Ensure discount is a valid number
    } catch (error) {
      console.error("Error loading discount:", error);
      return 0;
    }
  });
  const [isProcessing, setIsProcessing] = useState(false);
  let bills = useRef([]); // Use a ref to store bills for transfer table
  // Add these state variables at the top of your component
  const [selectedItemForQty, setSelectedItemForQty] = useState(null);
  const [quantityInput, setQuantityInput] = useState('');
  const [showQuantityPopup, setShowQuantityPopup] = useState(false);


  useEffect(() => {
    setRole(localStorage.getItem("role") || "");
  }, []);


  // useEffect(() => {
  //   common_methods.navigate_to_home(navigate);
  // }, []);

  // Calculate and update subtotal whenever order changes
  useEffect(() => {
    setSubtotal(calculateSubtotal());
     
  }, [bill]);


  // Save discount to localStorage whenever it changes
  useEffect(() => {
    saveTableData();
  }, [discount]);


  // Focus on the ID search input when component mounts
  useEffect(() => {
    if (idSearchRef.current) {
      idSearchRef.current.focus();
    }
  }, []); // Empty dependency array means this runs once on mount
 
  //add key events
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'PageUp') {
        event.preventDefault(); // Prevent browser shortcuts
        // bills = bill;
        // handlePayment();

        document.getElementById("payment-btn").click();
      } 
      else if (event.key === 'PageDown' ) {
        event.preventDefault(); // Prevent browser shortcuts
        document.getElementById("print-btn").click();
       
      }
      else if (event.altKey &&(event.key === 'c' || event.key === 'C')) {
        event.preventDefault(); // Prevent browser shortcuts
        clearBill();
      }
      else if (event.altKey &&(event.key === 'a' || event.key === 'A')) {
        event.preventDefault(); // Prevent browser shortcuts
        openOrderPopup();
      }
      else if (event.key === 'End') {
        event.preventDefault(); // Prevent browser shortcuts
        handleBack();
      }
      else if (event.altKey &&(event.key === 't' || event.key === 'T')) {
        event.preventDefault(); // Prevent browser shortcuts
        handleTransferTable();
      }
      else if (event.altKey &&(event.key === 'p' || event.key === 'P')) {
        event.preventDefault(); // Prevent browser shortcuts
        document.getElementById("print-btn").click();
      }

    };

    // Add event listener when component mounts
    document.addEventListener('keydown', handleKeyDown);

    // Clean up event listener when component unmounts
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []); // Empty dependency array means this runs once on mount

  
  // Save to localStorage whenever bill updates
  useEffect(() => {
    localStorage.setItem(`table-${decodedSection}-${tableNumber}-bill`,JSON.stringify(bill));
  }, [bill, decodedSection, tableNumber]);



  
  useEffect(() => {
    const handleOnline = () => {
      if (wasOffline.current) {
        // console.log('Reconnected — calling method...');
        startOrderListener();
        startSettlementListener();
        wasOffline.current = false;
 
      }
    };
 
    const handleOffline = () => {
      // console.log('Went offline');
      wasOffline.current = true;
      updateConnectionStatus('disconnected');
      window.dispatchEvent(new CustomEvent('user-logged-out1', {
       
      }));
      // console.log("calling disconnect")
    };
 
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
 
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);
 
  useEffect(() => {
    // Check if the page is being reloaded
    const handleBeforeUnload = () => {
      localStorage.setItem('isReloading', 'true');
    };
 
    window.addEventListener('beforeunload', handleBeforeUnload);
 
    const isReloading = localStorage.getItem('isReloading') === 'true';
    if (isReloading) {
      localStorage.removeItem('isReloading');
      localStorage.removeItem('device_token');
      startOrderListener();
      startSettlementListener();
    }
 
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [navigate]);
 
 
  // Fetch menu data
  useEffect(() => {
    const fetchMenu = async () => {
      let mockMenu
      try {
        if (decodedSection.includes("ac") || decodedSection.includes("AC")) {
          mockMenu = JSON.parse(localStorage.getItem("acmenu"));
        } else {
          mockMenu = JSON.parse(localStorage.getItem("menu"));
        }
        if (mockMenu) {
          console.log("Menu fetched successfully:", mockMenu);
          // Filter menu to only include items with available === 1
          const availableMenu = mockMenu.filter(item => item.available === 1);
          console.log(" fetched successfully:", availableMenu);
          setMenuData(availableMenu);
          setFilteredMenu(availableMenu);
        } else {
          console.error("Error fetching menu not found:");
        }
 
      } catch (error) {
        console.error("Error fetching menu:", error);
      }
    };

    fetchMenu();
  }, []);

  //GK Load order history from localStorage when the component mounts
  useEffect(() => {
    const fullKey = `${decodedSection}-${tableNumber}`;
    const allHistory = JSON.parse(localStorage.getItem("orderHistory")) || {};
    const historyForThisTable = allHistory[fullKey] || [];
    setOrderHistory(historyForThisTable);
  }, [decodedSection, tableNumber]);
  

  
  //GK
  useEffect(() => {
    if (location.pathname.includes("/edit")) {
      const savedCart = localStorage.getItem("currentCart");
      if (savedCart) {
        const parsedCart = JSON.parse(savedCart);
        setBill(parsedCart);
        // console.log("useEffect",parsedCart)
      }
    }
  }, [location.pathname]);



  const loadhisdata= async () => 
  {
    const fullKey = `${decodedSection}-${tableNumber}`;
      const allHistory = JSON.parse(localStorage.getItem("orderHistory")) || {};
      const historyForThisTable = allHistory[fullKey] || [];
      setOrderHistory(historyForThisTable);
  }


  const handlePercentageChange = (e) => {
    const value = parseFloat(e.target.value) || 0;
    setDiscount(value);
    // Update rupees value based on percentage
    setDiscountRupees((value * subtotal / 100));
  };

  const handleRupeeChange = (e) => {
    const value = parseFloat(e.target.value) || 0;
    setDiscountRupees(value);
    // Update percentage value based on rupees (only if subtotal > 0)
    if (subtotal > 0) {
      setDiscount((value / subtotal * 100).toFixed(3));
    }
  };

  //used to change table status to busy and free
  useEffect(() => {
    if (bill.length > 0) {
      saveTableData();
      setTableStatus("Busy");
    }
  }, [bill, decodedSection, tableNumber]);

  //Transfer Table
  useEffect(() => {
    const loadBill = async () => {
      try {
        // Skip if already executed
        if (executedRef.current) return;
        executedRef.current = true;


        // Check for transferred bill first
        console.log("kot transfer",location.state?.transferData)
        if (location.state?.transferData) {
          const { sourceSection, sourceTable, billItems } = location.state.transferData;
          
          if (!Array.isArray(billItems)) {
            throw new Error("Invalid bill items format during transfer");
          }
  
          // Get existing bill for the destination table
          const savedBill = localStorage.getItem(`table-${decodedSection}-${tableNumber}-bill`);
          const existingBill = savedBill ? JSON.parse(savedBill) : [];
          
          if (!Array.isArray(existingBill)) {
            throw new Error("Existing bill data is invalid");
          }
  
          // Merge bills (combine arrays and group similar items)
          // const mergedBill = mergeBills(existingBill, billItems);
          // const role1= localStorage.getItem('role')
          // console.log("settingbill for cashier11111111111111111111111",role1)
          // setBill(mergedBill);
          // Set the merged bill
          // if (role1 === 'cashier'){
          //   setBill(mergedBill);  //required for table transfer
          //   console.log("settingbill for cashier")
          // }
          // Send transfer table data to server
          sendtransfertable(sourceSection,sourceTable,decodedSection, tableNumber, billItems); 

          // Clear the source table's bill
          localStorage.removeItem(`table-${sourceSection}-${sourceTable}-bill`);
          
          // make table busy to free
          const existingData = JSON.parse(localStorage.getItem('tableTotals') || '{}');
          delete existingData[`${sourceSection}-${sourceTable}`];
          localStorage.setItem('tableTotals', JSON.stringify(existingData));

          
          
          // Dialog Component
          // setAlertDialog({ open: true, title: "Table transferred", message: `Table transferred from ${sourceSection} Table ${sourceTable} to ${decodedSection} Table ${tableNumber}` });
        } 
        // Existing bill loading logic
        else if (location.pathname.includes("/edit")) {
          const savedCart = localStorage.getItem("currentCart");
          if (savedCart) {
            const parsedCart = JSON.parse(savedCart);
            if (Array.isArray(parsedCart)) {
              setBill(parsedCart);
            }
          }
        } else {
          const savedBill = localStorage.getItem(`table-${decodedSection}-${tableNumber}-bill`);
          if (savedBill) {
            const parsedBill = JSON.parse(savedBill);
            if (Array.isArray(parsedBill)) {
              setBill(parsedBill);
            }
          }
        }
      } catch (error) {
        console.error("Error loading bill:", error);
        setAlertDialog({ open: true, title: "Error loading bill", message: "Failed to load bill data. Please try again." });
      }
    };
  
    loadBill();
  }, [location.pathname, location.state, decodedSection, tableNumber]);


  // Transfer Table
  const sendtransfertable= (fromsection, fromtableNumber, tosection, totableNumber, current_bill) => {

    const payload = {
      hotel_name: hotel_name,
      tabletransfer: true,
      section: tosection,
      table: totableNumber,
      order_items: current_bill,
      note:`transfer-from-${fromsection}-${fromtableNumber}-to-${tosection}-${totableNumber}` ?? ""
      
    };

    // console.log('payload transfer table',payload)
    // Establish WebSocket connection
    const ws = new WebSocket(`wss://server1.nextorbitals.in/send?hotel_name=${hotel_name}&role=${role}`);
    ws.onopen = () => {
      // console.log("WebSocket connected!");
      ws.send(JSON.stringify(payload)); 
      ws.close();       

    };

    const { billNumber: id1, dateStr: DateTime } = getBusinessDateTime();

    const ws1 = new WebSocket(`wss://server1.nextorbitals.in/settlement?hotel_name=${hotel_name}&role=${role}`);
    ws1.onopen = () => {
      ws1.send(JSON.stringify({
        id: id1,
        hotel_name:hotel_name,
        section: fromsection,
        tableNumber:fromtableNumber,
        action: "complete",
        message: "Settle the table",
        business_date: getBusinessDateTime().dateStr
      }));
      ws1.close();
    };
  };



  //Transfer Table
  const handleTransferTable = () => {
    if (bill.length === 0) {
     
      const orderHistoryStr = localStorage.getItem("orderHistory");
      
      // Parse the string to an object
      const orderHistory = orderHistoryStr ? JSON.parse(orderHistoryStr) : {};
      
      // Now you can access properties
      bill = orderHistory[`${decodedSection}-${tableNumber}`];
      
      if(bill===undefined || bill.length===0){
        setAlertDialog({ open: true, title: "Empty Table", message: "Cannot transfer an empty table" });
        return;
      }
    }
    
    
    // Dialog Component
    setConfirmDialog({
      open: true,
      title: "Confirm Transfer",
      message: `Do You Want To Transfer Table ${tableNumber}?`,
      onConfirm: () => {
        localStorage.setItem('tableTransferData', JSON.stringify({
          sourceSection: decodedSection,
          sourceTable: tableNumber,
          billItems: bill,
          mergeMode: true
        }));
        navigate('/tables', {
          state: {
            transferMode: true,
            currentSection: decodedSection,
            currentTable: tableNumber,
            mergeMode: true
          }
        });
        setConfirmDialog({ open: false });
      },
      onCancel: () => setConfirmDialog({ open: false })
    });
  };
  
  //Transfer Table
  const mergeBills = (existingBill, newItems) => {
    // Create a map to track items by their unique key (id + portion)
    const itemMap = new Map();
    
    // Add existing items to the map
    existingBill.forEach(item => {
      const key = `${item.id}-${item.portion}`;
      if (itemMap.has(key)) {
        // If item exists, increment quantity
        const existing = itemMap.get(key);
        itemMap.set(key, {
          ...existing,
          quantity: (existing.quantity || 1) + (item.quantity || 1)
        });
      } else {
        // Add new item
        itemMap.set(key, {
          ...item,
          quantity: item.quantity || 1
        });
      }
    });
    
    // Add new items to the map
    newItems.forEach(item => {
      const key = `${item.id}-${item.portion}`;
      if (itemMap.has(key)) {
        // If item exists, increment quantity
        const existing = itemMap.get(key);
        itemMap.set(key, {
          ...existing,
          quantity: (existing.quantity || 1) + (item.quantity || 1)
        });
      } else {
        // Add new item
        itemMap.set(key, {
          ...item,
          quantity: item.quantity || 1
        });
      }
    });


    
    // Convert map back to array
    return Array.from(itemMap.values());
  };

  
  const handleAddItem = () => {
    const price = parseFloat(itemPrice);
    const quantity = parseInt(QTY);
    
    if (!itemName.trim() || isNaN(price) || isNaN(quantity) || price <= 0 || quantity <= 0) {
      setAlertDialog({ open: true, title: "Enter valid item", message: 'Enter valid item name, quantity, and price.'});
      return;
    }

    let i =0;
    
    for (i =0;i<quantity;i++ )
    {
    const newItem = {
      available: 1,
      full_price: price,
      half_price: 0,
      id: itemName.trim().toLowerCase().replace(/\s+/g, '_'), // creates ID like "veg_chinese_platter"
      menu: "Extra", // or whatever category you want
      portion: "Full",
      price: price,
      quantity: 1,
      submenu: itemName.trim(),
      timestamp: new Date().toISOString()
    };
  
    setBill(prev => [...prev, newItem]);

  
    const existingData = localStorage.getItem("Extra");



    const extraItems = existingData ? JSON.parse(existingData) : [];

    if(extraItems.length===0){
      localStorage.setItem("Extra",JSON.stringify([newItem]))
 
    }else{

      extraItems.push(newItem);
      localStorage.setItem("Extra", JSON.stringify(extraItems)); 
    }
        
    setItemName('');
    setItemPrice('');
    setQTY('');
    }
  };


  const updateConnectionStatus = (status) => {
    window.dispatchEvent(new CustomEvent('ws-status-change', {
      detail: { status }
    }));
  };
 
  
 

  const handleKeyDown = (e, id, portion) => {
    if (e.key === 'Enter' || e.key === '+') {
      e.preventDefault();
      increaseQuantity(id, portion);
    } else if (e.key === '-') {
      decreaseQuantity(id, portion);
    }
  };



  function getBusinessDateTime() {
    const businessDate = JSON.parse(localStorage.getItem('business_date'));
    const storedDate = businessDate.business_date;
    const key = `${section}-${tableNumber}-dateid`;
    const storedData1 = JSON.parse(localStorage.getItem(key));
    const billNumber1 = parseInt(storedData1?.id) || "N/A";

    if (billNumber1 === "N/A") {
      if (!storedDate){ 
        console.log("business date not set, Please Set business date.")
        return new Date().toISOString(); 
      };
    
      const now = new Date();
      const timePart = [
        String(now.getHours()).padStart(2, '0'),
        String(now.getMinutes()).padStart(2, '0'),
        String(now.getSeconds()).padStart(2, '0')
      ].join(':') + `.${String(now.getMilliseconds()).padStart(3, '0')}`;

      const id = parseInt(Date.now().toString().slice(-4), 10);
      const DateTime = `${storedDate} ${timePart}`;
      localStorage.setItem(key, JSON.stringify({ id, DateTime }));
    }

    const storedData = JSON.parse(localStorage.getItem(key));
    const billNumber = storedData?.id || "N/A";
    const dateStr = storedData?.DateTime || "N/A";
    return { billNumber, dateStr };  // Return an object
  }

  function convertToTimestamp() {

    const businessDate = JSON.parse(localStorage.getItem('business_date'));
    const dateStr = businessDate.business_date;

    const [day, month, year] = dateStr.split("-");

    // Get current time in IST
    const now = new Date();
    const istTime = new Date(
      now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" })
    );

    const hours = String(istTime.getHours()).padStart(2, "0");
    const minutes = String(istTime.getMinutes()).padStart(2, "0");
    const seconds = String(istTime.getSeconds()).padStart(2, "0");

    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
  }

  //loading
  const ProcessingOverlay = () => {
    // Block keyboard events when overlay is mounted
    useEffect(() => {
      const blockKeyboard = (e) => {
        e.preventDefault();
        e.stopPropagation();
      };

      // Block all keyboard events
      window.addEventListener('keydown', blockKeyboard, true);
      window.addEventListener('keyup', blockKeyboard, true);
      window.addEventListener('keypress', blockKeyboard, true);

      return () => {
        // Cleanup: Remove listeners when overlay unmounts
        window.removeEventListener('keydown', blockKeyboard, true);
        window.removeEventListener('keyup', blockKeyboard, true);
        window.removeEventListener('keypress', blockKeyboard, true);
      };
    }, []);

    return (
      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 9999,
        color: 'white',
        fontSize: '24px',
        flexDirection: 'column',
      }}>
        <div>Processing Payment...</div>
        <div style={{ marginTop: '20px', width: '40px', height: '40px', border: '4px solid #f3f3f3', borderTop: '4px solid #3498db', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  };
  
  const handlePayment = async () => {
      
    const total = calculateTotal();
    // Dialog Component
    setConfirmDialogpymentmode({
      open: true,
      title: "Confirm Payment",
      message: `Are you sure you want to process the payment for ₹${total}?`,
      onConfirm: async (method) => {
        setIsProcessing(true); // Show full-screen overlay
        //console.log("method",method)
        try {
          const hotel_name = localStorage.getItem("hotel_name");
          const role = localStorage.getItem("role");
          const { billNumber: id1, dateStr: DateTime } = getBusinessDateTime();

          const wsdata = JSON.stringify({
                id: id1,
                hotel_name,
                section: decodedSection,
                tableNumber,
                action: "complete",
                message: "Settle the table",
                business_date: DateTime
              })

          // Database operation
          //console.log("bill",bill);
          const groupedItems = getGroupedItems();
          //console.log("groupedItems",groupedItems);
          const date_his = convertToTimestamp();
          
          const Billinghistory = {
            id: id1,
            date1: date_his,
            hotel_name,
            section: decodedSection, 
            table: tableNumber,
            order_items: groupedItems,
            total: calculateTotal(),
            payment_mode: method,
            discount:discountRupees
          };
          console.log("Billinghistory",Billinghistory);
          //await serverDB(Billinghistory);

          await saveSettlementData(Billinghistory,wsdata,hotel_name,role)
          .then(result => {
              console.log(`Settlement data saved to ${result.source}`);  // Updated log message
              console.log("looking for old item")
              cleanOldRecords('SettlementDB', 'settlementHistory');
            
            })
            .catch(error => {
              console.error('Settlement save failed:', error);  // Updated error message
            });

          // Clear data
          localStorage.removeItem('discount');
          setDiscount(0);
          clearBill();

        

          // Navigate after all operations complete
          common_methods.navigate_to_home(navigate);
        } catch (error) {
          console.error("Payment error:", error);
          setAlertDialog({ open: true, title: "Error", message: "Error settling the table." });
        } finally {
          setIsProcessing(false); // Hide overlay (though navigate may unmount)
        }
      },
      onCancel: () => setConfirmDialogpymentmode({ open: false })
    });
  };



  const cleanOldRecords = async (dbName, storeName) => {
    return new Promise((resolve, reject) => {
      try {
        const request = indexedDB.open(dbName);

        // request.onerror = (event) => {
        //   throw new Error(`Database error: ${event.target.error}`);
        // };

        request.onsuccess = (event) => {
          try {
            const db = event.target.result;
            const transaction = db.transaction([storeName], 'readwrite');
            const store = transaction.objectStore(storeName);

            // Calculate date 1 month ago
            const oneMonthAgo = new Date();
            oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);

            // Get all keys to filter
            const getAllKeysRequest = store.getAllKeys();

            // getAllKeysRequest.onerror = (err) => {
            //   throw new Error(`Error getting keys: ${err.target.error}`);
            // };

            getAllKeysRequest.onsuccess = async (keysEvent) => {
              try {
                const keys = keysEvent.target.result;
                let deletedCount = 0;

                // Process records in batches to avoid blocking
                const batchSize = 50;
                
                const processBatch = async (startIndex) => {
                  try {
                    const batchKeys = keys.slice(startIndex, startIndex + batchSize);
                    
                    if (batchKeys.length === 0) {
                      resolve(deletedCount);
                      return;
                    }

                    // Get records for these keys
                    const getBatchRequest = store.getAll();

                    // getBatchRequest.onerror = (err) => {
                    //  // throw new Error(`Error getting batch: ${err.target.error}`);
                    // };

                    getBatchRequest.onsuccess = (batchEvent) => {
                      try {
                        const records = batchEvent.target.result;
                        //console.log("records ",records)
                        const deletePromises = records.map(record => {
                          return new Promise((resolveDelete) => {
                            try {
                              //console.log("records ",record)
                              //console.log("oneMonthAgo ",oneMonthAgo,record.date1)
                              
                              if (new Date(record.date1) < new Date(oneMonthAgo)) {
                                const deleteRequest = store.delete(record.id);
                                
                                deleteRequest.onerror = () => resolveDelete(false);
                                deleteRequest.onsuccess = () => {
                                  deletedCount++;
                                  resolveDelete(true);
                                  console.log("deleted old record ",record.id)
                                };
                              } else {
                                resolveDelete(false);
                              }
                            } catch (error) {
                              console.error('Error in delete promise:', error);
                              resolveDelete(false);
                            }
                          });
                        });

                        Promise.all(deletePromises)
                          .then(() => processBatch(startIndex + batchSize))
                          .catch(error => {
                            console.error('Error in batch processing:', error);
                            reject(error);
                          });
                      } catch (error) {
                        reject(error);
                      }
                    };
                  } catch (error) {
                    reject(error);
                  }
                };

                processBatch(0);
              } catch (error) {
                reject(error);
              }
            };
          } catch (error) {
            reject(error);
          }
        };

        


      } catch (error) {
        reject(error);
      }
    });
  };


  // Custom function to update both state and localStorage
  const updateBill = (newBill) => {
    setBill(newBill);
    localStorage.setItem(`table-${decodedSection}-${tableNumber}-bill`, JSON.stringify(newBill));
  };


  // 5. Now define other functions that use bill or updateBill
  const getPortionCount = (id, portion) => {
    return bill.filter(item => 
      item.id === id && item.portion === portion
    ).length || 0;
  };

  // Category selection
  const handleCategorySelect = (category) => {
    setSelectedCategory(category);
    if (category === "All") {
      setFilteredMenu(menuData);
    } else {
      setFilteredMenu(menuData.filter(item => item.menu === category));
    }
  };


  const clearbillforclearbutton =() =>{
    if (role=== "cashier") {
      const { billNumber: id1, dateStr: DateTime } = getBusinessDateTime();
      const ws1 = new WebSocket(`wss://server1.nextorbitals.in/settlement?hotel_name=${hotel_name}&role=${role}`);
      ws1.onopen = () => {
        ws1.send(JSON.stringify({
          id: id1,
          hotel_name:hotel_name,
          section: section,
          tableNumber:tableNumber,
          action: "complete",
          message: "Settle the table",
          business_date: getBusinessDateTime().dateStr
        }));
        ws1.close();
      };
    };
    clearBill();
  };

  // Clear bill
  const clearBill = () => {
    updateBill([]);
    setTableStatus("Available");

    const existingData = JSON.parse(localStorage.getItem('tableTotals') || '{}');
    delete existingData[`${decodedSection}-${tableNumber}`];
    localStorage.setItem('tableTotals', JSON.stringify(existingData));
    
    //remove id and business date
    localStorage.removeItem(`table-${decodedSection}-${tableNumber}-bill`);
    localStorage.removeItem(`${section}-${tableNumber}-dateid`); 

    
  };


  // Close popup
  const closePopup = () => {
    setShowPortionPopup(false);
    setSelectedItem(null);
  };

  // Calculate totals
  const calculateSubtotal = () => {
    console.log("bill",bill)
    return bill.reduce((total, item) => total + parseFloat(item.price), 0);
  };


  const calculateTax = () => {
    return calculateSubtotal() * (taxRate / 100);
  };

  const calculateTotal = () => {
    return ((calculateSubtotal() + calculateTax()) - (calculateSubtotal() * (discount / 100)).toFixed(0));
  };


  // Get unique categories
  const uniqueCategories = useMemo(() => {
    const categories = [...new Set(menuData.map(item => item.menu))];
    return ["All", ...categories.sort((a, b) => a.localeCompare(b))];
  }, [menuData]); // Only recompute when menuData changes
  

  // ID search handler (exact match for alphanumeric IDs)
  // Modify your handleIdSearch function
  const handleIdSearch = (e) => {
    const query = e.target.value;
    setIdSearch(query);
    filterMenu(query, nameSearch);
    if (e.key === 'Enter') {
      if (query !== '' && filteredMenu.length === 1) {
        const item = filteredMenu[0];
        setSelectedItemForQty(item);
        setQuantityInput(); // Default quantity
        setShowQuantityPopup(true);
        setIdSearch(''); // Clear search after selection
        e.preventDefault(); // Prevent form submission if any
      } else if (query !== '') {
        // Show error if no match found
        setAlertDialog({
          open: true,
          title: "Item Not Found",
          message: "No matching item found for the entered ID"
        });
      }
    }
  };

  // 2. Modify your handlers to focus after completion
  const handleQuantityInput = (e) => {

      if (e.key === 'Enter') {
        // console.log('Enter pressed', e.key, filteredMenu);
        const qty = parseInt(quantityInput);
        // console.log('Enter pressed', qty, filteredMenu);
        for (let i = 0; i < qty; i++) {
          // console.log('for loop', i, selectedItemForQty);
          addToBill_code(selectedItemForQty, 'full');
        }
        setShowQuantityPopup(false);
        // Focus back to search input
        idSearchRef.current?.focus();
      }

      
  };


  // Name search handler (fuzzy match)
  const handleNameSearch = (e) => {
    const query = e.target.value.toLowerCase();
    setNameSearch(query);
    filterMenu(idSearch, query);
    // setLastSelectedItem(null); // Clear last selection when searching
  };

  const filterMenu = (idQuery, nameQuery) => {
    let filtered = menuData;
    
    // Apply category filter first
    if (selectedCategory !== "All") {
      filtered = filtered.filter(item => item.menu === selectedCategory);
    }
  
    // Apply exact ID match if ID search has value
    if (idQuery !== "") {
      filtered = filtered.filter(item => 
        item.id.toString().toLowerCase() === idQuery.toLowerCase()
      );
    }
  
    // Apply name filter if name search has value
    if (nameQuery !== "") {
      filtered = filtered.filter(item => 
        item.submenu.toLowerCase().includes(nameQuery)
      );
    }

    setFilteredMenu(filtered);
  };

  const getGroupedItems = () => {
    const grouped = {};
    //console.log("bill2",bills);
    bill.forEach(item => {
      const key = `${item.id}-${item.portion}`;
      if (!grouped[key]) {
        grouped[key] = {
          ...item,
          quantity: 1
        };
      } else {
        grouped[key].quantity += 1;
      }
    });
    
    return Object.values(grouped);
  };

  //Add item to bill
  const addToBill = (item, portionType) => {
    const price = portionType === 'half' ? item.half_price : item.full_price;
    const portion = portionType === 'half' ? 'Half' : 'Full';
    
    const newItem = {
      ...item,
      price,
      portion,
      timestamp: new Date().toISOString()
    };

    updateBill([...bill, newItem]);
    setTableStatus("Busy");
    setShowPortionPopup(false);
  };


  //Add item to bill
  const addToBill_code = (item, portionType) => {
    const price = portionType === 'half' ? parseFloat(item.half_price) : parseFloat(item.full_price);
    const portion = portionType === 'half' ? 'Half' : 'Full';
  
    const newItem = {
      ...item,
      price,
      portion,
      timestamp: new Date().toISOString(),
    };
  
    // Use functional setBill to avoid stale state
    setBill(prevBill => {
      const updatedBill = [...prevBill, newItem];
      localStorage.setItem(`table-${decodedSection}-${tableNumber}-bill`, JSON.stringify(updatedBill));
      return updatedBill;
    });
  
    setTableStatus("Busy");
    setShowPortionPopup(false);
  };
    
    
  const increaseQuantity = (id, portion) => {
    const itemToAdd = menuData.find(item => item.id === id);
    if (itemToAdd) {
      const portionType = portion === 'Half' ? 'half' : 'full';
      addToBill(itemToAdd, portionType);
    }else{
      let extra_item = [];
      try {
        const data = localStorage.getItem("Extra");
        if (data) extra_item = JSON.parse(data);

      } catch (error) {
        console.error("Failed to parse Extra from localStorage:", error);
      }

      const itemToAdd = extra_item.find(item => item.id === id);
      addToBill(itemToAdd, portion);

    }
  };
  
  const decreaseQuantity = (id, portion) => {
    // Find the last occurrence of this item+portion in the bill
    const itemIndex = bill.map(item => `${item.id}-${item.portion}`).lastIndexOf(`${id}-${portion}`);
    
    if (itemIndex !== -1) {
      const newBill = [...bill];
      newBill.splice(itemIndex, 1);
      updateBill(newBill)
      
      // Update table status if bill becomes empty
      if (newBill.length === 0) {
        setTableStatus("Available");
      }
    }
  };
  
  const removeItem = (id, portion) => {
    const newBill = bill.filter(item => 
      !(item.id === id && item.portion === portion)
    );
    updateBill(newBill);
    // console.log("removeItem",newBill)
    
    // Update table status if bill becomes empty
    if (newBill.length === 0) {
      setTableStatus("Available");
    }
  };
  
  const handleBack = () => {
    const shouldUseRapidBill = localStorage.getItem('rapidBillToggle') === 'true';
    if (shouldUseRapidBill) {
      navigate('/rapid-bill'); // or your rapid bill route
    }else{
      navigate('/tables', {
        state: {
          fromPOS: true,
          section: decodedSection,
          tableNumber: tableNumber
        }
      });
    }
  };
 


  const openOrderPopup = () => {
    setShowOrderCodePopup(true);
    setOrderCode("");
    setOrderCodeError("");
  };
  
  const handleOrderCodeSubmit = () => {
    setIsSubmitting(true);
    // Validate the order code
    if (!orderCode || orderCode.length !== 4 || !/^\d+$/.test(orderCode)) {
      setOrderCodeError("Please enter a valid 4-digit number");
      return;
    }
    
    // Close the popup
    setShowOrderCodePopup(false);
    fetchOrderByCode(orderCode)
    .then(order => {

      // console.log("kot_printing by code ",order)
      const hotel_name =localStorage.getItem("hotel_name")
      const transform_order={
        created_at: 1748851893161,
        hotel_name,
        note: "",
        order_details: order.items,
        order_id: 41,
        ordercount: 1,
        section: section,
        status: "pending",
        table: tableNumber,
        timestamp: 1748851893
      }

      // console.log("transform_order ",transform_order)
   
    try {
      if (window.electronAPI && typeof window.electronAPI.kot_printing === 'function') {
        window.electronAPI.kot_printing(transform_order);
        // console.log("Order sent successfully");
        setIsSubmitting(false);
      } else {
        console.log("Electron API or kot_printing method not available");
        setIsSubmitting(false);
        
      }
    } catch (error) {
      console.error("Failed to send order to Electron:", error);
      setIsSubmitting(false);
    }

      // console.log('Order details:', order);
      order.items.forEach(item => {
        const { portion, price, ...cleanedItem } = item; 
        addToBill_code(cleanedItem, item.portion.toLowerCase());
      });    
    })
    .catch(error => {
      console.log(error)
    });
  };
   
  const fetchOrderByCode = async (orderCode) => {
    try {
      const hotel_name =localStorage.getItem("hotel_name")
      const response = await fetch(`https://api2.nextorbitals.in/api/get_order_details.php?hotel_name=${hotel_name}&order_code=${orderCode}`);
      if (!response.ok) {

       if(response.status === 404)
       {
        setIsSubmitting(false);
        setAlertDialog({ open: true, title: "Error loading order", message: "No such order code available" });
       }else{

        setIsSubmitting(false);
        setAlertDialog({ open: true, title: "Error loading order", message: "Failed to fetch order. Please try again." });
        throw new Error('Failed to fetch order');

       }
      }
      const data = await response.json();
      return data.order;
    } catch (error) {
      console.error('Error fetching order:', error);
      throw error;
    }
  };
  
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

  //store the total price:
  const saveTableData = () => {
    const existingData = JSON.parse(localStorage.getItem('tableTotals') || '{}');
    const tableKey = `${decodedSection}-${tableNumber}`;
  
    // Abort if table is pending
    if (existingData[tableKey]?.status === 'pending') {
      // Proceed with busy status
      const tableData = {
        section: decodedSection,
        tableNumber,
        status: 'pending',
        total: calculateTotal(),
        lastUpdated: getISTDateTimeString(),
        discount: discount,
        discountrs:discountRupees
      };
      if (bill.length !== 0) {
        localStorage.setItem('tableTotals', 
          JSON.stringify({ ...existingData, [tableKey]: tableData })
        );
      };
      return; // Exit early
    };
  
    // Proceed with busy status
    const tableData = {
      section: decodedSection,
      tableNumber,
      status: 'busy',
      total: calculateTotal(),
      lastUpdated: getISTDateTimeString(),
      discount: discount,
      discountrs:discountRupees
    };
    if (bill.length !== 0) {
      localStorage.setItem('tableTotals', 
        JSON.stringify({ ...existingData, [tableKey]: tableData })
      );
    };
  };


  
  //updateItemNote
  const updateItemNote = (id, portion, note) => {
    setBill(prevItems => 
      prevItems.map(item => 
        item.id === id && item.portion === portion 
          ? {...item, note} 
          : item
      )
    );
  };
//updateItemNote
  const [noteModal, setNoteModal] = useState({
    show: false,
    id: null,
    portion: null,
    currentNote: ""
  });
 //updateItemNote
  const showNoteModal = (id, portion, currentNote = "") => {
    setNoteModal({
      show: true,
      id,
      portion,
      currentNote
    });
  };
 //updateItemNote
  const closeNoteModal = () => {
    setNoteModal(prev => ({ ...prev, show: false }));
  };

  //updateItemNote
  const saveNote = () => {
    if (noteModal.id) {
      updateItemNote(noteModal.id, noteModal.portion, noteModal.currentNote);
    }
    closeNoteModal();
  };




  const [editingField, setEditingField] = useState(null);

  const handleFieldUpdate = (id, portion, field, value) => {
    setBill(prevBill => {
      // Find all items matching the id and portion
      const matchingItems = prevBill.filter(item => 
        item.id === id && item.portion === portion
      );
      
      if (matchingItems.length === 0) return prevBill;
      
      // Get the first matching item to use as a template
      const firstItem = matchingItems[0];
      const count = matchingItems.length;
      
      // Remove all matching items
      const newBill = prevBill.filter(item => 
        !(item.id === id && item.portion === portion)
      );
      
      // Handle different field updates
      let updatedItems = [];
      
      if (field === 'submenu') {
        // For name change: keep same count but with new name
        updatedItems = Array(count).fill().map(() => ({
          ...firstItem,
          submenu: value
        }));
      } 
      else if (field === 'quantity') {
        // For quantity change: adjust number of items
        const newQuantity = Math.max(1, value); // Ensure at least 1
        updatedItems = Array(newQuantity).fill().map(() => ({
          ...firstItem
        }));
      } 
      else if (field === 'price') {
        // For price change: keep same count but with new price
        updatedItems = Array(count).fill().map(() => ({
          ...firstItem,
          price: parseFloat(value) || firstItem.price
        }));
      }
      else if (field === 'portion') {
        // For portion change: update price based on portion
        const newPrice = portion === 'Half' ? firstItem.half_price : firstItem.full_price;
        updatedItems = Array(count).fill().map(() => ({
          ...firstItem,
          portion: value,
          price: newPrice
        }));
      }
      
      // Combine unchanged items with updated items
      const updatedBill = [...newBill, ...updatedItems];
      
      // Save to localStorage
      localStorage.setItem(
        `table-${decodedSection}-${tableNumber}-bill`,
        JSON.stringify(updatedBill)
      );
      
      return updatedBill;
    });
    
    setEditingField(null);
  };


  return (
    <div className="pos-container">
      <div className="pos-header">
        <div className="table-info">
          <h1>{decodedSection} Table {tableNumber}</h1>
          <div className={`status ${tableStatus.toLowerCase()}`}>
            {tableStatus}
          </div>
        </div>
        <div className="header-buttons-kot">
          {role === "captain" && (
              <button 
                className="back-button" 
                onClick={() => {
                  setShowHistoryModal(true);
                  loadhisdata();
                }}                
              >
                Show History
              </button>
            )}
          <button className="back-button" onClick={handleTransferTable}>Transfer Table</button>
          <button className="back-button" onClick={handleBack}>⬅ Back to Tables</button>
        </div>
      </div>

      {isSubmitting && (
        <div className="fullpage-loader">
          <div className="loader-content">
            <div className="spinner"></div>
            <p>Processing your order...</p>
          </div>
        </div>
      )}


      {/* History Modal */}
      {showHistoryModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>Order History - Table {tableNumber}</h2>
              <button 
                className="close-button" 
                onClick={() => setShowHistoryModal(false)}
              >
                ×
              </button>
            </div>
            
            <div className="order-history-content">
              {orderHistory.length === 0 ? (
                <p>No previous orders found.</p>
              ) : (
                <div className="order-items-history">
                  {Object.values(
                    orderHistory.reduce((acc, item) => {
                      const key = `${item.id}-${item.portion}`;
                      if (!acc[key]) {
                        acc[key] = { ...item, quantity: 1 };
                      } else {
                        acc[key].quantity += 1;
                      }
                      return acc;
                    }, {})
                  ).map((order, index) => (
                    <div key={index} className="order-item-history">
                      <div className="item-info-history">
                        <p>
                          {order.submenu}{order.portion && `(${order.portion})`}
                        </p>
                      </div>
                      <div className="quantity-section-history">
                        <span>{order.quantity}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}



      { /* Search bar */ }
      <div className="search-bars-container">
        <div className="search-bars">
          <div className="search-bars-inner">
            <div className="search-container">
              <input
                type="text"
                placeholder="Search by ID..."
                value={idSearch}
                onChange={handleIdSearch}
                className="search-input"
                autoFocus
              />
              <span className="search-icon"></span>
            </div>
            <div className="search-container">
              <input
                type="text"
                placeholder="Search by name..."
                value={nameSearch}
                onChange={handleNameSearch}
                className="search-input"
              />
              <span className="search-icon"></span>
            </div>
          </div>
        </div>

        <div className="menu-items-aligned-container">
          {filteredMenu.length > 0 ? (
            <div className="menu-grid">
              {filteredMenu.map(item => (
                <div key={item.id} className="menu-item-card">{/*onClick={() => handleItemClick(item)}*/}
                  <h3>{item.submenu}</h3>
                  <div className="portion-prices">
                    {/* {item.half_price > 0 && (
                      <div className="portion-count">
                        <span>Half: ₹{item.half_price}</span>
                        <span
                          role="button"
                          className="quantity-badge"
                          onClick={() => increaseQuantity(item.id, 'Half')}
                          onKeyDown={(e) => handleKeyDown(e, item.id, 'Half')}
                        >
                          {getPortionCount(item.id, 'Half')}
                        </span>
                      </div>
                    )} */}
                    <div className="portion-count">
                      <span>Full: ₹{item.full_price}</span>
                      <span
                        role="button"
                        className="quantity-badge"
                        onClick={() => increaseQuantity(item.id, 'Full')}
                        onKeyDown={(e) => handleKeyDown(e, item.id, 'Full')}
                      >
                        {getPortionCount(item.id, 'Full')}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="no-results">
              No items found matching your search
            </div>
          )}
        </div>
      </div>
      { /* Search bar */ }

      <div className="pos-categories">
        <div className="categories-horizontal-list">
          {uniqueCategories.map(category => (
            <button
              key={category}
              className={`category-button ${selectedCategory === category ? "active" : ""}`}
              onClick={() => handleCategorySelect(category)}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      {/* Order Code Popup */}
      {showOrderCodePopup && (
        <div className="popup-overlay">
          <div className="portion-popup">
            <h3>Enter 4-Digit Order Code</h3>
            <input
              type="text"
              value={orderCode}
              onChange={(e) => {
                // Only allow numbers and limit to 4 digits
                const value = e.target.value.replace(/\D/g, '').slice(0, 4);
                setOrderCode(value);
                setOrderCodeError("");
                }}
                className="order-code-input"
                placeholder="1234"
                maxLength={4}
                autoFocus
                onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleOrderCodeSubmit();
                }
                else if (e.key === 'Escape'){
                  setShowOrderCodePopup(false)
                }
                }}
              />
              {orderCodeError && <p className="error-message">{orderCodeError}</p>}
              <div className="popup-buttons">
                <button 
                className="confirm-btn"
                onClick={handleOrderCodeSubmit}
                disabled={orderCode.length !== 4}
                >
                Submit
                </button>
                <button 
                className="cancel-btn"
                onClick={() => setShowOrderCodePopup(false)}
                >
                Cancel
                </button>
              </div>
              </div>
            </div>
            )}

            { /* Menu items box and order summery */}
      <div className="pos-content">

        {/* center column - Menu items */}
        <div className="pos-menu-items-main">
          <div className="search-bars-inner-main">
            <input
              className="search-input-main"
              type="text"
              placeholder="Search by name..."
              value={nameSearch}
              onChange={handleNameSearch}
            />
            <input
              ref={idSearchRef}
              className="search-input-main"
              tabIndex={0}
              type="text"
              placeholder="Search by ID..."
              value={idSearch}
              onChange={(e) => {
                setIdSearch(e.target.value);
                filterMenu(e.target.value, nameSearch);
              }}
              onKeyDown={handleIdSearch}
              autoFocus
            />
          </div>
          <div className="pos-menu-items">
            {filteredMenu.length > 0 ? (
              <div className="menu-grid-main">
                {filteredMenu.map(item => (
                  <div 
                    key={item.id} 
                    className="menu-item-card-main"
                    onClick={() => increaseQuantity(item.id, 'Full')}
                    onKeyDown={(e) => handleKeyDown(e, item.id, 'Full')}
                    tabIndex={0}
                    role="button"
                  >
                    <h3>{item.submenu}</h3>
                    <div className="portion-prices-main">
                      <div className="portion-count-main">
                        <span>Full: ₹{item.full_price}</span>
                        <span className="quantity-badge-main">
                          {getPortionCount(item.id, 'Full')}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="no-results-main">
                No items found matching your search
              </div>
            )}
          </div>
        </div>

        {/* Right column - Order summary */}
        <div className="pos-order-summary">
          <div className="order-header">
            {/* <h2>Order Summary</h2> */}
            <input type="text"
              placeholder="Note"
              value={note}
              onChange={(e) => setnote(e.target.value)}></input>
               <button className="clear-btn" onClick={openOrderPopup}>
              <strong>Add order</strong>
            </button>
            <button className="clear-btn" onClick={clearbillforclearbutton}>
              <strong>Clear</strong>
            </button>
          </div>
          <div className="order-items">
            {getGroupedItems().map((group, index) => (
              <div key={`${group.id}-${index}`} className="order-item">
                <div className="item-info">
                  <div className="note-control">
                    <button 
                      className="note-btn"
                      onClick={() => showNoteModal(group.id, group.portion, group.note)}
                    >
                      {group.note ? "✏️" : "📝"}
                    </button>
                  </div>

                  {editingField === `${group.id}-name` ? (
                    <input
                      className="editingField_123"
                      type="text"
                      defaultValue={group.submenu}
                      autoFocus
                      onBlur={(e) => handleFieldUpdate(group.id, group.portion, 'submenu', e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
                    />
                  ) : (
                    <p onClick={() => setEditingField(`${group.id}-name`)}>
                      <strong>{group.submenu}</strong> {group.half_price > 0 && ` (${group.portion})`}
                    </p>
                  )}
                </div>

                <div>
                  {editingField === `${group.id}-quantity` ? (
                    <input
                      className="editingField_123"
                      type="number"
                      min="1"
                      defaultValue={group.quantity}
                      autoFocus
                      onBlur={(e) => handleFieldUpdate(group.id, group.portion, 'quantity', parseInt(e.target.value))}
                      onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
                    />
                  ) : (
                    <div className="quantity-controls" onClick={() => setEditingField(`${group.id}-quantity`)}>
                      <button className="qty-btn minus"
                        onClick={(e) => {
                          e.stopPropagation();
                          decreaseQuantity(group.id, group.portion);
                        }}
                        disabled={group.quantity <= 1}
                      >
                        -
                      </button>
                      <span className="item-qty">{group.quantity}</span>
                      <button 
                        className="qty-btn plus"
                        onClick={(e) => {
                          e.stopPropagation();
                          increaseQuantity(group.id, group.portion);
                        }}
                      >
                        +
                      </button>
                    </div>
                  )}
                </div>
                
                <div className="price-section">
                  {editingField === `${group.id}-price` ? (
                    <input
                      className="editingField_123"
                      type="number"
                      min="1"
                      step="1"
                      defaultValue={group.price}
                      autoFocus
                      onBlur={(e) => handleFieldUpdate(group.id, group.portion, 'price', parseFloat(e.target.value))}
                      onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
                    />
                  ) : (
                    <p className="item-price" onClick={() => setEditingField(`${group.id}-price`)}>
                      ₹{(group.price * group.quantity)}
                    </p>
                  )}
                  
                  <button 
                    className="remove-btn"
                    onClick={() => removeItem(group.id, group.portion)}
                  >
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="extra-container">
            {/* <p>Extra</p> */}
            <input
              type="text"
              placeholder="Item name"
              value={itemName}
              onChange={e => setItemName(e.target.value)}
              className="extra-item-name-input"
            />
            <div className="extra-price-wrapper">
              <input
                type="number"
                placeholder="QTY"
                min="0"
                step="1"
                value={QTY}
                onChange={e => setQTY(e.target.value)}
                className="extra-price-input"
              />
              <input
                type="number"
                placeholder="Price"
                min="0"
                step="0.01"
                value={itemPrice}
                onChange={e => setItemPrice(e.target.value)}
                className="extra-price-input"
              />
            </div>
              
            <button onClick={handleAddItem} className="extra-add-button">Add</button>
          </div>

          <div className="order-totals">
            {/* First row - Discount only */}
            <div className="order-totals-row">
              <div className="discount-input-container">
                <span>Discount %</span>
                <input
                  type="number"
                  placeholder="Discount"
                  min="0"
                  max="100"
                  step="0.1"
                  value={discount}
                  onChange={handlePercentageChange}
                  className="discount-input"
                />
              </div>
              <div className="discount-input-container">
                <span>Rs</span>
                <input
                  type="number"
                  placeholder="Discount"
                  min="0"
                  step="1"
                  value={discountRupees}
                  onChange={handleRupeeChange}
                  className="discount-input"
                />
              </div>
            </div>
            
            {/* Second row - Subtotal, Tax, Total */}
            <div className="order-totals-row">
              <div className="order-total-item">
                <span>Subtotal: ₹{calculateSubtotal()}</span>
              </div>
              <div className="order-total-item">
                <span>Tax({taxRate}%): ₹{calculateTax()}</span>
              </div>
              <div className="order-total-item total-amount">
                <span>Total: ₹{calculateTotal()}</span>
              </div>
            </div>
          </div>

          {role === "cashier" && (
            <button
              className="payment-btn"
              id="payment-btn"
              disabled={bill.length === 0}
              onClick={handlePayment}
            >
              Process Payment (₹{calculateTotal()})
            </button>
          )}

          <ThermalPrinter 
            billItems={bill}
            section={decodedSection}
            tableNumber={tableNumber}
            calculateSubtotal={calculateSubtotal}
            calculateTax={calculateTax}
            calculateTotal={calculateTotal}
            note ={note}
            discount={discount}
          />
        </div>
      </div> {/*pos_container */}

      {/* Portion Selection Popup */}
      {showPortionPopup && selectedItem && (
        <div className="popup-overlay">
          <div className="portion-popup">
            <h3>{selectedItem.submenu}</h3>
            <div className="portion-options">
              <button 
                className="portion-btn"
                onClick={() => addToBill(selectedItem, 'half')}
              >
                Half Portion - ₹{selectedItem.half_price}
              </button>
              <button 
                className="portion-btn"
                onClick={() => addToBill(selectedItem, 'full')}
              >
                Full Portion - ₹{selectedItem.full_price}
              </button>
            </div>
            <button className="cancel-btn" onClick={closePopup}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {/* Modal/Popup Window */}
      {noteModal.show && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h3>Add Note</h3>
            <textarea
              value={noteModal.currentNote}
              onChange={(e) => setNoteModal(prev => ({
                ...prev,
                currentNote: e.target.value
              }))}
              placeholder="Enter your note here..."
              autoFocus
            />
            <div className="modal-actions">
              <button onClick={closeNoteModal}>Cancel</button>
              <button onClick={saveNote}>Save Note</button>
            </div>
          </div>
        </div>
      )}
      {/* // Add this JSX for the quantity popup (put it with your other popups) */}
      {showQuantityPopup && selectedItemForQty && (
        <div className="popup-overlay">
          <div className="portion-popup">
            <h3>Enter Quantity for {selectedItemForQty.submenu}</h3>
            <input
              type="number"
              min="1"
              value={quantityInput}
              onChange={(e) => setQuantityInput(e.target.value.replace(/\D/g, ''))}
              onKeyDown={(e) => handleQuantityInput(e) }
              className="quantity-input"
              autoFocus
            />
            <div className="popup-buttons">
              <button 
                className="confirm-btn"
                onClick={() => {
                  const qty = parseInt(quantityInput) || 1;
                  for (let i = 0; i < qty; i++) {
                    addToBill(selectedItemForQty, 'full');
                  }
                  setShowQuantityPopup(false);
                }}
              >
                Add
              </button>
              <button 
                className="cancel-btn"
                onClick={() => setShowQuantityPopup(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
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
      <ConfirmDialogpymentmode
        open={confirmDialogpymentmode.open}
        title={confirmDialogpymentmode.title}
        message={confirmDialogpymentmode.message}
        onConfirm={confirmDialogpymentmode.onConfirm}
        onCancel= {confirmDialogpymentmode.onCancel}
      />
      {isProcessing && <ProcessingOverlay />}
    </div>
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

// Confirm Dialog Component
function ConfirmDialogpymentmode({ open, title, message, onConfirm, onCancel }) {
  
  const cashButtonRef = useRef();
  const upiButtonRef = useRef();

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    cashButtonRef.current?.focus(); // Focus cash button by default

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onCancel]);

  if (!open) return null;

  // Handle payment selection
  const handlePaymentSelect = (method, ref) => {
    ref.current?.focus(); // Force focus on the selected button
    onConfirm(method);
  };

  return (
    <div className="dialog-overlay">
      <div className="dialog-container">
        <h3>{title}</h3>
        <p>{message}</p>
        <div className="dialog-buttons">
          <button className="cancel" onClick={onCancel}>
            Cancel
          </button>
          <button
            ref={cashButtonRef}
            className="confirm"
            onClick={() => handlePaymentSelect('CASH', cashButtonRef)}
          >
            CASH
          </button>
          <button
            ref={upiButtonRef}
            className="confirm"
            onClick={() => handlePaymentSelect('UPI', upiButtonRef)}
          >
            UPI
          </button>
        </div>
      </div>
    </div>
  );
}


export default POSSystem;

