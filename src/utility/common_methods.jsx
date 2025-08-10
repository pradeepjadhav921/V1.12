

export const common_methods = {

/**
 * Navigate based on rapidBillToggle setting
 * @param {function} navigate - Navigation function (e.g., from react-router)
 * @returns {void}
 */

navigate_to_home: (navigate) => {
  // Default fallback in case localStorage value isn't set
  const shouldUseRapidBill = localStorage.getItem('rapidBillToggle') === 'true';
  
  if (shouldUseRapidBill) {
    navigate('/rapid-bill'); // or your rapid bill route
  } else {
    navigate('/tables'); // standard tables route
  }
},





};

export default common_methods;