import React, { useState, useEffect } from 'react';
import 'chart.js/auto'; // Required for chart.js v3+
import { Table, Form, Input, Select, DatePicker, Button, Upload, Tag, Card, Row, Col, Divider, message,Progress,Modal  } from 'antd';
import { Pie, Bar, Line } from 'react-chartjs-2';
import { UploadOutlined, EditOutlined, DeleteOutlined, CopyOutlined, SyncOutlined,DownloadOutlined  } from '@ant-design/icons';
import moment from 'moment';
import { openDB, deleteDB, wrap, unwrap } from 'idb';
import { saveAs } from 'file-saver'; // Add this import at the top

// Initialize IndexedDB
const initDB = async () => {
  return await openDB('ExpenseTrackerDB', 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('expenses')) {
        db.createObjectStore('expenses', { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains('categories')) {
        const categoriesStore = db.createObjectStore('categories', { keyPath: 'id' });
        // Add default categories
        categoriesStore.add({ id: 1, name: 'Food', color: '#FF6384', icon: '🍔' });
        categoriesStore.add({ id: 2, name: 'Travel', color: '#36A2EB', icon: '✈️' });
        categoriesStore.add({ id: 3, name: 'Rent', color: '#FFCE56', icon: '🏠' });
        categoriesStore.add({ id: 4, name: 'Entertainment', color: '#4BC0C0', icon: '🎬' });
        categoriesStore.add({ id: 5, name: 'Utilities', color: '#9966FF', icon: '💡' });
      }
      if (!db.objectStoreNames.contains('paymentMethods')) {
        const methodsStore = db.createObjectStore('paymentMethods', { keyPath: 'id' });
        // Add default payment methods
        ['Cash', 'Credit Card', 'Debit Card', 'Bank Transfer', 'PayPal'].forEach((method, index) => {
          methodsStore.add({ id: index + 1, name: method });
        });
      }
      if (!db.objectStoreNames.contains('tags')) {
        const tagsStore = db.createObjectStore('tags', { keyPath: 'id' });
        // Add default tags
        ['Business', 'Personal', 'Urgent', 'Reimbursable'].forEach((tag, index) => {
          tagsStore.add({ id: index + 1, name: tag });
        });
      }
      // In your initDB function
        if (!db.objectStoreNames.contains('budgets')) {
        const budgetsStore = db.createObjectStore('budgets', { keyPath: 'id' });
        
        // Add default budgets
        budgetsStore.add({ 
            id: 1, 
            weekly: 1000,       // Weekly budget
            monthly: 3000,      // Monthly budget
            categories: {
            Food: { weekly: 150, monthly: 500 },
            Travel: { weekly: 200, monthly: 800 },
            Rent: { monthly: 1200 }, // No weekly budget for rent
            Entertainment: { weekly: 50, monthly: 300 },
            Utilities: { monthly: 200 }
            }
        });
        }
    },
  });
};

