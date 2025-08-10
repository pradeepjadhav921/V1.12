import React, { useState, useEffect,useRef } from 'react';
import './styles/staff_management.css';
import AttendanceForm from './AttendanceForm.jsx'
import LeaveManagement from './LeaveManagement.jsx'
import { getCurrentISTDate, getISTDateString, getISTMidnight } from './dateUtils'
import { common_methods } from "./../utility/common_methods.jsx"
import { useNavigate } from "react-router-dom";

// Database Service Module
const staffDB = {
  initDB: () => {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('EmployeeDB', 1);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        
        if (!db.objectStoreNames.contains('employees')) {
          const store = db.createObjectStore('employees', { 
            keyPath: 'id',
            autoIncrement: true 
          });
        }
      };

      request.onsuccess = (event) => {
        const db = event.target.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };

      request.onerror = (event) => {
        reject(`EmployeeDB error: ${event.target.error}`);
      };
    });
  },

  getAllEmployees: async () => {
    const db = await staffDB.initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('employees', 'readonly');
      const store = transaction.objectStore('employees');
      const request = store.getAll();

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  addEmployee: async (employee) => {
    const db = await staffDB.initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('employees', 'readwrite');
      const store = transaction.objectStore('employees');
      const request = store.add(employee);

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  updateEmployee: async (employee) => {
    const db = await staffDB.initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('employees', 'readwrite');
      const store = transaction.objectStore('employees');
      const request = store.put(employee);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  },

  deleteEmployee: async (id) => {
    const db = await staffDB.initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('employees', 'readwrite');
      const store = transaction.objectStore('employees');
      const request = store.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  },
};

const attendanceDB = {
  initDB: () => {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('AttendanceDB', 4); // Incremented version number

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        let store;
        
        if (!db.objectStoreNames.contains('attendance')) {
          store = db.createObjectStore('attendance', {
            keyPath: 'date',
          });
        } else {
          store = event.target.transaction.objectStore('attendance');
        }
      };

      request.onsuccess = (event) => {
        const db = event.target.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };

      request.onerror = (event) => {
        reject(`AttendanceDB error: ${event.target.error}`);
      };
    });
  },

  // Updated getAttendanceByDate function
  getAttendanceByDate: async (date) => {
    try {
      const db = await attendanceDB.initDB();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction('attendance', 'readonly');
        const store = transaction.objectStore('attendance');
        
        // Make sure date is provided and valid
        if (!date) {
          reject(new Error('No date specified'));
          return;
        }

        // Use getAll() if you want all records, or get() with a specific date key
        const request = store.get(date);  // Assuming 'date' is the key in your object store
        
        request.onsuccess = () => {
          const result = request.result;
          resolve(result ? result.records : []);
        };
        
        request.onerror = () => reject(request.error);
      });
    } catch (err) {
      console.error('DB operation failed:', err);
      throw err;
    }
  },

  getAttendanceByEmployee: async (employeeId) => {
    const db = await attendanceDB.initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('attendance', 'readonly');
      const store = transaction.objectStore('attendance');
      const index = store.index('employeeId');
      const request = index.getAll(employeeId);

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  markAttendance: async (date, employeeId, status, attendanceType = 'full day', incentive = 0 ) => {
    const db = await attendanceDB.initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('attendance', 'readwrite');
      const store = transaction.objectStore('attendance');
      
      // Get the existing record for this date
      const getRequest = store.get(date);
      
      getRequest.onsuccess = () => {
        let records = getRequest.result ? getRequest.result.records : [];
        
        // Find if this employee already has a record for this date
        const existingEmployeeIndex = records.findIndex(r => r.employeeId === employeeId);
        
        if (existingEmployeeIndex >= 0) {
          records[existingEmployeeIndex] = {
            ...records[existingEmployeeIndex],
            status,
            attendanceType,
            incentive: Number(incentive) || 0,
            updatedAt: new Date().toISOString()
          };
        } else {
          records.push({
            employeeId,
            status,
            attendanceType,
            incentive: Number(incentive) || 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
        }
        
        const putRequest = store.put({
          date,
          records,
          updatedAt: new Date().toISOString()
        });
        
        putRequest.onsuccess = () => {
          console.log('Successfully saved attendance for:', {
            date,
            employeeId, 
            status,
            allRecords: records
          });
          resolve(records);
        };
        
        putRequest.onerror = () => {
          console.error('Error saving attendance:', putRequest.error);
          reject(putRequest.error);
        };
      };
      
      getRequest.onerror = () => {
        console.error('Error fetching attendance:', getRequest.error);
        reject(getRequest.error);
      };
    });
  },

  getEmployeeAttendanceSummary: async (employeeId, month, year) => {
    const db = await attendanceDB.initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('attendance', 'readonly');
      const store = transaction.objectStore('attendance');
      
      // Fallback to manual filtering if index doesn't exist
      if (!store.indexNames.contains('employeeId')) {
        const request = store.getAll();
        
        request.onsuccess = () => {
          const records = request.result.filter(record => {
            const recordDate = new Date(record.date);
            return record.employeeId === employeeId &&
                  recordDate.getMonth() === month && 
                  recordDate.getFullYear() === year &&
                  record.status === 'present';
          });
          resolve(records.length);
        };
        request.onerror = () => reject(request.error);
      } else {
        // Use index if available
        const index = store.index('employeeId');
        const request = index.getAll(employeeId);

        request.onsuccess = () => {
          const records = request.result.filter(record => {
            const recordDate = new Date(record.date);
            return recordDate.getMonth() === month && 
                  recordDate.getFullYear() === year &&
                  record.status === 'present';
          });
          resolve(records.length);
        };
        request.onerror = () => reject(request.error);
      }
    });
  },

  async getAttendanceRecord(date, employeeId) {
    const db = await attendanceDB.initDB();
    const transaction = db.transaction(['attendance'], 'readonly');
    const store = transaction.objectStore('attendance');
    return new Promise((resolve) => {
      const request = store.get([date, employeeId]);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    });
  },
  
  async addAttendance(record) {
    const db = await attendanceDB.initDB();
    const transaction = db.transaction(['attendance'], 'readwrite');
    const store = transaction.objectStore('attendance');
    return new Promise((resolve, reject) => {
      const request = store.add(record);
      request.onsuccess = resolve;
      request.onerror = () => reject(request.error);
    });
  },
  
  async putAttendance(record) {
    const db = await attendanceDB.initDB();
    const transaction = db.transaction(['attendance'], 'readwrite');
    const store = transaction.objectStore('attendance');
    return new Promise((resolve, reject) => {
      const request = store.put(record);
      request.onsuccess = resolve;
      request.onerror = () => reject(request.error);
    });
  }


};

