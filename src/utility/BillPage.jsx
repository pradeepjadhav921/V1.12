import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { initDB } from './db';
import { startSettlementListener } from './settlementListenerService.js'; // Import the disconnect func
import { startOrderListener} from './orderListenerService.js'; // Import the disconnect func
import './styles/BillPage.css';

const BillPage = () => {
  const { id } = useParams();
  const [billDetails, setBillDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchBill = async () => {
      try {
        setLoading(true);
        console.log("loaded bill ",id)
        const data = await getBillingDataById(id);
        console.log("loaded bill ",data)
        if (!data || !data.order_items) {
          throw new Error('Invalid bill data structure');
        }
        setBillDetails(data);
        setError(null);
      } catch (err) {
        console.error('Error fetching bill:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchBill();
  }, [id]);

  if (loading) {
    return <p className="loading-text">Loading bill details...</p>;
  }

  if (error) {
    return (
      <div className="error-container">
        <p className="error-text">{error}</p>
        <button className="back-btn" onClick={() => navigate('/sales-report')}>
          ← Back to Sales Report
        </button>
      </div>
    );
  }

  if (!billDetails || !billDetails.order_items) {
    return (
      <div className="error-container">
        <p className="error-text">Bill data is incomplete</p>
        <button className="back-btn" onClick={() => navigate('/sales-report')}>
          ← Back to Sales Report
        </button>
      </div>
    );
  }

  return (
   
    <div className="bill-container">
      <div className="bill-box">
        <h2 className="bill-heading">🧾 Bill Summary</h2>

        <div className="bill-meta">
          <p><strong>Table:</strong> {billDetails.section}-{billDetails.table}</p>
          <p><strong>Date/Time:</strong> {billDetails.date1} {billDetails.order_time}</p>
        </div>

        <div className="bill-items">
          <h3>Items Ordered:</h3>
          <ul>
            {billDetails.order_items?.map((item) => {
              const total = (Number(item.price) || 0) * (Number(item.quantity) || 1);
              return (
                <li key={item.id} className="bill-item">
                  <span>{item.submenu}</span>
                  <span>x {item.quantity}</span>
                  <span>₹{total.toFixed(2)}</span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="bill-total">
           <h3>Subtotal: ₹{parseInt(billDetails.total) + parseInt(billDetails.discountrs)}</h3>
          <h3>Discount: ₹{billDetails.discountrs}</h3>
          <h3>Total: ₹{billDetails.total}</h3>
        </div>

        <div className="bill-actions">
          <button className="back-btn" onClick={() => navigate('/sales-report')}>
            ← Back to Sales Report
          </button>
        </div>
      </div>
    </div>
  );
};

// async function getBillingDataById(orderId) {
//   console.log("getting bill by id ", orderId);
//   console.log("Searching for ID:", orderId, "Type:", typeof orderId);
//   const db = await initDB();
//   console.log("database connection established", db);

//   return new Promise((resolve, reject) => {
//     const transaction = db.transaction('settlementHistory', 'readonly');
//     const store = transaction.objectStore('settlementHistory');
//     const request = store.get(orderId);

//     request.onsuccess = () => {
//       console.log("request completed", request.result);
//       if (request.result) {
//         resolve(request.result);
//       } else {
//         reject(new Error(`No order found with ID: ${orderId}`));
//       }
//     };

//     request.onerror = () => {
//       console.error("request error", request.error);
//       reject(new Error('Error fetching bill data'));
//     };

//     transaction.onerror = (event) => {
//       console.error("transaction error", event.target.error);
//       reject(event.target.error);
//     };

//     // Ensure transaction doesn't complete too early
//     transaction.oncomplete = () => {
//       console.log("transaction completed");
//     };
//   });
// }

async function getBillingDataById(orderId) {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('settlementHistory', 'readonly');
      const store = tx.objectStore('settlementHistory');
      
      // Try both string and number versions
      const requests = [
        store.get(Number(orderId)),
        store.get(String(orderId))
      ];
      
      let found = false;
      
      requests.forEach(request => {
        request.onsuccess = () => {
          if (request.result && !found) {
            found = true;
            resolve(request.result);
          }
        };
      });
      
      tx.oncomplete = () => {
        if (!found) {
          reject(new Error(`No order found with ID: ${orderId}`));
        }
      };
      
      tx.onerror = (event) => {
        reject(event.target.error);
      };
    });
  } catch (error) {
    throw new Error(`Database error: ${error.message}`);
  }
}

export default BillPage;