import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import "./styles/billinghistory.css";
import QRCode from 'qrcode';

import {initDB1,getAllSettlementHistory} from './settlementdb'
import { startSettlementListener } from './settlementListenerService.js'; // Import the disconnect func
import { startOrderListener} from './orderListenerService.js'; // Import the disconnect func
import { common_methods } from "../utility/common_methods.jsx"
import {BillPrint} from './../utility/Bill_print.jsx';

const formatDateForInput = (dateStr) => {
  // Convert from DD-MM-YYYY to YYYY-MM-DD
  if (!dateStr) return '';
  const [day, month, year] = dateStr.split('-');
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
};


const getInitialBusinessDate = () => {
  try {
    // Try to get business date from localStorage
    const storedData = localStorage.getItem('business_date');
    
    
    const parsedData = JSON.parse(storedData);
    const storedBusinessDate = parsedData?.business_date;

    //console.log("storedBusinessDate ",storedBusinessDate)
     return formatDateForInput(storedBusinessDate);
   
  } catch (e) {
    console.error('Error parsing stored business date', e);
  }
  
  // Fallback to today's Indian date
 
};


const BillingHistory = () => {
  const [billingData, setBillingData] = useState([]);
  const [selectedBill, setSelectedBill] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
    const [hotelInfo, setHotelInfo] = useState({});
  const [dateRange, setDateRange] = useState({ 
    from: getInitialBusinessDate(), 
    to: getInitialBusinessDate() 
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const navigate = useNavigate();

  useEffect(() => {
    fetchBillingData();
    fetchHotelInfo();
  }, [dateRange]);

  

   //add key events
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'End') {
        event.preventDefault(); // Prevent browser shortcuts
        handleBack();
      }
    };
    // Add event listener when component mounts
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []); // Empty dependency array means this runs once on mount

  



  const fetchBillingData = async () => {

    const { from, to } = dateRange;
    console.log("loading data by clicking button",from,dateRange.from,dateRange);
    const  Bdate  = getInitialBusinessDate();
    // Convert both dates to Date objects if they aren't already
    const startDate = new Date(from);
    const bDate = new Date(Bdate);

    // Calculate the difference in milliseconds
    const timeDifference = bDate.getTime() - startDate.getTime();

    // Convert milliseconds to days (1000 ms * 60 sec * 60 min * 24 hrs)
    const dayDifference = timeDifference / (1000 * 60 * 60 * 24);

    // Check if the difference is exactly 30 days
    const is30DaysBefore = dayDifference >= 30;
    console.log("is30DaysBefore",!is30DaysBefore);
    if (!is30DaysBefore) {
      try {
        console.log("in local db");
        setLoading(true);
        
        const db = await initDB1();
        const allSettlements = await getAllSettlementHistory(db);
        console.log('All settlement records by clicking button:', allSettlements);
    
        // Filter settlements by date range
        const filteredSettlements = allSettlements.filter(settlement => {
          if (!settlement.date1) return false;
          
          const settlementDateStr = settlement.date1.includes('T') 
            ? settlement.date1 
            : `${settlement.date1}${settlement.order_time ? ` ${settlement.order_time}` : ''}`;
          
          const settlementDate = new Date(settlementDateStr);
          const { from, to } = dateRange;

          const fromDate = new Date(from);
          const toDate = new Date(to);
          fromDate.setHours(0, 0, 0, 0);
          toDate.setHours(23, 59, 59, 999);
    
         
          return settlementDate >= fromDate && settlementDate <= toDate;
        });


        const sortedData = filteredSettlements
          .map(bill => ({
            ...bill,
            // Ensure order_id is properly formatted
            order_id: bill.id ? String(bill.id) : "N/A"
          }))
          .sort((a, b) => {
            const dateA = new Date(`${a.date1} `);
            const dateB = new Date(`${b.date1} `);
            return dateB - dateA; // Newest first
          });

          // console.log("sortedData ",sortedData)

          setBillingData(sortedData);
          setLoading(false);
      } catch (error) {
        console.error('Error processing settlements:', error);
      
      };
    };
  };



  const filteredBills = useMemo(() => {
    return billingData.filter(bill => {
      // Convert all searchable fields to strings for safe comparison
      const orderId = String(bill.id || '');
      const tableName = String(bill.table || '');
      const section = String(bill.section || '');
      
      const matchesSearch = 
        orderId.toLowerCase().includes(searchTerm.toLowerCase()) ||
        tableName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        section.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesStatus = 
        statusFilter === 'all' || 
        String(bill.status || bill.syncStatus || 'N/A').toLowerCase() === statusFilter.toLowerCase();
      
      return matchesSearch && matchesStatus;
    });
  }, [billingData, searchTerm, statusFilter]);
  const paginatedBills = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredBills.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredBills, currentPage]);

  const totalPages = Math.ceil(filteredBills.length / itemsPerPage);




    const fetchHotelInfo = async () => {
    //const db = await openDB('HotelAppDB', 1);
    let hotelData=null;
    try {
      hotelData = JSON.parse(localStorage.getItem("hoteldata"))
      
    } catch (error) {
      console.log("hotel info reading error ",error)
    }
    
    if (hotelData) setHotelInfo(hotelData);
  };


  const getLogoData = (hotelData) => {


    if (!hotelData?.logo) return ''; // Return blank if no logo
    
    // Check if already has data:image prefix
    if (hotelData.logo.startsWith('data:image')) {
      return hotelData.logo;
    }
    
    // Add base64 prefix if needed
    return `data:image/png;base64,${hotelData.logo}`;
  };


    const generateQRCode = async (total,billNumber) => {
      const { name, upi_id } = getBusinessInfo();
      //const storedData = JSON.parse(localStorage.getItem(`${section}-${tableNumber}-dateid`));
      //const billNumber = storedData?.id || "N/A";
      //const totalAmount = calculateTotal();
      //const qrValue = `upi://pay?pa=${encodeURIComponent(upi_id)}&pn=${encodeURIComponent(name)}&tid=${billNumber}&am=${encodeURIComponent(totalAmount)}&cu=INR`;
  
      const qrValue = `upi://pay?pa=${encodeURIComponent(upi_id)}&pn=${encodeURIComponent(name)}&am=${encodeURIComponent(total)}&tn=${billNumber}`;
      try {
        const qrCodeBase64 = await QRCode.toDataURL(qrValue, {
          width: 160,
          errorCorrectionLevel: 'H',
        });
  
        return `<img src="${qrCodeBase64}" style="max-width: 500px; display: block; margin: 0 auto;" />`;
      } catch (error) {
        console.error("Error generating QR code:", error);
        return '<div class="qr-code">QR Code Error</div>';
      }
    };
  

  const getBusinessInfo = () => {
    const logo = getLogoData(hotelInfo);
    return {
      name: hotelInfo.hotelName || " ",
      address: hotelInfo.address || " ",
      phone: hotelInfo.mobile || " ",
      email: hotelInfo.email || " ",
      logo: logo || null,
      gstin: hotelInfo.gst || " ",
      footer: hotelInfo.footer || "Thank you for visiting!",
      license: hotelInfo.license || " ",
      upi_id: hotelInfo.UPI_ID || "upi@id"
    };
  };


  const handlePrint= async () =>{

    const currentbill = selectedBill.order_items || [];
    const currentDate = selectedBill.date1;
    const subtotal = currentbill.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const taxRate = 0.00; // 5% tax - adjust as needed
    const tax = subtotal * taxRate;
    const discountValue = Number(selectedBill.discount) || 0; // Assuming discount is a percentage
    const total = (subtotal + tax) - (subtotal * discountValue) / 100;
    const bill = selectedBill?.id || 'N/A';
    const tableNumber = selectedBill?.table || 'N/A';
    const billNumber = selectedBill?.id || 'N/A';

    const html = await BillPrint.generateCashierReceiptHTML({
      GroupedItems: currentbill,
      tableNumber: tableNumber,
      totalAmount: total,
      subtotal: subtotal,
      discount: discountValue,
      billNumber: billNumber,
      BusinessDate: currentDate
    });


  if (window?.electronAPI?.printReceiptHTML) {
    console.log("print receipt send to electron",html)
    window.electronAPI.printReceiptHTML(html);
  }
  else{
    // Open print window
    console.log("electron not available call winows print func")
    const printWindow = window.open('', '_blank');
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  };
  
}

  const handleBack = () => {
    common_methods.navigate_to_home(navigate);
  };

  const handleEdit = (bill) => {

    
    // Save original bill data for reference
    localStorage.setItem("originalBillData", JSON.stringify(bill));

     const itemsForEdit = bill.order_items.flatMap(item => {
      const count = item.quantity || 1;
      const baseItem = {
        id:item.id,
        name: item.submenu,
        submenu: item.submenu,
        price: item.price,
        full_price:item.price,
        half_price: 0,
        category: item.category,
        menu: item.category,
        available: 1,
        portion: item.portion,
        timestamp: "12212323213"
      };
    
      // Create `count` copies of the item
      

      return Array.from({ length: count }, () => ({
        ...baseItem,
        quantity: 1,
        timestamp: Date.now() + Math.random() // Optional unique ID
      }));
    });
    
    localStorage.setItem("currentCart", JSON.stringify(itemsForEdit));
    //console.log("itemsForEdit ",itemsForEdit)

    const sectionName = encodeURIComponent(bill.section || "unknown");
    const tableNumber = encodeURIComponent(bill.table || "0");

    //console.log("bill ",bill)
    const key = `edit${bill.section}-${bill.table}-dateid`;
    const now = new Date();
    const timePart = [
      String(now.getHours()).padStart(2, '0'),
      String(now.getMinutes()).padStart(2, '0'),
      String(now.getSeconds()).padStart(2, '0')
    ].join(':') + `.${String(now.getMilliseconds()).padStart(3, '0')}`;


    const businessDate = JSON.parse(localStorage.getItem('business_date'));
    const storedDate = businessDate.business_date;
    const id = bill.order_id;
    const DateTime = `${storedDate} ${timePart}`;
    localStorage.setItem(key, JSON.stringify({ id, DateTime }));

   



    navigate(`/table_kot/edit${sectionName}/${tableNumber}`);
    setSelectedBill(null);
  };

  const handleDateChange = (e) => {
    const { name, value } = e.target;
    setDateRange(prev => ({
      ...prev,
      [name]: value
    }));
    setCurrentPage(1); // Reset to first page when date changes
  };

  const handleExport = () => {
  //console.log("filteredBills in excel report", filteredBills); // log separately

  const csvRows = [
    "Order ID,Date,Time,Section,Table,Items Count,Total Amount,Status,Payment_mode"
  ];

  filteredBills.forEach(bill => {
    const date = bill.date1?.split(" ")[0] || bill.order_date?.split(" ")[0] || "N/A";
    const time = bill.order_time || bill.date1?.split(" ")[1] || "N/A";
    const row = [
      bill.order_id,
      date,
      time,
      bill.section,
      bill.table_name || bill.table,
      bill.order_items?.length || bill.items?.length || 0,
      bill.total,
      bill.status || bill.syncStatus || "N/A",
      bill.payment_mode || "N/A"
    ].join(",");

    csvRows.push(row);
  });

  const csvContent = "data:text/csv;charset=utf-8," + csvRows.join("\n");

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `billing_history_${dateRange.from}_to_${dateRange.to}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};


  const SkeletonRow = () => (
    <tr>
      {[...Array(8)].map((_, i) => (
        <td key={i}><div className="skeleton"></div></td>
      ))}
    </tr>
  );

 

  return (
    <div className="billing-container">
      <h1 className="billing-title">📜 Billing History</h1>
      <div className="action-buttons">
      <button className="export-button" onClick={handleExport} style={styles.exportButton}>
          📤 Export to CSV
        </button>

        <button className="back-button" onClick={handleBack} style={styles.backbutton}>
          ⬅ Back to Tables
        </button>
        
      </div>

      <div className="filters-container">
        <div className="date-range-selector">
          <label>
            From:
            <input 
              type="date" 
              name="from" 
              value={dateRange.from} 
              onChange={handleDateChange} 
              max={dateRange.to}
            />
          </label>
          <label>
            To:
            <input 
              type="date" 
              name="to" 
              value={dateRange.to} 
              onChange={handleDateChange} 
              min={dateRange.from}
              max={new Date().toISOString().split('T')[0]}
            />
          </label>
          <button onClick={fetchBillingData}>🔍 Refresh</button>
        </div>

        <div className="search-filter">
          <input 
            type="text" 
            placeholder="Search by order ID, table or section..." 
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
          />
          <select 
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            value={statusFilter}
          >
            <option value="all">All Statuses</option>
            <option value="pending">pending</option>
            <option value="completed">completed</option>
            <option value="settled">settled</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="billing-table-wrapper">
          <table className="billing-table">
            <thead>
              <tr>
              <th>Order ID</th>
                <th>Date</th>
                <th>Time</th>
                <th>Section</th>
                <th>Table</th>
                <th>Items</th>
                <th>Total Amount</th>
                <th>Discount</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {[...Array(5)].map((_, i) => <SkeletonRow key={i} />)}
            </tbody>
          </table>
        </div>
      ) : error ? (
        <p className="error">Error: {error}</p>
      ) : filteredBills.length === 0 ? (
        <p className="no-bills">No bills match your search criteria.</p>
      ) : (
        <>
          <div className="billing-table-wrapper">
            <table className="billing-table">
              <thead>
                <tr>
                <th>Order ID</th>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Section</th>
                  <th>Table</th>
                  <th>Items</th>
                  <th>Total Amount</th>
                  <th>Discount</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedBills
                  .sort((a, b) => {
                    // Combine date and time for comparison
                    const dateA = new Date(`${a.order_date} ${a.order_time}`);
                    const dateB = new Date(`${b.order_date} ${b.order_time}`);
                    return dateB - dateA; // Sort newest first
                  })
                  
                  .map((bill) => (
                    
                    <tr key={bill.id}>
                      <td>{bill.id || bill.order_id || "N/A"}</td>
                      <td>{bill.date1.split(" ")[0] || bill.order_date.split(" ")[0] || "N/A"}</td>
                      <td>{bill.order_time || (bill.date1 && bill.date1.split(" ")[1]) || "N/A"}</td>
                      <td>
                        {bill.section.toLowerCase().includes('edit') ? (
                          <>
                            {bill.section.replace(/edit/gi, '').trim()}
                            <span className="highlight-edited"> (edited)</span>
                          </>
                        ) : (
                          bill.section
                        )}
                      </td>
                      <td>{bill.table ||bill.table_name || "N/A"}</td>
                      <td>{bill.order_items?.length || bill.items?.length || 0} Items</td>
                      <td>₹{(bill.total ?? 0)}</td>
                      <td>₹{(bill.discountrs|| "N/A")}</td>
                      <td>{(bill.payment_mode|| "N/A")}</td>
                      <td>
                        <span className={`status-badge ${bill.status?.toLowerCase()}`}>
                          {bill.status || bill.syncStatus || "N/A"}
                        </span>
                      </td>
                      <td>
                        <button 
                          className="details-btn" 
                          onClick={() => setSelectedBill(bill)}
                        >
                          📄 View
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="pagination">
              <button 
                onClick={() => setCurrentPage(p => Math.max(1, p-1))}
                disabled={currentPage === 1}
              >
                Previous
              </button>
              <span>Page {currentPage} of {totalPages}</span>
              <button 
                onClick={() => setCurrentPage(p => 
                  p < totalPages ? p+1 : p)}
                disabled={currentPage === totalPages}
              >
                Next
              </button>bill
            </div>
          )}
        </>
      )}

      {selectedBill && (
        <div className="modal-overlay">
          <div className="bill-modal" onClick={(e) => e.stopPropagation()}>
            <h2>🧾 Bill Receipt</h2>
            <div className="bill-header">
              <p><strong>Order ID:</strong> {selectedBill.id || selectedBill.order_id}</p>
              <p><strong>Date:</strong> {selectedBill.date1 || selectedBill.order_date }</p>
              <p><strong>Time:</strong> {selectedBill.order_time}</p>
              <p className="section-display">
                <strong>Section:</strong> 
                {selectedBill.section.replace(/edit/gi, '').trim()}
              </p>
              <p><strong>Table:</strong> {selectedBill.table || selectedBill.table_name}</p>
              <p>
                <strong>Status:</strong> 
                <span className={`status-badge ${selectedBill.status?.toLowerCase()} `}>
                  {selectedBill.status|| "setlled"}
                </span>
              </p>
            </div>
            <hr />
            <table className="bill-items">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Category</th>
                  <th>Qty</th>
                  <th>Price</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {(selectedBill.order_items || selectedBill.items || []).map((item, index) => (
                  <tr key={index}>
                    <td>{item.submenu ||item.item_name|| "Unnamed Item"}</td>
                    <td>{item.menu|| item.category || "-"}</td>
                    <td>{item.quantity || 0}</td>
                    <td>₹{(parseFloat(item.price) || 0)}</td>
                    <td>₹{(parseFloat(item.price) *parseFloat(item.quantity)|| 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <hr />
            <div className="bill-summary">
               <h3>Total: ₹{(parseInt(selectedBill.total)+parseInt(selectedBill.discountrs) || 0)}</h3>
              {selectedBill.discountrs > 0 && (
                <p>Discount: ₹{(selectedBill.discountrs || 0)}</p>
              )}
              {selectedBill.tax > 0 && (
                <p>Tax: ₹{(selectedBill.tax || 0)}</p>
              )}
              {selectedBill.service_charge > 0 && (
                <p>Service Charge: ₹{(selectedBill.service_charge || 0)}</p>
              )}
              <h3>Grand Total: ₹{(selectedBill.grand_total || selectedBill.total || 0)}</h3>
            </div>
            <div className="modal-actions">
              <button className="edit-btn" onClick={() => handleEdit(selectedBill)}>
                ✏ Edit
              </button>
              <button className="print-btn" onClick={handlePrint}>
                🖨 Print
              </button>
              <button className="close-btn" onClick={() => setSelectedBill(null)}>
              ❌ Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const styles = {
  backbutton: {
    padding: "10px 15px",
    background: "#007BFF",
    color: "white",
    border: "none",
    borderRadius: "5px",
    cursor: "pointer",
    fontSize: "16px",
  },
  exportButton: {
    padding: "10px 15px",
    background: "#28a745",
    color: "white",
    border: "none",
    borderRadius: "5px",
    cursor: "pointer",
    fontSize: "16px",
    marginLeft: "10px"
  }
};

export default BillingHistory;