import { React, useState, useEffect,useRef } from 'react';
import { useNavigate } from "react-router-dom";
import './header.css';
// import { settlementdisconnectWebSocket } from '../../utility/settlementListenerService'; // Import the disconnect func
// import { orderdisconnectWebSocket } from '../../utility/orderListenerService'; // Import the disconnect func
import { fetchTablesFromStorage } from '../../utility/tableUtils.js'; 


const Header = () => {
  const role = useState(localStorage.getItem("role") || "")[0];
  const hotelName = useState(localStorage.getItem("hotel_name") || "Captain APP")[0];
  const [showDropdown, setShowDropdown] = useState(false);
  const [showTableModal, setShowTableModal] = useState(false);
  const [tableForm, setTableForm] = useState({
    section: '',
    newSection: '',
    showNewSectionInput: false,
    from: '',
    to: '',
    table_status: 'available'
  });
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const navigate = useNavigate();
  const existingTables = JSON.parse(localStorage.getItem('tables')) || [];
  const existingSections = [...new Set(existingTables.map(table => table.section))];
  const [showPopup, setShowPopup] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');
  //business_date
  const [storedDate, setStoredDate] = useState(() => {
    const businessDate = JSON.parse(localStorage.getItem('business_date'));
    return businessDate ? businessDate.business_date || '' : '';
  });
  const [isAutodate, setIsAutodate] = useState(() => {
    const businessDate = (JSON.parse(localStorage.getItem('business_date')));
    return businessDate ? businessDate.autoselect || false : false;
  });
  const [datenote, setDatenote] = useState('');
  // Dialog Component
  const [alertDialog, setAlertDialog] = useState({ open: false, title: '', message: '' });
  const [confirmDialog, setConfirmDialog] = useState({ open: false, title: '', message: '', onConfirm: null, onCancel: null });
  const pressCountRef = useRef(0); // Track 'd' key presses
  const formRef = useRef(null);// Track 'd' key presses
  const [transferTab, setTransferTab] = useState(false);  // Table transfer
  const [transferForm, setTransferForm] = useState({
    fromSection: null,
    fromTable: null,
    toSection: null,
    toTable: null
  });// Table transfer
  const fromTableRef = useRef(null);
  const [sections, setSections] = useState([]);
  const [error, setError] = useState("");


  // Handle key presses
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.altKey && (event.key === 'l' || event.key === 'L')) {
        handleLogout();
      }
      else if (event.altKey && (event.key === 'd' || event.key === 'D')) {
        setShowPopup(true);
      }
      else if ((event.key === 'd' || event.key === 'D') && showPopup) {
        event.preventDefault();
        
        pressCountRef.current += 1;
  
        if (pressCountRef.current === 1) {
          // First press: Set date only
          const formattedDate = gettodayDate(); // "2025-06-12"
          setSelectedDate(formattedDate);
          // console.log("First press: Selected date set to today:",formattedDate);
        }
        else if (pressCountRef.current === 2) {
          // Second press: Submit
          if (selectedDate && !isAutodate) {
            const formattedDate = formatToDDMMYYYY(selectedDate);
            const date = { 'business_date': formattedDate, 'autoselect': false };
            localStorage.setItem('business_date', JSON.stringify(date));
            setStoredDate(formattedDate);
            setShowPopup(false);
          }
          pressCountRef.current = 0;
        }
      }
      
    };
  
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showPopup, selectedDate, setStoredDate]); // Now includes selectedDate



  // Reset counter when popup closes
  useEffect(() => {
    if (!showPopup) pressCountRef.current = 0;
  }, [showPopup]);


  //set business date
  useEffect(() => {
    try{
      const auto_date = JSON.parse(localStorage.getItem('business_date')) || {};
      const formattedDate1 = gettodayDate(); // "2025-06-12"
      setSelectedDate(formattedDate1);
      if (auto_date !== null && auto_date.autoselect) {
        const formattedDate = formatToDDMMYYYY(formattedDate1);
        const date = { 'business_date': formattedDate, 'autoselect': auto_date.autoselect };
        localStorage.setItem('business_date', JSON.stringify(date));
      };

      if (!auto_date.business_date) {
        setAlertDialog({ open: true, title: "Set Business Date", message: "Business Date Not Set."});
      };
    } catch (error) {
      console.error("Error setting business date:", error);
    };

  },[]);



  useEffect(() => {
    // Function to handle status changes
    const handleStatusChange = (e) => {
      if (e.detail?.status) {
        setConnectionStatus(e.detail.status);
      }
    };
  
    // Check initial status immediately on load
    const checkInitialStatus = () => {
      // Dispatch a custom event to get current status
      const statusEvent = new CustomEvent('get-ws-status');
      window.dispatchEvent(statusEvent);
    };
  
    // Set up listeners
    window.addEventListener('ws-status-change', handleStatusChange);
    window.addEventListener('get-ws-status', handleStatusChange);
    
    // Check initial status
    checkInitialStatus();
  
    // Cleanup
    return () => {
      window.removeEventListener('ws-status-change', handleStatusChange);
      window.removeEventListener('get-ws-status', handleStatusChange);
    };
  }, []);


  
  // Table transfer
  useEffect(() => {
    if (transferTab && fromTableRef.current) {
      fromTableRef.current.focus();
    }
  }, [transferTab]);

  // Table transfer
  useEffect(() => {
    const fetchTables = async () => {
      try {
        const updatedTables = fetchTablesFromStorage();
        setSections(updatedTables);
      } catch (err) {
        setError(err.message);
      }
    };
  
    fetchTables();
  }, [transferTab]);

  // Table transfer
  useEffect(() => {
    const handleOrderUpdate = (e) => {
      const updatedTables = fetchTablesFromStorage();
      setSections(updatedTables);
    };
  
    window.addEventListener('order-updated', handleOrderUpdate);
  
    return () => {
      window.removeEventListener('order-updated', handleOrderUpdate);
    };
  }, [transferTab]);



  useEffect(() => {
    const handleOrderUpdate = (e) => {
      const updatedTables = fetchTablesFromStorage();
      setSections(updatedTables);
    };
  
    window.addEventListener('settlement-updated', handleOrderUpdate);
  
    return () => {
      window.removeEventListener('settlement-updated', handleOrderUpdate);
    };
  }, []);

  // Handle transfer form input changes
  const handleTransferInputChange = (e) => {
    const { name, value } = e.target;
    setTransferForm(prev => ({
      ...prev,
      [name]: value
    }));
  };

  // Handle table transfer
  const handleTransferTable = async (e) => {
    e.preventDefault();

     // Helper function to find section by table number if section not provided
    const findSectionByTable = (tableNum) => {
      if (!tableNum) return null;
      
      // Your tables data array
      const tablesData = JSON.parse(localStorage.getItem('tables')) || [];

      // Search through each table entry
      for (const table of tablesData) {
        // Convert table_from and table_to to numbers for comparison
        const from = parseInt(table.table_from);
        const to = parseInt(table.table_to);
        const target = parseInt(tableNum);
        
        // Check if the target table number falls within this table's range
        if (target >= from && target <= to) {
          return table.section;
        }
      }
      
      return null; // Return null if not found
    };

    // Determine from section (use provided or find by table)
    const fromSection = transferForm.fromSection || findSectionByTable(transferForm.fromTable);
    // Determine to section (use provided or find by table)
    const toSection = transferForm.toSection || findSectionByTable(transferForm.toTable);

    console.log("fromSection", fromSection);
    console.log("toSection", toSection);
 
      
    // Construct localStorage keys
    const fromKey = `table-${fromSection}-${transferForm.fromTable}-bill`;
    const toKey = `table-${toSection}-${transferForm.toTable}-bill`;

    console.log("fromKey", fromKey);
    console.log("toKey", toKey);
    // Get existing data
    const fromData = JSON.parse(localStorage.getItem(fromKey)) || [];
    const toData = JSON.parse(localStorage.getItem(toKey)) || [];

    console.log("fromData", fromData, fromData.length);
    console.log("toData", toData, toData.length);

    if (fromData.length === 0) {
      setAlertDialog({ open: true, title: "Transfer Error", message: "Source table has no data to transfer!" });
      return;
    }

    try {
      // Merge data (combine arrays and sum quantities)
      const mergedData = [...toData,...fromData];

      console.log("mergedData",mergedData)
      // Update localStorage
      localStorage.setItem(toKey, JSON.stringify(mergedData));
      localStorage.removeItem(fromKey);


      // Update table totals
      updateTableTotals(fromSection, transferForm.fromTable, true);
      updateTableTotals(toSection, transferForm.toTable, false, mergedData);

      // sendtransfertable(transferForm.fromSection, transferForm.fromTable, transferForm.toSection, transferForm.toTable, mergedData)

      // Close modal and reset form
      setTransferForm({
        fromSection: null,
        fromTable: null,
        toSection: null,
        toTable: null
      });
      setTransferTab(false);

      setAlertDialog({ open: true, title: "Success", message: "Table transferred successfully!" });
      // Trigger UI refresh if needed
       window.location.reload();
    } catch (error) {
      setAlertDialog({ open: true, title: "Transfer Error", message: `Failed to transfer table: ${error.message}` });
    }
  };

  // Table transfer
  const updateTableTotals = (section, table, isClear, items = []) => {
    const tableTotals = JSON.parse(localStorage.getItem('tableTotals')) || {};
    const key = `${section}-${table}`;

    if (isClear) {
      console.log("Clearing table totals for", key, tableTotals[key]);
      delete tableTotals[key];
    } else {
      const subtotal = items.reduce((sum, item) => sum + (item.price * (item.quantity || 1)), 0);
      tableTotals[key] = {
        section,
        tableNumber: table,
        status: 'busy',
        total: subtotal,
        lastUpdated: new Date().toISOString()
      };
    }
    console.log("tableTotals", tableTotals);
    localStorage.setItem('tableTotals', JSON.stringify(tableTotals));
  };


  // // Transfer Table  pending 
  // const sendtransfertable= (fromsection, fromtableNumber, tosection, totableNumber, current_bill) => {

  //   const payload = {
  //     hotel_name: hotel_name,
  //     tabletransfer: true,
  //     section: tosection,
  //     table: totableNumber,
  //     order_items: current_bill,
  //     note:`transfer-from-${fromsection}-${fromtableNumber}-to-${tosection}-${totableNumber}` ?? ""
      
  //   };

  //   // console.log('payload transfer table',payload)
  //   // Establish WebSocket connection
  //   const ws = new WebSocket(`wss://server1.nextorbitals.in/send?hotel_name=${hotel_name}&role=${role}`);
  //   ws.onopen = () => {
  //     // console.log("WebSocket connected!");
  //     ws.send(JSON.stringify(payload)); 
  //     ws.close();       

  //   };

  //   const { billNumber: id1, dateStr: DateTime } = getBusinessDateTime();

  //   const ws1 = new WebSocket(`wss://server1.nextorbitals.in/settlement?hotel_name=${hotel_name}&role=${role}`);
  //   ws1.onopen = () => {
  //     ws1.send(JSON.stringify({
  //       id: id1,
  //       hotel_name:hotel_name,
  //       section: fromsection,
  //       tableNumber:fromtableNumber,
  //       action: "complete",
  //       message: "Settle the table",
  //       business_date: getBusinessDateTime().dateStr
  //     }));
  //     ws1.close();
  //   };
  // };

  // function getBusinessDateTime(section,tableNumber) {
  //   const businessDate = JSON.parse(localStorage.getItem('business_date'));
  //   const storedDate = businessDate.business_date;
  //   const key = `${section}-${tableNumber}-dateid`;
  //   const storedData1 = JSON.parse(localStorage.getItem(key));
  //   const billNumber1 = parseInt(storedData1?.id) || "N/A";

  //   if (billNumber1 === "N/A") {
  //     if (!storedDate){ 
  //       console.log("business date not set, Please Set business date.")
  //       return new Date().toISOString(); 
  //     };
    
  //     const now = new Date();
  //     const timePart = [
  //       String(now.getHours()).padStart(2, '0'),
  //       String(now.getMinutes()).padStart(2, '0'),
  //       String(now.getSeconds()).padStart(2, '0')
  //     ].join(':') + `.${String(now.getMilliseconds()).padStart(3, '0')}`;

  //     const id = parseInt(Date.now().toString().slice(-4), 10);
  //     const DateTime = `${storedDate} ${timePart}`;
  //     localStorage.setItem(key, JSON.stringify({ id, DateTime }));
  //   }

  //   const storedData = JSON.parse(localStorage.getItem(key));
  //   const billNumber = storedData?.id || "N/A";
  //   const dateStr = storedData?.DateTime || "N/A";
  //   return { billNumber, dateStr };  // Return an object
  // }

  

  const handleCancel = () => {
    setTransferTab(false);
    setTransferForm({
      fromSection: null,
      fromTable: null,
      toSection: null,
      toTable: null
    });
  };


  
  const handleLogout = () => {

    //const billingHistory = localStorage.getItem("billingHistory");
    //const hotelData = localStorage.getItem("hoteldata");
    
    //localStorage.clear();
    // localStorage.removeItem("acmenu");
    // localStorage.removeItem("menu");
    // localStorage.removeItem("tables");
    // sessionStorage.clear();

    //localStorage.setItem("billingHistory", billingHistory);
    //localStorage.setItem("hoteldata", hotelData);

      // Dispatch the user logout event
    const logoutEvent = new CustomEvent('user-logged-out', {
      detail: { message: 'User logged out' }
    });
    window.dispatchEvent(logoutEvent);
    // settlementdisconnectWebSocket();
    // orderdisconnectWebSocket();
    navigate("/");
  };


  //set business date
  const handleButtonClick = () => {
    setShowPopup(true);
  };

  //set business date
  const gettodayDate = () => {
    const today = new Date();
    const formatter = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit', // Ensures 2 digits (e.g., "06")
      day: '2-digit',   // Ensures 2 digits (e.g., "12")
    });
    const parts = formatter.formatToParts(today);
    const { day, month, year } = Object.fromEntries(parts.map(p => [p.type, p.value]));
    const formattedDate = `${year}-${month}-${day}`; // "2025-06-12"
    return formattedDate; // "2025-06-12"
  };


  //set business date
  const handleSubmit = (e) => {
    e.preventDefault();
      // Use selected date when auto date selection is not checked
      // const auto_select = (JSON.parse(localStorage.getItem('business_date'))).autoselect; 
      const formattedDate = formatToDDMMYYYY(selectedDate);
      const date = { 'business_date': formattedDate, 'autoselect': isAutodate };
      localStorage.setItem('business_date', JSON.stringify(date));
      setStoredDate(formattedDate);
      setShowPopup(false);
  };

  //set business date
  const handleClose = () => {
    setShowPopup(false);
  };
  //set business date
  function formatToDDMMYYYY(dateString) {
    // Check if the date is in yyyy-mm-dd format (e.g., "2023-12-31")
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      const [year, month, day] = dateString.split('-');
      return `${day}-${month}-${year}`;
    }
    // Assume it's already in dd-mm-yyyy or another format (return as-is or validate further)
    return dateString;
  }


  const handleTableInputChange = (e) => {
    const { name, value } = e.target;
    setTableForm(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleAddTable = async () => {
    const existingTables = JSON.parse(localStorage.getItem('tables')) || [];
    const section = tableForm.section === 'other' 
      ? tableForm.newSection 
      : tableForm.section;
    const fromNumber = parseInt(tableForm.from);
    const toNumber = parseInt(tableForm.to);
    
    if (fromNumber > toNumber) {
      setAlertDialog({ open: true, title: "Header", message: "'From' number should be less than or equal to 'To' number" });
      return;
    }

    try {
      const hotel_name = localStorage.getItem("hotel_name");
      if (!hotel_name) { 
        throw new Error("Hotel name not found");
      }
  
      const payload = {
        hotel_name,
        section: section,
        from: fromNumber,
        to: toNumber,
        table_status: 'free'
      };

      // Find existing section if it exists
      // const existingTableIndex = existingTables.findIndex(
      //   table => table.section === section);

      // Preserve existing table statuses if they exist
      // if (existingTableIndex !== -1) {
      //   payload.table_status = {...existingTables[existingTableIndex].table_status};
      // }

      // Add new tables with default status
      // for (let i = fromNumber; i <= toNumber; i++) {
      //   if (!payload.table_status[i]) {
      //     payload.table_status[i] = "free";
      //   }
      // }

      console.log("payload_table",payload)
      const response = await fetch("https://api2.nextorbitals.in/api/add_tables.php", {
        method: "POST", 
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
  
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
      }
  
      const data = await response.json();
      setAlertDialog({ open: true, title: "Header", message: data.message });
      // if (data.message !== "table inserted successfully") {
      //   console.error("Table not added in to database", data);
      // }
      // else{
      //   alert('Table inserted successfully')
      // }
    } catch (itemError) {
      console.error(`Failed to update/create table ${section}:`, itemError);
      setAlertDialog({ open: true, title: "Error", message: `Failed to update table in database: ${itemError.message}` });
    }

    // Update local storage
    const id = `${section}-${fromNumber}-${toNumber}`;
    const newTable = {
      id: id,
      section: section,
      from: fromNumber,
      to: toNumber,
      table_status: {}
    };
  
    // Find existing section if it exists
    const existingTableIndex = existingTables.findIndex(
      table => table.section === section);

    // If section exists, merge with existing data
    if (existingTableIndex !== -1) {
      newTable.table_status = {...existingTables[existingTableIndex].table_status};
      newTable.from = Math.min(existingTables[existingTableIndex].from || Infinity, fromNumber);
      newTable.to = Math.max(existingTables[existingTableIndex].to || -Infinity, toNumber);
    }

    // Add new tables with default status
    for (let i = fromNumber; i <= toNumber; i++) {
      if (!newTable.table_status[i]) {
        newTable.table_status[i] = "free";
      }
    }

    if (existingTableIndex !== -1) {
      existingTables[existingTableIndex] = newTable;
    } else {
      existingTables.push(newTable);
    }
    
    localStorage.setItem('tables', JSON.stringify(existingTables));
    setShowTableModal(false);
    setTableForm({
      section: '',
      newSection: '',
      showNewSectionInput: false,
      from: '',
      to: '',
      table_status: 'available'
    });
  };


  const getConnectionStatusColor = () => {
    switch(connectionStatus) {
      case 'connected': return '#00ff2c';
      case 'connecting': return '#FFC107';
      case 'disconnected': return '#F44336';
      default: return '#9E9E9E';
    }
  };


  return (
    <header className="header">
      <div className="header-title">{hotelName}<span>({role} )</span>
      
        <div className="connection-status" style={{ 
            backgroundColor: getConnectionStatusColor(),
            marginLeft: '10px'
          }}>
            
        </div>
      </div>

      <div className="header-buttons">
        <button className="header-logout-button" onClick={handleButtonClick}>
        <strong>{storedDate || "Business date"}</strong>
        </button>
        {showPopup && (
          <div className="popup-overlay">
            <div className="popup-content">
              <h3>Select Business Date</h3>
              <form ref={formRef} onSubmit={handleSubmit}>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  required
                  disabled={isAutodate}
                />
                <input
                  className="text-input"
                  type="text"
                  value={datenote}
                  onChange={(e) => setDatenote(e.target.value)}
                  placeholder="Note"
                />
                
                <div className="remember-me">
                  <input
                    type="checkbox"
                    id="rememberMe"
                    checked={isAutodate}
                    onChange={(e) => {
                      setIsAutodate(e.target.checked);
                    }}
                  />
                  <label htmlFor="rememberMe">Auto Date Selection (uses current date)</label>
                </div>

                <div className="button-group">
                  <button type="submit">Submit</button>
                  <button type="button" onClick={handleClose}>
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        <button className="header-button" id="transfer-table-btn" onClick={() => setTransferTab(true) } autoFocus>Transfer Table</button>
        <div className="dropdown">
          <button className="menu-button" onClick={() => setShowDropdown(!showDropdown)}>More Options ▼</button>
          {showDropdown && (
            <div className="dropdown-menu"
              tabIndex={-1}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setShowDropdown(false);
                }
              }}
            >
              <button className="header-button" onClick={() => setShowTableModal(true) } autoFocus>Add Table</button>
              <button onClick={() => navigate('/billing-history')}>Billing History</button>
              <button onClick={() => navigate('/edit-menu')}>Edit Menu</button>
              <button onClick={() => navigate('/sales-report')}>Sales Report</button>
              <button onClick={() => navigate('/hotel-details')}> Add Details</button>
              <button onClick={() => navigate('/Staff_Management')}> Staff Management</button>
              <button onClick={() => navigate('/expense-page')}> Add Expense</button>
            </div>
          )}
        </div>
        <button className="header-logout-button" onClick={handleLogout}>Logout</button>
      </div>

      {showTableModal && (
        <div className="modal-overlay1">
          <div className="modal1">
            <h2>Add New Tables</h2>
            <form onSubmit={(e) => {
              e.preventDefault();
              handleAddTable();
            }}>
              <div className="form-group1">
                <label htmlFor="section1">Select Section:</label>
                <select
                  id="section"
                  name="section"
                  value={tableForm.section}
                  onChange={(e) => {
                    const value = e.target.value;
                    setTableForm(prev => ({
                      ...prev,
                      section: value,
                      showNewSectionInput: value === 'other'
                    }));
                  }}
                  required
                >
                  <option value="">-- Select Section --</option>
                  {existingSections.map(section => (
                    <option key={section} value={section}>{section}</option>
                  ))}
                  <option value="other">Other (New Section)</option>
                </select>
              </div>

              {tableForm.showNewSectionInput && (
                <div className="form-group1">
                  <label htmlFor="newSection1">New Section Name:</label>
                  <input
                    id="newSection"
                    type="text"
                    name="newSection"
                    value={tableForm.newSection}
                    onChange={(e) => setTableForm(prev => ({
                      ...prev,
                      newSection: e.target.value
                    }))}
                    placeholder="Enter new section name"
                    required
                  />
                </div>
              )}

              <div className="form-group1">
                <label htmlFor="from1">From Table Number:</label>
                <input
                  id="from"
                  type="number"
                  name="from"
                  value={tableForm.from}
                  onChange={handleTableInputChange}
                  placeholder="e.g., 1"
                  min="1"
                  required
                />
              </div>

              <div className="form-group1">
                <label htmlFor="to1">To Table Number:</label>
                <input
                  id="to"
                  type="number"
                  name="to"
                  value={tableForm.to}
                  onChange={handleTableInputChange}
                  placeholder="e.g., 10"
                  min={tableForm.from || 1}
                  required
                />
              </div>

              <div className="form-group1">
                <label htmlFor="table_status1">Default Status:</label>
                <select
                  id="table_status"
                  name="table_status"
                  value={tableForm.table_status}
                  onChange={handleTableInputChange}
                >
                  <option value="available1">Available</option>
                  <option value="occupied1">Occupied</option>
                  <option value="reserved1">Reserved</option>
                  <option value="out_of_service1">Out of Service</option>
                </select>
              </div>

              <div className="modal-buttons1">
                <button type="button1" onClick={() => setShowTableModal(false)}>
                  Cancel
                </button>
                <button type="submit1">
                  Save Tables
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add this transfer modal */}
      {transferTab && (
        <div className="modal-overlay1">
          <div className="modal1">
            <h2>Transfer Table</h2>
            <form onSubmit={handleTransferTable}
              onKeyDown={(e) => {
                // Submit on Enter key
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleTransferTable(e);
                }
              }}
            >
              {/* Combined From Section */}
              <div className="form-row">
                <div className="form-group-combined">
                  <label>From:</label>
                  <div className="combined-inputs">
                    <select
                      name="fromSection"
                      value={transferForm.fromSection}
                      onChange={handleTransferInputChange}
                      ref={fromTableRef}
                    >
                      <option value="">Section</option>
                      {existingSections.map(section => (
                        <option key={section} value={section}>{section}</option>
                      ))}
                    </select>
                    <input
                      type="string"
                      name="fromTable"
                      value={transferForm.fromTable}
                      onChange={handleTransferInputChange}
                      placeholder="From Table no."
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Combined To Section */}
              <div className="form-row">
                <div className="form-group-combined">
                  <label>To:</label>
                  <div className="combined-inputs">
                    <select
                      name="toSection"
                      value={transferForm.toSection}
                      onChange={handleTransferInputChange}
                    >
                      <option value="">Section</option>
                      {existingSections.map(section => (
                        <option key={section} value={section}>{section}</option>
                      ))}
                    </select>
                    <input
                      type="string"
                      name="toTable"
                      value={transferForm.toTable}
                      onChange={handleTransferInputChange}
                      placeholder="To Table no."
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="modal-buttons1">
                <button type="button" id="cancel-tbl-transfer-btn" onClick={handleCancel}>Cancel</button>
                <button type="submit"> Transfer </button>
              </div>
            </form>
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
    </header>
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


export default Header;