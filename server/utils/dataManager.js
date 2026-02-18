const fs = require('fs').promises;
const path = require('path');
const { v4: uuidv4 } = require('uuid');

/**
 * Generic data manager for JSON file-based CRUD operations
 * Supports: locations, checklists, routes, schedules, executions, incidents
 */
class DataManager {
  constructor(dataDir = path.join(__dirname, '../data')) {
    this.dataDir = dataDir;
    this.entities = {
      locations: 'locations.json',
      checklists: 'checklists.json',
      routes: 'routes.json',
      schedules: 'schedules.json',
      executions: 'executions.json',
      incidents: 'incidents.json'
    };
  }

  /**
   * Get file path for an entity
   */
  getFilePath(entity) {
    if (!this.entities[entity]) {
      throw new Error(`Unknown entity: ${entity}`);
    }
    return path.join(this.dataDir, this.entities[entity]);
  }

  /**
   * Read all records for an entity
   * @param {string} entity - Entity name (locations, checklists, etc.)
   * @returns {Promise<Array>} Array of records
   */
  async readAll(entity) {
    try {
      const filePath = this.getFilePath(entity);
      const data = await fs.readFile(filePath, 'utf-8');
      return JSON.parse(data);
    } catch (error) {
      if (error.code === 'ENOENT') {
        // File doesn't exist, return empty array
        return [];
      }
      throw error;
    }
  }

  /**
   * Read a single record by ID
   * @param {string} entity - Entity name
   * @param {string} id - Record ID
   * @returns {Promise<Object|null>} Record or null if not found
   */
  async readById(entity, id) {
    const records = await this.readAll(entity);
    return records.find(r => r.id === id) || null;
  }

  /**
   * Create a new record
   * @param {string} entity - Entity name
   * @param {Object} data - Record data (without ID)
   * @returns {Promise<Object>} Created record with ID
   */
  async create(entity, data) {
    const records = await this.readAll(entity);

    // Generate ID if not provided
    const newRecord = {
      id: data.id || this.generateId(entity),
      ...data,
      createdAt: data.createdAt || new Date().toISOString(),
      updatedAt: data.updatedAt || new Date().toISOString()
    };

    records.push(newRecord);
    await this.writeAll(entity, records);

    return newRecord;
  }

  /**
   * Update an existing record
   * @param {string} entity - Entity name
   * @param {string} id - Record ID
   * @param {Object} data - Updated data
   * @returns {Promise<Object|null>} Updated record or null if not found
   */
  async update(entity, id, data) {
    const records = await this.readAll(entity);
    const index = records.findIndex(r => r.id === id);

    if (index === -1) {
      return null;
    }

    // Merge update with existing data
    records[index] = {
      ...records[index],
      ...data,
      id, // Preserve ID
      createdAt: records[index].createdAt, // Preserve creation date
      updatedAt: new Date().toISOString()
    };

    await this.writeAll(entity, records);
    return records[index];
  }

  /**
   * Delete a record
   * @param {string} entity - Entity name
   * @param {string} id - Record ID
   * @returns {Promise<boolean>} True if deleted, false if not found
   */
  async delete(entity, id) {
    const records = await this.readAll(entity);
    const filteredRecords = records.filter(r => r.id !== id);

    if (filteredRecords.length === records.length) {
      return false; // Record not found
    }

    await this.writeAll(entity, filteredRecords);
    return true;
  }

  /**
   * Query records with filter function
   * @param {string} entity - Entity name
   * @param {Function} filterFn - Filter function (record => boolean)
   * @returns {Promise<Array>} Filtered records
   */
  async query(entity, filterFn) {
    const records = await this.readAll(entity);
    return records.filter(filterFn);
  }

  /**
   * Write all records to file
   * @param {string} entity - Entity name
   * @param {Array} records - Records array
   */
  async writeAll(entity, records) {
    const filePath = this.getFilePath(entity);
    await fs.writeFile(filePath, JSON.stringify(records, null, 2), 'utf-8');
  }

  /**
   * Generate ID for new record
   * @param {string} entity - Entity name
   * @returns {string} Generated ID
   */
  generateId(entity) {
    const prefixes = {
      locations: 'loc',
      checklists: 'chk',
      routes: 'route',
      schedules: 'sched',
      executions: 'exec',
      incidents: 'icd'
    };

    const prefix = prefixes[entity] || 'rec';

    // For routes, use UUID for compatibility with existing patrol IDs
    if (entity === 'routes') {
      return uuidv4();
    }

    // For others, use prefix + timestamp
    const timestamp = Date.now().toString().slice(-10);
    return `${prefix}-${timestamp}`;
  }

  /**
   * Check if entity file exists
   * @param {string} entity - Entity name
   * @returns {Promise<boolean>}
   */
  async exists(entity) {
    try {
      const filePath = this.getFilePath(entity);
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Initialize empty entity file if it doesn't exist
   * @param {string} entity - Entity name
   */
  async initialize(entity) {
    const exists = await this.exists(entity);
    if (!exists) {
      await this.writeAll(entity, []);
    }
  }

  /**
   * Get count of records
   * @param {string} entity - Entity name
   * @returns {Promise<number>}
   */
  async count(entity) {
    const records = await this.readAll(entity);
    return records.length;
  }
}

module.exports = DataManager;
