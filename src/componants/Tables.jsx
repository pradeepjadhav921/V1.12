import { useEffect, useState,useRef,useMemo  } from "react";
import { useNavigate } from "react-router-dom";
import Header from "./header/header.jsx";
import { settlementdisconnectWebSocket,startSettlementListener } from '../utility/settlementListenerService'; // Import the disconnect func
import { orderdisconnectWebSocket,startOrderListener} from '../utility/orderListenerService.js'; // Import the disconnect func
import { fetchTablesFromStorage } from '../utility/tableUtils';


import {checkAndRemoveMatchingEntries} from "../utility/payment_status.jsx"

import "./Tables.css";


const Tables = () => {
  const wasOffline = useRef(false);
  const navigate = useNavigate();
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const firstTableRef = useRef(null);
  const tableTotals = JSON.parse(localStorage.getItem('tableTotals') || '{}');
  const hoteldata = JSON.parse(localStorage.getItem('hoteldata') || '{}');
  const role = localStorage.getItem('role') || '{}';
  const [accountExpired, setAccountExpired] = useState(false);
  // Dialog Component
  const [alertDialog, setAlertDialog] = useState({ open: false, title: '', message: '' });
  const [confirmDialog, setConfirmDialog] = useState({ open: false, title: '', message: '', onConfirm: null, onCancel: null });

  const [expiryHeading, setExpiryHeading] = useState("");
  const [expiryDescription, setExpiryDescription] = useState("");

  // Add these state variables at the top of your component
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const searchInputRef = useRef(null);
  const [selectedSections, setSelectedSections] = useState(() => {
    // Load from localStorage or default to all sections
    const saved = localStorage.getItem('selectedSections');
    return saved ? JSON.parse(saved) : sections.map(s => s.section);
  });
  const [filterOpen, setFilterOpen] = useState(false);

    
// useEffect(() => {
//   if (navigator.onLine) {
//     console.log('Initial online — starting listeners');
//     startOrderListener();
//     startSettlementListener();
//   }
// }, []);

  // Add this effect to close when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (filterOpen && !event.target.closest('.compact-section-filter')) {
        setFilterOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [filterOpen]);



