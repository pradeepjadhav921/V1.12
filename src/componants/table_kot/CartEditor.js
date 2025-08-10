import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../../componants/header/header";
import { saveSettlementData } from '../../utility/settlementdb.js';
import { startSettlementListener } from '../../utility/settlementListenerService'; // Import the disconnect func
import { startOrderListener} from '../../utility/orderListenerService.js'; // Import the disconnect func
import ThermalPrinter from "../../utility/ThermalPrinter.jsx";


const CartEditor = () => {

  const [activeIndex, setActiveIndex] = useState(-1);
  const showSuggestionsRef = useRef(false);
  const [search, setSearch] = useState("");
  const [tableNo, setTableNo] = useState("");
  const [cart, setCart] = useState([]);
  const [menuData, setMenuData] = useState([]);
  const [filteredMenu, setFilteredMenu] = useState([]);
  const [pendingTables, setPendingTables] = useState([]);
  const [activeTables, setActiveTables] = useState([]);
  const searchRef = useRef(null);
  const tableNoRef = useRef(null);
  const qtyRefs = useRef({});
  const nameSearchRef = useRef(null);
  const lastActiveRef = useRef(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [nameSearch, setNameSearch] = useState("");
  const [ section, setsection ] = useState([]);
  const wasOffline = useRef(false);
  const [tableTotals, setTableTotals] = useState({});
  const [isProcessing, setIsProcessing] = useState(false);
  const [alertDialog, setAlertDialog] = useState({ open: false, title: '', message: '' });
  const [confirmDialog, setConfirmDialog] = useState({ open: false, title: '', message: '', onConfirm: null, onCancel: null });
  const [confirmDialogpymentmode, setConfirmDialogpymentmode] = useState({ open: false, title: '', message: '', onConfirm: null, onCancel: null,paymentmode:'' });
  const suggestionsRef = useRef(null);
  const navigate = useNavigate();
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
      const Section = getSectionByTableNumber(tableNo)
      setsection(section)
        const savedBill = localStorage.getItem(`table-${Section}-${tableNo}-bill`);
        console.log("bill for printer ",savedBill , savedBill ? JSON.parse(savedBill) : [])
        return savedBill ? JSON.parse(savedBill) : [];
      } catch (error) {
        console.error("Error loading bill:", error);
        return [];
      }
    });

  try{
    document.getElementById("print-btn").style.display = "none";
    document.getElementById("kot-btn").style.display = "none";
  }catch(e)
  {
  }

  
  useEffect(() => {
    const handleNewOrder = (event) => {
      const { section, table, data } = event.detail;
      console.log("📦 New Order Received:",data.order_details);
      setBill(data.order_details)
      const stored = JSON.parse(localStorage.getItem("tableTotals")) || {};
      setTableTotals(stored);
    };
  
    window.addEventListener('new-order', handleNewOrder);
    return () => window.removeEventListener('new-order', handleNewOrder);
  }, []);
  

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
    console.log("connecting to WSS");
    startOrderListener();
    startSettlementListener();

    // // Check if the page is being reloaded
    // const handleBeforeUnload = () => {
    //   localStorage.setItem('isReloading', 'true');
    // };
    // window.addEventListener('beforeunload', handleBeforeUnload);
    // const isReloading = localStorage.getItem('isReloading') === 'true';
    // if (isReloading) {
    //   localStorage.removeItem('isReloading');
    //   localStorage.removeItem('device_token');
      
    // }
    // return () => {
    //   window.removeEventListener('beforeunload', handleBeforeUnload);
    // };
  }, [navigate]);


  useEffect(() => {
    const fetchMenu = async () => {
      let mockMenu
      try {
        if (section.includes("ac") || section.includes("AC")) {
          mockMenu = JSON.parse(localStorage.getItem("acmenu"));
        } else {
          mockMenu = JSON.parse(localStorage.getItem("menu"));
        }
        if (mockMenu) {
          console.log("Menu fetched successfully:", mockMenu.length);
          // Filter menu to only include items with available === 1
          const availableMenu = mockMenu.filter(item => item.available === 1);
          console.log("Available menu items:", availableMenu.length);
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

    tableNoRef.current?.focus();

    const handleKeyPress = (e) => {
      if (e.key === "F1") document.getElementById("submit_button").click();
      if (e.key === "F12") {
        e.preventDefault();
        navigate("/tables");
      }
    };
    document.addEventListener("keydown", handleKeyPress);
    return () => document.removeEventListener("keydown", handleKeyPress);
  }, [section]);
  
  useEffect(() => {
    const stored = JSON.parse(localStorage.getItem("tableTotals")) || {};
    setTableTotals(stored);
  }, []);

  useEffect(() => {
    const allTablesArray = Object.values(tableTotals);
    setActiveTables(allTablesArray.filter((t) => t.status === "busy"));
    setPendingTables(allTablesArray.filter((t) => t.status === "pending"));
  }, [tableTotals]);
  
  //(not null/empty/whitespace)
  useEffect(() => {
    // 1. Load existing table totals
    const storedTableTotals = JSON.parse(localStorage.getItem("tableTotals")) || {};

    // 2. Filter out invalid table keys
    const cleanedTableTotals = Object.entries(storedTableTotals).reduce(
      (acc, [tableKey, tableData]) => {
        // Keep only if tableKey is valid (not null/empty/whitespace)
        if (tableKey?.trim()) {
          acc[tableKey] = tableData;
        }
        return acc;
      }, 
      {}
    );

    // 3. Update localStorage if changes were made
    if (Object.keys(cleanedTableTotals).length !== Object.keys(storedTableTotals).length) {
      localStorage.setItem("tableTotals", JSON.stringify(cleanedTableTotals));
      console.log("🧹 Cleaned invalid table entries");
    }
  }, [tableTotals]); // Empty dependency array = runs only on mount

  useEffect(() => {
    showSuggestionsRef.current = showSuggestions;
  }, [showSuggestions]);
  

  useEffect(() => {
    const handleKeyDown = (e) => {

      // Skip arrow control if dropdown is open
      if (showSuggestionsRef.current) return;
  
      const focusable = Array.from(
        document.querySelectorAll(
          'input, select, textarea, button, a[href], [tabindex]:not([tabindex="-1"])'
        )
      ).filter(el => !el.disabled && el.offsetParent !== null);
  
      const currentIndex = focusable.indexOf(document.activeElement);
  
      const moveFocus = (steps) => {
        let newIndex = currentIndex + steps;
        if (newIndex < 0) newIndex = 0;
        if (newIndex >= focusable.length) newIndex = focusable.length - 1;
        focusable[newIndex]?.focus();
      };
  
      switch (e.key) {
        case "ArrowLeft":
          e.preventDefault();
          moveFocus(-1);
          break;
        case "ArrowRight":
          e.preventDefault();
          moveFocus(1);
          break;
        case "ArrowDown":
          e.preventDefault();
          moveFocus(5);
          break;
        case "ArrowUp":
          e.preventDefault();
          moveFocus(-5);
          break;
        case "F3":
          e.preventDefault();
          console.log("F3 pressed")
          document.getElementById("transfer-table-btn").click();
          break;
        
          case "Escape":
            try {
              e.preventDefault();
              console.log("Escape pressed")
              document.getElementById("cancel-tbl-transfer-btn").click();
            } catch (error) {
              e.preventDefault();
              console.log("Error handling Escape key:", error);
            }

      }
    };
  
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);
  
  


  const getSectionByTableNumber = (tableNumber) => {
      const tablesData = JSON.parse(localStorage.getItem("tables"));
      if (!tablesData) return null;
      for (const table of tablesData) {
        const statusKeys = Object.keys(table.table_status);
        if (statusKeys.includes(tableNumber)) return table.section;
      }
      return "null";
  };


  const getdiscountByTableNumber = () => {
    try {
      const section = getSectionByTableNumber(tableNo);
      //setsection(section);
  
      const key = `${section}-${tableNo}`;
      const savedTotals = localStorage.getItem("tableTotals");
  
      if (!savedTotals) return 0;
  
      const totalsObj = JSON.parse(savedTotals);
      const discount = totalsObj?.[key]?.discount;
  
      const parsed = parseFloat(discount);
      console.log("parsed discount ",parsed)
      return isNaN(parsed) ? 0 : parsed;
    } catch (error) {
      console.error("Error loading discount:", error);
      return 0;
    }
  };
    

  const getdiscountByrsTableNumber = (tableNo) => {
    try {

      // const parsed = parseFloat(discount);
      const discount = getdiscountByTableNumber();
      const parsed = (calculateSubtotal() * (discount / 100)).toFixed(0);
      //console.log("parsed discount ",parsed)
      return isNaN(parsed) ? 0 : parsed;
    } catch (error) {
      console.error("Error loading discount:", error);
      return 0;
    }
  };
 

  const updateConnectionStatus = (status) => {
    window.dispatchEvent(new CustomEvent('ws-status-change', {
      detail: { status }
    }));
  };
 

  const handleItemSelect = (item) => {
    // Add to cart or process item
    console.log("Selected item:", item);

    const selected = item;
    const alreadyInCart = cart.some((item) => item.id === selected.id);
    if (alreadyInCart) {
    // Focus on the existing item's quantity field
    setTimeout(() => qtyRefs.current[selected.id]?.focus(), 100);
    return;
    }
    const newItem = { ...selected, qty: "1" };
    setCart((prev) => [...prev, newItem]);
    setTimeout(() => qtyRefs.current[newItem.id]?.focus(), 100);
  }
      

  // Calculate totals
  const calculateSubtotal = () => {
    return bill.reduce((total, item) => total + parseFloat(item.price), 0);
  };


  const calculateTax = () => {
    return calculateSubtotal() * (taxRate / 100);
  };

  const calculateTotal = () => {
    const discount = getdiscountByTableNumber();
    console.log("calculateSubtotal() ",calculateSubtotal() )
    console.log("calculateTax() ",calculateTax() )
    console.log("discount",discount)
    console.log("rs discount", (calculateSubtotal() * (discount / 100)))
    // console.log("total",((calculateSubtotal() + calculateTax()) - (calculateSubtotal() * (discount / 100))));
  
    return ((calculateSubtotal() + calculateTax()) - (calculateSubtotal() * (discount / 100)).toFixed(0));
  };


  const filterMenu = (idQuery, nameQuery) => {
    let filtered = menuData;
    if (idQuery !== "") {
      filtered = filtered.filter((item) =>
        item.id.toString().toLowerCase() === idQuery.toLowerCase()
      );
    }
    if (nameQuery !== "") {
      filtered = filtered.filter((item) =>
        item.submenu.toLowerCase().includes(nameQuery)
      );
    }
    setFilteredMenu(filtered);
    return filtered;
  };


  const handleSearchKeyDown = (e) => {
    if (!tableNo) return;
    if (e.key === "Enter" && search.trim() !== "") {
      const filtered = filterMenu(search.trim(), "");
      console.log("enter press",search.trim())
      if (search.trim() === "+") {
        // Focus the qty input of the first item in the cart, if any
        if (cart.length > 0) {
          const firstId = cart[0].id;
          console.log(qtyRefs.current[firstId]?.focus());
          qtyRefs.current[firstId]?.focus();
        }
      }
      setSearch("");
       
      if (filtered.length === 0) return;
      const selected = filtered[0];
      const alreadyInCart = cart.some((item) => item.id === selected.id);
      if (alreadyInCart) {
        // Focus on the existing item's quantity field
        setTimeout(() => qtyRefs.current[selected.id]?.focus(), 100);
        return;
      }
      const newItem = { ...selected, qty: "1" };
      setCart((prev) => [...prev, newItem]);
      setTimeout(() => qtyRefs.current[newItem.id]?.focus(), 100);
    }
    if (e.key === "PageDown") handlePrint(tableNo);
    if (e.key === "PageUp") handlePrintAndSettle(tableNo);
    if (e.key === "Delete") {
      handleclear();
      tableNoRef.current?.focus();
    }
    if (e.key === "F8") {
        handleLoadBill()
        handlesenttokot();
      }
  };

  const handleTableNoKeyDown = (e) => {
    if (e.key === "Enter") 
    {
        e.preventDefault(); // Prevent default Enter key behavior
        handleLoadBill();
        searchRef.current?.focus();

    }
    if (e.key === "PageDown")  handlePrint(tableNo);
    if (e.key === "PageUp") handlePrintAndSettle(tableNo);
    if (e.key === "Delete")
        { handleclear();
            tableNoRef.current?.focus();
        }
    if (e.key === "F8") {
        handleLoadBill()
        handlesenttokot();
        
    }
  };

  const handleCellKeyDown = (e) => {
    // if (e.key === "Enter") nameSearchRef.current?.focus();
    if (e.key === "Enter"){
    setTimeout(() => {
      lastActiveRef.current?.current?.focus();
    }, 50);
    }
  };

  const updateItem = (id, field, value) => {
    setCart((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleSubmit = () => {
    const expandedCart = [];
    if (!tableNo || typeof tableNo !== "string" || !cart.length){
      setAlertDialog({
        open: true,
        title: "Error",
        message: "Please add items to the cart OR enter table number.",
        onClose: () => setAlertDialog({ ...alertDialog, open: false }),
      });//alert("Please enter table number and add items to the cart.");
      tableNoRef.current?.focus();
      return;
    }
    cart.forEach((item) => {
      const qty = parseInt(item.qty) || 1;
      const { qty: _, ...rest } = item;
      for (let i = 0; i < qty; i++) {
        expandedCart.push({ ...rest, price: parseFloat(item.full_price) || 0 });
      }
    });
    console.log("Expanded Cart:", expandedCart);
    const section = getSectionByTableNumber(tableNo);
    setsection(section)
    //if (!section) return alert("Section not found for table");
  
    const key = `table-${section}-${tableNo}-bill`;
    localStorage.setItem(key, JSON.stringify(expandedCart));
    console.log("handlesubmit expandedCart",expandedCart)
    setBill(expandedCart)
  
    const total = expandedCart.reduce((total, item) => total + parseFloat(item.price), 0);
    console.log("Total:", total);
  
    // ✅ Format and update `tableTotals`
    const tableKey = `${section}-${tableNo}`;
    const existingTotals = JSON.parse(localStorage.getItem("tableTotals")) || {};
    const updatedtotal=existingTotals[tableKey]

    const dis = updatedtotal?.discountrs ?? 0;

    const finaltotal = total-dis
    console.log("final total",finaltotal)
  
    const updatedEntry = {
      section,
      tableNumber: tableNo,
      total:finaltotal,
      status: "busy",
      lastUpdated: new Date().toISOString().replace("T", " ").split(".")[0], // "YYYY-MM-DD HH:mm:ss"
    };
  
    const updatedTotals = {
      ...existingTotals,
      [tableKey]: {
        ...existingTotals[tableKey],
        ...updatedEntry,
      },
    };

  
    localStorage.setItem("tableTotals", JSON.stringify(updatedTotals));

    setTableTotals(updatedTotals);
  
    // ✅ Reset form
    setTableNo("");
    setSearch("");
    setCart([]);
    setTimeout(() => tableNoRef.current?.focus(), 100);
  };
  

  const handleLoadBill = () => {
    // if (!tableNo) return alert("Enter table number first.");    
    const section = getSectionByTableNumber(tableNo);
    setsection(section);
    const key = `table-${section}-${tableNo}-bill`;
    const saved = JSON.parse(localStorage.getItem(key));
    setBill(saved ? saved : []);

    if (saved) {
        const grouped = {};
        saved.forEach((item) => {
            if (grouped[item.id]) grouped[item.id].qty += 1;
            else grouped[item.id] = { ...item, qty: 1 };
        });
        const cartItems = Object.values(grouped).map((item) => ({
            ...item,
            qty: item.qty.toString(),
        }));
        setCart(cartItems);
        // setBill(cartItems);
    } else {
        setCart([]);
    }
    
    // Use setTimeout to ensure focus happens after state updates
    setTimeout(() => {
        searchRef.current?.focus();
    }, 0);
  };


  const handleRemoveItem = (id, fromEnter = false) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
    
    if (fromEnter) {
      setTimeout(() => searchRef.current?.focus(), 0);
    }
  };
  

  const handlePrint = (tableNo) => {
    
    setTimeout(() => {
      try {
        document.getElementById("print-btn").click();
      } catch(e) {
        console.error("Print button error:", e);
      }
    }, 100);

    const tableKey = `${section}-${tableNo}`;
    const existingTotals = JSON.parse(localStorage.getItem("tableTotals")) || {};
    // // ✅ Update table status to 'pending'
    const updatedTable = {
      ...existingTotals[tableKey],
      status: "pending",
      lastUpdated: new Date().toISOString().replace("T", " ").split(".")[0],
    };
  
    const updatedTotals = {
      ...existingTotals,
      [tableKey]: updatedTable,
    };
  
    localStorage.setItem("tableTotals", JSON.stringify(updatedTotals));
    setTableTotals(updatedTotals);

    // setTableNo("");
    setSearch("");
    setCart([]);
    setTimeout(() => {
      tableNoRef.current?.focus();
      setTableNo("");
    }, 300);
  };

  // This will reload the page after 300,000 milliseconds (5 minutes)
  // setTimeout(() => {
  //   window.location.reload();
  // }, 300000); // 300,000 ms = 5 minutes


  const handlesenttokot = () => {
    try{
        document.getElementById("kot-btn").click();
    }catch(e)
    {
        console.log("kot button not visible yet")
    }
  }
  
  const handleclear = () => {
    const section = getSectionByTableNumber(tableNo);
    setsection(section)

    const key = `table-${section}-${tableNo}-bill`;

    const hotel_name=localStorage.getItem("hotel_name");
    const role = localStorage.getItem("role");

    const { billNumber: id1, dateStr: DateTime } = getBusinessDateTime();
    const ws1 = new WebSocket(`wss://server1.nextorbitals.in/settlement?hotel_name=${hotel_name}&role=${role}`);
    ws1.onopen = () => {
      ws1.send(JSON.stringify({
        id: id1,
        hotel_name:hotel_name,
        section: section,
        tableNumber:tableNo,
        action: "complete",
        message: "Settle the table",
        business_date: getBusinessDateTime().dateStr
      }));
      ws1.close();
    };
  
  // ❌ Remove bill
    localStorage.removeItem(key);
  
    // ❌ Remove from tableTotals
    const tableKey = `${section}-${tableNo}`;
    const tableTotals = JSON.parse(localStorage.getItem("tableTotals")) || {};

    if (tableKey in tableTotals) {
        delete tableTotals[tableKey];
        localStorage.setItem("tableTotals", JSON.stringify(tableTotals));
      }
    
      // ✅ Optional: if you're using a state for UI display
      setTableTotals(tableTotals);

      handleLoadBill()
  

  }

  function getBusinessDateTime() {
    const businessDate = JSON.parse(localStorage.getItem('business_date'));
    const storedDate = businessDate.business_date;
    const section = getSectionByTableNumber(tableNo);
    setsection(section)
    const key = `${section}-${tableNo}-dateid`;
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
  
  const Shortcut = ({ keyLabel, desc, onClick }) => (
    <div 
      onClick={onClick}
      style={{ 
        display: "flex", 
        gap: "6px", 
        alignItems: "center",
        cursor: "pointer",  // Add pointer cursor to indicate it's clickable
        // Optional: Add hover effect
        ':hover': {
          opacity: 0.8
        }
      }}
    >
      <span
        style={{
          backgroundColor: "#eee",
          padding: "2px 6px",
          borderRadius: "4px",
          fontFamily: "monospace",
          fontSize: "13px",
          color: "blue",
          border: "1px solid #ccc",
        }}
      >
        {keyLabel}
      </span>
      <span>{desc}</span>
    </div>
  );


  const getGroupedItems = (tableNo) => {
    const grouped = {};
    //console.log("bill2",bills);
    const section = getSectionByTableNumber(tableNo);
    setsection(section)
    const key = `table-${section}-${tableNo}-bill`;
    console.log("key ",key)
    const bill =JSON.parse(localStorage.getItem(key))
    console.log(bill)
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

  
  const handlePrintAndSettle = (tableNo) => {
      setConfirmDialogpymentmode({
        open: true,
        title: "Confirm Payment",
        message: `Are you sure you want to process the payment?`,
        onConfirm: async (method) => {
          setConfirmDialogpymentmode({ open: false }); // Close immediately
          setIsProcessing(true);
    
          try {
            const hotel_name = localStorage.getItem("hotel_name");
            const role = localStorage.getItem("role");
            const { billNumber: id1, dateStr: DateTime } = getBusinessDateTime();
    
            const section = getSectionByTableNumber(tableNo);
            setsection(section)
            const key = `table-${section}-${tableNo}-bill`;
            const billData = JSON.parse(localStorage.getItem(key));
            if (!billData) {
              // alert("No bill found!");
              return;
            }
    
            const wsdata = JSON.stringify({
              id: id1,
              hotel_name,
              section,
              tableNumber: tableNo,
              action: "complete",
              message: "Settle the table",
              business_date: DateTime
            });
    
            const groupedItems = getGroupedItems(tableNo);
            const date_his = convertToTimestamp();
    
            const Billinghistory = {
              id: id1,
              date1: date_his,
              hotel_name,
              section,
              table: tableNo,
              order_items: groupedItems,
              total: calculateTotal(), // Ensure it's stored as a number
              payment_mode: method,
              discount: getdiscountByTableNumber() || 0,
              discountrs: getdiscountByrsTableNumber(tableNo) || 0
            };
            

            console.log("Billinghistory", Billinghistory);
            await saveSettlementData(Billinghistory, wsdata, hotel_name, role)
              .then(result => {
                console.log(`Settlement data saved to ${result.source}`);
                localStorage.removeItem(key);
    
                const tableKey = `${section}-${tableNo}`;
                const tableTotals = JSON.parse(localStorage.getItem("tableTotals") || {});
                if (tableKey in tableTotals) {
                  delete tableTotals[tableKey];
                  localStorage.setItem("tableTotals", JSON.stringify(tableTotals));
                }

                localStorage.removeItem(`${section}-${tableNo}-dateid`); 
    
                setTableTotals(tableTotals);
                setCart([]);

                cleanOldRecords('SettlementDB', 'settlementHistory');
              })
              .catch(error => {
                console.error('Settlement save failed:', error);
              });
          } catch (error) {
            console.error("Payment error:", error);
            setAlertDialog({
              open: true,
              title: "Error",
              message: "Error settling the table."
            });
          } finally {
            setIsProcessing(false);
          }
        },
        onCancel: () => setConfirmDialogpymentmode({ open: false })
      });
    tableNoRef.current?.focus();
  };
  
  const scrollToItem = (index) => {
    if (suggestionsRef.current && index >= 0) {
      const items = suggestionsRef.current.children;
      if (items && items[index]) {
        items[index].scrollIntoView({
          behavior: 'smooth',
          block: 'nearest'
        });
      }
    }
  };


  return (
    <div style={{ display: "flex", gap: "10px", marginTop: "50px", height: "calc(100vh - 50px)", overflow: "hidden", width: "100%" }}>
      <Header />
      <div style={{ width: "300px" }}>
        <h3 style={{ marginBottom: "15px", color: "#333" }}>🔥 Active Tables</h3>
    
        <div
          style={{
            maxHeight: "400px",
            overflowY: "auto",
            border: "1px solid #ddd",
            borderRadius: "8px",
            marginLeft:"15px",
          }}
        >
          <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {activeTables.map((t) => (
              <li
                key={t.tableNumber}
                onClick={() => navigate(`/table_kot/${t.section}/${t.tableNumber}`)}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "10px 12px",
                  borderBottom: "1px solid #eee",
                  cursor: "pointer",
                  
                  transition: "background 0.2s",
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.backgroundColor = "yellow") // darker yellow on hover
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.backgroundColor = "white")
                }
              >
                <div style={{ fontWeight: 500, color: "red" }}>
                  {t.section} - {t.tableNumber}
                </div>
                <div style={{ color: "#555" }}>₹{t.total.toFixed(0)}</div>
              </li>
            ))}
          </ul>
        </div>
      </div>  
      <div style={{ flexGrow: 1, marginTop:"50px", padding: "20px", fontFamily: "Arial", maxWidth: "700px",margin:"0px" }}>
        <input
          type="text"
          ref={tableNoRef}
          placeholder="Enter Table No"
          value={tableNo}
          onChange={(e) => setTableNo(e.target.value.replace(/[^a-zA-Z0-9]/g, ""))}
          onKeyDown={handleTableNoKeyDown}
          onFocus={(e) => e.target.select()}
          style={{ width: "97%", padding: "10px", fontSize: "16px", marginBottom: "10px" }}
        />

        <input
          type="text"
          ref={searchRef}
          placeholder="Search item"
          value={search}
          onChange={(e) => setSearch(e.target.value.replace(/\s/g, ""))}
          onKeyDown={handleSearchKeyDown}
          onFocus={(e) => {
            e.target.select();
            lastActiveRef.current = searchRef;
          }}
          
          style={{ width: "97%", padding: "10px", fontSize: "16px", marginBottom: "10px" }}
        />

      <div style={{ position: "relative", maxWidth: "97%" }}>
        <input
          type="text"
          placeholder="Search by Name"
          ref={nameSearchRef}
          value={nameSearch}
          onChange={(e) => {
              const value = e.target.value;
              setNameSearch(value);
              const result = filterMenu(search, value); // returns filtered
              if (document.activeElement === e.target && result.length > 0) {
                setShowSuggestions(true);
              }
            }}
          onFocus={() => {
            if (filteredMenu.length > 0) setShowSuggestions(true);
              lastActiveRef.current = nameSearchRef;
          }}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
          onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                const newIndex = activeIndex < filteredMenu.length - 1 ? activeIndex + 1 : 0;
                setActiveIndex(newIndex);
                scrollToItem(newIndex); // Add this
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                const newIndex = activeIndex > 0 ? activeIndex - 1 : filteredMenu.length - 1;
                setActiveIndex(newIndex);
                scrollToItem(newIndex); // Add this
              } else if (e.key === "Enter") {
              e.preventDefault();
              if (activeIndex >= 0 && activeIndex < filteredMenu.length) {
                const selectedItem = filteredMenu[activeIndex];
                handleItemSelect(selectedItem); // 👈 your addToCart logic
                setNameSearch("");
                setFilteredMenu([]);
                setShowSuggestions(false);
              }
            }
            else if (e.key === "Escape") {
              try {
                e.preventDefault();
                setShowSuggestions(false);
                setActiveIndex(-1); // optional: reset index
              } catch (error) {
                console.error("Error handling Escape key:", error);
              }
            }
          }}
          style={{
            width: "100%",
            padding: "10px",
            fontSize: "16px",
            marginBottom: "10px"
          }}
        />

        {showSuggestions && (
          <div
            ref={suggestionsRef}
            style={{
              position: "absolute",
              top: "100%",
              left: 0,
              width: "100%",
              backgroundColor: "#fff",
              border: "1px solid #ccc",
              borderRadius: "4px",
              boxShadow: "0 4px 6px rgba(0,0,0,0.1)",
              maxHeight: "200px",
              overflowY: "auto",
              zIndex: 1000
            }}
          >
            {filteredMenu.map((item, index) => (
              <div
                key={item.id}
                onMouseDown={() => {
                  handleItemSelect(item);
                  setNameSearch("");
                  setFilteredMenu([]);
                  setShowSuggestions(false);
                }}
                style={{
                  padding: "10px",
                  cursor: "pointer",
                  borderBottom: "1px solid #eee",
                  backgroundColor:
                    index === activeIndex ? "#e0f7fa" : "transparent"
                }}
              >
                <strong>{item.submenu}</strong> — ₹{item.full_price}
              </div>
            ))}
          </div>
        )}
      </div>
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

      <ThermalPrinter
        billItems={bill}
        section={section}
        tableNumber={tableNo}
        calculateSubtotal={calculateSubtotal}
        calculateTax={calculateTax}
        calculateTotal={calculateTotal}
        note={1213}
        discount={getdiscountByTableNumber()}
        mode="silent"
      />
      <div
        style={{
          maxHeight: "425px",          // Limit vertical height
          overflowY: "auto",           // Enable vertical scrolling
          overflowX: "hidden",         // Disable horizontal scrolling
          marginBottom: "2px",
          border: "1px solid #ccc",
        }}
      >
      <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
        <thead>
          <tr>
            <th style={thStyle}>CODE</th>
            <th style={{ ...thStyle, width: "40%" }}>ITEM</th>
            <th style={thStyle}>QTY</th>
            <th style={thStyle}>PRICE</th>
            <th style={thStyle}>TOTAL</th>
            <th style={thStyle}>Remove</th>
          </tr>
        </thead>
        <tbody>
          {cart.map((item) => {
            const qty = parseFloat(item.qty) || 0;
            const price = parseFloat(item.full_price) || 0;
            const subtotal = qty * price;

            return (
              <tr key={item.id}>
                <td style={tdStyle}>
                  <div style={inputStyle}>
                    {item.id}
                  </div>
                </td>
                <td style={{ ...tdStyle, width: "40%" }}>
                  <input
                    type="text"
                    value={item.submenu}
                    onChange={(e) => updateItem(item.id, "submenu", e.target.value)}
                    onKeyDown={handleCellKeyDown}
                    onFocus={(e) => e.target.select()}
                    style={inputStyle1}
                  />
                </td>
                <td style={tdStyle}>
                  <input
                    type="text"
                    ref={(el) => (qtyRefs.current[item.id] = el)}
                    value={item.qty}
                    onChange={(e) => {
                      const newValue = e.target.value;
                      if (parseFloat(newValue) < 0) return;
                      updateItem(item.id, "qty", newValue);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        if (parseFloat(item.qty) === 0) {
                          handleRemoveItem(item.id, true); // Remove if quantity is 0
                          setTimeout(() => searchRef.current?.focus(), 0); // Focus search field
                        } else {
                          // Move to next field if quantity is not 0
                          handleCellKeyDown(e);
                        }
                      } else {
                        handleCellKeyDown(e); // Handle other keys normally
                      }
                    }}
                    onFocus={(e) => e.target.select()}
                    style={inputStyle}
                    // min="0"
                  />
                </td>
                <td style={tdStyle}>
                  <input
                    type="text"
                    value={item.full_price}
                    onChange={(e) => updateItem(item.id, "full_price", e.target.value)}
                    onKeyDown={handleCellKeyDown}
                    onFocus={(e) => e.target.select()}
                    style={inputStyle}
                  />
                </td>
                <td style={tdStyle}>
                  <div style={inputStyle}>
                    {subtotal.toFixed(0)}
                  </div>
                </td>

                <td style={{ ...tdStyle, textAlign: "center" }}>
                  <button
                    onClick={() => handleRemoveItem(item.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        handleRemoveItem(item.id, true);
                      }
                    }}
                    style={{
                      padding: "4px 10px",
                      backgroundColor: "rgb(161 161 161)",
                      color: "white",
                      border: "none",
                      borderRadius: "4px",
                      cursor: "pointer"
                    }}
                  >
                    ❌
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>

        {/* Grand Total Row */}
        <tfoot>
        <tr style={{ backgroundColor: "#dff0d8" }}> {/* Light green background */}
          <td colSpan={3} style={{ ...tdStyle, fontWeight: "bold", color: "#2e7d32" }}>
            Grand Total
          </td>
          <td colSpan={2} style={{ ...tdStyle, fontWeight: "bold", color: "#2e7d32" }}>
            ₹{cart.reduce((sum, item) => {
              const qty = parseFloat(item.qty) || 0;
              const price = parseFloat(item.full_price) || 0;
              return sum + qty * price;
            }, 0).toFixed(0)}
          </td>
        </tr>
      </tfoot>
      </table>
      </div>
        <button
          id="submit_button"
          onClick={handleSubmit}
          style={{ marginTop: "0px", padding: "10px 20px", fontSize: "16px", backgroundColor: "green", color: "white", border: "none", borderRadius: "5px", cursor: "pointer" }}
        >
          Submit
        </button>
        <button
          id="submit_button1"
          onClick={handleclear}
          style={{ marginLeft: "20px",marginTop: "0px", padding: "10px 20px", fontSize: "16px", backgroundColor: "red", color: "white", border: "none", borderRadius: "5px", cursor: "pointer" }}
        >
          Clear
        </button>
        <button
          id="submit_button"
          onClick={handlesenttokot}
          style={{ marginLeft: "20px",marginTop: "0px", padding: "10px 20px", fontSize: "16px", backgroundColor: "red", color: "white", border: "none", borderRadius: "5px", cursor: "pointer" }}
        >
          Sent To KOT
        </button>
      </div>
      <div style={{ width: "320px", marginLeft: "0px" }}>
        <h3 style={{ marginBottom: "10px", color: "#333" }}>🕒 Pending Tables</h3>
        <div
          style={{
            maxHeight: "400px",
            overflowY: "auto",
            border: "1px solid #ddd",
            borderRadius: "8px",
            marginRight: "15px",
          }}
        >
          <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {pendingTables.map((t) => (
              <li
                key={t.tableNumber}
                onClick={() => navigate(`/table_kot/${t.section}/${t.tableNumber}`)}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "10px 12px",
                  borderBottom: "1px solid #eee",
                  cursor: "pointer",
                  transition: "background 0.2s",
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.backgroundColor = "yellow")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.backgroundColor = "white")
                }
              >
                <div style={{ fontWeight: 500, color: "red" }}>
                  {t.section} - {t.tableNumber}
                </div>
                <div style={{ color: "#555" }}>₹{t.total}</div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div
        style={{
          position: "fixed",
          bottom: 0,
          left: 0,
          width: "100%",
          backgroundColor: "lightblue",
          borderTop: "1px solid #ddd",
          padding: "7px 3px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "14px",
          gap: "10px",
          fontFamily: "Arial, sans-serif",
          fontWeight: "bold",
          color: "#333",
          zIndex: 1000,
          fontFamily: "sans-serif",
        }}
      >
        <Shortcut button keyLabel="Enter" desc="Select / Confirm"  onClick={() => {}} />
        <Shortcut button keyLabel="F1" desc="Place order" onClick={() => {document.getElementById("submit_button").click();}}/>
        <Shortcut button keyLabel="Page Down" desc="Print bill" onClick={() => {handlePrint(tableNo)}}/>
        <Shortcut button keyLabel="Page UP" desc="Settle Bill" onClick={() => {handlePrintAndSettle(tableNo)}}/>
        <Shortcut button keyLabel="F3" desc="Table Transfer" onClick={() => {}}/>
        <Shortcut button keyLabel="Delete" desc="Clear Table" onClick={() => {}}/>
        <Shortcut button keyLabel="Esc" desc="Close popup" onClick={() => {}}/>
        <Shortcut button keyLabel="F8" desc="Send To KOT" onClick={() => {}}/>
      </div>
    </div>
  );
}; // END CODE

const thStyle = {
  border: "1px solid #ccc",
  padding: "8px",
  backgroundColor: "#f0f0f0",
  textAlign: "left",
};

const tdStyle = {
  border: "1px solid #ccc",
  padding: "0",
};

const inputStyle = {
  width: "75%",
  padding: "8px",
  border: "none",
  outline: "none",
  fontSize: "16px",
  textAlign: "center",
};

const inputStyle1 = {
  width: "98%",
  padding: "8px 2px",
  border: "none",
  outline: "none",
  fontSize: "16px",
};


// Confirm Dialog Component
function ConfirmDialog({ open, title, message, onConfirm, onCancel }) {
  const confirmButtonRef = useRef();

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        try {
          onCancel();
        } catch (error) {
          console.error("Error handling Escape key:", error);
        }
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
      try {
        if (e.key === 'Escape') {
          try {
            onCancel();
          } catch (error) {
            console.error("Error handling Escape key:", error);
          }
        }
      } catch (error) {
        console.error("Error handling key down:", error);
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

// Alert Dialog Component
function AlertDialog({ open, title, message, onClose }) {
  const okButtonRef = useRef();

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e) => {

      if (e.key === 'Escape') {
        try {
          onClose();
        } catch (error) {
          console.error("Error handling Escape key:", error);
        }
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


export default CartEditor;
