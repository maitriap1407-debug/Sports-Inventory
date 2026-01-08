/**
 * Test Script: Overdue Calculation Fixes
 * Tests Issue #2 fixes: Fixed field references and validation
 * 
 * This script verifies:
 * 1. Overdue calculation with valid data
 * 2. Handling of missing issuedDate
 * 3. Handling of invalid expectedReturnTime
 * 4. Edge cases and error handling
 */

import { connectDB, getDB } from '../config/db.js';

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

// Simulate the overdue check logic from routes/issued.js
function isOverdue(item) {
  const { expectedReturnTime } = item;
  
  if (!expectedReturnTime) return false;
  
  // Use issuedDate with fallback to issueTime (backward compatibility)
  const issuedDate = new Date(item.issuedDate || item.issueTime);
  
  // Validate issued date
  if (isNaN(issuedDate.getTime())) {
    console.warn(`Invalid issue date for equipment ${item.id}`);
    return false;
  }
  
  const [hours, minutes] = expectedReturnTime.split(':');
  const parsedHours = parseInt(hours);
  const parsedMinutes = parseInt(minutes);
  
  // Validate time components
  if (isNaN(parsedHours) || isNaN(parsedMinutes)) {
    console.warn(`Invalid expected return time for equipment ${item.id}`);
    return false;
  }
  
  const expectedReturn = new Date(issuedDate);
  expectedReturn.setHours(parsedHours, parsedMinutes, 0, 0);
  
  return new Date() > expectedReturn;
}

async function runTests() {
  log('\n╔════════════════════════════════════════════════════════════╗', colors.blue);
  log('║  OVERDUE CALCULATION TEST SUITE                           ║', colors.blue);
  log('╚════════════════════════════════════════════════════════════╝\n', colors.blue);

  let testsPassed = 0;
  let testsFailed = 0;

  await connectDB();

  // Test 1: Valid Overdue Item
  log('\n[TEST 1] Valid Overdue Item Detection', colors.yellow);
  try {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    
    const testItem = {
      id: 'test-001',
      issuedDate: yesterday.toISOString(),
      expectedReturnTime: '10:00'
    };
    
    const result = isOverdue(testItem);
    
    if (result === true) {
      testResult('Correctly identifies overdue item', true);
      testsPassed++;
    } else {
      testResult('Overdue detection failed', false);
      testsFailed++;
    }
  } catch (error) {
    testResult('Valid overdue test', false, error.message);
    testsFailed++;
  }

  // Test 2: Not Overdue Item
  log('\n[TEST 2] Not Overdue Item Detection', colors.yellow);
  try {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const testItem = {
      id: 'test-002',
      issuedDate: tomorrow.toISOString(),
      expectedReturnTime: '10:00'
    };
    
    const result = isOverdue(testItem);
    
    if (result === false) {
      testResult('Correctly identifies not overdue item', true);
      testsPassed++;
    } else {
      testResult('Not overdue detection failed', false);
      testsFailed++;
    }
  } catch (error) {
    testResult('Not overdue test', false, error.message);
    testsFailed++;
  }

  // Test 3: Missing issuedDate (uses issueTime fallback)
  log('\n[TEST 3] Backward Compatibility (issueTime fallback)', colors.yellow);
  try {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    
    const testItem = {
      id: 'test-003',
      issueTime: yesterday.toISOString(), // Old field name
      expectedReturnTime: '10:00'
    };
    
    const result = isOverdue(testItem);
    
    if (result === true) {
      testResult('Backward compatibility with issueTime field', true);
      testsPassed++;
    } else {
      testResult('issueTime fallback failed', false);
      testsFailed++;
    }
  } catch (error) {
    testResult('Backward compatibility test', false, error.message);
    testsFailed++;
  }

  // Test 4: Invalid issuedDate
  log('\n[TEST 4] Invalid issuedDate Handling', colors.yellow);
  try {
    const testItem = {
      id: 'test-004',
      issuedDate: 'invalid-date',
      expectedReturnTime: '10:00'
    };
    
    const result = isOverdue(testItem);
    
    if (result === false) {
      testResult('Handles invalid issuedDate gracefully', true, 'Returns false without crashing');
      testsPassed++;
    } else {
      testResult('Invalid date handling failed', false);
      testsFailed++;
    }
  } catch (error) {
    testResult('Invalid date handling', false, error.message);
    testsFailed++;
  }

  // Test 5: Invalid expectedReturnTime
  log('\n[TEST 5] Invalid expectedReturnTime Handling', colors.yellow);
  try {
    const testItem = {
      id: 'test-005',
      issuedDate: new Date().toISOString(),
      expectedReturnTime: 'invalid:time'
    };
    
    const result = isOverdue(testItem);
    
    if (result === false) {
      testResult('Handles invalid expectedReturnTime gracefully', true, 'Returns false without crashing');
      testsPassed++;
    } else {
      testResult('Invalid time handling failed', false);
      testsFailed++;
    }
  } catch (error) {
    testResult('Invalid time handling', false, error.message);
    testsFailed++;
  }

  // Test 6: Missing expectedReturnTime
  log('\n[TEST 6] Missing expectedReturnTime Handling', colors.yellow);
  try {
    const testItem = {
      id: 'test-006',
      issuedDate: new Date().toISOString()
      // No expectedReturnTime
    };
    
    const result = isOverdue(testItem);
    
    if (result === false) {
      testResult('Handles missing expectedReturnTime gracefully', true);
      testsPassed++;
    } else {
      testResult('Missing time handling failed', false);
      testsFailed++;
    }
  } catch (error) {
    testResult('Missing time handling', false, error.message);
    testsFailed++;
  }

  // Test 7: Real Database Query
  log('\n[TEST 7] Real Database Overdue Query', colors.yellow);
  try {
    const db = getDB();
    const issuedEquipments = await db.collection('issuedEquipments').find({ status: 'issued' }).limit(10).toArray();
    
    let validCount = 0;
    let errorCount = 0;
    
    for (const item of issuedEquipments) {
      try {
        const overdueStatus = isOverdue(item);
        validCount++;
      } catch (err) {
        errorCount++;
      }
    }
    
    if (errorCount === 0) {
      testResult('Database query processes without errors', true, `Checked ${validCount} items`);
      testsPassed++;
    } else {
      testResult('Database query has errors', false, `${errorCount} items caused errors`);
      testsFailed++;
    }
  } catch (error) {
    testResult('Database query test', false, error.message);
    testsFailed++;
  }

  // Test 8: Edge Case - Exact Time Match
  log('\n[TEST 8] Edge Case - Exact Time Match', colors.yellow);
  try {
    const now = new Date();
    const testItem = {
      id: 'test-008',
      issuedDate: now.toISOString(),
      expectedReturnTime: `${now.getHours()}:${now.getMinutes()}`
    };
    
    const result = isOverdue(testItem);
    
    // Should be false or barely true depending on milliseconds
    testResult('Handles exact time match without crashing', true, `Result: ${result}`);
    testsPassed++;
  } catch (error) {
    testResult('Exact time match test', false, error.message);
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
    log('\n✓ All overdue calculation tests passed!', colors.green);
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