const StaffManagement = () => {
  const navigate = useNavigate();
  const [employees, setEmployees] = useState([]);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [filteredEmployees, setFilteredEmployees] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [employeeForm, setEmployeeForm] = useState({
    name: '',
    position: '',
    department: '',
    joinDate: '',
    phone: '',
    email: '',
    upiId: '',
    address: '',
    settlementType: '',
    isAuctionEmployee: false,
    workingDays: [],
    attendanceType: 'full day',
    salaryPerMonth: '',
    salaryPerYear: '',
    salaryPerDay: '',
    isSeparated: false,
    separationDate: '',
    separationReason: ''
  });
  const [activeTab, setActiveTab] = useState('staff');
  const [attendanceDate, setAttendanceDate] = useState(new Date().toISOString().split('T')[0]);
  const departments = ['HR', 'IT', 'Finance', 'Sales', 'Operations', 'Marketing', 'Customer Support'];
  const [attendanceSummary, setAttendanceSummary] = useState({
    present: 0,
    total: 0,
    percentage: 0
  });




  // Load employees from IndexedDB
  useEffect(() => {
    const loadEmployees = async () => {
      try {
        await staffDB.initDB();
        const data = await staffDB.getAllEmployees();
        setEmployees(data);
        setFilteredEmployees(data);
        setIsLoading(false);
      } catch (error) {
        console.error('Failed to load employees:', error);
        setIsLoading(false);
      }
    };

    loadEmployees();
  }, []);

    // Load attendanceDB from IndexedDB
  useEffect(() => {
    const loadEmployees = async (attendanceDate) => {
      try {
        await attendanceDB.initDB();
        const data = await attendanceDB.getAttendanceByDate(attendanceDate);
        setAttendanceRecords(data);
        setIsLoading(false);
      } catch (error) {
        console.error('Failed to load employees:', error);
        setIsLoading(false);
      }
    };

    loadEmployees(attendanceDate);
  }, [attendanceDate]);




  // Filter employees based on active tab and search term
  useEffect(() => {
    let results = employees;
    
    if (activeTab === 'Separated_Staff') {
      results = results.filter(emp => emp.isSeparated);
    } else if (activeTab === 'staff') {
      results = results.filter(emp => !emp.isSeparated);
    }
    
    if (searchTerm) {
      results = results.filter(employee =>
        Object.values(employee).some(val =>
          String(val).toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }
    
    setFilteredEmployees(results);
  }, [searchTerm, employees, activeTab]);

  // // Fetch attendance data when date changes
  // useEffect(() => {
  //   const fetchAttendanceData = async () => {
  //     try {
  //       let records = await attendanceDB.getAttendanceByDate(attendanceDate);
        
  //       // If no records exist for this date, initialize with 'absent' for all employees
  //       if (!records || records.length === 0) {
  //         console.log("No attendance records found for date:", attendanceDate);
          
  //         // Mark all employees as absent initially
  //         const markAbsentPromises = filteredEmployees
  //           .filter(emp => !emp.isSeparated)
  //           .map(emp => attendanceDB.markAttendance(attendanceDate, emp.id, 'present', 'full day', 0));
          
  //         await Promise.all(markAbsentPromises);
          
  //         // Fetch the newly created records
  //         records = await attendanceDB.getAttendanceByDate(attendanceDate);
  //       }

  //       setAttendanceRecords(records || []);
        
  //       // Calculate summary stats
  //       const presentCount = records.filter(r => r.status === 'present').length;
  //       const totalEmployees = employees.filter(e => !e.isSeparated).length;
        
  //       setAttendanceSummary({
  //         present: presentCount,
  //         total: totalEmployees,
  //         percentage: totalEmployees > 0 ? Math.round((presentCount / totalEmployees) * 100) : 0
  //       });
  //     } catch (error) {
  //       console.error('Error loading attendance:', error);
  //       setAttendanceRecords([]);
  //       setAttendanceSummary({
  //         present: 0,
  //         total: 0,
  //         percentage: 0
  //       });
  //     }
  //   };

  //   if (employees.length > 0) {
  //     fetchAttendanceData();
  //   }
  // }, [attendanceDate, filteredEmployees]); // Add filteredEmployees to dependencies


  // Fetch attendance data when date changes
  
  // useEffect(() => {
  //   const fetchAttendanceData = async () => {
  //     try {
  //       let records = await attendanceDB.getAttendanceByDate(attendanceDate);
        
  //       // If no records exist for this date, initialize with 'absent' for all employees
  //       if (!records || records.length === 0) {
  //         console.log("No attendance records found for date:", attendanceDate);
          
  //         setAttendanceRecords(filteredEmployees || []);
  //         // Mark all employees as absent initially
  //         // const markAbsentPromises = filteredEmployees
  //         //   .filter(emp => !emp.isSeparated)
  //         //   .map(emp => attendanceDB.markAttendance(attendanceDate, emp.id, 'present', 'full day', 0));
          
  //         // await Promise.all(markAbsentPromises);
          
  //         // // Fetch the newly created records
  //         // records = await attendanceDB.getAttendanceByDate(attendanceDate);
  //       }

  //       setAttendanceRecords(records || []);
  //       console.log('attendanceRecords',attendanceRecords)
        
  //       // Calculate summary stats
  //       const presentCount = records.filter(r => r.status === 'present').length;
  //       const totalEmployees = employees.filter(e => !e.isSeparated).length;
        
  //       setAttendanceSummary({
  //         present: presentCount,
  //         total: totalEmployees,
  //         percentage: totalEmployees > 0 ? Math.round((presentCount / totalEmployees) * 100) : 0
  //       });
  //     } catch (error) {
  //       console.error('Error loading attendance:', error);
  //       setAttendanceRecords([]);
  //       setAttendanceSummary({
  //         present: 0,
  //         total: 0,
  //         percentage: 0
  //       });
  //     }
  //   };

  //   if (employees.length > 0) {
  //     fetchAttendanceData();
  //   }
  // }, [attendanceDate]); // Add filteredEmployees to dependencies



  // utils/attendance.js
  const safeMidnightSave = async () => {
    const today = new Date().toISOString().split('T')[0];
    
    try {
      // 1. First check existing records
      const existingRecords = await attendanceDB.getAttendanceByDate(today) || [];
      
      // 2. Only save defaults for employees without records
      const employeesWithoutRecords = employees.filter(employee => 
        !employee.isSeparated && 
        !existingRecords.some(r => r.employeeId === employee.id)
      );

      // 3. Save defaults only for missing employees
      for (const employee of employeesWithoutRecords) {
        await attendanceDB.markAttendance(
          today,
          employee.id,
          'present', // default status
          'full day',
          0
        );
      }
      
      return {
        savedCount: employeesWithoutRecords.length,
        totalEmployees: employees.length
      };
    } catch (error) {
      console.error('Midnight save failed:', error);
      return { error: true };
    }
  };







  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setEmployeeForm(prev => ({ 
      ...prev, 
      [name]: type === 'checkbox' ? checked : value 
    }));
  };

  const markAttendance = async (employeeId, status, halffull, incentive1) => {
    try {
      const records = await attendanceDB.markAttendance(attendanceDate, employeeId, status, halffull,incentive1);
      
      // Update state with the new records
      setAttendanceRecords(records);
      
      // Update summary
      const presentCount = records.filter(r => r.status === 'present').length;
      const totalEmployees = employees.filter(e => !e.isSeparated).length;
      const percentage = totalEmployees > 0 ? Math.round((presentCount / totalEmployees) * 100) : 0;
      
      setAttendanceSummary({
        present: presentCount,
        total: totalEmployees,
        percentage
      });
      
    } catch (error) {
      console.error('Error marking attendance:', error);
      alert('Failed to update attendance. Please try again.');
    }
  };



  const handleWorkingDayChange = (day) => {
    setEmployeeForm(prev => {
      const newDays = prev.workingDays.includes(day)
        ? prev.workingDays.filter(d => d !== day)
        : [...prev.workingDays, day];
      return { ...prev, workingDays: newDays };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await staffDB.updateEmployee({ ...employeeForm, id: editingId });
        setEmployees(employees.map(emp => 
          emp.id === editingId ? { ...employeeForm, id: editingId } : emp
        ));
      } else {
        const id = await staffDB.addEmployee(employeeForm);
        setEmployees([...employees, { ...employeeForm, id }]);
      }
      resetForm();
    } catch (error) {
      console.error('Error saving employee:', error);
    }
  };

  const handleEdit = (employee) => {
    setEditingId(employee.id);
    setEmployeeForm({
      name: employee.name || '',
      position: employee.position || '',
      department: employee.department || '',
      joinDate: employee.joinDate || '',
      phone: employee.phone || '',
      email: employee.email || '',
      upiId: employee.upiId || '',
      address: employee.address || '',
      settlementType: employee.settlementType || '',
      isAuctionEmployee: employee.isAuctionEmployee || false,
      workingDays: employee.workingDays || [],
      attendanceType: employee.attendanceType || 'full day',
      salaryPerMonth: employee.salaryPerMonth || '',
      salaryPerYear: employee.salaryPerYear || '',
      salaryPerDay: employee.salaryPerDay || '',
      isSeparated: employee.isSeparated || false,
      separationDate: employee.separationDate || '',
      separationReason: employee.separationReason || ''
    });
    setShowAddForm(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this employee?')) {
      try {
        await staffDB.deleteEmployee(id);
        setEmployees(employees.filter(employee => employee.id !== id));
      } catch (error) {
        console.error('Error deleting employee:', error);
      }
    }
  };

  const handleSeparateEmployee = async (employee) => {
    const updatedEmployee = {
      ...employee,
      isSeparated: true,
      separationDate: new Date().toISOString().split('T')[0],
      separationReason: 'Voluntary separation'
    };
    
    try {
      await staffDB.updateEmployee(updatedEmployee);
      setEmployees(employees.map(emp => 
        emp.id === employee.id ? updatedEmployee : emp
      ));
    } catch (error) {
      console.error('Error updating employee:', error);
    }
  };

  const resetForm = () => {
    setEmployeeForm({
      name: '',
      position: '',
      department: '',
      joinDate: '',
      phone: '',
      email: '',
      upiId: '',
      address: '',
      settlementType: '',
      isAuctionEmployee: false,
      workingDays: [],
      attendanceType: 'full day',
      salaryPerMonth: '',
      salaryPerYear: '',
      salaryPerDay: '',
      isSeparated: false,
      separationDate: '',
      separationReason: ''
    });
    setEditingId(null);
    setShowAddForm(false);
  };

  const formatDate = (dateString) => {
    if (!dateString) return '';
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    return new Date(dateString).toLocaleDateString(undefined, options);
  };




  // const renderAttendanceTab = () => (
  //   <div className="attendance">
  //     <h2>Attendance</h2>
  //     <div className="controls">
  //       <input
  //         type="date"
  //         value={attendanceDate}
  //         onChange={(e) => setAttendanceDate(e.target.value)}
  //       />
  //       <input
  //         type="text"
  //         placeholder="Search employees..."
  //         value={searchTerm}
  //         onChange={(e) => setSearchTerm(e.target.value)}
  //         className="search-input"
  //       />
  //     </div>
      
  //     <div className="attendance-summary">
  //       <div className="summary-card">
  //         <h4>Total Employees</h4>
  //         <p>{attendanceSummary.total || 0}</p>
  //       </div>
  //       <div className="summary-card">
  //         <h4>Present Today</h4>
  //         <p>{attendanceSummary.present || 0}</p>
  //       </div>
  //       <div className="summary-card">
  //         <h4>Attendance %</h4>
  //         <p>{attendanceSummary.percentage || 0}%</p>
  //       </div>
  //     </div>
      
  //     {isLoading ? (
  //       <p>Loading employees...</p>
  //     ) : (
  //       <div className="employee-table-container">
  //         <table className="employee-table">
  //           <thead>
  //             <tr>
  //               <th>ID</th>
  //               <th>Name</th>
  //               <th>Department</th>
  //               <th>Working Days</th>
  //               <th>Present This Month</th>
  //               <th>Incentive</th>
  //               <th>Half/Hull</th>
  //               <th>Actions</th>
  //             </tr>
  //           </thead>
  //           <tbody>
  //             {(isPreviousDate(attendanceDate) ? attendanceRecords.map(record => ({...record, ...filteredEmployees.find(e => e.id === record.employeeId)})) : filteredEmployees)
  //               .filter(e => !e.isSeparated)
  //               .map(employee => (
  //                 <EmployeeRow 
  //                   key={employee.id}
  //                   employee={employee}
  //                   attendanceRecords={attendanceRecords}
  //                   attendanceDate={attendanceDate}
  //                   isPreviousDate={isPreviousDate}
  //                   markAttendance={markAttendance}
                    
  //                 />
  //               ))}
  //           </tbody>
  //         </table>
  //       </div>
  //     )}
  //   </div>
  // );

  // Back button handler
  const handleBack = () => {
    common_methods.navigate_to_home(navigate);
  };

  const renderAttendanceTab = () => (
    <AttendanceForm
      employees={employees}
      attendanceDate = {attendanceDate}
      setAttendanceDate = {setAttendanceDate}
      attendanceRecords= {attendanceRecords}
      searchTerm={searchTerm}
      setSearchTerm={setSearchTerm}
      attendanceSummary={attendanceSummary}
      attendanceDB = {attendanceDB}
      markAttendance = {markAttendance}
    />
  );


  const renderLeaveTab = () => (
    <LeaveManagement
      employees={employees}
      staffDB={staffDB}
      attendanceDB={attendanceDB}
    />
  );

  const MonthlyPresentCount = ({ employeeId, month, year }) => {
    const [count, setCount] = useState(0);
    
    useEffect(() => {
      const loadCount = async () => {
        try {
          const presentCount = await attendanceDB.getEmployeeAttendanceSummary(employeeId, month, year);
          setCount(presentCount);
        } catch (error) {
          console.error('Error loading attendance count:', error);
        }
      };
      
      loadCount();
    }, [employeeId, month, year]);
    
    return <>{count} days</>;
  };

  const renderEmployeeTable = () => (
    <div className="employee-table-container">
      <table className="employee-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Name</th>
            <th>Position</th>
            <th>Department</th>
            <th>Joined On</th>
            <th>Contact</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {filteredEmployees.length > 0 ? (
            filteredEmployees.map(employee => (
              <tr key={employee.id}>
                <td>{employee.id}</td>
                <td>{employee.name}</td>
                <td>{employee.position}</td>
                <td>{employee.department}</td>
                <td>{formatDate(employee.joinDate)}</td>
                <td>{employee.phone || employee.email}</td>
                <td className="actions">
                  <button 
                    className="edit-btn"
                    onClick={() => handleEdit(employee)}
                  >
                    Edit
                  </button>
                  {activeTab === 'staff' && (
                    <button 
                      className="separate-btn"
                      onClick={() => handleSeparateEmployee(employee)}
                    >
                      Separate
                    </button>
                  )}
                  {activeTab !== 'staff' && (
                    <button 
                      className="delete-btn" 
                      onClick={() => handleDelete(employee.id)}
                    >
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan="7" className="no-results">
                No employees found
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  const renderTabContent = () => {
    switch (activeTab) {
      case 'staff':
        return (
          <div className="staff">
            <h2>Present Staff</h2>
            <div className="controls">
              <input
                type="text"
                placeholder="Search employees..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="search-input"
              />
              <button 
                onClick={() => setShowAddForm(true)}
                className="add-employee-btn"
              >
                Add Employee
              </button>
            </div>
            {isLoading ? <p>Loading employees...</p> : renderEmployeeTable()}
          </div>
        );
      // case 'office':
      //   return (
      //     <div className="office-details">
      //       <h2>Office Details</h2>
      //       <div className="office-info">
      //         <p>Office Address: 123 Main Street, City, Country</p>
      //         <p>Working Hours: 9:00 AM - 6:00 PM</p>
      //         <p>Contact: office@company.com | +1 234 567 8900</p>
      //       </div>
      //     </div>
      //   );
      case 'leave':
        return renderLeaveTab();
      case 'attendance':
        return renderAttendanceTab();
      case 'Separated_Staff':
        return (
          <div className="Separated_Staff">
            <h2>Separated Staff</h2>
            <div className="controls">
              <input
                type="text"
                placeholder="Search separated staff..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="search-input"
              />
            </div>
            {isLoading ? <p>Loading employees...</p> : renderEmployeeTable()}
          </div>
        );
      default:
        return null;
    }
  };

  // function EmployeeRow({ employee, attendanceRecords, attendanceDate, isPreviousDate, markAttendance }) {
  //   const todayRecord = attendanceRecords.find(r => r.employeeId === employee.id);
  //   const todayStatus = todayRecord?.status || 'present';
  //   const currentMonth = new Date(attendanceDate).getMonth();
  //   const currentYear = new Date(attendanceDate).getFullYear();
  //   const [incentive, setIncentive] = useState(0);
  //   const [presentHF, setPresentHF] = useState("full day");

  //   return (
  //     <tr key={employee.id}>
  //       <td>{employee.id}</td>
  //       <td>{employee.name}</td>
  //       <td>{employee.department}</td>
  //       <td>{employee.workingDays?.join(', ') || 'Not set'}</td>
  //       <td>
  //         <MonthlyPresentCount 
  //           employeeId={employee.id} 
  //           month={currentMonth} 
  //           year={currentYear} 
  //         />
  //       </td>
  //       <td>
  //         <input
  //           type="number"
  //           value={incentive}
  //           onChange={(e) => {
  //             setIncentive(e.target.value);
  //             markAttendance(employee.id, todayStatus === 'present' ? 'absent' : 'present', presentHF, e.target.value);
  //           }}
  //           placeholder="Enter amount"
  //           className="incentive-input"
  //         />
  //       </td>
  //       <td>
  //         <select 
  //           value={presentHF}
  //           onChange={(e) => {
  //                         setPresentHF(e.target.value); // Update local state
  //                         markAttendance(
  //                           employee.id, 
  //                           todayStatus === 'present' ? 'absent' : 'present',
  //                           e.target.value,
  //                           incentive
  //                         );
  //                       }}
  //           className="attendance-type-dropdown"
  //         >
  //           <option value="full day">Full Day</option>
  //           <option value="half day">Half Day</option>
  //         </select>
  //       </td>
  //       <td className="actions">
  //         <button 
  //           className={todayStatus === 'present' ? 'present-btn' : 'absent-btn'}
  //           onClick={() => markAttendance(employee.id, todayStatus === 'present' ? 'absent' : 'present', presentHF, incentive)}
  //         >
  //           {todayStatus === 'present' ? 'Mark Absent' : 'Mark Present'}
  //         </button>
  //       </td>
  //     </tr>
  //   );
  // }

  return (
    <div className="staff-management">
      <h1>Staff Management System</h1>
      
      <div className="navigation-tabs">
        <button 
          className={activeTab === 'staff' ? 'active' : ''}
          onClick={() => setActiveTab('staff')}
        >
          Present Staff
        </button>
        {/* <button 
          className={activeTab === 'office' ? 'active' : ''}
          onClick={() => setActiveTab('office')}
        >
          Office Details
        </button> */}
        <button 
          className={activeTab === 'leave' ? 'active' : ''}
          onClick={() => setActiveTab('leave')}
        >
          Leave/Holiday
        </button>
        <button 
          className={activeTab === 'attendance' ? 'active' : ''}
          onClick={() => setActiveTab('attendance')}
        >
          Attendance
        </button>
        <button 
          className={activeTab === 'Separated_Staff' ? 'active' : ''}
          onClick={() => setActiveTab('Separated_Staff')}
        >
          Separated Staff
        </button>
      </div>

      <div className="tab-content">
        {renderTabContent()}
      </div>

      <button className="back-button" onClick={handleBack} style={styles.backbutton}>⬅ Back to Tables</button>


      {showAddForm && (
        <div className="modal-overlay">
          <div className="employee-form-modal">
            <div className="modal-header">
              <h2>{editingId ? 'Edit Employee' : 'Add New Employee'}</h2>
              <button onClick={resetForm} className="close-btn">&times;</button>
            </div>
            
            <form onSubmit={handleSubmit} className="employee-form">
              <div className="form-sections">
                <section className="form-section">
                  <h3>Basic Information</h3>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Full Name*</label>
                      <input
                        name="name"
                        value={employeeForm.name}
                        onChange={handleInputChange}
                        required
                        placeholder="John Doe"
                      />
                    </div>
                    
                    <div className="form-group">
                      <label>Position*</label>
                      <input
                        name="position"
                        value={employeeForm.position}
                        onChange={handleInputChange}
                        required
                        placeholder="Software Developer"
                      />
                    </div>
                  </div>
                  
                  <div className="form-row">
                    <div className="form-group">
                      <label>Department*</label>
                      <select
                        name="department"
                        value={employeeForm.department}
                        onChange={handleInputChange}
                        required
                      >
                        <option value="">Select Department</option>
                        {departments.map(dept => (
                          <option key={dept} value={dept}>{dept}</option>
                        ))}
                      </select>
                    </div>
                    
                    <div className="form-group">
                      <label>Joining Date*</label>
                      <input
                        type="date"
                        name="joinDate"
                        value={employeeForm.joinDate}
                        onChange={handleInputChange}
                        required
                      />
                    </div>
                  </div>
                </section>

                <section className="form-section">
                  <h3>Contact Information</h3>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Mobile Number*</label>
                      <input
                        type="tel"
                        name="phone"
                        value={employeeForm.phone}
                        onChange={handleInputChange}
                        required
                        placeholder="+91 9876543210"
                      />
                    </div>
                    
                    <div className="form-group">
                      <label>Email</label>
                      <input
                        type="email"
                        name="email"
                        value={employeeForm.email}
                        onChange={handleInputChange}
                        placeholder="john@example.com"
                      />
                    </div>
                  </div>
                  
                  <div className="form-row">
                    <div className="form-group">
                      <label>UPI ID</label>
                      <input
                        name="upiId"
                        value={employeeForm.upiId}
                        onChange={handleInputChange}
                        placeholder="john.doe@upi"
                      />
                    </div>
                  </div>
                  
                  <div className="form-group">
                    <label>Address</label>
                    <textarea
                      name="address"
                      value={employeeForm.address}
                      onChange={handleInputChange}
                      rows="3"
                      placeholder="Full residential address"
                    />
                  </div>
                </section>

                <section className="form-section">
                  <h3>Employment Details</h3>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Settlement Type*</label>
                      <select
                        name="settlementType"
                        value={employeeForm.settlementType}
                        onChange={handleInputChange}
                        required
                      >
                        <option value="">Select Type</option>
                        <option value="Permanent">Permanent</option>
                        <option value="Contract">Contract</option>
                        <option value="Probation">Probation</option>
                        <option value="Trainee">Trainee</option>
                      </select>
                    </div>
                    
                    <div className="form-group">
                      <label>Attendance Type*</label>
                      <select
                        name="attendanceType"
                        value={employeeForm.attendanceType}
                        onChange={handleInputChange}
                        required
                      >
                        <option value="full day">Full Day</option>
                        <option value="half day">Half Day</option>
                      </select>
                    </div>
                  </div>
                  
                  <div className="form-row">
                    <div className="form-group checkbox-group">
                      <label>
                        <input
                          type="checkbox"
                          name="isAuctionEmployee"
                          checked={employeeForm.isAuctionEmployee}
                          onChange={handleInputChange}
                        />
                        Auction Employee
                      </label>
                    </div>
                  </div>
                  
                  <div className="form-group">
                    <label>Working Days*</label>
                    <div className="working-days-container">
                      {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday','Sunday'].map(day => (
                        <div 
                          key={day} 
                          className={`day-pill ${employeeForm.workingDays.includes(day) ? 'selected' : ''}`}
                          onClick={() => handleWorkingDayChange(day)}
                        >
                          {day}
                        </div>
                      ))}
                    </div>
                  </div>
                </section>

                <section className="form-section">
                  <h3>Salary Information</h3>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Salary Per Month (₹)*</label>
                      <input
                        type="number"
                        name="salaryPerMonth"
                        value={employeeForm.salaryPerMonth}
                        onChange={handleInputChange}
                        required
                        placeholder="50000"
                      />
                    </div>
                    
                    <div className="form-group">
                      <label>Salary Per Year (₹)</label>
                      <input
                        type="number"
                        name="salaryPerYear"
                        value={employeeForm.salaryPerYear}
                        onChange={handleInputChange}
                        placeholder="600000"
                      />
                    </div>
                  </div>
                  
                  <div className="form-row">
                    <div className="form-group">
                      <label>Salary Per Day (₹)</label>
                      <input
                        type="number"
                        name="salaryPerDay"
                        value={employeeForm.salaryPerDay}
                        onChange={handleInputChange}
                        placeholder="2000"
                      />
                    </div>
                  </div>
                </section>

                {editingId && (
                  <section className="form-section">
                    <h3>Separation Information</h3>
                    <div className="form-row">
                      <div className="form-group checkbox-group">
                        <label>
                          <input
                            type="checkbox"
                            name="isSeparated"
                            checked={employeeForm.isSeparated}
                            onChange={handleInputChange}
                          />
                          Separated from company
                        </label>
                      </div>
                    </div>
                    
                    {employeeForm.isSeparated && (
                      <>
                        <div className="form-row">
                          <div className="form-group">
                            <label>Separation Date</label>
                            <input
                              type="date"
                              name="separationDate"
                              value={employeeForm.separationDate}
                              onChange={handleInputChange}
                            />
                          </div>
                        </div>
                        
                        <div className="form-group">
                          <label>Separation Reason</label>
                          <textarea
                            name="separationReason"
                            value={employeeForm.separationReason}
                            onChange={handleInputChange}
                            rows="3"
                            placeholder="Reason for separation..."
                          />
                        </div>
                      </>
                    )}
                  </section>
                )}
              </div>
              
              <div className="form-actions">
                <button type="button" onClick={resetForm} className="cancel-btn">
                  Cancel
                </button>
                <button type="submit" className="save-btn">
                  {editingId ? 'Update Employee' : 'Add Employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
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

export default StaffManagement;