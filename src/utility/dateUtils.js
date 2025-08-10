// utils/dateUtils.js
export const getCurrentISTDate = () => {
  const now = new Date();
  // Convert to IST (UTC+5:30)
  return new Date(now.getTime() + (5.5 * 60 * 60 * 1000));
};

export const getISTDateString = (date) => {
  return date.toISOString().split('T')[0]; // YYYY-MM-DD format
};

export const getISTMidnight = () => {
  const istNow = getCurrentISTDate();
  return new Date(
    istNow.getFullYear(),
    istNow.getMonth(),
    istNow.getDate() + 1, // Next day
    0, 0, 0 // Midnight in IST
  );
};

export const isPreviousDayIST = (dateString) => {
  const inputDate = new Date(dateString);
  inputDate.setHours(0, 0, 0, 0);
  
  const todayIST = getCurrentISTDate();
  todayIST.setHours(0, 0, 0, 0);
  
  return inputDate < todayIST;
};