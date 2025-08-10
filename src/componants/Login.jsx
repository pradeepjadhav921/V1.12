import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { autoLogout } from "../utility/autoLogout.jsx";
import useGmailFetcher from "../utility/payment_status.jsx"
import "./Login.css";
// import { openDB } from "idb";
import React from "react";
// import { saveHotelInfo, getHotelInfo, initDB, checkDBStatus } from '../utility/db.jsx';
import { settlementdisconnectWebSocket,startSettlementListener } from '../utility/settlementListenerService'; // Import the disconnect func
import { orderdisconnectWebSocket,startOrderListener } from '../utility/orderListenerService'; // Import the disconnect func
import { common_methods }  from "../utility/common_methods.jsx"

const Login = () => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [isHovered, setIsHovered] = useState(false);
  const [hotelInfo, setHotelInfo] = useState({});
  const navigate = useNavigate();
  const [rememberMe, setRememberMe] = useState(false); // New state for remember me checkbox
  const table = 'hoteldata'
  const schema = 'hotelInfoStore';
  const dbName = 'HotelAppDB';
   // Define initial form state
  //  const initialFormState = {
  //   hotelName: '',
  //   address: '',
  //   mobile: '',
  //   email: '',
  //   gst: '',
  //   license: '',
  //   logo: null,
  //   footer: '',
  //   UPI_ID: '', 
  //   bill_printer: '',
  //   kot_printer: '', 
  //   tax: 0,
  //   id: 'hoteldata' // Ensure ID matches what we use in DB
  // };
  // const [formData, setFormData] = useState(initialFormState);


  const { width, height } = useScreenDimensions();
 
  function useScreenDimensions() {
    const [dimensions, setDimensions] = useState({
      width: window.innerWidth,
      height: window.innerHeight
    });
   
    useEffect(() => {
      const handleResize = () => {
        setDimensions({
          width: window.innerWidth,
          height: window.innerHeight
        });
      };
   
      window.addEventListener('resize', handleResize);
      return () => window.removeEventListener('resize', handleResize);
    }, []);
   
    return dimensions;
  }


  // Load saved credentials on component mount
  useEffect(() => {
    const savedCredentials = localStorage.getItem("savedCredentials");
    if (savedCredentials) {
      const { username: savedUsername, password: savedPassword, rememberMe: savedRememberMe } = JSON.parse(savedCredentials);
      setUsername(savedUsername);
      setPassword(savedPassword);
      setRememberMe(savedRememberMe);
    }
    
    const interval = autoLogout(navigate);
    return () => clearInterval(interval);
  }, [navigate]);


  useEffect(() => {
    const interval = autoLogout(navigate);
    return () => clearInterval(interval);
  }, [navigate]);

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
      // console.log("tableData",tableData.data,"menuData",menuData.data,"acmenuData",acmenuData.data);
      localStorage.setItem("tables", JSON.stringify(tableData.data));
      localStorage.setItem("menu", JSON.stringify(menuData.data));
      localStorage.setItem("acmenu", JSON.stringify(acmenuData.data));
    } catch (error) {
      console.error("Error fetching table and menu data:", error);
    }
  };

  // const handleLogin = async (e) => {
  //   e.preventDefault();
  //   setIsLoading(true);
  //   setError("");
  //   try {
  //     const response = await fetch("https://api2.nextorbitals.in/api/login.php", {
  //       method: "POST",
  //       body: JSON.stringify({username,password}),
  //     });

  //     const extractHotelName = (username) => {
  //       const parts = username.split("_");
  //       if (parts.length >= 2) {
  //         return `${parts[0]}_${parts[1]}`;
  //       }
  //       return username;
  //     };
      
  //     const data = await response.json();
      
  //     if (data.success) {
  //       // Save credentials if "Remember Me" is checked
  //       if (rememberMe) {
  //         localStorage.setItem("savedCredentials", JSON.stringify({
  //           username,
  //           password,
  //           rememberMe: true
  //         }));
  //       } else {
  //         // Clear saved credentials if "Remember Me" is unchecked
  //         localStorage.removeItem("savedCredentials");
  //       }

  //       const hotelName = extractHotelName(username); 
  //       localStorage.setItem("loginTime", Date.now().toString());
  //       localStorage.setItem("hotel_name", hotelName);
  //       localStorage.setItem("role", data.role);
  //       startOrderListener();
  //       startSettlementListener();

  //       const tableData = localStorage.getItem('hoteldata') ? JSON.parse(localStorage.getItem('hoteldata')) : {};
  //       // console.log("hotel_data",tableData)
        
  //       if (data.role === "cashier") {
  //         try {
  //           window.electronAPI.sendData([
  //             { key: 'hotel_name', value: hotelName },
  //             { key: 'bill_printer', value: tableData?.bill_printer || 'N/A'},
  //             { key: 'kot_printer', value: tableData?.kot_printer || 'N/A'},
  //           ]);
  //         } catch(error) {
  //           console.error("Electron API error:", error);
  //         }
  //      }
      
  //       await fetchTableAndMenuData();  
  //       common_methods.navigate_to_home(navigate);

        
  //     } else {
  //       setError(data.message || "Invalid credentials");
  //     }
  //   } catch (err) {
  //     setError("Network error. Please try again.");
  //     console.error("Login error:", err);
  //   } finally {
  //     setIsLoading(false);
  //   }
  // };


