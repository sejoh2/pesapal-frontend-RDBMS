import React, { useState, useEffect } from 'react';
import { Toaster, toast } from 'react-hot-toast';
import { databaseAPI } from './services/api';
import { parseSQL } from './utils/sqlParser';

function App() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [tables, setTables] = useState<string[]>([]);
  const [selectedTable, setSelectedTable] = useState<string>('');
  const [tableData, setTableData] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'disconnected' | 'checking'>('checking');
  const [loadingTables, setLoadingTables] = useState(false);
  const [loadingTableData, setLoadingTableData] = useState(false);

  // Check connection on startup
  useEffect(() => {
    checkConnection();
    loadTables();
  }, []);

  const checkConnection = async () => {
    setConnectionStatus('checking');
    try {
      await databaseAPI.health();
      setConnectionStatus('connected');
      toast.success('Successfully connected to database');
    } catch (error) {
      setConnectionStatus('disconnected');
      toast.error('Failed to connect to database. Please check your connection.');
    }
  };

  const loadTables = async () => {
    setLoadingTables(true);
    try {
      const response = await databaseAPI.listTables();
      setTables(response.tables || []);
      if (response.tables?.length === 0) {
        toast.info('No tables found in database');
      }
    } catch (error: any) {
      console.error('Failed to load tables:', error);
      toast.error(`Failed to load tables: ${error.message || 'Unknown error'}`);
    } finally {
      setLoadingTables(false);
    }
  };

  const loadTableData = async (tableName: string) => {
    setLoadingTableData(true);
    try {
      const response = await databaseAPI.selectRows(tableName);
      setTableData(response.data || []);
      setSelectedTable(tableName);
      toast.success(`Loaded ${response.data?.length || 0} rows from ${tableName}`);
    } catch (error: any) {
      toast.error(`Failed to load table ${tableName}: ${error.message || 'Unknown error'}`);
    } finally {
      setLoadingTableData(false);
    }
  };

  const executeQuery = async () => {
    if (!query.trim()) {
      toast.error('Please enter a query');
      return;
    }

    setIsLoading(true);
    try {
      const parsed = parseSQL(query);
      
      switch (parsed.type) {
        case 'CREATE_TABLE':
          await databaseAPI.createTable(parsed.tableName!, parsed.columns!);
          toast.success(`Table "${parsed.tableName}" created successfully`);
          await loadTables();
          break;
          
        case 'INSERT':
          await databaseAPI.insertRow(parsed.tableName!, parsed.data!);
          toast.success('Row inserted successfully');
          if (selectedTable === parsed.tableName) {
            await loadTableData(selectedTable);
          }
          break;
          
        case 'SELECT':
          const response = await databaseAPI.selectRows(parsed.tableName!, parsed.where);
          setResults(response.data || []);
          toast.success(`Query returned ${response.data?.length || 0} row(s)`);
          break;
          
        case 'UPDATE':
          const updateRes = await databaseAPI.updateRows(parsed.tableName!, parsed.updates!, parsed.where);
          toast.success(`${updateRes.rowsAffected} row(s) updated successfully`);
          if (selectedTable === parsed.tableName) {
            await loadTableData(selectedTable);
          }
          break;
          
        case 'DELETE':
          const deleteRes = await databaseAPI.deleteRows(parsed.tableName!, parsed.where);
          toast.success(`${deleteRes.rowsAffected} row(s) deleted successfully`);
          if (selectedTable === parsed.tableName) {
            await loadTableData(selectedTable);
          }
          break;
          
        case 'DROP_TABLE':
          await databaseAPI.dropTable(parsed.tableName!);
          toast.success(`Table "${parsed.tableName}" dropped successfully`);
          await loadTables();
          if (selectedTable === parsed.tableName) {
            setSelectedTable('');
            setTableData([]);
          }
          break;
          
        default:
          toast.error('Unsupported query type');
      }
    } catch (error: any) {
      console.error('Query execution error:', error);
      toast.error(`Query failed: ${error.message || 'Unknown error'}`);
    } finally {
      setIsLoading(false);
    }
  };

  const clearTable = async (tableName: string) => {
    if (!window.confirm(`Are you sure you want to clear all data from "${tableName}"? This action cannot be undone.`)) return;
    
    try {
      const response = await databaseAPI.deleteRows(tableName, {});
      toast.success(`${response.rowsAffected} row(s) cleared from ${tableName}`);
      if (selectedTable === tableName) {
        setTableData([]);
      }
    } catch (error: any) {
      toast.error(`Failed to clear table: ${error.message || 'Unknown error'}`);
    }
  };

  const sampleQueries = [
    "CREATE TABLE users (id INTEGER PRIMARY KEY, name STRING, email STRING UNIQUE, age INTEGER, active BOOLEAN DEFAULT true)",
    "INSERT INTO users (id, name, email, age) VALUES (1, 'John Doe', 'john@example.com', 30)",
    "SELECT * FROM users",
    "UPDATE users SET age = 31 WHERE id = 1",
    "DELETE FROM users WHERE id = 1",
    "DROP TABLE users",
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <Toaster 
        position="top-right" 
        toastOptions={{
          className: '!bg-gray-800 !text-white',
          success: {
            icon: '✅',
            className: '!bg-green-600 !text-white',
          },
          error: {
            icon: '❌',
            className: '!bg-red-600 !text-white',
          },
          loading: {
            className: '!bg-blue-600 !text-white',
          }
        }}
      />
      
      {/* Header */}
      <header className="bg-gradient-to-r from-blue-600 to-indigo-700 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row justify-between items-center space-y-3 sm:space-y-0">
            <div className="flex items-center space-x-3">
              <div className="bg-white/20 p-2 rounded-lg">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
                </svg>
              </div>
              <h1 className="text-2xl font-bold text-white">
                Pesapal RDBMS
              </h1>
            </div>
            <div className="flex items-center space-x-4">
              <div className={`px-4 py-2 rounded-full text-sm font-medium shadow-md flex items-center space-x-2 ${
                connectionStatus === 'connected' 
                  ? 'bg-gradient-to-r from-green-500 to-emerald-600 text-white' 
                  : connectionStatus === 'checking'
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-600 text-white'
                  : 'bg-gradient-to-r from-red-500 to-pink-600 text-white'
              }`}>
                <div className={`w-2 h-2 rounded-full animate-pulse ${
                  connectionStatus === 'connected' ? 'bg-green-300' :
                  connectionStatus === 'checking' ? 'bg-amber-300' : 'bg-red-300'
                }`}></div>
                <span>
                  {connectionStatus === 'connected' ? 'Connected' : 
                   connectionStatus === 'checking' ? 'Connecting...' : 'Disconnected'}
                </span>
              </div>
              <button
                onClick={checkConnection}
                className="bg-white/20 hover:bg-white/30 text-white font-medium py-2 px-4 rounded-lg transition-all duration-200 shadow-md hover:shadow-lg flex items-center space-x-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span>Reconnect</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Tables & Data */}
          <div className="lg:col-span-1 space-y-6">
            {/* Tables List */}
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
              <div className="bg-gradient-to-r from-gray-50 to-gray-100 px-5 py-4 border-b border-gray-200">
                <div className="flex justify-between items-center">
                  <h2 className="text-lg font-semibold text-gray-800">Database Tables</h2>
                  <button
                    onClick={loadTables}
                    disabled={loadingTables}
                    className="bg-blue-50 hover:bg-blue-100 text-blue-700 font-medium py-1.5 px-3 rounded-lg transition-all duration-200 flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loadingTables ? (
                      <>
                        <div className="w-4 h-4 border-2 border-blue-700 border-t-transparent rounded-full animate-spin"></div>
                        <span>Loading...</span>
                      </>
                    ) : (
                      <>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                        <span>Refresh</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
              
              <div className="p-4">
                {loadingTables ? (
                  <div className="flex justify-center items-center py-8">
                    <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                  </div>
                ) : tables.length === 0 ? (
                  <div className="text-center py-8">
                    <div className="text-gray-400 mb-2">
                      <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                      </svg>
                    </div>
                    <p className="text-gray-500 font-medium">No tables found</p>
                    <p className="text-gray-400 text-sm mt-1">Create a table using SQL</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {tables.map(table => (
                      <div
                        key={table}
                        className={`p-4 rounded-xl border transition-all duration-200 cursor-pointer hover:shadow-md ${
                          selectedTable === table 
                            ? 'bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-300 ring-2 ring-blue-100' 
                            : 'border-gray-200 hover:border-blue-200'
                        }`}
                        onClick={() => loadTableData(table)}
                      >
                        <div className="flex justify-between items-center">
                          <div className="flex items-center space-x-3">
                            <div className={`p-2 rounded-lg ${
                              selectedTable === table ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-500'
                            }`}>
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                              </svg>
                            </div>
                            <span className="font-medium text-gray-800">{table}</span>
                          </div>
                          <div className="flex space-x-1">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                clearTable(table);
                              }}
                              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors duration-200"
                              title="Clear table data"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Table Data Preview */}
            {selectedTable && (
              <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
                <div className="bg-gradient-to-r from-gray-50 to-gray-100 px-5 py-4 border-b border-gray-200">
                  <div className="flex justify-between items-center">
                    <h2 className="text-lg font-semibold text-gray-800">
                      Table: <span className="text-blue-600">{selectedTable}</span>
                    </h2>
                    <span className="text-sm text-gray-500">
                      {loadingTableData ? 'Loading...' : `${tableData.length} row(s)`}
                    </span>
                  </div>
                </div>
                
                <div className="p-4">
                  {loadingTableData ? (
                    <div className="flex justify-center items-center py-8">
                      <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                    </div>
                  ) : tableData.length === 0 ? (
                    <div className="text-center py-8">
                      <div className="text-gray-400 mb-2">
                        <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                      </div>
                      <p className="text-gray-500 font-medium">No data in table</p>
                      <p className="text-gray-400 text-sm mt-1">Insert data using SQL</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-gray-200">
                      <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                          <tr>
                            {Object.keys(tableData[0]).map(key => (
                              <th key={key} className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                                {key}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                          {tableData.slice(0, 5).map((row, index) => (
                            <tr key={index} className="hover:bg-gray-50 transition-colors duration-150">
                              {Object.values(row).map((value: any, cellIndex) => (
                                <td key={cellIndex} className="px-4 py-3 text-sm text-gray-800">
                                  {typeof value === 'boolean' ? (
                                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                      value ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                                    }`}>
                                      {value ? '✓ True' : '✗ False'}
                                    </span>
                                  ) : (
                                    <span className="truncate max-w-[150px] block" title={String(value)}>
                                      {String(value)}
                                    </span>
                                  )}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {tableData.length > 5 && (
                        <div className="bg-gray-50 px-4 py-2 border-t border-gray-200">
                          <p className="text-gray-500 text-sm text-center">
                            Showing first 5 of {tableData.length} rows
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Column - Query Editor & Results */}
          <div className="lg:col-span-2 space-y-6">
            {/* Query Editor */}
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
              <div className="bg-gradient-to-r from-gray-50 to-gray-100 px-5 py-4 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-800">SQL Editor</h2>
                <p className="text-sm text-gray-500 mt-1">Write your SQL queries below</p>
              </div>
              
              <div className="p-5">
                <div className="relative">
                  <textarea
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="w-full h-48 font-mono text-sm p-4 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 resize-none bg-gray-50"
                    placeholder="Enter your SQL query here...

Examples:
• CREATE TABLE users (id INTEGER PRIMARY KEY, name STRING, email STRING)
• INSERT INTO users (id, name, email) VALUES (1, 'John', 'john@example.com')
• SELECT * FROM users
• UPDATE users SET name = 'Jane' WHERE id = 1
• DELETE FROM users WHERE id = 1
• DROP TABLE users"
                    spellCheck="false"
                  />
                  <div className="absolute bottom-3 right-3">
                    <span className="text-xs text-gray-400 font-mono">
                      {query.length} chars
                    </span>
                  </div>
                </div>
                
                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    onClick={executeQuery}
                    disabled={isLoading}
                    className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold py-3 px-6 rounded-lg transition-all duration-200 shadow-md hover:shadow-lg disabled:opacity-70 disabled:cursor-not-allowed flex-1 min-w-[140px] flex items-center justify-center space-x-2"
                  >
                    {isLoading ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        <span>Executing...</span>
                      </>
                    ) : (
                      <>
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span>Execute Query</span>
                      </>
                    )}
                  </button>
                  
                  <button
                    onClick={() => setQuery('')}
                    className="bg-gray-100 hover:bg-gray-200 text-gray-800 font-medium py-3 px-6 rounded-lg transition-all duration-200 flex items-center space-x-2"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                    <span>Clear</span>
                  </button>
                  
                  <div className="relative flex-1 min-w-[200px]">
                    <select
                      onChange={(e) => {
                        if (e.target.value) {
                          setQuery(sampleQueries[parseInt(e.target.value)]);
                        }
                      }}
                      className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent appearance-none bg-white"
                      defaultValue=""
                    >
                      <option value="" disabled>Sample Queries</option>
                      {sampleQueries.map((q, i) => (
                        <option key={i} value={i} className="truncate">
                          {q.substring(0, 50)}...
                        </option>
                      ))}
                    </select>
                    <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                      <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Query Results */}
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
              <div className="bg-gradient-to-r from-gray-50 to-gray-100 px-5 py-4 border-b border-gray-200">
                <div className="flex justify-between items-center">
                  <h2 className="text-lg font-semibold text-gray-800">Query Results</h2>
                  <div className="text-sm text-gray-500">
                    {results.length} row(s) returned
                  </div>
                </div>
              </div>
              
              <div className="p-5">
                {results.length === 0 ? (
                  <div className="text-center py-10">
                    <div className="text-gray-300 mb-3">
                      <svg className="w-16 h-16 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                    </div>
                    <p className="text-gray-500 font-medium text-lg">No results to display</p>
                    <p className="text-gray-400 mt-1">Execute a SELECT query to see results here</p>
                    <button
                      onClick={() => {
                        setQuery('SELECT * FROM users');
                        toast.info('Sample SELECT query added to editor');
                      }}
                      className="mt-4 inline-flex items-center px-4 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg transition-colors duration-200"
                    >
                      Try: SELECT * FROM users
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-gray-200">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          {Object.keys(results[0]).map(key => (
                            <th key={key} className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                              {key}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {results.map((row, index) => (
                          <tr key={index} className="hover:bg-gray-50 transition-colors duration-150">
                            {Object.values(row).map((value: any, cellIndex) => (
                              <td key={cellIndex} className="px-4 py-3 text-sm text-gray-800">
                                {typeof value === 'boolean' ? (
                                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                    value ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                                  }`}>
                                    {value ? '✓ True' : '✗ False'}
                                  </span>
                                ) : (
                                  <span className="truncate max-w-[150px] block" title={String(value)}>
                                    {String(value)}
                                  </span>
                                )}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Database Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl p-5 text-white shadow-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm opacity-90">Total Tables</p>
                    <p className="text-3xl font-bold mt-1">{tables.length}</p>
                  </div>
                  <div className="bg-white/20 p-3 rounded-lg">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                  </div>
                </div>
              </div>
              
              <div className="bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl p-5 text-white shadow-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm opacity-90">Total Rows</p>
                    <p className="text-3xl font-bold mt-1">
                      {selectedTable ? tableData.length : '—'}
                    </p>
                    {selectedTable && (
                      <p className="text-xs opacity-80 mt-1">in {selectedTable}</p>
                    )}
                  </div>
                  <div className="bg-white/20 p-3 rounded-lg">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                </div>
              </div>
              
              <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl p-5 text-white shadow-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm opacity-90">Connection</p>
                    <p className="text-2xl font-bold mt-1 capitalize">{connectionStatus}</p>
                  </div>
                  <div className="bg-white/20 p-3 rounded-lg">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                  </div>
                </div>
              </div>
              
              <div className="bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl p-5 text-white shadow-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm opacity-90">SQL Operations</p>
                    <p className="text-3xl font-bold mt-1">6</p>
                    <p className="text-xs opacity-80 mt-1">CRUD Supported</p>
                  </div>
                  <div className="bg-white/20 p-3 rounded-lg">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-12 border-t border-gray-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-gray-700 font-medium">Pesapal RDBMS Challenge</p>
            <p className="text-gray-500 text-sm mt-2">
              Supports all CRUD operations: CREATE, INSERT, SELECT, UPDATE, DELETE, DROP
            </p>
            <div className="mt-4 flex justify-center space-x-4">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                SQL Parser
              </span>
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                Real-time
              </span>
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                File Storage
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;