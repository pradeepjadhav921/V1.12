import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import React, { useEffect } from 'react';
import Login from "./componants/Login.jsx";
import Tables from "./componants/Tables.jsx";
import TableKOT from "./componants/table_kot/table_kot.jsx"; // Import table_kot.js
import CartEditor from "./componants/table_kot/CartEditor.js"; // Import table_kot.js
import EditMenu from "./utility/EditMenu.jsx";
import HotelDetails from "./utility/hoteldetails.jsx"; // ✅ Capitalized correctly
import SalesReport from "./utility/SalesReport.jsx";
import BillingHistory from "./utility/BillingHistory.jsx";
import PrinterSettings from "./utility/Printer_settings.jsx";
import BillPage from "./utility/BillPage.jsx";
import Staff_Management from "./utility/staff_management.jsx";
import ExpensePage from "./utility/ExpensePage.jsx";
import LogsViewer from './utility/LogsViewer.jsx';
import { captureLogs } from './utility/logUtils.js';
import Offline from './componants/Offline';


function App() {

  // React.useEffect(() => {
  //   captureLogs(); // Start capturing logs when app loads
  // }, []);




  // App.js or index.js
  // useEffect(() => {
  //   const clearOldCaches = async () => {
  //     if ('serviceWorker' in navigator) {
  //       const registrations = await navigator.serviceWorker.getRegistrations();
  //       registrations.forEach(registration => registration.unregister());
        
  //       // const cacheNames = await caches.keys();
  //       // await Promise.all(cacheNames.map(cacheName => caches.delete(cacheName)));
  //     }
  //   };

  //   clearOldCaches();
  // }, []);

  // useEffect(() => {
  //   // Clear localStorage and sessionStorage
  //   sessionStorage.clear();
   
  //   // Clear all caches
  //   if ('caches' in window) {
  //     caches.keys().then((keyList) =>
  //       Promise.all(keyList.map((key) => caches.delete(key)))
  //     );
  //   }
  // }, []);

  return (
    
    <Router>
      {/* <LogsViewer /> */}
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} /> 
        <Route path="/login" element={<Login />} /> 
        <Route path="/tables" element={<Tables />} />
        <Route path="/table_kot/:section/:tableNumber" element={<TableKOT />} />
        <Route path="/edit-menu" element={<EditMenu />} /> 
        <Route path="/hotel-details" element={<HotelDetails />} />
        <Route path="/sales-report" element={<SalesReport />} /> 
        <Route path="/billing-history" element={<BillingHistory />} /> 
        <Route path="/printer-settings" element={<PrinterSettings />} />  
        <Route path="/bill/:id" element={<BillPage />} /> 
        <Route path="/rapid-bill" element={<CartEditor />} /> 
        <Route path="/staff_management" element={<Staff_Management />} /> 
        <Route path="/expense-page" element={<ExpensePage />} />
        {/* <Route path="/LogsViewer" element={<LogsViewer />} /> */}
      </Routes>
    </Router>

    

      
 
  
    
  );
  
}

export default App;
