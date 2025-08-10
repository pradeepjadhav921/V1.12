import React, { useState, useEffect,useRef } from 'react';
// import { saveHotelInfo, getHotelInfo, initDB } from './db';
import { useNavigate } from "react-router-dom";
import './styles/hoteldetails.css';
import { startSettlementListener } from './settlementListenerService.js'; // Import the disconnect func
import { startOrderListener} from './orderListenerService.js'; // Import the disconnect func
import { common_methods }  from "../utility/common_methods.jsx"

const HotelInfoForm = () => {
  const navigate = useNavigate();
  const hoteldata = 'hoteldata';
  const [rapidBillToggle, setRapidBillToggle] = useState(
    localStorage.getItem('rapidBillToggle') === 'true'
  );
  
  // Define initial form state
  const initialFormState = {
    hotelName: '',
    address: '',
    mobile: '',
    email: '',
    gst: '',
    license: '',
    logo: null,
    footer: '',
    UPI_ID: '', 
    bill_printer: '',
    kot_printer: '', 
    tax: 0,
    id: 'hotelData',
    payment_email:'',
    app_password:'',
    online_order_discounts:0,
    Price_online_order:0,
    deliveryCharges:0,
    minimum_preparation_time:0,
    online_payment_accepted:true,
    delivery_timing_from_2:0,
    delivery_timing_to_2:0,
    delivery_timing_from_1:0,
    delivery_timing_to_1:0,
    // Add printer settings
    bill_printer_settings: {
      business_name_size: 14,  // Default size in px
      total_amount_size: 12,   // Default size in px
      font_size: 12,           // Default size in px
      items_name_size: 12,      // Default size in px
      QR_code_size: 75,        // Default size in mm
      show_logo: true,
      page_size: 75,
      logo_size: 80,
      spacing: 0,
      right:20,
    },
    kot_printer_settings: {
      business_name_size: 14,
      order_number_size: 12,
      font_size: 12,
      items_name_size: 12,
      show_logo: true,
      page_size: 75,
      logo_size: 80,
      right:40,
    }
  };

  // State management
  const [formData, setFormData] = useState(initialFormState);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  // Dialog Component
  const [alertDialog, setAlertDialog] = useState({ open: false, title: '', message: '' });
  const [confirmDialog, setConfirmDialog] = useState({ open: false, title: '', message: '', onConfirm: null, onCancel: null });
  const [priceFields, setPriceFields] = useState([]);
  const hotel_name = localStorage.getItem("hotel_name");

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

  // Handle form field changes
  //  useEffect(() => {
  //   const loadData = async () => {
  //     try {
  //       // console.log('Loading hotel info..getHotelInfo.');
  //       const data = JSON.parse(localStorage.getItem(hoteldata)) || initialFormState;
  //       // console.log('Loading hotel info..getHotelInfo.');
  //       if (data) {
  //         setFormData(data);
  //       } else {
  //         console.log('No existing data found, using defaults');
  //         setFormData(initialFormState);
  //       }
  //     } catch (err) {
  //       console.error('Error loading hotel info:', err);
  //     } finally {
  //       setIsLoading(false);
  //     }
  //   };

  //   loadData();
  // }, []);

  useEffect(() => {
    const loadData = async () => {
      try {
        const data = JSON.parse(localStorage.getItem(hoteldata)) || initialFormState;
        if (data) {
          setFormData(mergeWithDefaults(data));
        } else {
          console.log('No existing data found, using defaults');
          setFormData(initialFormState);
        }
      } catch (err) {
        console.error('Error loading hotel info:', err);
        setFormData(initialFormState);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
    getPriceKeysFromFirstMenuItem();

  }, []);

  const getPriceKeysFromFirstMenuItem = () => {
    try {
      // Get the menu data from localStorage
      const menuDataString = localStorage.getItem('menu');
      
      if (!menuDataString) {
        console.warn('No menu data found in localStorage');
        return [];
      }
      
      // Parse the menu data
      const menuData = JSON.parse(menuDataString);
      
      if (!Array.isArray(menuData) || menuData.length === 0) {
        console.warn('Menu data is empty or not an array');
        return [];
      }
      
      // Get the first menu item
      const firstMenuItem = menuData[0];
      
      // Find all keys that end with '_price' or contain 'price' in their name
      const priceKeys = Object.keys(firstMenuItem).filter(key => 
        key.toLowerCase().includes('price')
      );
      
      console.log('Price keys found:', priceKeys);
      setPriceFields(priceKeys);
      return priceKeys;
    } catch (error) {
      console.error('Error while reading price keys from localStorage:', error);
      return [];
    }
  };

  const handleNestedChange = (parent, field, value) => {
    setFormData(prev => ({
      ...prev,
      [parent]: {
        ...prev[parent],
        [field]: value
      }
    }));
  };
  
  
  const handleChange = (e) => {
    const { name, value, files } = e.target;
    
    if (name === 'logo') {
      if (files && files[0]) {
        const reader = new FileReader();
        reader.onload = () => {
          setFormData(prev => ({ ...prev, logo: reader.result }));
        };
        reader.onerror = () => {
          setError('Failed to read image file');
        };
        reader.readAsDataURL(files[0]);
      }
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleRemoveLogo = () => {
    setFormData(prev => ({
      ...prev,
      logo: null
    }));

    // Retrieve hotelData from localStorage and parse it into an object
    let hotelData = JSON.parse(localStorage.getItem("hoteldata"));

    // Check if hotelData exists
    if (hotelData) {
      // Remove the 'logo' key
      delete hotelData.logo;

      // Store the updated hotelData object back in localStorage
      localStorage.setItem("hoteldata", JSON.stringify(hotelData));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      console.log(formData)
      localStorage.setItem(hoteldata, JSON.stringify(formData))
      if (localStorage.getItem(hoteldata)){
        const tableData = localStorage.getItem('hoteldata') ? JSON.parse(localStorage.getItem('hoteldata')) : {};
        const role = localStorage.getItem('role') || 'cashier';
        
        if (role === "cashier") {
          try {
            window.electronAPI.sendData([
              { key: 'hotel_name', value:  tableData?.hotelName || 'N/A' },
              { key: 'bill_printer', value: tableData?.bill_printer || 'N/A'},
              { key: 'kot_printer', value: tableData?.kot_printer || 'N/A'},
            ]);
          } catch(error) {
            console.error("Electron API error:", error);
          }
        }

        //send to the server
        await sendUpdate(formData);
        // Dialog Component
        setAlertDialog({ open: true, title: 'Added Successfully' , message: "Warning: APP Re-lunch Required" });
      }else{
          // Dialog Component
        setAlertDialog({ open: true, title: 'Save failed' , message: 'Hotel Data Not Saved' });
      }
    } catch (err) {
      console.error('Error saving hotel info:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle navigation back
  const handleBack = () => {
    common_methods.navigate_to_home(navigate);
  };


  const mergeWithDefaults = (savedData) => {
    return {
      ...initialFormState,
      ...savedData,
      bill_printer_settings: {
        ...initialFormState.bill_printer_settings,
        ...(savedData?.bill_printer_settings || {})
      },
      kot_printer_settings: {
        ...initialFormState.kot_printer_settings,
        ...(savedData?.kot_printer_settings || {})
      }
    };
  };


  // send to the server
  const sendUpdate = async (hoteldata) => {
    try {
      if (!hoteldata) return;
      const payload = {
        hotelName: hotel_name,
        hoteldata,
      };

      console.log("payload", payload)

      const response = await fetch(`https://api2.nextorbitals.in/api/save_hotel_details.php?hotel_name=${hotel_name}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${localStorage.getItem("token") || ""}`,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      console.log("Items:", data);
      if (data.message !== 'Hotel settings saved successfully') {
        console.error("Items not added:", data);
      };
    } catch (error) {
      console.error("Error saving hotel settings:", error);
    }
  };



  if (isLoading) {
    return <div className="loading">Loading hotel information...</div>;
  }

  return (
    <div className="form-container">
      <div className="form-header">
        <h2>Hotel Information</h2>
        <button 
          className="back-button" 
          onClick={handleBack}
          disabled={isLoading}
        >
          ⬅ Back to Tables
        </button>
      </div>

      {/* Status messages */}
      {error && <div className="alert error">{error}</div>}
      {success && <div className="alert success">Hotel information saved successfully!</div>}

      <form onSubmit={handleSubmit} className="hotel-form">
        <div className="form-group">
          <label>Hotel Name*</label>
          <input
            type="text"
            name="hotelName"
            value={formData.hotelName}
            onChange={handleChange}
            required
            disabled={isLoading}
          />
        </div>

        <div className="form-group">
          <label>Address</label>
          <input
            type="text"
            name="address"
            value={formData.address}
            onChange={handleChange}
            disabled={isLoading}
          />
        </div>

        <div className="form-group">
          <label>Mobile Number</label>
          <input
            type="tel"
            name="mobile"
            value={formData.mobile}
            onChange={handleChange}
            // pattern="[0-9]{10}"
            disabled={isLoading}
          />
        </div>

        <div className="form-group">
          <label>Email</label>
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            disabled={isLoading}
          />
        </div>

        <div className="form-group">
          <label>GST Number</label>
          <input
            type="text"
            name="gst"
            value={formData.gst}
            onChange={handleChange}
            disabled={isLoading}
          />
        </div>

        <div className="form-group">
          <label>License Number</label>
          <input
            type="text"
            name="license"
            value={formData.license}
            onChange={handleChange}
            disabled={isLoading}
          />
        </div>

        <div className="form-group">
          <label>Receipt Footer Text</label>
          <input
            type="text"
            name="footer"
            value={formData.footer}
            onChange={handleChange}
            disabled={isLoading}
          />
        </div>

        <div className="form-group">
          <label>UPI ID</label>
          <input
            type="text"
            name="UPI_ID"
            value={formData.UPI_ID}
            onChange={handleChange}
            disabled={isLoading}
          />
        </div>

        <div className="form-group">
            <label>KOT Printer Name</label>
            <input
              type="text"
              name="kot_printer"
              value={formData.kot_printer}
              onChange={handleChange}
              disabled={isLoading}
            />
          </div>

          <div className="form-group">
            <label>Bill Printer Name</label>
            <input
              type="text"
              name="bill_printer"
              value={formData.bill_printer}
              onChange={handleChange}
              disabled={isLoading}
            />
          </div>


        <div className="form-group">
          <label>Tax%</label>
          <input
            type="text"
            name="tax"
            value={formData.tax}
            onChange={handleChange}
            disabled={isLoading}
          />
        </div>

        <div className="form-group">
          <label>Discounts for online order %</label>
          <input
            type="text"
            name="online_order_discounts"
            value={formData.online_order_discounts}
            onChange={handleChange}
            disabled={isLoading}
          />
        </div>

        <div className="form-group">
          <label>Price for online order</label>
          <select
            name="Price_online_order"
            value={formData.Price_online_order}
            onChange={handleChange}
            disabled={isLoading}
          >
            <option value="">Select a price</option>
            {priceFields.map((price, index) => (
              <option key={index} value={price}>
                {price}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label>Delivery Charges</label>
          <input
            type="text"
            name="deliveryCharges"
            value={formData.deliveryCharges}
            onChange={handleChange}
            disabled={isLoading}
          />
        </div>

        <div className="form-group">
          <label>Minimum Preparation Time (minutes)</label>
          <input
            type="text"
            name="minimum_preparation_time"
            value={formData.minimum_preparation_time}
            onChange={handleChange}
            disabled={isLoading}
          />
        </div>

        <div className="form-group">
          <label>Online Payment Accepted</label>
          <select
            name="online_payment_accepted"
            value={formData.online_payment_accepted}
            onChange={handleChange}
            disabled={isLoading}
          >
            <option value={true}>Yes</option>
            <option value={false}>No</option>
          </select>
        </div>

        <div className="form-group">
          <label>Delivery Timing From 1</label>
          <input
            type="time"
            name="delivery_timing_from_1"
            value={formData.delivery_timing_from_1 || "00:00"}
            onChange={handleChange}
            disabled={isLoading}
          />
        </div>

        <div className="form-group">
          <label>Delivery Timing To 1</label>
          <input
            type="time"
            name="delivery_timing_to_1"
            value={formData.delivery_timing_to_1 || "23:59"}
            onChange={handleChange}
            disabled={isLoading}
          />
        </div>

        <div className="form-group">
          <label>Delivery Timing From 2</label>
          <input
            type="time"
            name="delivery_timing_from_2"
            value={formData.delivery_timing_from_2 || "00:00"}
            onChange={handleChange}
            disabled={isLoading}
          />
        </div>

        <div className="form-group">
          <label>Delivery Timing To 2</label>
          <input
            type="time"
            name="delivery_timing_to_2"
            value={formData.delivery_timing_to_2 || "23:59"}
            onChange={handleChange}
            disabled={isLoading}
          />
        </div>

        <div className="form-group">
          <label>Rapid Bill Mode</label>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <label className="switch" style={{ marginLeft: '10px' }}>
              <input
                type="checkbox"
                checked={rapidBillToggle}
                onChange={(e) => {
                  const isChecked = e.target.checked;
                  setRapidBillToggle(isChecked);
                  localStorage.setItem('rapidBillToggle', isChecked);
                }}
              />
              <span className="slider round"></span>
            </label>
            <span style={{ marginLeft: '5px' }}>
              {rapidBillToggle ? 'On' : 'Off'}
            </span>
          </div>
        </div>

        
        <div className="form-group">
          <label>Hotel Logo</label>
          <input
            type="file"
            name="logo"
            accept="image/*"
            onChange={handleChange}
            disabled={isLoading}
          />
  
          {formData.logo && (
            <div className="logo-preview">
              <img src={formData.logo} alt="Hotel Logo Preview" />
              <button
                type="button"
                onClick={handleRemoveLogo}
                className="remove-logo-btn"
                disabled={isLoading}
              >
                Remove Logo
              </button>
            </div>
          )}
        </div>

          <section>
            <div className="form-group">
              <h3>Payment Setting</h3>

              <label>Email id</label>
              <input
                type="text"
                name="payment_email"
                value={formData.payment_email}
                onChange={handleChange}
                disabled={isLoading}
                style={{ marginBottom: '15px' }} // Add spacing below this input
              />

              <label>APP Password</label>
              <input
                type="text"
                name="app_password"
                value={formData.app_password}
                onChange={handleChange}
                disabled={isLoading}
                style={{ marginBottom: '15px' }} // Add spacing below this input
              />
              <label>Note:</label>
              Only payment transactions from services like PhonePe, Paytm, GPay, etc. are extracted.
              <p>Use an <a href="https://myaccount.google.com/apppasswords" target="_blank">App Password</a> if you have 2FA enabled.</p>
            </div>
          </section>


          <section>
            <div className="printer-settings">
              <h3>Bill Printer Settings</h3>
              <div className="setting-row">
                <label>Page Size (px)</label>
                <input
                  type="number"
                  name="bill_printer_settings.page_size"
                  value={formData.bill_printer_settings.page_size}  // Changed to match the name
                  onChange={(e) => handleNestedChange('bill_printer_settings', 'page_size', e.target.value)}
                  step="1"
                  placeholder="40-120px"
                />
              </div>

              <div className="setting-row">
                <label>Business Name Size (px)</label>
                <input
                  type="number"
                  name="bill_printer_settings.business_name_size"
                  value={formData.bill_printer_settings.business_name_size}
                  onChange={(e) => handleNestedChange('bill_printer_settings', 'business_name_size', e.target.value)}
                  step="1"
                  placeholder="Enter size (6-70px)"
                />
              </div>

              <div className="setting-row">
                <label>Total Amount Size (px)</label>
                <input
                  type="number"
                  name="bill_printer_settings.total_amount_size"
                  value={formData.bill_printer_settings.total_amount_size}
                  onChange={(e) => handleNestedChange('bill_printer_settings', 'total_amount_size', e.target.value)}
                  step="1"
                  placeholder="Enter size (6-70px)"
                />
              </div>

              <div className="setting-row">
                <label>Base Font Size (px)</label>
                <input
                  type="number"
                  name="bill_printer_settings.font_size"
                  value={formData.bill_printer_settings.font_size}
                  onChange={(e) => handleNestedChange('bill_printer_settings', 'font_size', e.target.value)}
                  step="1"
                  placeholder="Enter size (6-70px)"
                />
              </div>

              <div className="setting-row">
                <label>Items Name Size (px)</label>
                <input
                  type="number"
                  name="bill_printer_settings.items_name_size"
                  value={formData.bill_printer_settings.items_name_size}
                  onChange={(e) => handleNestedChange('bill_printer_settings', 'items_name_size', e.target.value)}
                  step="1"
                  placeholder="Enter size (6-70px)"
                />
              </div>

              <div className="setting-row">
                <label>QR Code Size (mm)</label>
                <input
                  type="number"
                  name="bill_printer_settings.QR_code_size"
                  value={formData.bill_printer_settings.QR_code_size}
                  onChange={(e) => handleNestedChange('bill_printer_settings', 'QR_code_size', e.target.value)}
                  step="1"
                  placeholder="Enter size (10-100mm)"
                />
              </div>
                <div className="setting-row">
                  <label>Logo Size (px)</label>
                  <input
                    type="number"
                    name="bill_printer_settings.logo_size"
                    value={formData.bill_printer_settings.logo_size}
                    onChange={(e) => handleNestedChange('bill_printer_settings', 'logo_size', e.target.value)}
                    step="1"
                    placeholder="px"
                  />
                </div>
                <div className="setting-row">
                  <label>Spacing Size (px)</label>
                  <input
                    type="number"
                    name="bill_printer_settings.spacing"
                    value={formData.bill_printer_settings.spacing}
                    onChange={(e) => handleNestedChange('bill_printer_settings', 'spacing', e.target.value)}
                    step="1"
                    placeholder="px"
                  />
                </div>
                <div className="setting-row">
                  <label>right spacing (px)</label>
                  <input
                    type="number"
                    name="bill_printer_settings.right"
                    value={formData.bill_printer_settings.right}
                    onChange={(e) => handleNestedChange('bill_printer_settings', 'right', e.target.value)}
                    step="1"
                    placeholder="px"
                  />
                </div>
            </div>
          </section>


          <section>
            <div className="printer-settings">
              <h3>KOT Printer Settings</h3>
              <div className="setting-row">
                <label>Page Size (px)</label>
                <input
                  type="number"
                  name="kot_printer_settings.page_size"
                  value={formData.kot_printer_settings.page_size}
                  onChange={(e) => handleNestedChange('kot_printer_settings', 'page_size', e.target.value)}
                  step="1"
                  placeholder="60-120px"
                />
              </div>
              <div className="setting-row">
                <label>Business Name Size (px)</label>
                <input
                  type="number"
                  name="kot_printer_settings.business_name_size"
                  value={formData.kot_printer_settings.business_name_size}
                  onChange={(e) => handleNestedChange('kot_printer_settings', 'business_name_size', e.target.value)}
                  step="1"
                  placeholder="6-70px"
                />
              </div>

              <div className="setting-row">
                <label>Order Number Size (px)</label>
                <input
                  type="number"
                  name="kot_printer_settings.order_number_size"
                  value={formData.kot_printer_settings.order_number_size}
                  onChange={(e) => handleNestedChange('kot_printer_settings', 'order_number_size', e.target.value)}
                  step="1"
                  placeholder="6-70px"
                />
              </div>

              <div className="setting-row">
                <label>Base Font Size (px)</label>
                <input
                  type="number"
                  name="kot_printer_settings.font_size"
                  value={formData.kot_printer_settings.font_size}
                  onChange={(e) => handleNestedChange('kot_printer_settings', 'font_size', e.target.value)}
                  step="1"
                  placeholder="6-70px"
                />
              </div>

              <div className="setting-row">
                <label>Items Name Size (px)</label>
                <input
                  type="number"
                  name="kot_printer_settings.items_name_size"
                  value={formData.kot_printer_settings.items_name_size}
                  onChange={(e) => handleNestedChange('kot_printer_settings', 'items_name_size', e.target.value)}
                  step="1"
                  placeholder="6-70px"
                />
              </div>
              <div className="setting-row">
                <label>Logo Size (px)</label>
                <input
                  type="number"
                  name="kot_printer_settings.logo_size"
                  value={formData.kot_printer_settings.logo_size}
                  onChange={(e) => handleNestedChange('kot_printer_settings', 'logo_size', e.target.value)}
                  step="1"
                  placeholder="px"
                />
              </div>
              <div className="setting-row">
                  <label>right spacing (px)</label>
                  <input
                    type="number"
                    name="kot_printer_settings.right"
                    value={formData.kot_printer_settings.right}
                    onChange={(e) => handleNestedChange('kot_printer_settings', 'right', e.target.value)}
                    step="1"
                    placeholder="px"
                  />
                </div>
            </div>
          </section>





        <button
          type="submit"
          className="submit-button"
          disabled={isLoading}
        >
          {isLoading ? 'Saving...' : 'Save Information'}
        </button>
      </form>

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

export default HotelInfoForm;