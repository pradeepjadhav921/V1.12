import React, { useState, useEffect, useMemo,useRef } from "react";
import { useNavigate } from "react-router-dom";
import { startSettlementListener } from './settlementListenerService.js'; // Import the disconnect func
import { startOrderListener} from './orderListenerService.js'; // Import the disconnect func
import { common_methods } from "./../utility/common_methods.jsx"

const EditMenu = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [searchID, setSearchID] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [showOtherCategoryInput, setShowOtherCategoryInput] = useState(false);
  const [modifiedItems, setModifiedItems] = useState([]);
  const [acMenu, setAcMenu] = useState([]);
  const [nonAcMenu, setNonAcMenu] = useState([]);
  const [parcel_price, setDilivaryPrice] = useState([]);
  const [online_price, setOnlineSellingPrice] = useState([]);
  const [workingItems, setWorkingItems] = useState([]);
  const [newItem, setNewItem] = useState({
    id: "",
    submenu: "",
    nonac_price: "",
    nonAcHalfPrice: "",
    ac_price: "",
    acHalfPrice: "",
    online_price: "",
    parcel_price: "",
    menu: "starter",
    itemvnv: null,
    description: "",
    available: null,
  });
  // Dialog Component
  const [alertDialog, setAlertDialog] = useState({ open: false, title: '', message: '' });
  const [confirmDialog, setConfirmDialog] = useState({ open: false, title: '', message: '', onConfirm: null, onCancel: null });
  


  // Get all unique categories from both menus
  const categories = useMemo(() => {
    const allItems = [...nonAcMenu, ...acMenu];
    const uniqueCategories = [...new Set(allItems.map(item => item.menu))];
    return ["All", ...uniqueCategories.sort((a, b) => a.localeCompare(b))];
  }, [nonAcMenu, acMenu]);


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

  



  // Load all 4 tyems of menu data on component mount
  useEffect(() => {
    const savedAcMenu = localStorage.getItem("acmenu");
    const savedNonAcMenu = localStorage.getItem("menu");
    // const savedDilivaryPrice = localStorage.getItem("parcel_price");
    // const savedOnlineSellingPrice = localStorage.getItem("online_price");

    setAcMenu(savedAcMenu ? JSON.parse(savedAcMenu) : []);
    setNonAcMenu(savedNonAcMenu ? JSON.parse(savedNonAcMenu) : []);
    // setDilivaryPrice(savedDilivaryPrice ? JSON.parse(savedDilivaryPrice) : []);
    // setOnlineSellingPrice(savedOnlineSellingPrice ? JSON.parse(savedOnlineSellingPrice) : []);
  }, []);

  // Apply all filters whenever menu or search terms change
  useEffect(() => {
    // Create a map to store merged items by ID
    const mergedItemsMap = new Map();

    // First process Non-AC items
    nonAcMenu.forEach(item => {
      mergedItemsMap.set(item.id, {
        ...item,
        ac_price: 0,
        acHalfPrice: 0,
      });
    });

    // Then merge with AC items
    acMenu.forEach(acItem => {
      const existingItem = mergedItemsMap.get(acItem.id);
      
      if (existingItem) {
        mergedItemsMap.set(acItem.id, {
          ...existingItem,
          ac_price: acItem.ac_price,
          acHalfPrice: acItem.acHalfPrice,
        });
      } else {
        // If only in AC menu
        mergedItemsMap.set(acItem.id, {
          ...acItem,
          nonac_price: 0,
          nonAcHalfPrice: 0,
        });
      }
    });
    

    // Convert map to array
    let filtered = Array.from(mergedItemsMap.values());

    // Apply search by name filter
    if (search) {
      filtered = filtered.filter(item => 
        item.submenu.toLowerCase().includes(search.toLowerCase())
      );
    }
    
    // Apply search by ID filter
    if (searchID) {
      filtered = filtered.filter(item => 
        item.id.toString().includes(searchID)
      );
    }
    
    // Apply category filter
    if (selectedCategory !== "All") {
      filtered = filtered.filter(item => 
        item.menu === selectedCategory
      );
    }
    setWorkingItems(filtered);
  }, [nonAcMenu, acMenu, search, searchID, selectedCategory]);


  // const handleLogout = () => {

  //   const billingHistory = localStorage.getItem("billingHistory");
  //   const hotelData = localStorage.getItem("hoteldata");
    
  //   localStorage.clear();
  //   sessionStorage.clear();

  //   localStorage.setItem("billingHistory", billingHistory);
  //   localStorage.setItem("hoteldata", hotelData);

  //   navigate("/");
  // };


  // Handle inline edits
  

  const fetchTableAndMenuData = async () => {
    try {
      const hotel_name = localStorage.getItem("hotel_name");
      if (!hotel_name) {
        console.error("Hotel name not found in localStorage");
      }
      const [tableRes, menuRes, acmenuRes] = await Promise.all([
        fetch(`https://api2.nextorbitals.in/api/get_tables.php?hotel_name=${hotel_name}`),
        fetch(`https://api2.nextorbitals.in/api/get_menu.php?hotel_name=${hotel_name}&menutype=nonac`),
        fetch(`https://api2.nextorbitals.in/api/get_menu.php?hotel_name=${hotel_name}&menutype=ac`),
      ]);

      const tableData = await tableRes.json();
      const menuData = await menuRes.json();
      const acmenuData = await acmenuRes.json();
      
      // await initDB();  //initialization indexdb
      console.log("tableData",tableData.data,"menuData",menuData.data,"acmenuData",acmenuData.data);
      localStorage.setItem("tables", JSON.stringify(tableData.data));
      localStorage.setItem("menu", JSON.stringify(menuData.data));
      localStorage.setItem("acmenu", JSON.stringify(acmenuData.data));
    } catch (error) {
      console.error("Error fetching table and menu data:", error);
    }
  };

  
  const handleEdit = (id, field, value) => {
    setWorkingItems(prevMenu =>
      prevMenu.map(item => {
        if (item.id === id) {
          const updatedItem = {
            ...item,
            [field]: ["nonac_price", "online_price", "ac_price", "parcel_price", "available"].includes(field) 
              ? Number(value) || 0 
              : value,
          };
  
          // Track modifications - only if the value has actually changed
          const originalValue = item[`original${field.charAt(0).toUpperCase()}${field.slice(1)}`];
          const currentValue = updatedItem[field];
          // console.log("originalValue", originalValue, "currentValue", currentValue)
          if (originalValue !== currentValue) {
            setModifiedItems(prev => {
              const existing = prev.find(i => i.id === id);
              if (existing) {
                console.log("Updating existing modified item:", id, updatedItem,existing);
                return prev.map(i => (i.id === id ? updatedItem : i));
              }
              return [...prev, updatedItem];
            });
          } else {
            // If value matches original, remove from modified items if it was there
            setModifiedItems(prev => prev.filter(i => i.id !== id));
          }
          
          return updatedItem;
        }
        return item;
      })
    );
  };

  // Update modified items
  const updateModifiedItems = async () => {
    if (modifiedItems.length === 0) {
      // Dialog Component
      setAlertDialog({ open: true, title: "No changes", message: "No changes to save!" });
      return;
    }
  
    try {
      const hotel_name = localStorage.getItem("hotel_name");
      if (!hotel_name) throw new Error("Hotel name not found");
  
      // Separate AC and Non-AC items
      const itemtype = ['ac'];
      const acItems = [];
      const nonAcItems = [];
  
      for (const type of itemtype) {
        for (const item of modifiedItems) {
          const itemData = {
            id: item.id,
            menu: item.menu,
            submenu: item.submenu,
            // half_price: type === "ac" ? Number(item.acHalfPrice) || 0 : Number(item.half_price) || 0,
            // full_price: type === "ac" ? Number(item.ac_price) || 0 : Number(item.full_price) || 0,
            nonac_price: Number(item.nonac_price) || 0,
            ac_price: Number(item.ac_price) || 0,
            online_price: Number(item.online_price) || 0,
            parcel_price: Number(item.parcel_price) || 0,
            itemvnv: item.itemvnv || 0,
            description: item.description || "",
            available: Number(item.available) || 0,
          };
    
          if (type === 'ac') {
            acItems.push(itemData);
          } else {
            nonAcItems.push(itemData);
          }
        }
      }
      // console.log("ac",acItems,'nonac',nonAcItems)
  
      let successfulUpdates = 0;
  

      // send to the server
      const sendUpdate = async (menu_type, menuItems) => {
        try {
          if (menuItems.length === 0) return;
    
          const payload = {
            hotel_name,
            menu_type,
            menuItems,
          };

          console.log("payload", payload)

          const response = await fetch("https://api2.nextorbitals.in/api/add_item.php", {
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
          if (data.message === "Menu items added/updated successfully.") {
            successfulUpdates += menuItems.length;

            setTimeout(async () => {
              try {
                await fetchTableAndMenuData();
                // window.location.reload();
              } finally {
                //setLoading(false);
              }
            }, 2000); // 2 seconds delay
          } else {
            console.error("Items not added:", data);
          };
        } catch (error) {
          
        }
      };
  
      
      // First send Non-AC items
      await sendUpdate("nonac", nonAcItems);
  
      // Then send AC items
      await sendUpdate("ac", acItems);
  
      if (successfulUpdates > 0) {
        
        // Dialog Component
        setAlertDialog({ open: true, title: 'updated successfully!', message: `${successfulUpdates} items updated successfully!` });
        setModifiedItems([])
        
        // Dialog Component
        setAlertDialog({ open: true, title:"Warning" , message: "Warning: Re-login Required" });
        
        // handleLogout();
        // window.location.reload();
      } else {
        throw new Error("All updates failed");
      }
  
    } catch (error) {
      console.error("Save operation failed:", error);
      // Dialog Component
      setAlertDialog({ open: true, title: 'Save failed' , message: `❌ Save failed: ${error.message}` });
      // window.location.reload();
    }
  };
  

  // Handle category selection change
  const handleCategoryChange = (e) => {
    const value = e.target.value;
    if (value === "Other") {
      setShowOtherCategoryInput(true);
      setNewItem({ ...newItem, menu: "" });
    } else {
      setShowOtherCategoryInput(false);
      setNewItem({ ...newItem, menu: value });
    }
  };

  // Add new menu item
  const addNewItem = async () => {

    console.log("add items", newItem)
    
    if (!newItem.id || !newItem.menu || !newItem.submenu || !newItem.nonac_price) {
    // Dialog Component
      setAlertDialog({ open: true, title: 'Save failed' , message: "Please fill all required fields (ID, Category, Item Name, and Full Price)" });
      return;
    }

    try {
      const hotel_name = localStorage.getItem("hotel_name");
      if (!hotel_name) throw new Error("Hotel name not found");

      console.log("hotel_name",newItem.itemvnv,Number(newItem.itemvnv),newItem.itemvnv === null,newItem.itemvnv === null ? 1 : 0)
      // Add to Non-AC if price given
      const nonAcPayload = {
        hotel_name,
        menu_type: "nonac",
        menuItems: [{
          id: newItem.id,
          menu: newItem.menu,
          submenu: newItem.submenu,
          half_price: Number(newItem.nonAcHalfPrice) || 0,
          nonac_price: Number(newItem.nonac_price) || 0,
          ac_price: Number(newItem.ac_price) || 0,
          online_price: Number(newItem.online_price) || 0,
          parcel_price: Number(newItem.parcel_price) || 0,
          itemvnv: newItem.itemvnv === null ? 1 : 0,
          description: newItem.description || "",
          available: newItem.available === null ? 1 : 0,
        }],
      };

      console.log("add_nonAcPayload",nonAcPayload)
      await fetch("https://api2.nextorbitals.in/api/add_item.php", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${localStorage.getItem("token") || ""}`,
        },
        body: JSON.stringify(nonAcPayload),
      });
      

      // Dialog Component
      setAlertDialog({ open: true, title: 'Added Successfully' , message: "Warning: Re-login Required" });
      // window.location.reload();

      setTimeout(async () => {
        try {
          await fetchTableAndMenuData();
          // window.location.reload();
        } finally {
          //setLoading(false);
        }
      }, 2000); // 2 seconds delay
    } catch (error) {
      console.error("Failed to add item:", error);
      // Dialog Component
      setAlertDialog({ open: true, title: 'Save failed' , message: `❌ Failed to add item: ${error.message}` });
    }
  };


  // Delete items
  const deleteItem = async (id) => {
    if (!window.confirm(`Are you sure you want to delete this ${id} item?`)) return;

    try {
      const hotel_name = localStorage.getItem("hotel_name");
      if (!hotel_name) throw new Error("Hotel name not found");

      const payload = {
        hotel_name,
        id,
      };

      console.log("delete",payload)

      const response = await fetch("https://api2.nextorbitals.in/api/delete_item.php", {
        method: "DELETE",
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
      if (data.message === "menu item deleted successfully") {
        // Dialog Component
        setAlertDialog({ open: true, title: 'Added Successfully' , message: "Warning: Re-login Required" });
        setTimeout(async () => {
          try {
            await fetchTableAndMenuData();
            window.location.reload();
          } finally {
            //setLoading(false);
          }
        }, 2000); // 2 seconds delay
      } else {
        console.error("Item not deleted properly:", data);
        throw new Error(data.message || "Delete failed");
      }

    } catch (error) {
      console.error(`Failed to delete item ${id}:`, error);
      // Dialog Component
      setAlertDialog({ open: true, title: 'Delete failed' , message: `❌ Failed to delete item: ${error.message}` });
      
    }
  };


  // Back button handler
  const handleBack = () => {
    common_methods.navigate_to_home(navigate);
  };

  return (
    <div style={styles.container}>
      <h2 style={styles.heading}>🍽️ Edit Menu</h2>
      <button className="back-button" onClick={handleBack} style={styles.backbutton}>⬅ Back to Tables</button>

      <div style={styles.filterContainer}>
        <input
          type="text"
          placeholder="🔍 Search by name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={styles.searchBar}
        />
        <input
          type="text"
          placeholder="🔍 Search by ID..."
          value={searchID}
          onChange={(e) => setSearchID(e.target.value)}
          style={styles.searchBar}
        />
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          style={styles.categoryFilter}
        >
          {categories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
      </div>

      <div style={styles.addItemForm}>
        <div style={{ display: "flex", gap: "5px", alignItems: "center" }}>
          <select
            value={showOtherCategoryInput ? "Other" : newItem.menu}
            onChange={handleCategoryChange}
            style={styles.input}
          >
            {categories.filter((c) => c !== "All").map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
            <option value="Other">Other</option>
          </select>

          {showOtherCategoryInput && (
            <input
              type="text"
              placeholder="Enter custom category"
              value={newItem.menu}
              onChange={(e) => setNewItem({ ...newItem, menu: e.target.value })}
              style={styles.input}
            />
          )}
        </div>
        <input
          type="text"
          placeholder="Item ID"
          value={newItem.id}
          onChange={(e) => setNewItem({ ...newItem, id: e.target.value })}
          style={styles.input}
        />
        <input
          type="text"
          placeholder="Item name"
          value={newItem.submenu}
          onChange={(e) => setNewItem({ ...newItem, submenu: e.target.value })}
          style={styles.input}
        />
        {/* <input
          type="number"
          placeholder="Non-AC Half price (₹)"
          value={newItem.nonAcHalfPrice}
          onChange={(e) => setNewItem({ ...newItem, nonAcHalfPrice: e.target.value })}
          style={styles.input}
        /> */}
        <input
          type="number"
          placeholder="Non-AC Full Price (₹)"
          value={newItem.nonac_price}
          onChange={(e) => setNewItem({ ...newItem, nonac_price: e.target.value })}
          style={styles.input}
        />
        {/* <input
          type="number"
          placeholder="AC Half price (₹)"
          value={newItem.acHalfPrice}
          onChange={(e) => setNewItem({ ...newItem, acHalfPrice: e.target.value })}
          style={styles.input}
        /> */}
        <input
          type="number"
          placeholder="AC Full Price (₹)"
          value={newItem.ac_price}
          onChange={(e) => setNewItem({ ...newItem, ac_price: e.target.value })}
          style={styles.input}
        />
        <input
          type="number"
          placeholder="Online selling price (₹)"
          value={newItem.online_price}
          onChange={(e) => setNewItem({ ...newItem, online_price: e.target.value })}
          style={styles.input}
        />
        <input
          type="number"
          placeholder="Dilivary(parcel) price (₹)"
          value={newItem.parcel_price}
          onChange={(e) => setNewItem({ ...newItem, parcel_price: e.target.value })}
          style={styles.input}
        />
        <input
          type="text"
          placeholder="Item description"
          value={newItem.description}
          onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
          style={styles.input}
        />
        <select
          value={newItem.itemvnv}
          onChange={(e) => setNewItem({ ...newItem, itemvnv: Number(e.target.value) })}
          style={styles.input}
        >
          <option value={1}>Veg</option>
          <option value={0}>Non Veg</option>
        </select>
        <select
          value={newItem.available}
          onChange={(e) => setNewItem({ ...newItem, available: Number(e.target.value) })}
          style={styles.input}
        >
          <option value={1}>Available</option>
          <option value={0}>Unavailable</option>
        </select>
        <button onClick={addNewItem} style={styles.addButton}>
          ➕ Add
        </button>
      </div>

      <div style={styles.scrollableTable}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>Available</th>
              <th style={styles.th}>ID</th>
              <th style={styles.th}>Item Name</th>
              <th style={styles.th}>Category</th>
              <th style={styles.th}>Non-AC Full (₹)</th>
              <th style={styles.th}>AC Full (₹)</th>
              <th style={styles.th}>Online Selling Price (₹)</th>
              <th style={styles.th}>Dilivary(parcel) Price (₹)</th>
              <th style={styles.th}>Item type</th>
              <th style={styles.th}>Description</th>
              <th style={styles.th}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {workingItems.length > 0 ? (
              workingItems.map((item) => (
                <tr key={`${item.id}`}>
                  <td>
                    <select
                      value={item.available}
                      onChange={(e) => handleEdit(item.id, "available", Number(e.target.value))}
                      style={{ ...styles.input, width: "100px" }}
                    >
                      <option value={1}>Available</option>
                      <option value={0}>Unavailable</option>
                    </select>
                  </td>
                  <td>
                    <input 
                      type="text" 
                      value={item.id} 
                      readOnly 
                      style={{ ...styles.input, width: "30px" }} 
                    />
                  </td>
                  <td>
                    <input
                      type="text"
                      value={item.submenu || ""}
                      onChange={(e) => handleEdit(item.id, "submenu", e.target.value)}
                      style={styles.input}
                    />
                  </td>
                  <td>
                    <select
                      value={item.menu}
                      onChange={(e) => handleEdit(item.id, "menu", e.target.value)}
                      style={styles.input}
                    >
                      {categories.filter(c => c !== "All").map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    {/* half_price (Non-AC) */}
                    <input
                      type="number"
                      value={item.nonac_price || ''}
                      onChange={(e) => handleEdit(item.id, "nonac_price", e.target.value)}
                      style={styles.numinput}
                    />
                  </td>
                  <td>
                    {/* full_price (Non-AC) */}
                    <input
                      type="number"
                      value={item.ac_price || ''}
                      onChange={(e) => handleEdit(item.id, "ac_price", e.target.value)}
                      style={styles.numinput}
                    />
                  </td>
                  <td>
                    {/* acHalfPrice (AC) */}
                    <input
                      type="number"
                      value={item.online_price || ''}
                      onChange={(e) => handleEdit(item.id, "online_price", e.target.value)}
                      style={styles.numinput}
                    />
                  </td>
                  <td>
                    {/* ac_price (AC) */}
                    <input
                      type="number"
                      value={item.parcel_price || ''}
                      onChange={(e) => handleEdit(item.id, "parcel_price", e.target.value)}
                      style={styles.numinput}
                    />
                  </td>
                  <td>
                    <select
                      value={item.itemvnv}
                      onChange={(e) => handleEdit(item.id, "itemvnv", Number(e.target.value))}
                      style={{ ...styles.input, width: "100px" }}
                    >
                      <option value={1}>Veg</option>
                      <option value={0}>NonVeg</option>
                    </select>
                  </td>
                    <td>
                    <input
                      type="text"
                      value={item.description || ""}
                      onChange={(e) => handleEdit(item.id, "description", e.target.value)}
                      style={styles.input}
                    />
                  </td>
                  <td>
                    <button 
                      onClick={() => deleteItem(item.id)} 
                      style={styles.deleteButton}
                    >
                      🗑️
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="10" style={styles.noItemsMessage}>
                  No items match your search or filter criteria
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <button 
        style={{
          ...styles.saveButton,
          backgroundColor: modifiedItems.length > 0 ? "green" : "gray",
          cursor: modifiedItems.length > 0 ? "pointer" : "not-allowed",
          boxShadow: modifiedItems.length > 0 ? "0px 5px 10px rgba(0, 128, 0, 0.3)" : "none"
        }} 
        onClick={updateModifiedItems}
        disabled={modifiedItems.length === 0}
      >
        💾 Save Changes ({modifiedItems.length})
      </button>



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

const styles = {
  backbutton: {
    padding: "10px 15px",
    background: "#007BFF",
    color: "white",
    border: "none",
    borderRadius: "5px",
    cursor: "pointer",
    fontSize: "16px",
    position: "absolute",
    top: "20px",
    right: "20px",
  },
  container: {
    width: "100%",
    maxWidth: "1100px",
    margin: "20px auto",
    padding: "20px",
    borderRadius: "10px",
    background: "#fff",
    boxShadow: "0px 5px 15px rgba(0, 0, 0, 0.2)",
    textAlign: "center",
    position: "relative",
  },
  heading: {
    fontSize: "26px",
    color: "#333",
    marginBottom: "15px",
  },
  filterContainer: {
    display: "flex",
    gap: "10px",
    marginBottom: "15px",
    flexWrap: "wrap",
    maxWidth: "70rem"
  },
  searchBar: {
    flex: 2,
    padding: "10px",
    fontSize: "16px",
    border: "2px solid #ddd",
    borderRadius: "5px",
    minWidth: "150px",
  },
  categoryFilter: {
    flex: 1,
    padding: "10px",
    fontSize: "16px",
    border: "2px solid #ddd",
    borderRadius: "5px",
    minWidth: "150px",
  },
  addItemForm: {
    display: "flex",
    gap: "10px",
    marginBottom: "15px",
    flexWrap: "wrap",
    alignItems: "center",
  },
  input: {
    padding: "8px",
    fontSize: "16px",
    border: "2px solid #ddd",
    borderRadius: "5px",
    minWidth: "60px",
    userSelect: 'text',
  },
  numinput: {
    padding: "8px",
    fontSize: "16px",
    border: "2px solid #ddd",
    borderRadius: "5px",
    maxWidth: "85px",
    userSelect: 'text',
  },
  th: {
    padding: "8px",
    fontSize: "15px",
    fontWeight: "bold",
    backgroundColor: "#f2f2f2",
  },
  addButton: {
    padding: "8px 15px",
    background: "#4CAF50",
    color: "white",
    border: "none",
    borderRadius: "5px",
    cursor: "pointer",
    fontSize: "16px",
  },
  scrollableTable: {
    maxHeight: "500px",
    overflowY: "auto",
    border: "1px solid #ddd",
    borderRadius: "5px",
    marginBottom: "15px",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
  },
  noItemsMessage: {
    textAlign: "center",
    padding: "20px",
    color: "#666",
    fontStyle: "italic",
  },
  deleteButton: {
    padding: "5px 10px",
    background: "#ff4444",
    color: "white",
    border: "none",
    borderRadius: "5px",
    cursor: "pointer",
  },
  saveButton: {
    padding: "12px 18px",
    fontSize: "18px",
    color: "white",
    border: "none",
    borderRadius: "8px",
    transition: "0.3s",
  }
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


export default EditMenu;