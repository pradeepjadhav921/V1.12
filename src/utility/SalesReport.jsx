import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
// storeData.js
import { initDB } from './db';

// Add these imports at the top of your file
import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title } from 'chart.js';
import { Pie, Bar } from 'react-chartjs-2';

import {initDB1,getAllSettlementHistory} from './settlementdb'
import { startSettlementListener } from './settlementListenerService.js'; // Import the disconnect func
import { startOrderListener} from './orderListenerService.js'; // Import the disconnect func
import { common_methods }  from "./../utility/common_methods.jsx"

// Register ChartJS components
ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title);





// Helper function to get week number
const getWeekNumber = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7);
  const week1 = new Date(d.getFullYear(), 0, 4);
  return 1 + Math.round(((d - week1) / 86400000 - 3 + (week1.getDay() + 6) % 7) / 7);
};


  const getTodayIndianDate = () => {
  const now = new Date();
  const offset = 5.5 * 60 * 60 * 1000; // IST offset in milliseconds
  const istDate = new Date(now.getTime() + offset);
  return istDate.toISOString().split('T')[0];
};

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

const SalesReport = () => {
  const today = new Date().toISOString().split('T')[0];
  const navigate = useNavigate();

  const [billingHistory, setBillingHistory] = useState([]);
  const [filteredSales, setFilteredSales] = useState([]);
// const [dateRange, setDateRange] = useState({ 
//   start: getTodayIndianDate(), 
//   end: getTodayIndianDate() 
// });
//console.log("getInitialBusinessDate   ",getInitialBusinessDate())
const [dateRange, setDateRange] = useState({ 
  start: getInitialBusinessDate(), 
  end: getInitialBusinessDate() 
});
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [isLoading, setIsLoading] = useState(true);
  const [dataStatus, setDataStatus] = useState('');
  const [activeTab, setActiveTab] = useState('summary');
  const [viewMode, setViewMode] = useState('quantity');
  const [timeRange, setTimeRange] = useState('all');

  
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

  
  // Handle navigation back
  const handleBack = () => {
    common_methods.navigate_to_home(navigate);
  };




  // Derive categories from billingHistory
  const categories = ['All', ...new Set(
    billingHistory.flatMap(sale => sale.items.map(item => item.category)).filter(Boolean)
  )];

  // Calculate totals

  //console.log("filteredSales ",filteredSales)
  const totalSales = filteredSales.reduce((sum, sale) => sum + (sale.subtotal || sale.total || 0), 0);

  // const totalDiscount = filteredSales.reduce((sum, sale) => sum + (sale.discount || sale.total || 0), 0);

  const totalItemsSold = filteredSales.reduce(
    (sum, sale) => sum + sale.items.reduce((itemSum, item) => itemSum + (item.quantity || 0), 0),
    0
  );
  //console.log("totalItemsSold",totalItemsSold);


  // Generate category breakdown
  const categoryBreakdown = filteredSales.reduce((acc, sale) => {
    sale.items.forEach(item => {
      const category = item.category || 'Uncategorized';
      acc[category] = acc[category] || { amount: 0, items: 0 };
      acc[category].amount += (item.price || 0) * (item.quantity || 0);
      acc[category].items += item.quantity || 0;
    });
    return acc;
  }, {});


  // Add these inside your SalesReport component, before the return statement

// Prepare data for category pie chart
const getCategoryChartData = () => {
  const labels = Object.keys(categoryBreakdown);
  const data = labels.map(category => categoryBreakdown[category].amount);
  const backgroundColors = [
    '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', 
    '#9966FF', '#FF9F40', '#8AC24A', '#607D8B',
    '#E91E63', '#9C27B0'
  ];

  return {
    labels,
    datasets: [{
      data,
      backgroundColor: backgroundColors.slice(0, labels.length),
      borderWidth: 1
    }]
  };
};

// Prepare data for daily sales bar chart
const getDailySalesData = () => {
  // Group sales by day
  const dailySales = {};
  filteredSales.forEach(sale => {
    const date = new Date(sale.date).toLocaleDateString();
    dailySales[date] = (dailySales[date] || 0) + sale.subtotal;
  });

  const dates = Object.keys(dailySales).sort();
  const amounts = dates.map(date => dailySales[date]);

  return {
    labels: dates,
    datasets: [{
      label: 'Daily Sales (₹)',
      data: amounts,
      backgroundColor: '#36A2EB',
      borderColor: '#36A2EB',
      borderWidth: 1
    }]
  };
};

  // Get top selling items based on current viewMode and timeRange
  const getTopSellingItems = () => {
    let itemsToAnalyze = filteredSales.flatMap(sale => sale.items);

    if (timeRange !== 'all') {
      const now = new Date();
      itemsToAnalyze = itemsToAnalyze.filter(item => {
        const saleDate = new Date(item.date || now);
        switch (timeRange) {
          case 'day':
            return saleDate.toDateString() === now.toDateString();
          case 'week':
            return getWeekNumber(saleDate) === getWeekNumber(now) &&
                   saleDate.getFullYear() === now.getFullYear();
          case 'month':
            return saleDate.getMonth() === now.getMonth() &&
                   saleDate.getFullYear() === now.getFullYear();
          default:
            return true;
        }
      });
    }

    return itemsToAnalyze
      .reduce((acc, item) => {
        const existing = acc.find(i => i.id === item.item_id);
        if (existing) {
          existing.quantity += item.quantity;
          existing.revenue += item.price * item.quantity;
          existing.orderCount++;
          if (new Date(item.date) > new Date(existing.lastSold)) {
            existing.lastSold = item.date;
          }
        } else {
          acc.push({
            id: item.item_id,
            name: item.item_name,
            category: item.category,
            price: item.price,
            quantity: item.quantity,
            revenue: item.price * item.quantity,
            orderCount: 1,
            lastSold: item.date
          });
        }
        return acc;
      }, [])
      .sort((a, b) => (viewMode === 'quantity' ? b.quantity - a.quantity : b.revenue - a.revenue))
      .slice(0, 10);
  };

  const topSellingItems = getTopSellingItems();




const loaddatabclick = async () => {
  const { start, end } = dateRange;
  console.log("loading data by clicking button",start);
  const  Bdate  = getInitialBusinessDate();
  // Convert both dates to Date objects if they aren't already
  const startDate = new Date(start);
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
      console.log("loding from localdb");
      setIsLoading(true);
      const db = await initDB1();
      const allSettlements = await getAllSettlementHistory(db);
      //console.log('All settlement records by clicking button:', allSettlements);

      // Filter settlements by date range
      const filteredSettlements = allSettlements.filter(settlement => {
        if (!settlement.date1) return false;
        
        const settlementDateStr = settlement.date1.includes('T') 
          ? settlement.date1 
          : `${settlement.date1}${settlement.order_time ? ` ${settlement.order_time}` : ''}`;
        
        const settlementDate = new Date(settlementDateStr);
        const { start, end } = dateRange;


        
        const fromDate = new Date(start);
        const toDate = new Date(end);
        fromDate.setHours(0, 0, 0, 0);
        toDate.setHours(23, 59, 59, 999);

      
        return settlementDate >= fromDate && settlementDate <= toDate;
      });

      //console.log("filteredSettlements ",filteredSettlements)

      // Transform the data to match the expected format
      const transformedData = filteredSettlements.map((sale, index) => {
        const items = sale.order_items || [];
        const orderDate = sale.date1 || new Date().toISOString();

        return {
          id: sale.id || `temp-${Date.now()}-${index}`,
          tableSection: sale.section || 'Unknown',
          tableNumber: sale.table || '0',
          items: items.map(item => ({
            item_id: item.id || `item-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            item_name: item.submenu || 'Unknown Item',
            price: Number(item.price) || 0,
            quantity: Number(item.quantity) || 1,
            category: item.menu || item.name || 'Uncategorized',
            date: orderDate
          })),
          subtotal: Number(sale.total) || 0,
          date: orderDate,
          time: sale.order_time,
          status: sale.syncStatus || sale.status || ' ',
          payment_mode: sale.payment_mode,
          discount:sale.discount,
          discountrs:sale.discountrs
        };
      });

      setBillingHistory(transformedData);
      setFilteredSales(transformedData);
      
      setDataStatus(transformedData.length > 0 
        ? '' 
        : `No sales data available`);

    } catch (error) {
      console.error('Error processing settlements:', error);
      setDataStatus(`Error: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  } else {

    loadData();
  }
};


  const loadData = async () => {
    try {
      console.log("loding from API server");
      setIsLoading(true);
      setDataStatus('Loading data...');
      const hotel_name = localStorage.getItem("hotel_name");
      const { start, end } = dateRange;
      console.log("loading data")
      const response = await fetch(`https://api2.nextorbitals.in/api/get_sales_report.php?hotel_name=${hotel_name}&from_date=${start}&to_date=${end}`);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const apiData = await response.json();

      
      if (!apiData || apiData.status !== 'success') {
        setDataStatus(apiData.message || 'Error: Invalid data from API');
        setBillingHistory([]);
        return;
      }

      const rawData = apiData.data || [];

      storeBillingData(rawData)
      console.log("data stored in localdb by button click",rawData)
      //console.log("data stored in localdb by button click",rawData)

      if (!Array.isArray(rawData)) {
        setDataStatus('Error: API should return an array');
        return;
      }

      if (rawData.length === 0) {
        setDataStatus('No billing history found for selected dates');
        setBillingHistory([]);
        return;
      }

      //console.log("rawData",rawData)

      const transformedData = rawData.map((sale, index) => {
        const items = sale.order_items || [];
        //console.log("sale.order_items",items)
        const orderDate = sale.order_date ? `${sale.order_date}T${sale.order_time || '00:00:00'}` : new Date().toISOString();

        return {
          id: sale.id || `temp-${Date.now()}-${index}`,
          tableSection: sale.section || 'Unknown',
          tableNumber: sale.table || '0',
          items: items.map(item => ({
            item_id: item.id || `item-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            item_name: item.submenu || 'Unknown Item',
            price: Number(item.price) || 0,
            quantity: Number(item.quantity) || 1,
            category: item.menu || 'Uncategorized',
            
          })),
          subtotal: Number(sale.total) || 0,
          date: sale.date1,
          time: sale.order_time,
          status: sale.syncStatus || sale.status || ' ',
         payment_mode: sale.payment_mode,
         discount:sale.discount,
         discountrs:sale.discountrs
        };
      });

      setBillingHistory(transformedData);
      setFilteredSales(transformedData);
      setDataStatus(transformedData.length > 0 ? '' : 'No sales data available');
    } catch (error) {
      console.error('Error loading billing history:', error);
      setDataStatus('Error loading sales data: ' + error.message);
    } finally {
      setIsLoading(false);
    }
  };



useEffect(() => {
    // Create an async function inside useEffect
    const fetchSettlements = async () => {
      
     try {
    setIsLoading(true);
    const db = await initDB1();
    const allSettlements = await getAllSettlementHistory(db);
    //console.log('All settlement records by clicking button:', allSettlements);

    // Filter settlements by date range
    const filteredSettlements = allSettlements.filter(settlement => {
      if (!settlement.date1) return false;
      
      const settlementDateStr = settlement.date1.includes('T') 
        ? settlement.date1 
        : `${settlement.date1}${settlement.order_time ? ` ${settlement.order_time}` : ''}`;
      
      const settlementDate = new Date(settlementDateStr);
      const { start, end } = dateRange;


      
      const fromDate = new Date(start);
      const toDate = new Date(end);
      fromDate.setHours(0, 0, 0, 0);
      toDate.setHours(23, 59, 59, 999);

      return settlementDate >= fromDate && settlementDate <= toDate;

    });

    // Transform the data to match the expected format
    const transformedData = filteredSettlements.map((sale, index) => {
      const items = sale.order_items || [];
      const orderDate = sale.date1 || new Date().toISOString();

      return {
        id: sale.id || `temp-${Date.now()}-${index}`,
        tableSection: sale.section || 'Unknown',
        tableNumber: sale.table || '0',
        items: items.map(item => ({
          item_id: item.id || `item-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          item_name: item.submenu || 'Unknown Item',
          price: Number(item.price) || 0,
          quantity: Number(item.quantity) || 1,
          category: item.menu || item.name || 'Uncategorized',
          
        })),
        subtotal: Number(sale.total) || 0,
        date: sale.date1, 
        time: sale.order_time,
        status: sale.syncStatus || sale.status || ' ',
        payment_mode: sale.payment_mode,
        discount:sale.discount,
        discountrs:sale.discountrs
      };
    });

    setBillingHistory(transformedData);
    setFilteredSales(transformedData);
    setDataStatus(transformedData.length > 0 
      ? '' 
      : `No sales data available`);

  } catch (error) {
    console.error('Error processing settlements:', error);
    setDataStatus(`Error: ${error.message}`);
  } finally {
    setIsLoading(false);
  }
  }
    // Execute the async function
    fetchSettlements();

    // Add cleanup if needed
    return () => {
      // Cleanup code here (like aborting requests)
    };
  }, []); // Empty dependency array means this runs once on mount

  // const loadData = async () => {
  //   try {
  //     setIsLoading(true);
  //     setDataStatus('Loading data...');
  //     const hotel_name = localStorage.getItem("hotel_name");
  //     const { start, end } = dateRange;
  //     console.log("loading data")
  //     const response = await fetch(`https://api2.nextorbitals.in/api/get_sales_report.php?hotel_name=${hotel_name}&from_date=${start}&to_date=${end}`);
  //     console.log(`https://api2.nextorbitals.in/api/get_sales_report.php?hotel_name=${hotel_name}&from_date=${start}&to_date=${end}`)
  //     if (!response.ok) {
  //       throw new Error(`HTTP error! status: ${response.status}`);
  //     }

  //     const apiData = await response.json();

      
  //     if (!apiData || apiData.status !== 'success') {
  //       setDataStatus(apiData.message || 'Error: Invalid data from API');
  //       setBillingHistory([]);
  //       return;
  //     }

  //     const rawData = apiData.data || [];

  //     storeBillingData(rawData)
      
  //     console.log("data stored in localdb by button click",rawData)



  //     if (!Array.isArray(rawData)) {
  //       setDataStatus('Error: API should return an array');
  //       return;
  //     }

  //     if (rawData.length === 0) {
  //       setDataStatus('No billing history found for selected dates');
  //       setBillingHistory([]);
  //       return;
  //     }

  //     const transformedData = rawData.map((sale, index) => {
  //       const items = sale.items || [];
  //       const orderDate = sale.order_date ? `${sale.order_date}T${sale.order_time || '00:00:00'}` : new Date().toISOString();

  //       return {
  //         id: sale.order_id || `temp-${Date.now()}-${index}`,
  //         tableSection: sale.section || 'Unknown',
  //         tableNumber: sale.table_name || '0',
  //         items: items.map(item => ({
  //           item_id: item.item_id || `item-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
  //           item_name: item.item_name || 'Unknown Item',
  //           price: Number(item.price) || 0,
  //           quantity: Number(item.quantity) || 1,
  //           category: item.category || 'Uncategorized',
  //           date: orderDate
  //         })),
  //         subtotal: Number(sale.total) || 0,
  //         date: orderDate,
  //         status: sale.status || 'completed',
  //        payment_mode: sale.payment_mode 
  //       };
  //     });

  //     setBillingHistory(transformedData);
  //     setFilteredSales(transformedData);
  //     setDataStatus(transformedData.length > 0 ? '' : 'No sales data available');
  //   } catch (error) {
  //     console.error('Error loading billing history:', error);
  //     setDataStatus('Error loading sales data: ' + error.message);
  //   } finally {
  //     setIsLoading(false);
  //   }
  // };



 async function storeBillingData(dataArray) {
    const db = await initDB1();
    const transaction = db.transaction('settlementHistory', 'readwrite');
    const store = transaction.objectStore('settlementHistory');
  
    dataArray.forEach((item, index) => {
      // Ensure each item has an 'id' property
      if (!item.id) {
        item.id = `temp-${Date.now()}-${index}`;
      }
      store.put(item);
    });
  
    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => {
        resolve();
      };
      transaction.onerror = () => {
        reject('Error storing billing data');
      };
    });
  }
  

  // Prepare data for top items bar chart
const getTopItemsChartData = () => {
  const topItems = getTopSellingItems().slice(0, 5); // Take top 5 items
  //console.log("topItems ",topItems)
  return {
    labels: topItems.map(item => item.name),
    datasets: [{
      label: viewMode === 'quantity' ? 'Quantity Sold' : 'Revenue (₹)',
      data: topItems.map(item => viewMode === 'quantity' ? item.quantity : item.revenue),
      backgroundColor: '#FFCE56',
      borderColor: '#FFCE56',
      borderWidth: 1
    }]
  };
};




// Add this function to your component
const handleExportAllAsSingleImage = async () => {
  const charts = [
    document.getElementById('category-chart'),
    document.getElementById('daily-sales-chart'),
    document.getElementById('top-items-chart'),
    //document.getElementById('Payment-chart')
  ].filter(Boolean);

  if (charts.length === 0) {
    console.error('No charts found to export');
    return;
  }

  // Padding settings
  const padding = 20;
  const titleHeight = 40;

  // Calculate total width and max height
  let totalWidth = (charts.length + 1) * padding;
  let maxHeight = 0;

  charts.forEach(chart => {
    totalWidth += chart.width;
    maxHeight = Math.max(maxHeight, chart.height);
  });

  const container = document.createElement('canvas');
  const ctx = container.getContext('2d');

  container.width = totalWidth;
  container.height = maxHeight + titleHeight + 2 * padding;

  // White background
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, container.width, container.height);

  // Set font for titles
  ctx.font = 'bold 16px Arial';
  ctx.fillStyle = 'black';
  ctx.textAlign = 'center';

  const chartTitles = ['Sales by Category', 'Daily Sales', 'Top Selling Items'];

  let currentX = padding;

  charts.forEach((chart, index) => {
    const x = currentX;
    const y = titleHeight + padding;

    // Title above each chart
    ctx.fillText(chartTitles[index], x + chart.width / 2, titleHeight - 10);

    // Draw chart
    ctx.drawImage(chart, x, y, chart.width, chart.height);

    currentX += chart.width + padding;
  });

  // Export
  const link = document.createElement('a');
  link.download = `sales_report_horizontal_${new Date().toISOString().slice(0, 10)}.png`;
  link.href = container.toDataURL('image/png', 1.0);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};
;




  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html>
        <head>
          <title>Sales Report</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
            h1 { text-align: center; margin-bottom: 20px; }
            .print-header { margin-bottom: 15px; }
            .print-date { text-align: right; margin-bottom: 10px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f2f2f2; }
            .order-header { background-color: #f8f9fa !important; font-weight: bold; }
            .item-row td { padding-left: 30px; }
            .page-break { page-break-after: always; }
            @page { size: A4; margin: 15mm; }
            @media print {
              body { padding: 0; }
              .no-print { display: none; }
            }
          </style>
        </head>
        <body>
          <h1>Sales Report</h1>
          <div class="print-header">
            <div class="print-date">Generated on: ${new Date().toLocaleString()}</div>
            <div>Date Range: ${dateRange.start} to ${dateRange.end}</div>
            ${selectedCategory !== 'All' ? `<div>Category: ${selectedCategory}</div>` : ''}
            <div>Total Orders: ${filteredSales.length}</div>
            <div>Total Sales: ₹${totalSales.toFixed(2)}</div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Date/Time</th>
                <th>Table</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Item Details</th>
                <th>Qty</th>
                <th>Price</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
    `);
  
    filteredSales.forEach((sale, index) => {
      printWindow.document.write(`
        <tr class="order-header">
          <td>${sale.id}</td>
          <td>${new Date(sale.date).toLocaleString()}</td>
          <td>${sale.tableSection}-${sale.tableNumber}</td>
          <td>${sale.payment_mode}</td>
          <td>${sale.status}</td>
          <td colspan="4">Order Total: ₹${sale.subtotal.toFixed(2)}-Discount:₹${sale.discountrs.toFixed(2)}</td>
        </tr>
      `);
  
      sale.items.forEach((item, itemIndex) => {
        const rowCount = index * (sale.items.length + 1) + itemIndex + 1;
        if (rowCount > 0 && rowCount % 25 === 0) {
          printWindow.document.write('</tbody></table><div class="page-break"></div><table><tbody>');
        }
  
        printWindow.document.write(`
          <tr class="item-row">
            <td></td>
            <td></td>
            <td></td>
            <td></td>
            <td></td>
            <td>${item.item_name} ${item.category ? `(${item.category})` : ''}</td>
            <td>${item.quantity}</td>
            <td>₹${item.price.toFixed(2)}</td>
            <td>₹${(item.price * item.quantity).toFixed(2)}</td>
          </tr>
        `);
      });
  
      printWindow.document.write('<tr><td colspan="9" style="height: 10px;"></td></tr>');
    });
  
    printWindow.document.write(`
            </tbody>
          </table>
          <div class="no-print" style="text-align: center; margin-top: 20px;">
            <button onclick="window.print()" style="padding: 10px 20px; background: #4CAF50; color: white; border: none; border-radius: 4px; cursor: pointer;">
              Print Report
            </button>
            <button onclick="window.close()" style="padding: 10px 20px; background: #f44336; color: white; border: none; border-radius: 4px; cursor: pointer; margin-left: 10px;">
              Close Window
            </button>
          </div>
        </body>
      </html>
    `);
  
    printWindow.document.close();
  };

  //console.log("filteredSales",filteredSales)
  const paymentModeBreakdown = filteredSales.reduce((acc, sale) => {
  const mode = sale.payment_mode ;
  acc[mode] = (acc[mode] || 0) + sale.subtotal;
  return acc;
}, {});

// You can add a payment mode breakdown chart similar to the category chart
const getPaymentModeChartData = () => {
  const labels = Object.keys(paymentModeBreakdown);
  //console.log("arra lable ",labels)
  const data = labels.map(mode => paymentModeBreakdown[mode]);
  
  return {
    labels,
    datasets: [{
      data,
      backgroundColor: ['#ffc107', '#4caf50'],
      borderWidth: 1
    }]
  };
};




  // Rest of the component remains the same...
  // (The JSX rendering part doesn't need changes as we've maintained the same data structure)
  
    if (isLoading) {
    return (
      <div className="sales-report-container">
        <div className="loading-state">
          <div className="spinner"></div>
          <p>Loading sales data...</p>
        </div>
      </div>
    );
  }


  return (
    <>
      {/* Main container */}
      <div className="sales-report-container">
        {/* Header */}
        <header className="sales-header">
          <div className="header-content">
            <h1>
              <i className="fas fa-chart-bar"></i> Sales Dashboard
            </h1>
            <div className="header-actions">
              {/* <button className="refresh-btn" onClick={() => window.location.reload()}>
                <i className="fas fa-sync-alt"></i> Refresh
              </button> */}
              <button className="print-btn" onClick={handlePrint}>
                <i className="fas fa-print"></i> Print Report
              </button>

              <button className="print-btn" onClick={handleExportAllAsSingleImage}>
                <i className="fas fa-print"></i> Export All Charts as Single Image
              </button>

        
              <button className="back-button" onClick={() => common_methods.navigate_to_home(navigate)}>
                ⬅ Back to Tables
              </button>

            


            </div>
          </div>
          <div className="report-period">
            <div className="date-filters">
              <div className="date-input-group">
                <label>From Date</label>
                <input
                  type="date"
                  value={dateRange.start}
                  onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                  className="date-input"
                />
              </div>
              <div className="date-input-group">
                <label>To Date</label>
                <input
                  type="date"
                  value={dateRange.end}
                  onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                  className="date-input"
                />
              </div>
              <div className="category-filter">
                <label>Category</label>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="category-select"
                >
                  {categories.map((category) => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
              </div>
              { <button className="refresh-btn" id= 'load_button' onClick={loaddatabclick}>
                <i className="fas fa-sync-alt"></i> Load Sales Report
              </button> }
            </div>
          </div>
        </header>

        {/* Data status message */}
        {dataStatus && (
          <div className="alert-message">
            <p>{dataStatus}</p>
          </div>
        )}

        {/* Tabs */}
        <nav className="report-tabs">
          <button
            className={`tab-btn ${activeTab === 'summary' ? 'active' : ''}`}
            onClick={() => setActiveTab('summary')}
          >
            <i className="fas fa-chart-pie"></i> Summary
          </button>
          <button
            className={`tab-btn ${activeTab === 'transactions' ? 'active' : ''}`}
            onClick={() => setActiveTab('transactions')}
          >
            <i className="fas fa-receipt"></i> Transactions
          </button>
          <button
            className={`tab-btn ${activeTab === 'categories' ? 'active' : ''}`}
            onClick={() => setActiveTab('categories')}
          >
            <i className="fas fa-tags"></i> Categories
          </button>
          <button
            className={`tab-btn ${activeTab === 'top-items' ? 'active' : ''}`}
            onClick={() => setActiveTab('top-items')}
          >
            <i className="fas fa-trophy"></i> Top Items
          </button>
        </nav>

        {/* Tab Content */}
        <div className="tab-content">
          {activeTab === 'summary' && (
            <div className="summary-cards">
              {/* Summary cards */}
              <div className="stat-card primary">
                <div className="stat-icon">
                  <i className="fas fa-rupee-sign"></i>
                </div>
                <div className="stat-info">
                  <h3>Total Sales</h3>
                  <p>₹{totalSales.toFixed(2)}</p>
                </div>
              </div>

              <div className="stat-card secondary">
                <div className="stat-icon">
                  <i className="fas fa-shopping-bag"></i>
                </div>
                <div className="stat-info">
                  <h3>Total Orders</h3>
                  <p>{filteredSales.length}</p>
                  
                </div>
              </div>

            



              <div className="stat-card success">
                <div className="stat-icon">
                  <i className="fas fa-cubes"></i>
                </div>
                <div className="stat-info">
                  <h3>Items Sold</h3>
                  <p>{totalItemsSold}</p>
                </div>
              </div>

              <div className="stat-card payment">
                <div className="stat-icon">
                  <i className="fas fa-cubes"></i>
                </div>
                <div className="stat-info">
                  <h3>Payment Modes</h3>
                  <div>
                    {Object.entries(paymentModeBreakdown).map(([mode, amount]) => {
                      const total = Object.values(paymentModeBreakdown).reduce((sum, val) => sum + val, 0);
                      const percentage = total > 0 ? (amount / total * 100).toFixed(2) : 0;
                      
                      return (
                        <div key={mode}>
                          <span><strong>{mode}: </strong></span>
                          <span><strong>₹{amount.toFixed(2)} ({percentage}%)</strong></span>
                        </div>
                      ); 
                    })}
                  </div>
                </div>
              </div>

<div className="summary-charts" style={{ display: 'flex',  gap: '20px', paddingBottom: '10px' }}>
  <div className="chart-container" style={{ minWidth: '350px', flex: '1' }}>

  <div className="chart-containerpayment">
    <h4>Payment Methods</h4>
    <div id="Payment-chart" className="chart-wrapper">
      <Pie 
        data={getPaymentModeChartData()}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'right',
            },
            tooltip: {
              callbacks: {
                label: function(context) {
                  const label = context.label || '';
                  const value = context.raw || 0;
                  const total = context.dataset.data.reduce((a, b) => a + b, 0);
                  const percentage = Math.round((value / total) * 100);
                  return `${label}: ₹${value.toFixed(2)} (${percentage}%)`;
                }
              }
            }
          }
        }}
      />
    </div>
  </div>




    <h4>Sales by Category</h4>
    <div className="chart-wrapper">
      <Pie id="category-chart"
        data={getCategoryChartData()} 
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'right',
            },
            tooltip: {
              callbacks: {
                label: function(context) {
                  const label = context.label || '';
                  const value = context.raw || 0;
                  const total = context.dataset.data.reduce((a, b) => a + b, 0);
                  const percentage = Math.round((value / total) * 100);
                  return `${label}: ₹${value.toFixed(2)} (${percentage}%)`;
                }
              }
            }
          }
        }}
      />
    </div>
  </div>

  <div className="chart-container" style={{ minWidth: '350px', flex: '1' }}>
    <h4>Daily Sales</h4>
    <div className="chart-wrapper">
      <Bar id="daily-sales-chart"
        data={getDailySalesData()}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              display: false
            },
            tooltip: {
              callbacks: {
                label: function(context) {
                  return `₹${context.raw.toFixed(2)}`;
                }
              }
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: {
                callback: function(value) {
                  return `₹${value}`;
                }
              }
            }
          }
        }}
      />
    </div>
  </div>

  <div className="chart-container" style={{ minWidth: '350px', flex: '1' }}>
    <h4>Top 5 Selling Items</h4>
    <div className="chart-wrapper">
      <Bar id="top-items-chart"
        data={getTopItemsChartData()}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              display: false
            },
            tooltip: {
              callbacks: {
                label: function(context) {
                  return viewMode === 'quantity' 
                    ? `${context.raw} units` 
                    : `₹${context.raw.toFixed(2)}`;
                }
              }
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: {
                callback: function(value) {
                  return viewMode === 'quantity' ? value : `₹${value}`;
                }
              }
            }
          }
        }}
      />
    </div>
  </div>
</div>




    
      </div>
              
          )}

          {activeTab === 'categories' && (
            <div className="category-breakdown">
              <h3>
                <i className="fas fa-tag"></i> Sales by Category
              </h3>
              <div className="category-grid">
                {Object.entries(categoryBreakdown).map(([category, data]) => (
                  <div key={category} className="category-card">
                    <h4>{category}</h4>
                    <div className="category-stats">
                      <div className="stat-item">
                        <span>Amount</span>
                        <strong>₹{data.amount.toFixed(2)}</strong>
                      </div>
                      <div className="stat-item">
                        <span>Items</span>
                        <strong>{data.items}</strong>
                      </div>
                      <div className="stat-item">
                        <span>Share</span>
                        <strong>
                          {((data.amount / totalSales) * 100 || 0).toFixed(1)}%
                        </strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

         
          {activeTab === 'transactions' && (
          <div className="transactions-section">
            <div className="section-header">
              <h3><i className="fas fa-history"></i> Recent Transactions</h3>
              <p className="result-count">Showing {filteredSales.length} records</p>
            </div>
            <div className="table-container">
              <table className="transactions-table">
                <thead>
                  <tr>
                    <th>orderID</th>
                    <th>Date/Time</th>
                    <th>Table</th>
                    <th>Payment</th>
                    <th>Items</th>
                    <th>Amount</th>
                    <th>Discount</th>
                    <th>SyncStatus</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSales.sort((a,b)=> new Date(b.date)-new Date(a.date)).map((sale) => (
                    <tr key={sale.id}>
                      <td>{sale.id} </td>
                      <td>{sale.date} {sale.time}</td>
                      {/* <td>
                        <span className="table-badge">
                          {sale.tableSection}-{sale.tableNumber}
                        </span>
                      </td> */}

                      {sale.tableSection.toLowerCase().includes('edit') ? (
                          
                          <td>
                          <span className="table-badge">
                            {sale.tableSection.replace(/edit/gi, '').trim()}
                          </span>
                          </td>
                        ) : (
                          <td><span className="table-badge">
                          {sale.tableSection}-{sale.tableNumber}
                          </span>
                          </td>

                        )
                        
                        }
                      <td className="payment-cell">
                        <span className={`payment-badge ${sale.payment_mode}`}>
                          {sale.payment_mode}
                        </span>
                      </td>
                      <td>
                        <div className="items-count">{sale.items.length} items</div>
                      </td>
                      <td className="amount-cell">₹{sale.subtotal.toFixed(2)}</td>
                       <td className="amount-cell">
                        {sale?.discountrs ? `₹${sale.discountrs}` : "-"}
                      </td>

                      <td>
                        <span className={`status-badge`}>
                          {sale.status}
                        </span>
                      </td>
                      <td>
                        <button
                          className="view-btn"
                          onClick={() => navigate(`/bill/${sale.id}`)}
                        >
                          <i className="fas fa-eye"></i> View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

          {activeTab === 'top-items' && (
            <div className="top-items-section">
              <div className="section-header">
                <h3>
                  <i className="fas fa-trophy"></i> Top Performing Items
                </h3>
                <div className="view-controls">
                  <div className="time-range-selector">
                    <label>Time Range:</label>
                    <select
                      value={timeRange}
                      onChange={(e) => setTimeRange(e.target.value)}
                      className="time-range-select"
                    >
                      <option value="all">All Time</option>
                      <option value="day">Today</option>
                      <option value="week">This Week</option>
                      <option value="month">This Month</option>
                    </select>
                  </div>
                  <div className="view-options">
                    <button
                      className={`view-option ${viewMode === 'quantity' ? 'active' : ''}`}
                      onClick={() => setViewMode('quantity')}
                    >
                      <i className="fas fa-cubes"></i> By Quantity
                    </button>
                    <button
                      className={`view-option ${viewMode === 'revenue' ? 'active' : ''}`}
                      onClick={() => setViewMode('revenue')}
                    >
                      <i className="fas fa-rupee-sign"></i> By Revenue
                    </button>
                  </div>
                </div>
              </div>

              <div className="top-items-grid">
                <div className="top-items-table-container">
                  <table className="top-items-table">
                    <thead>
                      <tr>
                        <th>Rank</th>
                        <th>Item</th>
                        <th>Category</th>
                        <th>{viewMode === 'quantity' ? 'Units Sold' : 'Revenue'}</th>
                        <th>Orders</th>
                       
                      </tr>
                    </thead>
                    <tbody>
                      {topSellingItems.map((item, index) => (
                        <tr key={item.id}>
                          <td className="rank-cell">
                            <span className={`rank-badge ${index < 3 ? `top-${index + 1}` : ''}`}>
                              {index + 1}
                            </span>
                          </td>
                          <td className="item-info">
                            <div className="item-name">{item.name}</div>
                            {item.category && (
                              <div className="item-category">{item.category}</div>
                            )}
                          </td>
                          <td className="category-cell">
                            <span className="category-tag">{item.category || 'Uncategorized'}</span>
                          </td>
                          <td className="metric-cell">
                            {viewMode === 'quantity' ? item.quantity : `₹${item.revenue.toFixed(2)}`}
                          </td>
                          {/* <td className="price-cell">₹{item.price.toFixed(2)}</td> */}
                          <td className="orders-cell">{item.orderCount}</td>
                          {/* <td className="date-cell">
                            {item.lastSold ? new Date(item.lastSold).toLocaleDateString() : 'N/A'}
                          </td> */}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="top-items-visualization">
                  <h4>
                    <i className="fas fa-chart-bar"></i> {viewMode === 'quantity' ? 'Units Sold' : 'Revenue'} Distribution
                  </h4>
                  <div className="items-chart">
                    {topSellingItems.map((item, index) => (
                      <div key={item.id} className="chart-bar-container">
                        <div className="chart-bar-label">
                          {index + 1}. {item.name}
                        </div>
                        <div className="chart-bar">
                          <div
                            className="chart-bar-fill"
                            style={{
                              width: `${(viewMode === 'quantity'
                                ? (item.quantity / (topSellingItems[0]?.quantity || 1))
                                : (item.revenue / (topSellingItems[0]?.revenue || 1))) * 100}%`,
                            }}
                          ></div>
                          <div className="chart-bar-value">
                            {viewMode === 'quantity' ? item.quantity : `₹${item.revenue.toFixed(2)}`}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};


const styleElement = document.createElement('style');
styleElement.textContent = `
  .sales-report-container {
    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
    max-width: 1200px;
    margin: 0 auto;
    padding: 20px;
    color: #333;
  }

  .sales-header {
    background: linear-gradient(135deg, #6B73FF 0%, #000DFF 100%);
    color: white;
    border-radius: 10px;
    padding: 20px;
    margin-bottom: 20px;
    box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
  }

  .header-content {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 15px;
  }

  .sales-header h1 {
    margin: 0;
    font-size: 24px;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .header-actions {
    display: flex;
    gap: 10px;
  }

  .refresh-btn {
    background: rgba(255, 255, 255, 0.2);
    border: none;
    color: white;
    padding: 8px 15px;
    border-radius: 5px;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 8px;
    transition: all 0.3s;
  }

  .refresh-btn:hover {
    background: rgba(255, 255, 255, 0.3);
  }

  .report-period {
    background: rgba(255, 255, 255, 0.1);
    padding: 15px;
    border-radius: 8px;
  }

  .date-filters {
    display: flex;
    gap: 20px;
    align-items: flex-end;
  }

  .date-input-group {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .date-input-group label {
    font-size: 12px;
    opacity: 0.9;
  }

  .date-input {
    padding: 8px 12px;
    border: none;
    border-radius: 5px;
    background: rgba(255, 255, 255, 0.9);
  }

  .category-filter {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .category-select {
    padding: 8px 12px;
    border: none;
    border-radius: 5px;
    min-width: 150px;
    background: rgba(255, 255, 255, 0.9);
    margin: 0px;
  }

  .loading-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 40px;
    gap: 15px;
  }

  .spinner {
    border: 4px solid rgba(0, 0, 0, 0.1);
    border-radius: 50%;
    border-top: 4px solid #3498db;
    width: 40px;
    height: 40px;
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }

  .alert-message {
    background: #FFF3CD;
    color: #856404;
    padding: 15px;
    border-radius: 5px;
    margin-bottom: 20px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .sample-data-btn {
    background: #28A745;
    color: white;
    border: none;
    padding: 8px 15px;
    border-radius: 5px;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .report-tabs {
    display: flex;
    border-bottom: 1px solid #ddd;
    margin-bottom: 0px;
  }

  .tab-btn {
    padding: 10px 20px;
    background: none;
    border: none;
    cursor: pointer;
    font-size: 14px;
    color: #666;
    display: flex;
    align-items: center;
    gap: 8px;
    border-bottom: 3px solid transparent;
    transition: all 0.3s;
  }

  .tab-btn:hover {
    color: #000DFF;
  }

  .tab-btn.active {
    color: #000DFF;
    // border-bottom: 3px solid #000DFF;
    font-weight: 600;
  }

  .summary-cards {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
    gap: 10px;
    margin-bottom: 30px;
  }

  .stat-card {
    background: white;
    border-radius: 10px;
    padding: 10px;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.05);
    display: flex;
    align-items: center;
    gap: 5px;
    transition: transform 0.3s;
  }

  .stat-card:hover {
    transform: translateY(-5px);
  }

  .stat-card.primary {
    border-left: 4px solid #000DFF;
  }

  .stat-card.secondary {
    border-left: 4px solid #6c757d;
  }

  .stat-card.success {
    border-left: 4px solid #28a745;
  }

  .stat-card.payment {
    border-left: 4px solid rgb(255, 198, 12);
  }

  .stat-icon {
    width: 50px;
    height: 50px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 20px;
  }

  .stat-card.primary .stat-icon {
    background: rgba(0, 13, 255, 0.1);
    color: #000DFF;
  }

  .stat-card.secondary .stat-icon {
    background: rgba(108, 117, 125, 0.1);
    color: #6c757d;
  }

  .stat-card.success .stat-icon {
    background: rgba(40, 167, 69, 0.1);
    color: #28a745;
  }

  .stat-card.payment .stat-icon {
    background: rgba(255, 234, 2, 0.3);
    color: rgb(255, 196, 0);
  }

  .stat-info h3 {
    margin: 0 0 5px 0;
    font-size: 16px;
    font-weight: 500;
    color: #666;
  }

  .stat-info p {
    margin: 0;
    font-size: 24px;
    font-weight: 600;
    color: #333;
  }

  .category-breakdown {
    background: white;
    border-radius: 10px;
    padding: 20px;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.05);
  }

  .category-breakdown h3 {
    margin-top: 0;
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .category-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
    gap: 15px;
    margin-top: 20px;
  }

  .category-card {
    background: #f8f9fa;
    border-radius: 8px;
    padding: 15px;
    // border-left: 4px solid #6B73FF;
  }

  .category-card h4 {
    margin: 0 0 10px 0;
    color: #333;
  }

  .category-stats {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
  }

  .stat-item {
    display: flex;
    flex-direction: column;
  }

  .stat-item span {
    font-size: 12px;
    color: #666;
  }

  .stat-item strong {
    font-size: 14px;
    color: #333;
  }

  .transactions-section {
    background: white;
    border-radius: 10px;
    padding: 20px;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.05);
  }

  .section-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0px;
  }

  .section-header h3 {
    margin: 0;
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .result-count {
    margin: 0;
    color: #666;
    font-size: 14px;
  }

  .table-container {
    overflow-x: auto;
  }

  .transactions-table {
    width: 100%;
    border-collapse: collapse;
  }

  .transactions-table th {
    background: #f8f9fa;
    padding: 12px 15px;
    text-align: center;
    font-weight: 600;
    color: #333;
    font-size: 14px;
  }

  .transactions-table td {
    padding: 12px 15px;
    border-bottom: 1px solid #eee;
    font-size: 14px;
    text-align: center;
  }

  .transactions-table tr:hover {
    background: #f8f9fa;
  }

  .table-badge {
    background: #e9ecef;
    padding: 4px 8px;
    border-radius: 4px;
    font-size: 12px;
    color: #333;
  }

  .items-count {
    background: #e9ecef;
    padding: 4px 8px;
    border-radius: 4px;
    display: inline-block;
    font-size: 12px;
  }

  .amount-cell {
    font-weight: 600;
    color: #000DFF;
  }

  .view-btn {
    background: #000DFF;
    color: white;
    border: none;
    padding: 6px 12px;
    border-radius: 4px;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 13px;
    transition: all 0.3s;
  }

  .view-btn:hover {
    background: #6B73FF;
  }

  /* Top Items Section Styles */
  .top-items-section {
    background: white;
    border-radius: 10px;
    padding: 20px;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.05);
  }

  .view-controls {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin: 15px 0;
    flex-wrap: wrap;
    gap: 15px;
  }

  .time-range-selector {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .time-range-select {
    padding: 8px 12px;
    border-radius: 4px;
    border: 1px solid #ddd;
  }

  .view-options {
    display: flex;
    gap: 10px;
  }

  .view-option {
    padding: 8px 15px;
    border: 1px solid #ddd;
    border-radius: 4px;
    background: white;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 8px;
    transition: all 0.2s;
  }

  .view-option.active {
    background: #000DFF;
    color: white;
    // border-color: #000DFF;
  }

  .top-items-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 2px;
  }

  @media (max-width: 992px) {
    .top-items-grid {
      grid-template-columns: 1fr;
    }
  }

  .top-items-table-container {
    overflow-x: auto;
  }

  .top-items-table {
    width: 100%;
    border-collapse: collapse;
  }

  .top-items-table th {
    background: #f8f9fa;
    padding: 12px 10px;
    text-align: left;
    font-weight: 600;
    color: #333;
    font-size: 14px;
    white-space: nowrap;
  }

  .top-items-table td {
    padding: 12px 5px;
    border-bottom: 1px solid #eee;
    font-size: 14px;
    vertical-align: middle;
    font-weight: 600;
    text-align-last: center;
  }

  .rank-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: #e9ecef;
    color: #333;
    font-weight: 600;
  }

  .rank-badge.top-1 {
    background: #ffd700;
    color: #000;
  }

  .rank-badge.top-2 {
    background: #c0c0c0;
    color: #000;
  }

  .rank-badge.top-3 {
    background: #cd7f32;
    color: #000;
  }

  .item-info {
    min-width: 150px;
  }

  .item-name {
    font-weight: 500;
  }

  .item-category {
    font-size: 12px;
    color: #666;
  }

  .category-tag {
    background: #e9ecef;
    padding: 4px 8px;
    border-radius: 4px;
    font-size: 12px;
  }

  .metric-cell, .price-cell, .orders-cell {
    text-align: right;
    font-family: 'Courier New', monospace;
  }

  .date-cell {
    white-space: nowrap;
  }

  .top-items-visualization {
    background: #f9f9f9;
    border-radius: 8px;
    padding: 20px;
  }

  .items-chart {
    margin-top: 15px;
  }

  .chart-bar-container {
    margin-bottom: 12px;
  }

  .chart-bar-label {
    font-size: 13px;
    margin-bottom: 5px;
    display: flex;
    justify-content: space-between;
  }

  .chart-bar {
    height: 24px;
    background: #e9ecef;
    border-radius: 4px;
    position: relative;
    overflow: hidden;
  }

  .chart-bar-fill {
    height: 100%;
    background: linear-gradient(90deg, #6B73FF 0%, #1b67ff 100%);
    transition: width 0.5s ease;
  }

  .chart-bar-value {
    position: absolute;
    right: 8px;
    top: 50%;
    transform: translateY(-50%);
    color: black;
    font-size: 12px;
    font-weight: 600;
    text-shadow: 0 1px 1px rgba(0,0,0,0.3);
  }

  @media (max-width: 768px) {
    .date-filters {
      flex-direction: column;
      align-items: stretch;
      gap: 10px;
    }
    
    .summary-cards {
      grid-template-columns: 1fr;
    }

    .view-controls {
      flex-direction: column;
      align-items: flex-start;
    }
  
  .status-badge {
    // padding: 4px 8px;
    border-radius: 4px;
    font-size: 12px;
    text-transform: capitalize;
  }
  
  
  }
  .summary-section {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
}
.summary-charts {
  display: flex;
 
  gap: 20px;
  padding-bottom: 10px;
  margin: 20px 0;
}

.summary-charts::-webkit-scrollbar {
  height: 8px;
}

.summary-charts::-webkit-scrollbar-track {
  background: #f1f1f1;
  border-radius: 4px;
}

.summary-charts::-webkit-scrollbar-thumb {
  background: #888;
  border-radius: 4px;
}

.summary-charts::-webkit-scrollbar-thumb:hover {
  background: #555;
}

.chart-container {
  
  flex: 1;
  background: white;
  border-radius: 10px;
  padding: 15px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
}

.chart-containerpayment {
  
  flex: 1;
  background: white;
  border-radius: 10px;
  padding: 15px;
  // box-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
}

.chart-wrapper {
  position: relative;
  height: 300px;
  width: 100%;
}
@media (max-width: 768px) {
  .summary-charts {
    flex-direction: column;
  }
  
  .chart-container {
    min-width: 100%;
  }
}

/* Box style for summary/stat cards */
.stat-card {
  border: 1px solid #e0e0e0;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
  background: #fff;
  border-radius: 10px;
  padding: 18px 14px;
  margin-bottom: 10px;
  transition: box-shadow 0.2s;
}
.stat-card:hover {
  box-shadow: 0 4px 16px rgba(0,0,0,0.08);
}
`;

 
document.head.appendChild(styleElement);

export default SalesReport;