const ExpensePage = () => {
  const [form] = Form.useForm();
  const [db, setDb] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [tags, setTags] = useState([]);
  const [budgets, setBudgets] = useState({});
  const [filteredExpenses, setFilteredExpenses] = useState([]);
  const [isEditing, setIsEditing] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [loading, setLoading] = useState(true);

  // Chart data states
  const [pieData, setPieData] = useState({ labels: [], datasets: [] });
  const [barData, setBarData] = useState({ labels: [], datasets: [] });
  const [lineData, setLineData] = useState({ labels: [], datasets: [] });
  const { Option } = Select;
    const { TextArea } = Input;
    const { RangePicker } = DatePicker;
    const [isBudgetModalVisible, setIsBudgetModalVisible] = useState(false);
    const [editingBudget, setEditingBudget] = useState({
    weekly: 0,
    monthly: 0,
    categories: {}
    });

  // Initialize database and load data
  useEffect(() => {
    const initialize = async () => {
      try {
        const database = await initDB();
        setDb(database);
        
        // Load all data
        const tx = database.transaction([
          'expenses', 
          'categories', 
          'paymentMethods', 
          'tags', 
          'budgets'
        ], 'readonly');
        
        const [
          expensesData, 
          categoriesData, 
          paymentMethodsData, 
          tagsData, 
          budgetsData
        ] = await Promise.all([
          tx.objectStore('expenses').getAll(),
          tx.objectStore('categories').getAll(),
          tx.objectStore('paymentMethods').getAll(),
          tx.objectStore('tags').getAll(),
          tx.objectStore('budgets').get(1)
        ]);
        
        await tx.done;
        
        setExpenses(expensesData);
        setFilteredExpenses(expensesData);
        setCategories(categoriesData);
        setPaymentMethods(paymentMethodsData.map(m => m.name));
        setTags(tagsData.map(t => t.name));
        setBudgets(budgetsData || {});
        updateChartData(expensesData);
        
      } catch (error) {
        console.error('Database initialization failed:', error);
        message.error('Failed to initialize database');
      } finally {
        setLoading(false);
      }
    };
    
    initialize();
    
    return () => {
      if (db) db.close();
    };
  }, []);

  // Update chart data when expenses change
  const updateChartData = (expenseData) => {
    if (!expenseData || expenseData.length === 0) {
      setPieData({ labels: [], datasets: [] });
      setBarData({ labels: [], datasets: [] });
      setLineData({ labels: [], datasets: [] });
      return;
    }
    
    // Pie chart by category
    const categoryMap = {};
    expenseData.forEach(expense => {
      if (categoryMap[expense.category]) {
        categoryMap[expense.category] += expense.amount;
      } else {
        categoryMap[expense.category] = expense.amount;
      }
    });
    
    const categoryLabels = Object.keys(categoryMap);
    const categoryData = Object.values(categoryMap);
    const categoryColors = categoryLabels.map(label => 
      categories.find(cat => cat.name === label)?.color || '#999999'
    );
    
    setPieData({
      labels: categoryLabels,
      datasets: [{
        data: categoryData,
        backgroundColor: categoryColors,
        hoverBackgroundColor: categoryColors.map(color => `Rs {color}80`)
      }]
    });
    
    // Bar chart - monthly spending (last 6 months)
    const monthLabels = [];
    const monthData = [];
    const now = moment();
    
    for (let i = 5; i >= 0; i--) {
      const month = now.clone().subtract(i, 'months');
      const monthStr = month.format('MMM YYYY');
      monthLabels.push(monthStr);
      
      const monthTotal = expenseData
        .filter(exp => moment(exp.date).isSame(month, 'month'))
        .reduce((sum, exp) => sum + exp.amount, 0);
      
      monthData.push(monthTotal);
    }
    
    setBarData({
      labels: monthLabels,
      datasets: [{
        label: 'Monthly Spending',
        backgroundColor: '#36A2EB',
        data: monthData
      }]
    });
    
    // Line chart - current vs previous month weekly spending
    const currentMonth = now.format('MMM YYYY');
    const prevMonth = now.clone().subtract(1, 'months').format('MMM YYYY');
    
    const currentMonthData = [0, 0, 0, 0];
    const prevMonthData = [0, 0, 0, 0];
    
    expenseData.forEach(exp => {
      const expDate = moment(exp.date);
      const week = Math.floor(expDate.date() / 7);
      
      if (expDate.isSame(now, 'month')) {
        currentMonthData[week] += exp.amount;
      } else if (expDate.isSame(now.clone().subtract(1, 'months'), 'month')) {
        prevMonthData[week] += exp.amount;
      }
    });
    
    setLineData({
      labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
      datasets: [{
        label: currentMonth,
        data: currentMonthData,
        borderColor: '#4BC0C0',
        fill: false
      }, {
        label: prevMonth,
        data: prevMonthData,
        borderColor: '#FF6384',
        fill: false
      }]
    });
  };

    // Add these helper functions
    const getCurrentWeekDates = () => {
        const start = moment().startOf('week').format('YYYY-MM-DD');
        const end = moment().endOf('week').format('YYYY-MM-DD');
        return { start, end };
    };

    const getCurrentMonthDates = () => {
        const start = moment().startOf('month').format('YYYY-MM-DD');
        const end = moment().endOf('month').format('YYYY-MM-DD');
        return { start, end };
    };

  // Save expense to IndexedDB
  const saveExpense = async (expense) => {
    if (!db) return;
    
    try {
      const tx = db.transaction('expenses', 'readwrite');
      const store = tx.objectStore('expenses');
      
      if (isEditing) {
        await store.put(expense);
      } else {
        await store.add(expense);
      }
      
      await tx.done;
      
      // Refresh expenses list
      const updatedExpenses = await db.transaction('expenses').objectStore('expenses').getAll();
      setExpenses(updatedExpenses);
      setFilteredExpenses(updatedExpenses);
      updateChartData(updatedExpenses);
      
      message.success(`Expense Rs {isEditing ? 'updated' : 'added'} successfully`);
    } catch (error) {
      console.error('Error saving expense:', error);
      message.error(`Failed to Rs {isEditing ? 'update' : 'add'} expense`);
    }
  };

  // Form submit handler
  const onFinish = async (values) => {
    const newExpense = {
      ...(isEditing ? editingExpense : {}),
      amount: parseFloat(values.amount),
      category: values.category,
      date: values.date.format('YYYY-MM-DD'),
      description: values.description,
      paymentMethod: values.paymentMethod,
      tags: values.tags || [],
      receipt: values.receipt,
      recurring: values.recurring || false
    };
    
    await saveExpense(newExpense);
    
    form.resetFields();
    setIsEditing(false);
    setEditingExpense(null);
  };

  // Edit expense handler
  const handleEdit = (expense) => {
    setIsEditing(true);
    setEditingExpense(expense);
    form.setFieldsValue({
      amount: expense.amount,
      category: expense.category,
      date: moment(expense.date),
      description: expense.description,
      paymentMethod: expense.paymentMethod,
      tags: expense.tags,
      recurring: expense.recurring
    });
  };

  // Delete expense from IndexedDB
  const deleteExpense = async (id) => {
    if (!db) return;
    
    try {
      const tx = db.transaction('expenses', 'readwrite');
      await tx.objectStore('expenses').delete(id);
      await tx.done;
      
      // Refresh expenses list
      const updatedExpenses = await db.transaction('expenses').objectStore('expenses').getAll();
      setExpenses(updatedExpenses);
      setFilteredExpenses(updatedExpenses);
      updateChartData(updatedExpenses);
      
      message.success('Expense deleted successfully');
    } catch (error) {
      console.error('Error deleting expense:', error);
      message.error('Failed to delete expense');
    }
  };

  // Duplicate expense
  const handleDuplicate = async (expense) => {
    const newExpense = {
      ...expense,
      date: moment().format('YYYY-MM-DD')
    };
    delete newExpense.id; // Let IndexedDB auto-generate new ID
    
    await saveExpense(newExpense);
  };

  // Toggle recurring status
  const toggleRecurring = async (expense) => {
    const updatedExpense = {
      ...expense,
      recurring: !expense.recurring
    };
    
    await saveExpense(updatedExpense);
  };

  // Filter handler
  const handleFilter = (values) => {
    let filtered = [...expenses];
    
    if (values.dateRange) {
      const [startDate, endDate] = values.dateRange;
      filtered = filtered.filter(exp => 
        moment(exp.date).isBetween(startDate, endDate, null, '[]')
      );
    }
    
    if (values.category) {
      filtered = filtered.filter(exp => exp.category === values.category);
    }
    
    if (values.amountRange) {
      const [min, max] = values.amountRange;
      filtered = filtered.filter(exp => exp.amount >= min && exp.amount <= max);
    }
    
    if (values.tags && values.tags.length > 0) {
      filtered = filtered.filter(exp => 
        values.tags.every(tag => exp.tags?.includes(tag))
      );
    }
    
    if (values.paymentMethod) {
      filtered = filtered.filter(exp => exp.paymentMethod === values.paymentMethod);
    }
    
    if (values.search) {
      const searchTerm = values.search.toLowerCase();
      filtered = filtered.filter(exp => 
        exp.description.toLowerCase().includes(searchTerm) ||
        (exp.tags && exp.tags.some(tag => tag.toLowerCase().includes(searchTerm)))
      );
    }
    
    setFilteredExpenses(filtered);
    updateChartData(filtered);
  };

  // Add new category to IndexedDB
  const addCategory = async (name, color, icon) => {
    if (!db) return;
    
    try {
      const tx = db.transaction('categories', 'readwrite');
      const store = tx.objectStore('categories');
      
      const newCategory = {
        name,
        color,
        icon
      };
      
      await store.add(newCategory);
      await tx.done;
      
      // Refresh categories list
      const updatedCategories = await db.transaction('categories').objectStore('categories').getAll();
      setCategories(updatedCategories);
      
      message.success('Category added successfully');
    } catch (error) {
      console.error('Error adding category:', error);
      message.error('Failed to add category');
    }
  };

    const calculateSummary = () => {
        const { start: weekStart, end: weekEnd } = getCurrentWeekDates();
        const { start: monthStart, end: monthEnd } = getCurrentMonthDates();
        
        const weekExpenses = expenses.filter(exp => 
            moment(exp.date).isBetween(weekStart, weekEnd, null, '[]')
        );
        const monthExpenses = expenses.filter(exp => 
            moment(exp.date).isBetween(monthStart, monthEnd, null, '[]')
        );
        const lastMonthExpenses = expenses.filter(exp => 
            moment(exp.date).isSame(moment().subtract(1, 'month'), 'month')
        );
        
        const weekTotal = weekExpenses.reduce((sum, exp) => sum + exp.amount, 0);
        const monthTotal = monthExpenses.reduce((sum, exp) => sum + exp.amount, 0);
        const lastMonthTotal = lastMonthExpenses.reduce((sum, exp) => sum + exp.amount, 0);
        
        const dailyAverage = monthTotal / moment().date();
        const comparison = monthTotal - lastMonthTotal;
        
        return {
            weekTotal,
            monthTotal,
            lastMonthTotal,
            dailyAverage,
            comparison,
            weekExpenses,
            monthExpenses
        };
    };

  const summary = calculateSummary();

  // Table columns
  const columns = [
    {
      title: 'Date',
      dataIndex: 'date',
      key: 'date',
      render: (date) => moment(date).format('MMM D, YYYY'),
      sorter: (a, b) => moment(a.date).unix() - moment(b.date).unix()
    },
    {
      title: 'Category',
      dataIndex: 'category',
      key: 'category',
      render: (category) => {
        const cat = categories.find(c => c.name === category);
        return (
          <Tag color={cat?.color || '#999'}>
            {cat?.icon} {category}
          </Tag>
        );
      },
      filters: categories.map(cat => ({ text: cat.name, value: cat.name })),
      onFilter: (value, record) => record.category === value
    },
    {
      title: 'Amount',
      dataIndex: 'amount',
      key: 'amount',
      render: (amount) => `Rs ${amount.toFixed(2)}`,
      sorter: (a, b) => a.amount - b.amount
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description'
    },
    {
      title: 'Payment Method',
      dataIndex: 'paymentMethod',
      key: 'paymentMethod',
      filters: paymentMethods.map(method => ({ text: method, value: method })),
      onFilter: (value, record) => record.paymentMethod === value
    },
    {
      title: 'Tags',
      dataIndex: 'tags',
      key: 'tags',
      render: (tags) => tags?.map(tag => <Tag key={tag}>{tag}</Tag>)
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => (
        <div>
          <Button 
            icon={<EditOutlined />} 
            onClick={() => handleEdit(record)}
            style={{ marginRight: 8 }}
          />
          <Button 
            icon={<DeleteOutlined />} 
            onClick={() => deleteExpense(record.id)}
            style={{ marginRight: 8 }}
            danger
          />
          <Button 
            icon={<CopyOutlined />} 
            onClick={() => handleDuplicate(record)}
            style={{ marginRight: 8 }}
          />
          <Button 
            icon={<SyncOutlined />} 
            onClick={() => toggleRecurring(record)}
            type={record.recurring ? 'primary' : 'default'}
          />
        </div>
      )
    }
  ];

  const openBudgetEditor = () => {
    setEditingBudget({
        weekly: budgets.weekly || 0,
        monthly: budgets.monthly || 0,
        categories: budgets.categories || {}
    });
    setIsBudgetModalVisible(true);
    };

    const handleSaveBudget = async () => {
        try {
            const tx = db.transaction('budgets', 'readwrite');
            const store = tx.objectStore('budgets');
            
            const updatedBudget = {
            id: 1,
            weekly: editingBudget.weekly,
            monthly: editingBudget.monthly,
            categories: editingBudget.categories
            };
            
            await store.put(updatedBudget);
            await tx.done;
            
            setBudgets(updatedBudget);
            setIsBudgetModalVisible(false);
            message.success('Budgets updated successfully');
        } catch (error) {
            console.error('Error saving budgets:', error);
            message.error('Failed to update budgets');
        }
    };

    const exportData = () => {
        // Prepare summary data
        const summary = calculateSummary();
        const summaryText = `
This Week
Rs ${(summary.weekTotal || 0).toFixed(2)}

This Month
Rs ${(summary.monthTotal || 0).toFixed(2)}
Rs {summary.comparison >= 0 ? '+' : ''}${(summary.comparison || 0).toFixed(2)} vs last month

Daily Average
Rs ${(summary.dailyAverage || 0).toFixed(2)}

Budget Status
Rs ${(summary.monthTotal || 0).toFixed(2)} / Rs ${(budgets.monthly || 0).toFixed(2)}
Rs {((summary.monthTotal / (budgets.monthly || 1)) * 100 || 0).toFixed(1)}%
        `;

        // Prepare expense data
        let expenseText = '\n\nExpense Records:\n';
        expenseText += 'Date\tCategory\tAmount\tDescription\tPayment Method\tTags\n';
        
        // Generate filename with date range if expenses exist
        let filename = 'expense_report';
        
        if (filteredExpenses.length > 0) {
            const dates = filteredExpenses.map(exp => moment(exp.date));
            const minDate = moment.min(dates).format('YYYY-MM-DD');
            const maxDate = moment.max(dates).format('YYYY-MM-DD');
            filename += `_${minDate}_to_${maxDate}`;
            
            // Add expense records
            filteredExpenses.forEach(exp => {
            expenseText += `${exp.date}\t${exp.category}\tRs ${exp.amount.toFixed(2)}\t${exp.description}\t${exp.paymentMethod}\t${exp.tags?.join(', ') || ''}\n`;
            });
        }

        // Combine and create blob
        const fullText = summaryText + expenseText;
        const blob = new Blob([fullText], { type: 'text/plain;charset=utf-8' });
        
        saveAs(blob, `${filename}.csv`);
    };

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <div className="expense-page">
        <Row gutter={16}>
        <Col span={6}>
            <Card size="small" title="Weekly Budget Status">
            <h3>${(summary.weekTotal || 0).toFixed(2)} / ${(budgets.weekly || 0).toFixed(2)}</h3>
            <div style={{ marginTop: 8 }}>
                <Progress 
                percent={Math.min(100, ((summary.weekTotal || 0) / (budgets.weekly || 1)) * 100)}
                status={(summary.weekTotal || 0) > (budgets.weekly || 0) ? 'exception' : 'success'}
                />
            </div>
            </Card>
        </Col>
        <Col span={6}>
            <Card size="small" title="Monthly Budget Status">
            <h3>${(summary.monthTotal || 0).toFixed(2)} / ${(budgets.monthly || 0).toFixed(2)}</h3>
            <div style={{ marginTop: 8 }}>
                <Progress 
                percent={Math.min(100, ((summary.monthTotal || 0) / (budgets.monthly || 1)) * 100)}
                status={(summary.monthTotal || 0) > (budgets.monthly || 0) ? 'exception' : 'success'}
                />
            </div>
            </Card>
        </Col>
        <Col span={6}>
            <Card size="small" title="Daily Average">
            <h3>${(summary.dailyAverage || 0).toFixed(2)}</h3>
            <p>Based on {moment().date()} days</p>
            </Card>
        </Col>
        <Col span={6}>
            <Card size="small" title="Budget Controls">
            <Button 
                type="primary" 
                onClick={openBudgetEditor}
                style={{ width: '100%' }}
            >
                Edit Budgets
            </Button>
            </Card>
        </Col>
        <Col span={6}>
            <Card size="small" title="Export Data">
                <Button 
                type="primary" 
                icon={<DownloadOutlined />}
                onClick={exportData}
                style={{ width: '100%' }}
                >
                Export Data
                </Button>
            </Card>
            </Col>
    </Row>
    <Card title="Category Budgets" style={{ marginTop: 16 }}>
        {budgets.categories && Object.entries(budgets.categories).map(([category, budget]) => (
            <div key={category} style={{ marginBottom: 12 }}>
            <h4>{category}</h4>
            {budget.weekly && (
                <div style={{ marginBottom: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Weekly: ${(summary.weekExpenses
                    .filter(exp => exp.category === category)
                    .reduce((sum, exp) => sum + exp.amount, 0) || 0).toFixed(2)} / ${budget.weekly}</span>
                </div>
                <Progress 
                    percent={Math.min(100, ((summary.weekExpenses
                    .filter(exp => exp.category === category)
                    .reduce((sum, exp) => sum + exp.amount, 0) || 0) / budget.weekly) * 100)}
                    status={(summary.weekExpenses
                    .filter(exp => exp.category === category)
                    .reduce((sum, exp) => sum + exp.amount, 0) || 0) > budget.weekly ? 'exception' : 'success'}
                    size="small"
                />
                </div>
            )}
            {budget.monthly && (
                <div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Monthly: ${(summary.monthExpenses
                    .filter(exp => exp.category === category)
                    .reduce((sum, exp) => sum + exp.amount, 0) || 0).toFixed(2)} / ${budget.monthly}</span>
                </div>
                <Progress 
                    percent={Math.min(100, ((summary.monthExpenses
                    .filter(exp => exp.category === category)
                    .reduce((sum, exp) => sum + exp.amount, 0) || 0) / budget.monthly) * 100)}
                    status={(summary.monthExpenses
                    .filter(exp => exp.category === category)
                    .reduce((sum, exp) => sum + exp.amount, 0) || 0) > budget.monthly ? 'exception' : 'success'}
                    size="small"
                />
                </div>
            )}
            </div>
        ))}
    </Card>
    

      <Row gutter={16}>
        <Col span={8}>
          <Card title={isEditing ? "Edit Expense" : "Add New Expense"} style={{ marginBottom: 24 }}>
            <Form
              form={form}
              layout="vertical"
              onFinish={onFinish}
              initialValues={{
                recurring: false
              }}
            >
              <Form.Item
                label="Amount"
                name="amount"
                rules={[{ required: true, message: 'Please input the amount!' }]}
              >
                <Input type="number" prefix="Rs " />
              </Form.Item>

              <Form.Item
                label="Category"
                name="category"
                rules={[{ required: true, message: 'Please select a category!' }]}
              >
                <Select
                  dropdownRender={menu => (
                    <>
                      {menu}
                      <Divider style={{ margin: '8px 0' }} />
                      <div style={{ padding: '0 8px 4px' }}>
                        <Button 
                          type="text" 
                          block 
                          onClick={() => {
                            // In a real app, you'd show a modal to add new category
                            const newCatName = prompt('Enter new category name:');
                            if (newCatName) {
                              addCategory(newCatName, '#999999', '🏷️');
                            }
                          }}
                        >
                          + Add new category
                        </Button>
                      </div>
                    </>
                  )}
                >
                  {categories.map(category => (
                    <Option key={category.id} value={category.name}>
                      <Tag color={category.color}>{category.icon} {category.name}</Tag>
                    </Option>
                  ))}
                </Select>
              </Form.Item>

              <Form.Item
                label="Date"
                name="date"
                rules={[{ required: true, message: 'Please select the date!' }]}
              >
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>

              <Form.Item
                label="Description"
                name="description"
                rules={[{ required: true, message: 'Please input a description!' }]}
              >
                <TextArea rows={2} />
              </Form.Item>

              <Form.Item
                label="Payment Method"
                name="paymentMethod"
                rules={[{ required: true, message: 'Please select a payment method!' }]}
              >
                <Select>
                  {paymentMethods.map(method => (
                    <Option key={method} value={method}>{method}</Option>
                  ))}
                </Select>
              </Form.Item>

              <Form.Item
                label="Tags"
                name="tags"
              >
                <Select mode="multiple">
                  {tags.map(tag => (
                    <Option key={tag} value={tag}>{tag}</Option>
                  ))}
                </Select>
              </Form.Item>

              <Form.Item
                label="Receipt"
                name="receipt"
              >
                <Upload
                  beforeUpload={(file) => {
                    // In a real app, you'd store the file in IndexedDB or upload to server
                    message.info('Receipt upload would be implemented in production');
                    return false;
                  }}
                >
                  <Button icon={<UploadOutlined />}>Upload Receipt</Button>
                </Upload>
              </Form.Item>

              <Form.Item
                label="Recurring Expense"
                name="recurring"
                valuePropName="checked"
              >
                <Input type="checkbox" />
              </Form.Item>

              <Form.Item>
                <Button type="primary" htmlType="submit">
                  {isEditing ? 'Update Expense' : 'Add Expense'}
                </Button>
                {isEditing && (
                  <Button 
                    style={{ marginLeft: 8 }}
                    onClick={() => {
                      form.resetFields();
                      setIsEditing(false);
                      setEditingExpense(null);
                    }}
                  >
                    Cancel
                  </Button>
                )}
              </Form.Item>
            </Form>
          </Card>

          <Card title="Budget Status">
            <div>
              <h4>Overall Budget: ${(budgets.monthly || 0).toFixed(2)}</h4>
              <div style={{ marginBottom: 16 }}>
                <div style={{ 
                  height: 20, 
                  backgroundColor: '#f0f0f0',
                  borderRadius: 10,
                  overflow: 'hidden'
                }}>
                  <div 
                    style={{ 
                      width: `${Math.min(100, ((summary.monthTotal || 0) / (budgets.monthly || 1)) * 100)}%`,
                      height: '100%',
                      backgroundColor: (summary.monthTotal || 0) > (budgets.monthly || 0) ? '#ff4d4f' : '#52c41a'
                    }}
                  />
                </div>
                <div style={{ textAlign: 'right', marginTop: 4 }}>
                  ${(summary.monthTotal || 0).toFixed(2)} / ${(budgets.monthly || 0).toFixed(2)}
                </div>
              </div>
            </div>
            <Divider />
            <h4>Category Budgets</h4>
            {budgets.categories && Object.entries(budgets.categories).map(([category, budget]) => {
              const categoryExpenses = filteredExpenses
                .filter(exp => exp.category === category)
                .reduce((sum, exp) => sum + exp.amount, 0);
              const percentage = (categoryExpenses / budget.monthly) * 100;
              
              return (
                <div key={category} style={{ marginBottom: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>{category}</span>
                    <span>${categoryExpenses.toFixed(2)} / ${budget.monthly}</span>
                  </div>
                  <div style={{ 
                    height: 10, 
                    backgroundColor: '#f0f0f0',
                    borderRadius: 5,
                    overflow: 'hidden'
                  }}>
                    <div 
                      style={{ 
                        width: `${Math.min(100, percentage)}%`,
                        height: '100%',
                        backgroundColor: categoryExpenses > budget.monthly ? '#ff4d4f' : '#52c41a'
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </Card>
        </Col>

        <Col span={16}>
          <Card title="Filter Expenses" style={{ marginBottom: 24 }}>
            <Form layout="inline" onFinish={handleFilter}>
              <Form.Item name="dateRange" label="Date Range">
                <RangePicker />
              </Form.Item>

              <Form.Item name="category" label="Category">
                <Select style={{ width: 120 }} allowClear>
                  {categories.map(category => (
                    <Option key={category.id} value={category.name}>
                      {category.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>

              <Form.Item name="amountRange" label="Amount Range">
                <Input.Group compact>
                  <Form.Item name={['amountRange', 0]} noStyle>
                    <Input style={{ width: 80 }} placeholder="Min" type="number" />
                  </Form.Item>
                  <Form.Item name={['amountRange', 1]} noStyle>
                    <Input style={{ width: 80, marginLeft: 8 }} placeholder="Max" type="number" />
                  </Form.Item>
                </Input.Group>
              </Form.Item>

              <Form.Item name="tags" label="Tags">
                <Select mode="multiple" style={{ width: 150 }} allowClear>
                  {tags.map(tag => (
                    <Option key={tag} value={tag}>{tag}</Option>
                  ))}
                </Select>
              </Form.Item>

              <Form.Item name="paymentMethod" label="Payment Method">
                <Select style={{ width: 150 }} allowClear>
                  {paymentMethods.map(method => (
                    <Option key={method} value={method}>{method}</Option>
                  ))}
                </Select>
              </Form.Item>

              <Form.Item name="search">
                <Input.Search placeholder="Search descriptions/tags" />
              </Form.Item>

              <Form.Item>
                <Button type="primary" htmlType="submit">
                  Filter
                </Button>
                <Button 
                  style={{ marginLeft: 8 }}
                  onClick={() => {
                    setFilteredExpenses(expenses);
                    updateChartData(expenses);
                  }}
                >
                  Reset
                </Button>
              </Form.Item>
            </Form>
          </Card>

          <Card title="Expenses List">
            <Table 
              columns={columns} 
              dataSource={filteredExpenses} 
              rowKey="id"
              pagination={{ pageSize: 10 }}
            />
          </Card>

          <Row gutter={16} style={{ marginTop: 24 }}>
            <Col span={12}>
              <Card title="Spending by Category">
                <Pie data={pieData} />
              </Card>
            </Col>
            <Col span={12}>
              <Card title="Monthly Spending">
                <Bar data={barData} />
              </Card>
            </Col>
          </Row>

          <Row gutter={16} style={{ marginTop: 24 }}>
            <Col span={24}>
              <Card title="Spending Trend">
                <Line data={lineData} />
              </Card>
            </Col>
          </Row>
        </Col>
      </Row>

        <Modal
            title="Set Budget Limits"
            visible={isBudgetModalVisible}
            onOk={handleSaveBudget}
            onCancel={() => setIsBudgetModalVisible(false)}
            width={800}
            >
            <Form layout="vertical">
                <Row gutter={16}>
                <Col span={12}>
                    <Form.Item label="Weekly Overall Budget">
                    <Input 
                        type="number" 
                        prefix="Rs " 
                        value={editingBudget.weekly}
                        onChange={(e) => setEditingBudget({
                        ...editingBudget,
                        weekly: parseFloat(e.target.value) || 0
                        })}
                    />
                    </Form.Item>
                </Col>
                <Col span={12}>
                    <Form.Item label="Monthly Overall Budget">
                    <Input 
                        type="number" 
                        prefix="Rs " 
                        value={editingBudget.monthly}
                        onChange={(e) => setEditingBudget({
                        ...editingBudget,
                        monthly: parseFloat(e.target.value) || 0
                        })}
                    />
                    </Form.Item>
                </Col>
                </Row>
                
                <Divider>Category Budgets</Divider>
                
                {categories.map(category => (
                <Row gutter={16} key={category.id} style={{ marginBottom: 16 }}>
                    <Col span={6}>
                    <h4>
                        <Tag color={category.color}>{category.icon} {category.name}</Tag>
                    </h4>
                    </Col>
                    <Col span={9}>
                    <Form.Item label="Weekly Budget">
                        <Input 
                        type="number" 
                        prefix="Rs " 
                        value={editingBudget.categories[category.name]?.weekly || ''}
                        onChange={(e) => setEditingBudget({
                            ...editingBudget,
                            categories: {
                            ...editingBudget.categories,
                            [category.name]: {
                                ...(editingBudget.categories[category.name] || {}),
                                weekly: parseFloat(e.target.value) || 0
                            }
                            }
                        })}
                        />
                    </Form.Item>
                    </Col>
                    <Col span={9}>
                    <Form.Item label="Monthly Budget">
                        <Input 
                        type="number" 
                        prefix="Rs " 
                        value={editingBudget.categories[category.name]?.monthly || ''}
                        onChange={(e) => setEditingBudget({
                            ...editingBudget,
                            categories: {
                            ...editingBudget.categories,
                            [category.name]: {
                                ...(editingBudget.categories[category.name] || {}),
                                monthly: parseFloat(e.target.value) || 0
                            }
                            }
                        })}
                        />
                    </Form.Item>
                    </Col>
                </Row>
                ))}
            </Form>
        </Modal>
    </div>
  );
};

export default ExpensePage;