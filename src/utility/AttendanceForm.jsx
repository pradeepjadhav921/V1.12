import React, { useState } from 'react';

const AttendanceForm = ({
  employees,
  attendanceDate,
  setAttendanceDate,
  attendanceRecords,
  searchTerm,
  setSearchTerm,
  attendanceSummary,
  attendanceDB,
  markAttendance
}) => {
  const [editingRecords, setEditingRecords] = useState({});

  // Handle changes to attendance status
  const handleStatusChange = (employeeId, field, value) => {
    setEditingRecords(prev => ({
      ...prev,
      [employeeId]: {
        ...prev[employeeId],
        [field]: value
      }
    }));
  };

  // Save attendance for all employees
  const handleSaveAttendance = async () => {
    try {
      // Save all employees' current attendance status
      for (const employee of filteredEmployees) {
        const existingRecord = attendanceRecords.find(r => r.employeeId === employee.id);
        const editingRecord = editingRecords[employee.id] || {};
        
        await attendanceDB.markAttendance(
          attendanceDate,
          employee.id,
          editingRecord.status || existingRecord?.status || 'present',
          editingRecord.attendanceType || existingRecord?.attendanceType || 'full day',
          editingRecord.incentive || existingRecord?.incentive || 0
        );
      }
      
      // Clear editing records after save
      setEditingRecords({});
      
      // Refresh attendance data
      markAttendance();
      
      alert('Attendance saved successfully!');
    } catch (error) {
      console.error('Error saving attendance:', error);
      alert('Failed to save attendance. Please try again.');
    }
  };

  // Filter employees based on search term
  const filteredEmployees = employees.filter(employee => {
    const isPastDate = isPreviousDate(attendanceDate);
    console.log("date", isPastDate,attendanceDate);
    if (!isPastDate) {
      console.log("employees", employees);
      return (
        !employee.isSeparated &&
        (
          employee.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          employee.department.toLowerCase().includes(searchTerm.toLowerCase()) ||
          employee.id.toString().includes(searchTerm)
        )
      );
    } else {
      console.log("attendanceRecords", attendanceRecords);
      // If not a previous date, decide what condition to filter by
      // This example assumes you're filtering by presence in attendanceRecords:
      return attendanceRecords.some(record => record.employeeId === employee.id);
    }
  });


  function isPreviousDate(dateToCheck) {
    const today = new Date();
    today.setHours(0, 0, 0, 0); // midnight today

    const checkDate = new Date(dateToCheck);
    checkDate.setHours(checkDate.getHours() + 24); // add 6 hours
    checkDate.setHours(0, 0, 0, 0); // reset time for comparison

    return checkDate < today;
  }


  return (
    <div className="attendance-form">
      <div className="form-header">
        <h2>Attendance for {attendanceDate}</h2>
        <div className="search-box">
          <input
            type="text"
            placeholder="Search by name, department or ID"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="date-picker">
          <input
            type="date"
            value={attendanceDate}
            onChange={(e) => setAttendanceDate(e.target.value)}
          />
        </div>
      </div>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Department</th>
              <th>Status</th>
              <th>Day Type</th>
              <th>Incentive</th>
            </tr>
          </thead>
          <tbody>
            {filteredEmployees.map(employee => {
              const existingRecord = attendanceRecords.find(r => r.employeeId === employee.id);
              const editingRecord = editingRecords[employee.id] || {};
              
              return (
                <tr key={employee.id}>
                  <td>{employee.id}</td>
                  <td>{employee.name}</td>
                  <td>{employee.department}</td>
                  <td>
                    <select 
                      className='attendance_form_selector'
                      value={editingRecord.status || existingRecord?.status || 'present'}
                      onChange={(e) => handleStatusChange(employee.id, 'status', e.target.value)}
                      style={{
                        backgroundColor:
                          (editingRecord.status || existingRecord?.status) === 'present'
                            ? '#d4edda'   // green
                            : (editingRecord.status || existingRecord?.status) === 'absent'
                            ? '#f8d7da'   // red
                            : (editingRecord.status || existingRecord?.status) === 'leave'
                            ? '#fff3cd'   // yellow
                            : '#d4edda'
                      }}
                    >
                      <option value="present">Present</option>
                      <option value="absent">Absent</option>
                      <option value="leave">Leave</option>
                    </select>
                  </td>
                  <td>
                    <select
                      className = 'attendance_fhday'
                      value={editingRecord.attendanceType || existingRecord?.attendanceType || 'full day'}
                      onChange={(e) => handleStatusChange(employee.id, 'attendanceType', e.target.value)}
                    >
                      <option value="full day">Full Day</option>
                      <option value="half day">Half Day</option>
                    </select>
                  </td>
                  <td>
                    <input
                    className='attendance_incentive'
                      type="number"
                      value={editingRecord.incentive || existingRecord?.incentive || 0}
                      onChange={(e) => handleStatusChange(employee.id, 'incentive', e.target.value)}
                      min="0"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="form-actions" id="attendance-save-btn">
        <button onClick={handleSaveAttendance}  className="save-button">
          Save Attendance
        </button>
      </div>
    </div>
  );
};

export default AttendanceForm;