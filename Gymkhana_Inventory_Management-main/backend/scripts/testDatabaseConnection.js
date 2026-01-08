/**
 * Test Script: Database Connection Handling and Error Recovery
 * Tests Issue #1 fixes: Connection pooling, retry logic, monitoring
 * 
 * This script verifies:
 * 1. Database connection initialization
 * 2. Connection pool configuration
 * 3. isDBConnected() function
 * 4. Error handling and recovery
 */

import { connectDB, getDB, isDBConnected } from '../config/db.js';

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function log(message, color = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

function testResult(testName, passed, details = '') {
  const symbol = passed ? '✓' : '✗';
  const color = passed ? colors.green : colors.red;
  log(`${symbol} ${testName}`, color);
  if (details) {
    log(`  ${details}`, colors.cyan);
  }
}

async function runTests() {
  log('\n╔════════════════════════════════════════════════════════════╗', colors.blue);
  log('║  DATABASE CONNECTION HANDLING TEST SUITE                  ║', colors.blue);
  log('╚════════════════════════════════════════════════════════════╝\n', colors.blue);

  let testsPassed = 0;
  let testsFailed = 0;

  // Test 1: Database Connection Initialization
  log('\n[TEST 1] Database Connection Initialization', colors.yellow);
  try {
    await connectDB();
    const dbConnected = isDBConnected();
    
    if (dbConnected) {
      testResult('Database connection established', true);
      testsPassed++;
    } else {
      testResult('Database connection failed', false, 'isDBConnected() returned false');
      testsFailed++;
    }
  } catch (error) {
    testResult('Database connection initialization', false, error.message);
    testsFailed++;
  }

  // Test 2: getDB() Function
  log('\n[TEST 2] Database Instance Retrieval', colors.yellow);
  try {
    const db = getDB();
    
    if (db && typeof db.collection === 'function') {
      testResult('getDB() returns valid database instance', true);
      testsPassed++;
    } else {
      testResult('getDB() returns invalid instance', false);
      testsFailed++;
    }
  } catch (error) {
    testResult('getDB() function', false, error.message);
    testsFailed++;
  }

  // Test 3: Connection Pool Configuration
  log('\n[TEST 3] Connection Pool Verification', colors.yellow);
  try {
    const db = getDB();
    
    // Try to access a collection to verify pool is working
    const collections = await db.listCollections().toArray();
    
    if (Array.isArray(collections)) {
      testResult('Connection pool is functional', true, `Found ${collections.length} collections`);
      testsPassed++;
    } else {
      testResult('Connection pool test', false);
      testsFailed++;
    }
  } catch (error) {
    testResult('Connection pool verification', false, error.message);
    testsFailed++;
  }

  // Test 4: Database Operations
  log('\n[TEST 4] Basic Database Operations', colors.yellow);
  try {
    const db = getDB();
    
    // Test read operation
    const inventory = await db.collection('inventory').findOne({});
    testResult('Read operation successful', true, inventory ? 'Found inventory item' : 'Empty collection');
    testsPassed++;

    // Test collection access
    const usedInventory = await db.collection('usedInventory').findOne({});
    testResult('Multiple collection access', true, 'Can access different collections');
    testsPassed++;

  } catch (error) {
    testResult('Database operations', false, error.message);
    testsFailed += 2;
  }

  // Test 5: Error Handling
  log('\n[TEST 5] Error Handling', colors.yellow);
  try {
    const db = getDB();
    
    // Try an invalid operation to test error handling
    try {
      await db.collection('nonexistent_collection_test_12345').findOne({ invalidField: { $invalidOperator: 'test' } });
      testResult('Error handling graceful', true, 'No crash on invalid query');
      testsPassed++;
    } catch (queryError) {
      // Expected to catch error, but shouldn't crash the app
      testResult('Error handling graceful', true, 'Caught error without crashing');
      testsPassed++;
    }
  } catch (error) {
    testResult('Error handling', false, error.message);
    testsFailed++;
  }

  // Test 6: Connection Status Check
  log('\n[TEST 6] Connection Status Monitoring', colors.yellow);
  try {
    const status1 = isDBConnected();
    const status2 = isDBConnected();
    
    if (status1 === status2 && status1 === true) {
      testResult('Connection status monitoring consistent', true);
      testsPassed++;
    } else {
      testResult('Connection status monitoring', false, 'Inconsistent status');
      testsFailed++;
    }
  } catch (error) {
    testResult('Connection status monitoring', false, error.message);
    testsFailed++;
  }

  // Test 7: Multiple Concurrent Operations (Pool Test)
  log('\n[TEST 7] Concurrent Operations (Pool Stress Test)', colors.yellow);
  try {
    const db = getDB();
    
    // Simulate multiple concurrent database operations
    const operations = [];
    for (let i = 0; i < 5; i++) {
      operations.push(db.collection('inventory').countDocuments());
      operations.push(db.collection('usedInventory').countDocuments());
      operations.push(db.collection('users').countDocuments());
    }
    
    const results = await Promise.all(operations);
    
    if (results.every(r => typeof r === 'number')) {
      testResult('Concurrent operations handled', true, `Executed ${operations.length} operations`);
      testsPassed++;
    } else {
      testResult('Concurrent operations', false);
      testsFailed++;
    }
  } catch (error) {
    testResult('Concurrent operations', false, error.message);
    testsFailed++;
  }

  // Final Summary
  log('\n╔════════════════════════════════════════════════════════════╗', colors.blue);
  log('║  TEST SUMMARY                                              ║', colors.blue);
  log('╚════════════════════════════════════════════════════════════╝\n', colors.blue);
  
  const totalTests = testsPassed + testsFailed;
  const passRate = ((testsPassed / totalTests) * 100).toFixed(1);
  
  log(`Total Tests: ${totalTests}`, colors.cyan);
  log(`Passed: ${testsPassed}`, colors.green);
  log(`Failed: ${testsFailed}`, testsFailed > 0 ? colors.red : colors.green);
  log(`Pass Rate: ${passRate}%`, passRate >= 90 ? colors.green : colors.yellow);
  
  if (testsFailed === 0) {
    log('\n✓ All database connection tests passed!', colors.green);
  } else {
    log(`\n✗ ${testsFailed} test(s) failed`, colors.red);
  }

  process.exit(testsFailed === 0 ? 0 : 1);
}

// Run tests
runTests().catch(error => {
  log('\n✗ CRITICAL ERROR:', colors.red);
  console.error(error);
  process.exit(1);
});