const handleLogin = async (e) => {
  e.preventDefault();
  setIsLoading(true);
  setError("");

  const extractHotelName = (username) => {
    const parts = username.split("_");
    if (parts.length >= 2) {
      return `${parts[0]}_${parts[1]}`;
    }
    return username;
  };

  // Online scenario
  if (navigator.onLine) {
    try {
      const response = await fetch("https://api2.nextorbitals.in/api/login.php", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      //console.log("server response ",data)
       localStorage.setItem("savedCredentials1", JSON.stringify({
            username,
            password,
            expiry:data.expires_at

        }))

      if (data.success) {
         const saved = JSON.parse(localStorage.getItem("savedCredentials1"));
         const now = new Date();
          const createdDate = new Date(saved.expiry); // expires_at is actually the created_at date
          createdDate.setFullYear(createdDate.getFullYear() + 1); // Add 1 year

          if (now > createdDate) {
            setError("Account expired.Renew the subscription.");
            setIsLoading(false);
            return;
          }


       

        if (rememberMe) {
          localStorage.setItem("savedCredentials", JSON.stringify({
            username,
            password,
            rememberMe: true
          }));
        } else {
          //localStorage.removeItem("savedCredentials");
           
      }

        const hotelName = extractHotelName(username); 
        localStorage.setItem("loginTime", Date.now().toString());
        localStorage.setItem("hotel_name", hotelName);
        localStorage.setItem("role", data.role);

        startOrderListener();
        startSettlementListener();

        const tableData = localStorage.getItem('hoteldata') ? JSON.parse(localStorage.getItem('hoteldata')) : {};

        if (data.role === "cashier") {
          try {
            window.electronAPI.sendData([
              { key: 'hotel_name', value: hotelName },
              { key: 'bill_printer', value: tableData?.bill_printer || 'N/A' },
              { key: 'kot_printer', value: tableData?.kot_printer || 'N/A' },
            ]);
          } catch (error) {
            console.error("Electron API error:", error);
          }
        }

        await fetchTableAndMenuData();

        common_methods.navigate_to_home(navigate);

      } else {
        setError(data.message || "Invalid credentials");
      }
    } catch (err) {
      setError("Network error. Please try again.");
      console.error("Login error:", err);
    } finally {
      setIsLoading(false);
    }
  } else {
    // Offline scenario
    try {
      const saved = JSON.parse(localStorage.getItem("savedCredentials1"));
      if (saved && saved.username === username && saved.password === password) {

      
         const now = new Date();
          const createdDate = new Date(saved.expiry); // expires_at is actually the created_at date
          createdDate.setFullYear(createdDate.getFullYear() + 1); // Add 1 year

          if (now > createdDate) {
            setError("Account expired.Renew the subscription.");
            setIsLoading(false);
            return;
          }
        const hotelName = extractHotelName(username);
        localStorage.setItem("loginTime", Date.now().toString());
        localStorage.setItem("hotel_name", hotelName);
        localStorage.setItem("role", "cashier"); // assuming cashier; modify if role needs to be saved earlier

        // startOrderListener();
        // startSettlementListener();

        const tableData = localStorage.getItem('hoteldata') ? JSON.parse(localStorage.getItem('hoteldata')) : {};

        try {
          window.electronAPI.sendData([
            { key: 'hotel_name', value: hotelName },
            { key: 'bill_printer', value: tableData?.bill_printer || 'N/A' },
            { key: 'kot_printer', value: tableData?.kot_printer || 'N/A' },
          ]);
        } catch (error) {
          console.error("Electron API error (offline):", error);
        }

        //await fetchTableAndMenuData();
        common_methods.navigate_to_home(navigate);

      } else {
        setError("no saved data available for offline login.connect with internet for login");
      }
    } catch (err) {
      console.error("Offline login error:", err);
      setError("Offline login failed.");
    } finally {
      setIsLoading(false);
    }
  }
};






  return (
    <div className="login-container">
      <div className={`login-card ${isHovered ? 'hovered' : ''}`}
           onMouseEnter={() => setIsHovered(true)}
           onMouseLeave={() => setIsHovered(false)}>
        <div className="login-header">
          <h1>NextOrbitals</h1>
          <h3>Welcome Back</h3>
          <p>Please enter your credentials</p>
        </div>
        
        <form onSubmit={handleLogin} className="login-form">
          {error && <div className="error-message">{error}</div>}
          
          <div className="input-group">
            <input
              type="text"
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
            <span className="input-icon">👤</span>
          </div>
          
          <div className="input-group">
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <span className="input-icon">🔒</span>
          </div>

          {/* Add Remember Me checkbox */}
          <div className="remember-me">
            <input
              type="checkbox"
              id="rememberMe"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
            />
            <label htmlFor="rememberMe">Remember me</label>
          </div>
          
          <button
            type="submit"
            className={`login-button ${isLoading ? 'loading' : ''}`}
            disabled={isLoading}
			      onClick={() => {window.dispatchEvent(new Event("focusTablesGrid"));}}
          >
            {isLoading ? (
              <span className="spinner"></span>
            ) : (
              'Login'
            )}
          </button>
          <div 
            className="copyright">
            © {new Date().getFullYear()} All rights reserved - nextorbitals.in
        </div>
        </form>
      </div>
      
      <div className="login-background">
        <div className="shape shape-1"></div>
        <div className="shape shape-2"></div>
        <div className="shape shape-3"></div>
      </div>

      <div className="screen-size">
        Screen:- W:{width}px × H:{height}px
      </div>
    </div>


  );
};

export default Login;