useEffect(() => {
    const saved = JSON.parse(localStorage.getItem("savedCredentials1"));

   // console.log("saved ",saved)

    if (saved?.expiry) {
      const now = new Date();
      const createdDate = new Date(saved.expiry); // expiry = created_at
      createdDate.setFullYear(createdDate.getFullYear() + 1); // Add 1 year

      if (now > createdDate) {
       

        //console.log("now ",now)
        setAccountExpired(true);

        setExpiryHeading("🚫 Subscription Expired");
        setExpiryDescription("Your account Expired . Please renew your subscription.");

       
      }else{
      //console.log("false ")
         setAccountExpired(false);
      }
    }else{
      
         setAccountExpired(true);

        setExpiryHeading("🚫 Something went Wrong");
        setExpiryDescription("Account info not Available ");
      }
  }, []);



  useEffect(() => {
    // Focus on component mount
    searchInputRef.current?.focus();
    
    // Add any other conditions where you want to refocus
  }, []); // Empty dependency array = runs only on mount

  //add key events
    useEffect(() => {
      const handleKeyDown = (event) => {
        if (event.key === 'F12' ) {
          event.preventDefault(); // Prevent browser shortcuts
          navigate("/rapid-bill");
        }
      };
  
      // Add event listener when component mounts
      document.addEventListener('keydown', handleKeyDown);
  
      // Clean up event listener when component unmounts
      return () => {
        document.removeEventListener('keydown', handleKeyDown);
      };
    }, []); // Empty dependency array means this runs once on mount
  
    



  useEffect(() => {
    const handleOnline = () => {
      if (wasOffline.current) {
        console.log('✅ User came online');
        updateConnectionStatus('connected');
        startOrderListener();
        startSettlementListener();
        wasOffline.current = false;
      }
    };

    const handleOffline = () => {
      console.log('⚠️ User went offline');
      updateConnectionStatus('disconnected');
      wasOffline.current = true;

      // Trigger any custom logic
      window.dispatchEvent(new CustomEvent('user-logged-out1'));
    };

    // Initial check
    if (!navigator.onLine) {
      handleOffline();
    } else {
      handleOnline();
    }

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [wasOffline]);

 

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


  useEffect(() => {
    const handleFocusTables = () => {
      firstTableRef.current?.focus();
    };
  
    window.addEventListener("focusTablesGrid", handleFocusTables);
  
    return () => {
      window.removeEventListener("focusTablesGrid", handleFocusTables);
    };
  }, []);


  useEffect(() => {
    if (firstTableRef.current) {
      firstTableRef.current.focus(); // Focus the first table on mount
    }
  }, []); // Empty dependency array ensures this runs only once on mount



  useEffect(() => {
    const fetchTables = async () => {
      try {
        const updatedTables = fetchTablesFromStorage();
        setSections(updatedTables);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
  
    fetchTables();
  }, []);


  useEffect(() => {
    const handleOrderUpdate = (e) => {
      const updatedTables = fetchTablesFromStorage();
      setSections(updatedTables);
    };
  
    window.addEventListener('order-updated', handleOrderUpdate);
  
    return () => {
      window.removeEventListener('order-updated', handleOrderUpdate);
    };
  }, []);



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


  // Add this function to handle table search
  const handleTableSearch = (query) => {
    setSearchQuery(query);
    
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }

    const results = [];
    sections.forEach(section => {
      Object.keys(section.table_status).forEach(tableNumber => {
        // Only match exact table numbers
        if (tableNumber === query) {
          results.push({
            section: section.section,
            tableNumber: tableNumber,
            status: section.table_status[tableNumber]
          });
        }
      });
    });
    setSearchResults(results);
  };

  // Add this function to handle Enter key press
  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter' && searchResults.length > 0) {
      const firstResult = searchResults[0];
      handleTableClick(firstResult.section, firstResult.tableNumber);
      setSearchQuery('');
      setSearchResults([]);
    }
  };

  // Add this effect to focus the search input on mount
  useEffect(() => {
    searchInputRef.current?.focus();
  }, []);


  const updateConnectionStatus = (status) => {
    window.dispatchEvent(new CustomEvent('ws-status-change', {
      detail: { status }
    }));
  };

  //Transfer Table
  const handleTableClick = (sectionName, tableNumber) => {
    const encodedSection = encodeURIComponent(sectionName);
    const locationState = {
      fromTables: true,
      section: sectionName,
      tableNumber: tableNumber
    };
  
    // Check if we're in transfer mode //Transfer Table
    const transferData = localStorage.getItem('tableTransferData');
    //console.log("transferData ", transferData);
    if (transferData) {
      const { sourceSection, sourceTable, billItems } = JSON.parse(transferData);
      
      // Add transfer info to location state
      locationState.transferData = {
        sourceSection,
        sourceTable,
        billItems
      };
  
      // Clear the transfer data
      localStorage.removeItem('tableTransferData');
    }
  
    navigate(`/table_kot/${encodedSection}/${tableNumber}`, {
      state: locationState
    });
  };




  if (loading) {
    return (
      <div className="loading-container">
        <Header />
        <div className="loading-spinner"></div>
        <p>Loading tables...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <Header />
        <div className="error-message">
          <p>Error: {error}</p>
          <button onClick={() => window.location.reload()}>Try Again</button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <Header />
      <div className="main-container">
          {/* Column 1: Active (Busy) Tables */}
          <div className="active-table">
            <h2 className="section-title">Active Tables</h2>
            <ol className="active-tables-list"> {/* Ordered list for numbering */}
              {Object.entries(tableTotals)
                .filter(([key, value]) => value.status === "busy")
                .map(([key, value], index) => (
                  <li
                    key={key}
                    className="active-table-item"
                    onClick={() => handleTableClick(value.section, value.tableNumber)}
                  >
                    {value.section}-{value.tableNumber}
                  </li>
                ))}
            </ol>
          </div>

        <div className="tables-container">

          {/* Add this search input section dropdown */}
          <div className="table-search-filter-container">
            {/* Search Input (left side) */}
            <div className="table-search-wrapper">
              <input
                type="text"
                ref={searchInputRef}
                placeholder="Search exact table number..."
                value={searchQuery}
                onChange={(e) => handleTableSearch(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                className="table-search-input"
                autoFocus
              />
              {searchResults.length > 0 ? (
                <div className="search-results-dropdown">
                  {searchResults.map((result, index) => (
                    <div
                      key={`${result.section}-${result.tableNumber}`}
                      className={`search-result-item ${index === 0 ? 'first-result' : ''}`}
                      onClick={() => {
                        handleTableClick(result.section, result.tableNumber);
                        setSearchQuery('');
                        setSearchResults([]);
                      }}
                    >
                      {result.section}-{result.tableNumber} ({result.status})
                    </div>
                  ))}
                </div>
              ) : (
                searchQuery && (
                  <div className="search-results-dropdown no-results">
                    No exact match found for table {searchQuery}
                  </div>
                )
              )}
            </div>

            {/* Filter Dropdown (right side) */}
            <div className="compact-section-filter">
              <div className="filter-dropdown">
                <button 
                  className="filter-toggle"
                  onClick={() => setFilterOpen(!filterOpen)}
                >
                  Filter Sections ({selectedSections.length}/{sections.length})
                  <span className={`dropdown-arrow ${filterOpen ? 'open' : ''}`}>▼</span>
                </button>
                <div className={`filter-dropdown-content ${filterOpen ? 'open' : ''}`}>
                  <label className="dropdown-checkbox-label">
                    <input
                      type="checkbox"
                      checked={selectedSections.length === sections.length}
                      onChange={(e) => {
                        const newSelection = e.target.checked 
                          ? sections.map(s => s.section) 
                          : [];
                        setSelectedSections(newSelection);
                        localStorage.setItem('selectedSections', JSON.stringify(newSelection));
                      }}
                    />
                    <span>Select All</span>
                  </label>
                  {sections.map(section => (
                    <label key={section.section} className="dropdown-checkbox-label">
                      <input
                        type="checkbox"
                        checked={selectedSections.includes(section.section)}
                        onChange={(e) => {
                          const newSelection = e.target.checked
                            ? [...selectedSections, section.section]
                            : selectedSections.filter(s => s !== section.section);
                          setSelectedSections(newSelection);
                          localStorage.setItem('selectedSections', JSON.stringify(newSelection));
                        }}
                      />
                      <span>{section.section}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {sections.length > 0 ? (
            sections.filter(section => !selectedSections.includes(section.section)).map((section) => (
              <div key={section.id} className="section">
                <h2 className="section-title">{section.section}</h2>
                <div className="tables-grid">
                  {Object.entries(section.table_status).map(([tableNumber, status], index) => (
                    <div
                      key={tableNumber}
                      ref={index === 0 ? firstTableRef : null}
                      tabIndex={0} // make it focusable
                      role="button"
                      className={`table-box ${status.toLowerCase()}`}
                      onClick={() => handleTableClick(section.section, tableNumber)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault(); // prevent scrolling on space
                          handleTableClick(section.section, tableNumber);
                        }
                      }}
                    >
                      <h3 className="table-number">Table {tableNumber}</h3>
                      <p className="table-status">{status}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))
          ) : (
            <p className="no-tables">No tables available</p>
          )}
        </div>
        
          {/* Column 3: Pending Tables */}
          <div className="pending-table">
            <h2 className="section-title">Pending Tables</h2>
            <ol className="pending-tables-list">
              {Object.entries(tableTotals)
                .filter(([key, value]) => value.status === "pending")
                .map(([key, value], index) => (
                  <li
                    key={key}
                    className="pending-table-item"
                    onClick={() => handleTableClick(value.section, value.tableNumber)}
                    data-total={value.total} // Add this line
                  >
                    {value.section}-{value.tableNumber}
                  </li>
                ))}
            </ol>
          </div>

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

      <div>
    {accountExpired && (
      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.85)',
        color: 'white',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        flexDirection: 'column',
        zIndex: 9999
      }}>
        <h2>{expiryHeading}</h2>
        <p>{expiryDescription}</p>
        <button
      onClick={() => navigate('/login')}
      style={{ marginTop: 20, padding: '10px 20px' }}
      >
      Go to Login
    </button>
      </div>
    )}


  </div>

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


export default Tables;