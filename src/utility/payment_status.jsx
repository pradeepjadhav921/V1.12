import { saveSettlementData } from './settlementdb.js';

export const checkAndRemoveMatchingEntries = async (newData) => {
  const tableTotalsRaw = localStorage.getItem('tableTotals');
  if (!tableTotalsRaw) return;

  const tableTotals = JSON.parse(tableTotalsRaw);
  let updated = false;

  const matchedAmounts = newData.map(entry => entry.amount);

  // Convert forEach to for...of to properly handle async operations
  for (const amount of matchedAmounts) {
    const matchingKeys = Object.keys(tableTotals).filter(
      key => {
        const table = tableTotals[key];
        const amountMatch = Math.round(table.total * 100) === Math.round(amount * 100);
        const isPending = table.status === 'pending';
        return amountMatch && isPending;
      }
    );

    if (matchingKeys.length > 0) {
      matchingKeys.sort((a, b) => {
        const dateA = new Date(tableTotals[a].lastUpdated).getTime();
        const dateB = new Date(tableTotals[b].lastUpdated).getTime();
        return dateA - dateB;
      });

      const keyToRemove = matchingKeys[0];
      const keyforbillhistory = `table-${keyToRemove}-bill`;
      console.log("keyToRemove ", keyforbillhistory);

      const billfromlocal = localStorage.getItem(keyforbillhistory);
      const groupedItems = getGroupedItems(JSON.parse(billfromlocal));

      const section_part = keyToRemove.split('-');
      const hotel_name = localStorage.getItem("hotel_name");
      const role = localStorage.getItem("role");
      const business_date = JSON.parse(localStorage.getItem("business_date"));

      const date_his = convertToTimestamp();

      const key = `${keyToRemove}-dateid`;
      const storedData1 = JSON.parse(localStorage.getItem(key));
      const billNumber1 = storedData1?.id || "N/A";

      const Billinghistory = {
        id: billNumber1,
        date1: date_his,
        hotel_name,
        section: section_part[0],
        table: section_part[1],
        order_items: groupedItems,
        total: tableTotals[keyToRemove].total,
        payment_mode: 'UPI'
      };

      const wsdata = JSON.stringify({
        id: 1,
        hotel_name,
        section: section_part[0],
        tableNumber: section_part[1],
        action: "complete",
        message: "Settle the table",
        business_date: business_date.business_date
      });

      try {
        const result = await saveSettlementData(Billinghistory, wsdata, hotel_name, role);
        console.log(`Settlement data saved to ${result.source}`);
        
        delete tableTotals[keyToRemove];
        updated = true;
        localStorage.removeItem(keyforbillhistory);
      } catch (error) {
        console.error('Settlement save failed:', error);
        // Handle the error appropriately (maybe continue to next iteration?)
      }
    }
  }

  if (updated) {
    localStorage.setItem('tableTotals', JSON.stringify(tableTotals));
  }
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

  const getGroupedItems = (billfromlocal) => {
    const grouped = {};
    billfromlocal.forEach(item => {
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


  //   const serverDB = async (payload) => {

  //       const response = await fetch("https://api2.nextorbitals.in/api/billing_history.php", {
  //         method: "POST",
  //         headers: {
  //           "Content-Type": "application/json",
  //           "Authorization": `Bearer ${localStorage.getItem("token") || ""}`,
  //         },
  //         body: JSON.stringify(payload),
  //       });
  
  //       if (!response.ok) {
  //         const errorData = await response.json().catch(() => ({}));
  //         throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
  //       }
  
  //       const data = await response.json();
  //       if (data.status === "success") {
  //         console.log("history added to server DB",data);
  //       } else {
  //         console.log("history not added to server DB",data);
  //       }
  // }




export default checkAndRemoveMatchingEntries;
