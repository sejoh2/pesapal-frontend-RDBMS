import axios from 'axios';

// Use localhost for development, replace with Render URL when deployed
const API_BASE_URL = 'https://pesapal-rdbms-nr9b.onrender.com' || 'http://localhost:3000';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Helper to handle errors
const handleError = (error: any) => {
  console.error('API Error:', error);
  throw error.response?.data || { message: 'Network error' };
};

// Database API
export const databaseAPI = {
  // Health check
  health: () => api.get('/health').then(res => res.data).catch(handleError),
  
  // Table operations
  createTable: (name: string, columns: any[]) =>
    api.post('/api/db/tables', { name, columns }).then(res => res.data).catch(handleError),
  
  listTables: () =>
    api.get('/api/db/tables').then(res => res.data).catch(handleError),
  
  getTableSchema: (tableName: string) =>
    api.get(`/api/db/tables/${tableName}`).then(res => res.data).catch(handleError),
  
  dropTable: (tableName: string) =>
    api.delete(`/api/db/tables/${tableName}`).then(res => res.data).catch(handleError),
  
  // Row operations
  insertRow: (tableName: string, data: any) =>
    api.post(`/api/db/tables/${tableName}/rows`, data).then(res => res.data).catch(handleError),
  
  selectRows: (tableName: string, where?: any) =>
    api.get(`/api/db/tables/${tableName}/rows`, {
      params: where ? { where: JSON.stringify(where) } : {}
    }).then(res => res.data).catch(handleError),
  
  updateRows: (tableName: string, updates: any, where?: any) =>
    api.put(`/api/db/tables/${tableName}/rows`, { updates, where }).then(res => res.data).catch(handleError),
  
  deleteRows: (tableName: string, where?: any) =>
  api.request({
    method: 'DELETE',
    url: `/api/db/tables/${tableName}/rows`,
    data: { where },
  })
  .then(res => res.data)
  .catch(handleError),

  
  // Database info
  getDatabaseInfo: () =>
    api.get('/api/db/info').then(res => res.data).catch(handleError),
  
  // Debug
  debugTable: (tableName: string) =>
    api.get(`/api/db/debug/${tableName}`).then(res => res.data).catch(handleError),
};

export default api;