// Simple SQL parser for our RDBMS
type ColumnType = 'INTEGER' | 'STRING' | 'FLOAT' | 'BOOLEAN' | 'DATE';

interface ColumnDef {
  name: string;
  type: ColumnType;
  primaryKey?: boolean;
  unique?: boolean;
  nullable?: boolean;
  defaultValue?: any;
}

interface ParsedQuery {
  type: 'CREATE_TABLE' | 'INSERT' | 'SELECT' | 'UPDATE' | 'DELETE' | 'DROP_TABLE' | 'UNKNOWN';
  tableName?: string;
  columns?: ColumnDef[];
  values?: any[];
  where?: any;
  updates?: any;
  data?: any;
}

export const parseSQL = (sql: string): ParsedQuery => {
  const trimmed = sql.trim().toUpperCase();
  
  // CREATE TABLE
  if (trimmed.startsWith('CREATE TABLE')) {
    return parseCreateTable(sql);
  }
  
  // INSERT INTO
  if (trimmed.startsWith('INSERT INTO')) {
    return parseInsert(sql);
  }
  
  // SELECT
  if (trimmed.startsWith('SELECT')) {
    return parseSelect(sql);
  }
  
  // UPDATE
  if (trimmed.startsWith('UPDATE')) {
    return parseUpdate(sql);
  }
  
  // DELETE
  if (trimmed.startsWith('DELETE')) {
    return parseDelete(sql);
  }
  
  // DROP TABLE
  if (trimmed.startsWith('DROP TABLE')) {
    return parseDropTable(sql);
  }
  
  return { type: 'UNKNOWN' };
};

const parseCreateTable = (sql: string): ParsedQuery => {
  const match = sql.match(/CREATE TABLE\s+(\w+)\s*\((.*)\)/i);
  if (!match) throw new Error('Invalid CREATE TABLE syntax');
  
  const tableName = match[1];
  const columnsStr = match[2];
  const columns: ColumnDef[] = [];
  
  // Parse column definitions
  const columnDefs = columnsStr.split(',').map(def => def.trim());
  
  columnDefs.forEach(def => {
    const parts = def.split(/\s+/);
    const name = parts[0];
    const type = parts[1].toUpperCase() as ColumnType;
    
    const column: ColumnDef = {
      name,
      type,
      primaryKey: def.toUpperCase().includes('PRIMARY KEY'),
      unique: def.toUpperCase().includes('UNIQUE'),
      nullable: !def.toUpperCase().includes('NOT NULL'),
    };
    
    // Parse default value
    const defaultMatch = def.match(/DEFAULT\s+([^\s,]+)/i);
    if (defaultMatch) {
      column.defaultValue = parseValue(defaultMatch[1], type);
    }
    
    columns.push(column);
  });
  
  return {
    type: 'CREATE_TABLE',
    tableName,
    columns,
  };
};

const parseInsert = (sql: string): ParsedQuery => {
  const match = sql.match(/INSERT INTO\s+(\w+)\s*(?:\(([^)]+)\))?\s*VALUES\s*\(([^)]+)\)/i);
  if (!match) throw new Error('Invalid INSERT syntax');
  
  const tableName = match[1];
  const columnsStr = match[2];
  const valuesStr = match[3];
  
  const columns = columnsStr ? columnsStr.split(',').map(c => c.trim()) : [];
  const values = parseValues(valuesStr);
  
  return {
    type: 'INSERT',
    tableName,
    data: columns.length === 0 ? values[0] : columns.reduce((obj, col, i) => ({
      ...obj,
      [col]: values[0][i]
    }), {}),
  };
};

const parseSelect = (sql: string): ParsedQuery => {
  const match = sql.match(/SELECT\s+(.+?)\s+FROM\s+(\w+)(?:\s+WHERE\s+(.+))?/i);
  if (!match) throw new Error('Invalid SELECT syntax');
  
  const tableName = match[2];
  const whereStr = match[3];
  let where = undefined;
  
  if (whereStr) {
    where = parseWhere(whereStr);
  }
  
  return {
    type: 'SELECT',
    tableName,
    where,
  };
};

