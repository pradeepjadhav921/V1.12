import React, { useState, useEffect } from 'react';



const LeaveManagement = ({
  employees,
  staffDB,
  attendanceDB
}) => {
  const [processedData, setProcessedData] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(
    new Date().toISOString().slice(0, 7) // Default to current month (YYYY-MM)
  );
  const [attendanceRecords, setAttendanceRecords] = useState({});

  // Fetch attendance records when month changes
  useEffect(() => {
    const fetchAttendanceData = async () => {
      try {
        setIsLoading(true);
        const db = await attendanceDB.initDB();
        const transaction = db.transaction('attendance', 'readonly');
        const store = transaction.objectStore('attendance');
        const request = store.getAll();

        request.onsuccess = () => {
          const records = {};
          request.result.forEach(record => {
            records[record.date] = record;
          });
          setAttendanceRecords(records);
        };
      } catch (err) {
        setError(`Failed to load attendance: ${err.message}`);
      } finally {
        setIsLoading(false);
      }
    };

    fetchAttendanceData();
  }, [selectedMonth, attendanceDB]);

  // Process data when records or employees change
  useEffect(() => {
    const processData = () => {
      try {
        setIsLoading(true);
        const [year, month] = selectedMonth.split('-').map(Number);
        const daysInMonth = new Date(year, month, 0).getDate();
        const result = {};

        // Initialize employee data structure
        employees.forEach(employee => {
          if (employee.id) {
            result[employee.id] = {
              name: employee.name,
              department: employee.department,
              days: Array(daysInMonth).fill(null),
              salaryPerMonth: parseFloat(employee.salaryPerMonth) || 0,
              workingDays: employee.workingDays || []
            };
          }
        });

        // Process attendance records
        Object.entries(attendanceRecords).forEach(([date, dayData]) => {
          const dateObj = new Date(date);
          const recordMonth = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}`;
          
          if (recordMonth === selectedMonth) {
            const day = dateObj.getDate();
            dayData.records.forEach(record => {
              if (record.employeeId && result[record.employeeId]) {
                result[record.employeeId].days[day - 1] = record.status || 'absent';
              }
            });
          }
        });

        setProcessedData(result);
      } catch (err) {
        setError(`Error processing data: ${err.message}`);
      } finally {
        setIsLoading(false);
      }
    };

    if (employees.length > 0 && Object.keys(attendanceRecords).length > 0) {
      processData();
    }
  }, [employees, attendanceRecords, selectedMonth]);




    const renderStatusCell = (dayStatus, dayIndex, workingDays) => {
        const date = new Date(selectedMonth);
        date.setDate(dayIndex + 1);
        const dayName = date.toLocaleDateString('en-US', { weekday: 'long' });
        const isWorkingDay = workingDays.includes(dayName);

        if (!isWorkingDay) return <td className="weekend">W</td>;
        
        switch (dayStatus) {
            case 'present': 
            return <td className="present">P</td>;
            case 'leave': 
            return <td className="leave">L</td>;
            case 'half': 
            return <td className="half-day">H</td>;
            default: 
            return <td className="absent">A</td>;
        }
        };




  if (isLoading) return <div className="loading">Loading attendance data...</div>;
  if (error) return <div className="error">{error}</div>;

  const daysInMonth = new Date(
    selectedMonth.split('-')[0], 
    selectedMonth.split('-')[1], 
    0
  ).getDate();

  return (
    <div className="leave-management">
        <div className="leave_manag_controls">
            <label>
            Select Month:
            <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
            />
            </label>
        </div>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Emp ID</th>
              <th>Name</th>
              <th>Department</th>
              <th>Present Days</th>
              <th>Total Incentive</th>
              <th>Total Calculated Salary</th>
              {Array.from({ length: daysInMonth }, (_, i) => (
                <th key={i + 1}>{i + 1}</th>
              ))}

            </tr>
          </thead>
            <tbody>
            {Object.entries(processedData).map(([empId, empData]) => {
                let totalIncentive = 0;
                let totalWorkingPaidDays = 0; // Track working days present/leave
                let totalWeekendDays = 0;     // Track all weekends in month

                const dayStatuses = empData.days.map((day, index) => {
                    const date = new Date(selectedMonth);
                    date.setDate(index + 1);
                    const dayName = date.toLocaleDateString('en-US', { weekday: 'long' });
                    const isWorkingDay = empData.workingDays.includes(dayName);
                    
                    // Count weekends (non-working days)
                    if (!isWorkingDay) {
                    totalWeekendDays += 1;
                    return 'weekend'; // Mark as weekend
                    }

                    // Safely get attendance record for working days
                    const dateStr = `${selectedMonth}-${String(index + 1).padStart(2, '0')}`;
                    const dayRecords = attendanceRecords[dateStr]?.records || [];
                    const dayRecord = dayRecords.find(r => r.employeeId?.toString() === empId);
                    
                    // Add incentive if present
                    if (day === 'present' && dayRecord?.incentive) {
                    totalIncentive += Number(dayRecord.incentive) || 0;
                    }
                    
                    // Calculate working day value
                    if (day === 'present' || day === 'leave') {
                    if (dayRecord?.attendanceType === 'half day') {
                        totalWorkingPaidDays += 0.5;
                        return 'half';
                    } else {
                        totalWorkingPaidDays += 1;
                        return day;
                    }
                    }
                    return day;
            });

            // Calculate salaries
            const dailyRate = empData.salaryPerMonth / daysInMonth;
            const workingSalary = empData.salaryPerMonth 
                ? Math.round(dailyRate * totalWorkingPaidDays)
                : 0;
                
            const weekendSalary = empData.salaryPerMonth
                ? Math.round(dailyRate * totalWeekendDays)
                : 0;
                
            const totalSalary = workingSalary + weekendSalary + totalIncentive;

            return (
                <tr key={empId}>
                    <td>{empId}</td>
                    <td>{empData.name}</td>
                    <td>{empData.department}</td>
                    <td className="present-days">
                        {totalWorkingPaidDays.toFixed(1)} +{totalWeekendDays}
                    </td>
                    <td className="incentive-total">₹{totalIncentive.toLocaleString()}</td>
                    <td className="salary">₹{totalSalary.toLocaleString()}</td>
                    {dayStatuses.map((dayStatus, index) => (
                        renderStatusCell(dayStatus, index, empData.workingDays)
                    ))}
                </tr>
            );
            })}
            </tbody>
        </table>
      </div>
    </div>
  );
};

export default LeaveManagement;