// bill_print.jsx
import QRCode from 'qrcode';

export const BillPrint = {
  /**
   * Get business info from localStorage
   * @returns {Object} Business information
   */
  getBusinessInfo: () => {
    let hotelData = JSON.parse(localStorage.getItem("hoteldata"));
    const logo = BillPrint.getLogoData(hotelData);
    return {
      name: hotelData?.hotelName || "",
      address: hotelData?.address || "",
      phone: hotelData?.mobile || "",
      email: hotelData?.email || "",
      logo: logo || null,
      gstin: hotelData?.gst || "",
      footer: hotelData?.footer || "Thank you for visiting!",
      license: hotelData?.license || "",
      upi_id: hotelData?.UPI_ID || "",
      tax: hotelData?.tax || 0,
      bill_printer_settings: hotelData?.bill_printer_settings || {},
      kot_printer_settings: hotelData?.kot_printer_settings || {},
    };
  },

  /**
   * Process logo data
   * @param {Object} hotelData - Hotel data object
   * @returns {string} Processed logo data URL
   */
  getLogoData: (hotelData) => {
    if (!hotelData?.logo) return '';
    if (hotelData.logo.startsWith('data:image')) {
      return hotelData.logo;
    }
    return `data:image/png;base64,${hotelData.logo}`;
  },

  /**
   * Generate QR code for UPI payment
   * @param {string} upi_id - UPI ID
   * @param {string} name - Business name
   * @param {number} totalAmount - Total amount
   * @param {string} billNumber - Bill number
   * @returns {Promise<string|null>} QR code HTML or null
   */
  generateQRCode: async (upi_id, name, totalAmount, billNumber, bill_printer_settings) => {
    if (!upi_id) return null;
    
    const qrValue = `upi://pay?pa=${encodeURIComponent(upi_id)}&pn=${encodeURIComponent(name)}&am=${encodeURIComponent(totalAmount)}&tn=${billNumber}`;
    
    try {
      const qrCodeBase64 = await QRCode.toDataURL(qrValue, {
        width: 1000,
        errorCorrectionLevel: 'H',
      });
      return `<img src="${qrCodeBase64}" style="max-width: ${bill_printer_settings.QR_code_size || 75}px; display: block; margin: 0 auto;" />`;
    } catch (error) {
      console.error("Error generating QR code:", error);
      return '<div class="qr-code">QR Code Error</div>';
    }
  },

  /**
   * Generate HTML for cashier receipt
   * @param {Object} params - Receipt parameters
   * @param {Array} params.GroupedItems - Array of grouped items
   * @param {string} params.tableNumber - Table number
   * @param {number} params.totalAmount - Total amount
   * @param {number} params.subtotal - Subtotal amount
   * @param {number} params.discount - Discount percentage
   * @param {string} params.billNumber - Bill number
   * @param {string} params.BusinessDate - Business date
   * @returns {Promise<string>} HTML string for the receipt
   */
  generateCashierReceiptHTML: async ({
    GroupedItems,
    tableNumber,
    totalAmount,
    subtotal,
    discount,
    billNumber,
    BusinessDate
  }) => {
    const { name, address, phone, email, logo, gstin, footer, license, upi_id, tax, bill_printer_settings, kot_printer_settings } = BillPrint.getBusinessInfo();
    const qrCodeHTML = await BillPrint.generateQRCode(upi_id, name, totalAmount, billNumber, bill_printer_settings);

    const calculateTax = () => {
      return (subtotal * (tax / 100)).toFixed(0);
    };

    const logoHtml = logo
      ? `<img src="${logo}" style="max-width: 200px; max-height: ${bill_printer_settings.logo_size || 80}px; display: block; margin: 5px auto;" />`
      : `<div class="header center bold"></div>`;

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>Receipt</title>
        <style>
          @page { size: ${bill_printer_settings.page_size || 75}mm auto;
            margin: 0;
            padding-right: 0px;
            margin-right: 0px;
            }
          body {
            font-family: 'Arial Black', 'Courier New', monospace;
            font-size: ${bill_printer_settings.font_size || 12}px;
            width: ${bill_printer_settings.page_size || 75}mm;
            padding-right: ${bill_printer_settings.right || 75}px;
            margin-right: ${bill_printer_settings.right || 75}px;
          }
          .center { text-align: center; }
          .left { text-align: left; }
          .right { text-align: right; }
          .bold { font-weight: bold; }
          .divider { 
            border-top: 1px dashed #000; 
            margin: 0 0 ${bill_printer_settings.spacing || 0}px 0;
          }
          table { 
            width: 100%; 
            border-collapse: collapse;
            line-height: 1;
            margin-right: ${bill_printer_settings.right || 75}px;
            padding-right: ${bill_printer_settings.right || 75}px;
          }
          th, td { 
            padding: 1px 2px; /* Reduced vertical padding */
          }
          .footer { 
            margin-top: 5px; /* Reduced from 10px */
            font-size: 10px; 
            text-align: center;
            line-height: 1; /* Reduced line spacing */
          }
          .qr-code { 
            text-align: center; 
            margin: 0 0 ${bill_printer_settings.spacing || 0}px 0; /* Reduced from 10px */
          }
          /* Add these to reduce spacing between elements */
          div, p {
            margin: 0 0 ${bill_printer_settings.spacing || 0}px 0; /* Reduced from default */
            padding: 0;
          }
        </style>
      </head>
      <body>
        <div class="receipt" style="line-height: 1; text-align: left; padding-right: ${bill_printer_settings.right || 75}px; margin-right: ${bill_printer_settings.right || 75}px;">
          ${logoHtml || ''}
          <div style="font-family: 'Arial Black', sans-serif; text-align: center; font-weight: bold; font-size: ${bill_printer_settings.business_name_size || 14}px; margin-bottom: 2px;">${name}</div>
          ${address ? `<div class="left" style="margin-bottom: ${bill_printer_settings.spacing || 0}px;">Address: ${address}</div>` : ''}
          ${phone ? `<div class="left" style="margin-bottom: ${bill_printer_settings.spacing || 0}px;">Phone: ${phone}</div>` : ''}
          ${email ? `<div class="left" style="margin-bottom: ${bill_printer_settings.spacing || 0}px;">Email: ${email}</div>` : ''}
          ${gstin ? `<div class="left" style="margin-bottom: ${bill_printer_settings.spacing || 0}px;">GSTIN: ${gstin}</div>` : ''}
          ${license ? `<div class="left" style="margin-bottom: ${bill_printer_settings.spacing || 0}px;">License: ${license}</div>` : ''}
          <div class="divider"></div>
          <div class="left" style="margin-bottom: ${bill_printer_settings.spacing || 0}px;">BillNo: ${billNumber} | TableNo: ${tableNumber}</div>
          <div class="left" style="margin-bottom: ${bill_printer_settings.spacing || 0}px;">Date: ${BusinessDate}</div>
          <div class="divider"></div>
          <table>
            <thead>
              <tr>
                <th class="left">Item</th>
                <th>Qty</th>
                <th class="right">Price</th>
                <th class="right">Amt</th>
              </tr>
            </thead>
            <tbody>
              ${GroupedItems.map(item => `
                <tr style="line-height: 1.1;">
                  <td style="text-align: left; font-weight: bold; font-size: ${bill_printer_settings.items_name_size || 12}px; padding: 1px 2px;"><strong>${item.submenu}${item.portion === 'Half' ? ' (H)' : ''}</strong></td>
                  <td style="text-align: center; font-weight: bold; font-size: ${bill_printer_settings.items_name_size || 12}px; padding: 1px 2px;"><strong>${item.quantity}</strong></td>
                  <td style="text-align: center; font-weight: bold; font-size: ${bill_printer_settings.items_name_size || 12}px; padding: 1px 2px;"><strong>${item.price}</strong></td>
                  <td style="text-align: right; font-weight: bold; font-size: ${bill_printer_settings.items_name_size || 12}px; padding: 1px 2px;"><strong>${(item.price * item.quantity).toFixed(0)}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <div class="divider"></div>
          <div style="display: flex; justify-content: space-between; width: 100%; line-height: 1.1; margin: 2px 0;">
            ${Number(discount) !== 0 ? `<div style="flex: 0.5;">Discount: ${Number(discount).toFixed(0)}%</div>` : ''}
            ${Number(calculateTax()) !== 0 ? `<div style="flex: 0.3; text-align: center;">Tax: ₹${calculateTax()}</div>` : ''}
            <div style="flex: ${Number(discount) !== 0 ? 0.5 : 1}; text-align: right;">Subtotal: ₹${subtotal.toFixed(0)}</div>
          </div>
          <div class="divider"></div>
          <div style="display: flex; justify-content: space-between; width: 100%; line-height: 1.1; margin: 2px 0;">
            <div style="flex: 1; text-align: right; font-weight: bold; font-size: ${bill_printer_settings.total_amount_size || 12}px;"><strong>TOTAL: ₹${totalAmount.toFixed(0)}</strong></div>
          </div>
          ${qrCodeHTML ? `<div class="qr-code" style="line-height: 1;"><div>Scan to Pay</div>${qrCodeHTML}</div>` : ''}
          <div class="footer" style="line-height: 0;">${footer}</div>
        </div>
        <script>
          window.onload = () => {
            setTimeout(() => {
              window.print();
              setTimeout(() => window.close(), 500);
            }, 200);
          };
        </script>
      </body>
      </html>
    `;
  },



  /**
   * Generates HTML for a kitchen order ticket
   * @param {Object} params - Order parameters
   * @param {Object} params.orderData - Order metadata
   * @param {Array} params.itemsArray - Array of order items
   * @returns {string} HTML string for the kitchen ticket
   */
  generateKitchenTicketHTML: ({
      orderData = {},
      itemsArray = []
      }) => {
      // Safely get hotel data from localStorage with fallbacks
      const { name, address, phone, email, logo, gstin, footer, license, upi_id, tax, bill_printer_settings, kot_printer_settings } = BillPrint.getBusinessInfo();


      console.log("orderData in generateKitchenTicketHTML",orderData)
      console.log("orderData in generateKitchenTicketHTML",itemsArray)
      // Function to get current time in Kolkata timezone
      function getCurrentTimeInKolkata() {
          try {
          const options = {
              timeZone: 'Asia/Kolkata',
              hour: '2-digit',
              minute: '2-digit',
              hour12: true
          };
          return new Date().toLocaleTimeString('en-IN', options);
          } catch (error) {
          console.error("Error getting time:", error);
          return new Date().toLocaleTimeString();
          }
      }

  return ` <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Receipt</title>
      <style>
        @page { size: ${kot_printer_settings.page_size || 75}mm auto; margin: 0.2mm; }
        body {
          font-family: 'Arial Black';
          font-size: ${kot_printer_settings.font_size || 12}px;
          width: ${kot_printer_settings.page_size || 75}mm;
          margin: 0 0;
          padding: 1px;
          padding-right: ${kot_printer_settings.right || 20}px;
          margin-right: ${kot_printer_settings.right || 20}px;
        }
        .center { text-align: center; }
        .left { text-align: left; }
        .right { text-align: right; }
        .divider { border-top: 1px dashed #000; margin: 3px 0; }
        table { 
          width: 100%; 
          border-collapse: collapse;
          margin-right: ${kot_printer_settings.right || 20}px;
          padding-right: ${kot_printer_settings.right || 20}px;
        }
        th, td { padding: 1px 2px; }
        .order-info p { margin: 1px 0; }
        .footer { margin-top: 1px; font-size: 10px; text-align: center; }
      </style>
    </head>
    <body class="body" >
      <h2 style="font-family: 'Arial Black', sans-serif; text-align: center; font-weight: bold; font-size: ${bill_printer_settings.business_name_size || 12}px;">${name}</h2>
      <div class="order-info">
        <p>Section: ${orderData.section} | Table: ${orderData.table}</p>
        <p>Order ID: ${orderData.order_id} | Time: ${getCurrentTimeInKolkata()}</p>
        <p><strong>Remark: ${orderData.note}</strong></p>
      </div>
      <div class="divider"></div>
      <table>
        <thead>
          <tr>
            <th class="left">Item</th>
            <th style=" text-align: right; padding-right: ${kot_printer_settings.right || 40}px; margin-right: ${kot_printer_settings.right || 40}px;">Qty</th>
          </tr>
        </thead>
        <tbody>
          ${itemsArray.map(item => {
            // Start the row with submenu and quantity details
            let row = `
              <tr>
                <td style="text-align: left; font-weight: bold; font-size: ${kot_printer_settings.items_name_size || 12}px; padding-right: ${kot_printer_settings.right || 40}px; margin-right: ${kot_printer_settings.right || 40}px;"><strong>${item.submenu}${item.portion === 'Half' ? ' (H)' : ''}</strong></td>
                <td style="text-align: right; font-weight: bold; font-size: ${kot_printer_settings.items_name_size || 12}px; padding-right: ${kot_printer_settings.right || 40}px; margin-right: ${kot_printer_settings.right || 40}px;"><strong>${item.quantity}</strong></td>
              </tr>
            `;

            // Only add this row if the note is not blank
            if (item.note) {
              row += `
                <tr>
                  <td style="text-align: left; font-weight: bold; font-size: ${kot_printer_settings.items_name_size || 12}px; padding-left: 50px;"><strong>${item.note}</strong></td>
                </tr>
              `;
            }

            // Return the constructed row
            return row;
          }).join("")}
        </tbody>
      </table>
      <script>
        window.onload = () => {
          setTimeout(() => {
            window.print();
            setTimeout(() => window.close(), 500);
          }, 200);
        };
      </script>
    </body>
    </html>`;
  },

  /**
   * Generates HTML for a simplified customer receipt
   * @param {Object} params - Receipt parameters
   * @param {Array} params.items - Array of items
   * @param {number} params.total - Total amount
   * @param {string} params.date - Date string
   * @param {string} params.orderId - Order ID
   * @returns {string} HTML string for the simplified receipt
   */
  generateSimpleReceiptHTML: ({
    items,
    total,
    date,
    orderId
  }) => {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>Customer Receipt</title>
        <style>
          @page { size: 75mm auto; margin: 0; }
          body {
            font-family: 'Arial', sans-serif;
            font-size: 12px;
            width: 75mm;
            margin: 0 auto;
            padding: 5px;
          }
          .center { text-align: center; }
          .left { text-align: left; }
          .right { text-align: right; }
          .bold { font-weight: bold; }
          .divider { border-top: 1px dashed #000; margin: 8px 0; }
          table { width: 100%; border-collapse: collapse; }
          th, td { padding: 2px; }
        </style>
      </head>
      <body>
        <div class="receipt">
          <div class="center bold" style="font-size: 14px;">THANK YOU</div>
          <div class="divider"></div>
          <div class="left">Order #: ${orderId}</div>
          <div class="left">Date: ${date}</div>
          <div class="divider"></div>
          <table>
            <thead>
              <tr>
                <th class="left">Item</th>
                <th class="right">Qty</th>
                <th class="right">Price</th>
              </tr>
            </thead>
            <tbody>
              ${items.map(item => `
                <tr>
                  <td class="left">${item.name}</td>
                  <td class="right">${item.quantity}</td>
                  <td class="right">${item.price * item.quantity}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <div class="divider"></div>
          <div class="right bold">TOTAL: ₹${total}</div>
          <div class="divider"></div>
          <div class="center" style="font-size: 10px;">Thank you for your visit!</div>
        </div>
        <script>
          window.onload = () => {
            setTimeout(() => {
              window.print();
              setTimeout(() => window.close(), 500);
            }, 200);
          };
        </script>
      </body>
      </html>
    `;
  },




};

export default BillPrint;