const parseUpdate = (sql: string): ParsedQuery => {
  const match = sql.match(/UPDATE\s+(\w+)\s+SET\s+(.+?)(?:\s+WHERE\s+(.+))?/i);
  if (!match) throw new Error('Invalid UPDATE syntax');
  
  const tableName = match[1];
  const setStr = match[2];
  const whereStr = match[3];
  
  const updates = parseSet(setStr);
  const where = whereStr ? parseWhere(whereStr) : undefined;
  
  return {
    type: 'UPDATE',
    tableName,
    updates,
    where,
  };
};

const parseDelete = (sql: string): ParsedQuery => {
  const match = sql.match(/DELETE FROM\s+(\w+)(?:\s+WHERE\s+(.+))?/i);
  if (!match) throw new Error('Invalid DELETE syntax');
  
  const tableName = match[1];
  const whereStr = match[2];
  const where = whereStr ? parseWhere(whereStr) : undefined;
  
  return {
    type: 'DELETE',
    tableName,
    where,
  };
};

const parseDropTable = (sql: string): ParsedQuery => {
  const match = sql.match(/DROP TABLE\s+(\w+)/i);
  if (!match) throw new Error('Invalid DROP TABLE syntax');
  
  return {
    type: 'DROP_TABLE',
    tableName: match[1],
  };
};

const parseValues = (valuesStr: string): any[][] => {
  // Simple parser for values like (1, 'John', true)
  const values: any[][] = [];
  const valueGroups = valuesStr.split('),(').map(group => group.replace(/[()]/g, ''));
  
  valueGroups.forEach(group => {
    const items = group.split(',').map(item => item.trim());
    const parsed = items.map(item => {
      // Remove quotes
      if (item.startsWith("'") && item.endsWith("'")) {
        return item.slice(1, -1);
      }
      // Parse booleans
      if (item.toUpperCase() === 'TRUE') return true;
      if (item.toUpperCase() === 'FALSE') return false;
      // Parse numbers
      if (!isNaN(Number(item))) return Number(item);
      // Return as-is
      return item;
    });
    values.push(parsed);
  });
  
  return values;
};

const parseSet = (setStr: string): any => {
  const updates: any = {};
  const pairs = setStr.split(',').map(pair => pair.trim());
  
  pairs.forEach(pair => {
    const [key, value] = pair.split('=').map(part => part.trim());
    updates[key] = parseValue(value);
  });
  
  return updates;
};

const parseWhere = (whereStr: string): any => {
  // Simple WHERE parser for conditions like "id = 1" or "name = 'John'"
  const conditions: any = {};
  
  // Split by AND if multiple conditions
  const andConditions = whereStr.split(' AND ').map(cond => cond.trim());
  
  andConditions.forEach(cond => {
    const match = cond.match(/(\w+)\s*([=<>!]+)\s*(.+)/);
    if (match) {
      const [, column, operator, value] = match;
      // For now, only support equality
      if (operator === '=') {
        conditions[column] = parseValue(value);
      }
    }
  });
  
  return conditions;
};

const parseValue = (value: string, type?: ColumnType): any => {
  let trimmed = value.trim();
  
  // Remove quotes
  if (trimmed.startsWith("'") && trimmed.endsWith("'")) {
    trimmed = trimmed.slice(1, -1);
  }
  
  // Convert based on type
  if (type === 'INTEGER') return parseInt(trimmed, 10);
  if (type === 'FLOAT') return parseFloat(trimmed);
  if (type === 'BOOLEAN') return trimmed.toUpperCase() === 'TRUE';
  if (type === 'DATE') return new Date(trimmed).toISOString();
  
  // Auto-detect
  if (trimmed === 'true' || trimmed === 'false') return trimmed === 'true';
  if (!isNaN(Number(trimmed))) return Number(trimmed);
  
  return trimmed;
};