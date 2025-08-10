// utils/tableUtils.js

export const fetchTablesFromStorage = () => {
    try {
        console.log("inside fetchTablesFromStorage ")
      const totalprice = localStorage.getItem("tableTotals");
      const storedTables = localStorage.getItem("tables");
  
      if (!storedTables) {
        throw new Error("No table data found");
      }
  
      const tablesData = JSON.parse(storedTables);
  
      if (!tablesData || !Array.isArray(tablesData)) {
        throw new Error("Invalid table data structure");
      }
  
      let updatedTables = tablesData;
  
      if (totalprice) {
        try {
          const totalpricejson = JSON.parse(totalprice);
  
          updatedTables = updatedTables.map(section => {
            const updatedStatus = { ...section.table_status };
  
            Object.entries(totalpricejson).forEach(([key, value]) => {
              if (
                value.section === section.section &&
                value.tableNumber in updatedStatus
              ) {
                updatedStatus[value.tableNumber] =
                value.status === "pending" ? "Pending" :
                value.status === "busy" ? "Busy" : "free";
              }
            });
  
            return {
              ...section,
              table_status: updatedStatus,
            };
          });
        } catch (e) {
          console.error("Error processing totals:", e);
        }
      }
  
      return updatedTables;
    } catch (err) {
      console.error("Failed to load tables:", err);
      throw err;
    }
  };
  