// db.js
export function initDB1() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('SettlementDB', 1);  // Changed DB name

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('settlementHistory')) {  // Changed store name
        const store = db.createObjectStore('settlementHistory', { keyPath: 'id' });  // Changed store name
        // Add index for pending sync items if needed
        store.createIndex('syncStatus', 'syncStatus', { unique: false });
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      reject('Error initializing IndexedDB');
    };
  });
}
export function saveSettlementData(billhis,wsdata,hotel_name,role) {
  return new Promise(async (resolve, reject) => {
    try {
      console.log("billhis in save settlement ",billhis)
     
      if (navigator.onLine) {
          await new Promise((resolveWs, rejectWs) => {
              const ws = new WebSocket(`wss://server1.nextorbitals.in/settlement?hotel_name=${hotel_name}&role=${role}`);
              
              // Set a 10-second timeout
              // const timeout = setTimeout(() => {
              //   console.log("WebSocket connection timeout after 10 seconds");
              //   ws.close(); // Close the connection if still open
              //   resolveWs(); // Resolve the promise (continue to IndexedDB)
              // }, 10000); // 10 seconds

              ws.onopen = () => {
                console.log("WebSocket connected, sending data");
                //clearTimeout(timeout); // Cancel the timeout
                ws.send(wsdata);
                ws.close();
                resolveWs();
              };
              
              ws.onerror = (error) => {
                //clearTimeout(timeout); // Clean up timeout on error
                console.error("WebSocket error:", error);
                rejectWs(error);
              };
              
              // ws.onclose = (event) => {
              //   clearTimeout(timeout); // Clean up timeout on close
              //   if (!event.wasClean && !timeout._called) {
              //     console.error("WebSocket closed unexpectedly:", event);
              //     rejectWs(new Error("WebSocket closed unexpectedly"));
              //   }
              // };
            }).catch(error => {
              console.log("WebSocket failed, falling back to offline:", error);
              // Continue execution (will fall through to IndexedDB)
            });
            
            console.log("WebSocket attempt completed (success or timeout)");
          }
      
    } catch (error) {
      console.log(error.message)
      reject(error.message);
    }finally{
        console.log("inside finally")

        console.log("billhis in save settlement finally",billhis.section)



         const db = await initDB1();
        const transaction = db.transaction('settlementHistory', 'readwrite');
        const store = transaction.objectStore('settlementHistory');

      try{
        if (billhis.section.includes("edit")) {
                const deleteRequest = store.delete(parseInt(billhis.id, 10));

                deleteRequest.onsuccess = () => {
                  console.log(`Record with ID ${billhis.id} deleted successfully.`);
                };

                deleteRequest.onerror = (event) => {
                  console.error('Error deleting record:', event.target.error);
                };
              }
            }
            catch(e)
            {
              
            }
        const id11 = parseInt(billhis.id, 10);
        // Add syncStatus flag for later synchronization
        const offlineData = {
          ...billhis,
          id:id11 , // or use a UUID generator
          syncStatus: 'pending',
          wsAttempted: false // Flag to indicate WS wasn't attempted offline
        };
        
        const request = store.add(offlineData);
        console.log("Saving to IndexedDB",offlineData)
        
        request.onsuccess = () => {
          console.log("Data saved to IndexedDB successfully");
          resolve({ saved: true, source: 'indexeddb' });

          if (navigator.onLine) {
                syncPendingSettlements()
          }
        };
        
        request.onerror = () => {
          reject('Error saving to IndexedDB');
          console.log("Error saving to IndexedDB")
        };
      resolve({ saved: true, source: 'indexeddb' });
    }
  });
}

// Update the syncPendingSettlements function to use data parameters
export async function syncPendingSettlements() {
  if (!navigator.onLine) return;

  try {
    const db = await initDB1();
    
    // Process items one at a time in separate transactions
    for (const item of await getAllPendingItems(db)) {
      try {
        //console.log("Pending item ",item)
        await processSettlementItem(db, item);
      } catch (error) {
        console.error('Sync failed for settlement', item.id, error);
      }
    }
  } catch (error) {
    console.error('Settlement sync error:', error);
  }
}

async function getAllPendingItems(db) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('settlementHistory', 'readonly');
    const store = transaction.objectStore('settlementHistory');
    const index = store.index('syncStatus');
    
    const range = IDBKeyRange.bound('failed', 'pending');
    const request = index.getAll(range);
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function getAllSettlementHistory(db) {
  if (!db) {
    throw new Error('Database instance is required');
  }

  return new Promise((resolve, reject) => {
    try {
      const transaction = db.transaction('settlementHistory', 'readonly');
      const store = transaction.objectStore('settlementHistory');
      
      const request = store.getAll();
      
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
      
      transaction.onerror = () => reject(transaction.error);
    } catch (error) {
      reject(new Error(`Failed to get settlement history: ${error.message}`));
    }
  });
}


// async function processSettlementItem(db, item) {
//   // One transaction to rule them all
//   const transaction = db.transaction('settlementHistory', 'readwrite');
//   const store = transaction.objectStore('settlementHistory');

//   try {
//     // Send API call
//     const response = await fetch("https://api2.nextorbitals.in/api/billing_history.php", {
//       method: 'POST',
//       headers: {
//         'Content-Type': 'application/json',
//       },
//       body: JSON.stringify(item),
//     });

//     if (!response.ok) throw new Error('API request failed');

//     // Now update the item within the same transaction
//     await new Promise((resolve, reject) => {
//       const getRequest = store.get(item.id);

//       getRequest.onsuccess = (e) => {
//         const existingItem = e.target.result;

//         if (!existingItem) {
//           console.warn(`Item ${item.id} not found for status update.`);
//           return resolve(); // Gracefully skip
//         }

//         const updatedItem = {
//           ...existingItem,
//           syncStatus: 'completed',
//           lastSynced: new Date().toISOString(),
//         };

//         const putRequest = store.put(updatedItem);

//         putRequest.onsuccess = () => {
//           console.log("Item updated successfully:", updatedItem);
//           resolve();
//         };

//         putRequest.onerror = () => {
//           console.error("Error putting updated item:", putRequest.error);
//           reject(putRequest.error);
//         };
//       };

//       getRequest.onerror = () => {
//         console.error("Error getting item:", getRequest.error);
//         reject(getRequest.error);
//       };
//     });

//     // Wait for transaction to complete
//     await new Promise((resolve, reject) => {
//       transaction.oncomplete = () => {
//         console.log('Transaction complete');
//         resolve();
//       };
//       transaction.onerror = () => {
//         console.error('Transaction error:', transaction.error);
//         reject(transaction.error);
//       };
//       transaction.onabort = () => {
//         console.error('Transaction aborted:', transaction.error);
//         reject(transaction.error);
//       };
//     });

//   } catch (error) {
//     console.error('Error processing settlement item:', error);
//     throw error;
//   }

// }



    //   deleteRequest.onerror = () => {
    //     console.error('Delete failed:', deleteRequest.error);
    //     reject(deleteRequest.error);
    //   };
      
    //   // Add transaction error handler
    //   deleteTransaction.onerror = (event) => {
    //     console.error('Transaction error:', event.target.error);
    //     reject(event.target.error);
    //   };
   // });


//     console.log(`Synced settlement ${item.id}`);
//   } catch (error) {

//     throw error; // Re-throw to be caught by the caller
//   }
//}
// Listen for online event to trigger sync

// async function processSettlementItem(db, item) {
//   try {
//     // 1. First make the API call
//     const response = await fetch("https://api2.nextorbitals.in/api/billing_history.php", {
//       method: 'POST',
//       headers: {
//         'Content-Type': 'application/json',
//       },
//       body: JSON.stringify(item),
//     });

//     if (!response.ok) {
//       throw new Error(`API request failed with status ${response.status}`);
//     }

//     // 2. Update status in IndexedDB
//     await new Promise((resolve, reject) => {
//       const transaction = db.transaction('settlementHistory', 'readwrite');
//       const store = transaction.objectStore('settlementHistory');

//       // Use openCursor to reliably find the item
//       const request = store.openCursor();

//       request.onsuccess = (event) => {
//         const cursor = event.target.result;
//         if (cursor) {
//           // Check if this is the item we want
//           if (cursor.value.id === item.id) {
//             const currentItem = cursor.value;
//             const updatedItem = {
//               ...currentItem,
//               syncStatus: 'completed',
//               lastSynced: new Date().toISOString()
//             };

//             // Update the current cursor position
//             const updateRequest = cursor.update(updatedItem);
            
//             updateRequest.onsuccess = () => {
//               console.log('Successfully updated item:', updatedItem);
//               resolve();
//             };
//             updateRequest.onerror = (e) => {
//               console.error('Update failed:', e.target.error);
//               reject(e.target.error);
//             };
//           } else {
//             cursor.continue();
//           }
//         } else {
//           //reject(new Error(`Item ${item.id} not found in database`));
//         }
//       };

//       request.onerror = (event) => {
//         console.error('Cursor error:', event.target.error);
//         reject(event.target.error);
//       };

//       transaction.onerror = (event) => {
//         console.error('Transaction error:', event.target.error);
//         reject(event.target.error);
//       };
//     });

//     return true;
//   } catch (error) {
//     console.error(`Failed to process settlement ${item.id}:`, error);
    
//     // 3. Error handling - mark as failed
//     try {
//       await new Promise((resolve, reject) => {
//         const transaction = db.transaction('settlementHistory', 'readwrite');
//         const store = transaction.objectStore('settlementHistory');
//         const request = store.openCursor();

//         request.onsuccess = (event) => {
//           const cursor = event.target.result;
//           if (cursor) {
//             if (cursor.value.id === item.id) {
//               const updatedItem = {
//                 ...cursor.value,
//                 syncStatus: 'failed',
//                 lastError: error.message,
//                 retryCount: (cursor.value.retryCount || 0) + 1
//               };

//               cursor.update(updatedItem).onsuccess = () => resolve();
//             } else {
//               cursor.continue();
//             }
//           } else {
//             // If not found, add as new failed item
//             const newFailedItem = {
//               ...item,
//               syncStatus: 'failed',
//               lastError: error.message,
//               retryCount: 1
//             };
//             store.add(newFailedItem).onsuccess = () => resolve();
//           }
//         };

//         request.onerror = () => reject(request.error);
//         transaction.onerror = (event) => reject(event.target.error);
//       });
//     } catch (updateError) {
//       console.error('Failed to update error status:', updateError);
//     }

//     throw error;
//   }
// }

async function processSettlementItem(db, item) {
  try {
    // Step 1: Make API call
    const response = await fetch("https://api2.nextorbitals.in/api/billing_history.php", {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item),
    });

    if (!response.ok) throw new Error('API request failed');

    // Step 2: Use SINGLE transaction for get + put
    await new Promise((resolve, reject) => {
      const transaction = db.transaction('settlementHistory', 'readwrite');
      const store = transaction.objectStore('settlementHistory');

      const getRequest = store.get(item.id);
      getRequest.onsuccess = (e) => {
        const existingItem = e.target.result;
        if (!existingItem) {
          console.warn(`Item ${item.id} not found.`);
          return resolve();
        }

        const updatedItem = {
          ...existingItem,
          syncStatus: 'completed',
          lastSynced: new Date().toISOString(),
        };

        const putRequest = store.put(updatedItem);
        putRequest.onsuccess = () => {
          console.log("✅ Item updated in DB:", updatedItem);
          resolve();
        };
        putRequest.onerror = () => reject(putRequest.error);
      };

      getRequest.onerror = () => reject(getRequest.error);

      // Add transaction error handler
      transaction.onerror = (e) => {
        console.error("❌ Transaction failed:", e.target.error);
        reject(e.target.error);
      };
    });
  } catch (err) {
    console.error("❌ Error in processSettlementItem:", err);
  }



}

window.addEventListener('online', syncPendingSettlements);  // Updated function name