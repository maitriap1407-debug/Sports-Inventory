/**
 * Master Test Runner
 * Executes all test suites and generates comprehensive report
 * 
 * Test Suites:
 * 1. Database Connection Handling (Issue #1)
 * 2. Overdue Calculation (Issue #2)
 * 3. Data Consistency (Issue #3)
 * 4. Field Validation (Issues #4 & #5)
 */

import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
  bold: '\x1b[1m'
};

function log(message, color = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

const testSuites = [
  {
    name: 'Database Connection Handling',
    file: 'testDatabaseConnection.js',
    issue: '#1',
    description: 'Tests connection pooling, retry logic, and monitoring'
  },
  {
    name: 'Overdue Calculation',
    file: 'testOverdueCalculation.js',
    issue: '#2',
    description: 'Tests fixed field references and validation'
  },
  {
    name: 'Data Consistency in Reports',
    file: 'testDataConsistency.js',
    issue: '#3',
    description: 'Tests correct collection queries and separation'
  },
  {
    name: 'Field Validation & Standardization',
    file: 'testFieldValidation.js',
    issue: '#4 & #5',
    description: 'Tests validation and field name compatibility'
  }
];

async function runTest(testSuite) {
  return new Promise((resolve) => {
    log(`\n${'═'.repeat(60)}`, colors.blue);
    log(`Running: ${testSuite.name} (Issue ${testSuite.issue})`, colors.bold + colors.cyan);
    log(`Description: ${testSuite.description}`, colors.cyan);
    log('═'.repeat(60), colors.blue);

    const testPath = join(__dirname, testSuite.file);
    const startTime = Date.now();
    
    const child = spawn('node', [testPath], {
      stdio: 'inherit',
      shell: true
    });

    child.on('close', (code) => {
      const duration = ((Date.now() - startTime) / 1000).toFixed(2);
      
      resolve({
        name: testSuite.name,
        issue: testSuite.issue,
        passed: code === 0,
        duration: duration,
        exitCode: code
      });
    });

    child.on('error', (error) => {
      log(`\n✗ Error running test: ${error.message}`, colors.red);
      resolve({
        name: testSuite.name,
        issue: testSuite.issue,
        passed: false,
        duration: 0,
        error: error.message
      });
    });
  });
}

async function runAllTests() {
  const startTime = Date.now();

  log('\n╔══════════════════════════════════════════════════════════════╗', colors.bold + colors.magenta);
  log('║                                                              ║', colors.bold + colors.magenta);
  log('║        COMPREHENSIVE TEST SUITE - ALL FIXES                  ║', colors.bold + colors.magenta);
  log('║                                                              ║', colors.bold + colors.magenta);
  log('╚══════════════════════════════════════════════════════════════╝', colors.bold + colors.magenta);

  log('\n📋 Test Suites to Execute:', colors.yellow);
  testSuites.forEach((suite, index) => {
    log(`   ${index + 1}. ${suite.name} (Issue ${suite.issue})`, colors.cyan);
  });

  const results = [];

  // Run tests sequentially to avoid resource conflicts
  for (const suite of testSuites) {
    const result = await runTest(suite);
    results.push(result);
    
    // Small delay between tests
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  // Generate Report
  const totalDuration = ((Date.now() - startTime) / 1000).toFixed(2);

  log('\n\n╔══════════════════════════════════════════════════════════════╗', colors.bold + colors.blue);
  log('║                    TEST RESULTS SUMMARY                      ║', colors.bold + colors.blue);
  log('╚══════════════════════════════════════════════════════════════╝\n', colors.bold + colors.blue);

  let allPassed = true;

  results.forEach((result, index) => {
    const status = result.passed ? '✓ PASSED' : '✗ FAILED';
    const statusColor = result.passed ? colors.green : colors.red;
    
    log(`${index + 1}. ${result.name}`, colors.cyan);
    log(`   Issue: ${result.issue}`, colors.yellow);
    log(`   Status: ${status}`, statusColor);
    log(`   Duration: ${result.duration}s`, colors.cyan);
    if (result.error) {
      log(`   Error: ${result.error}`, colors.red);
    }
    log('');

    if (!result.passed) allPassed = false;
  });

  log('─'.repeat(62), colors.blue);
  
  const passedCount = results.filter(r => r.passed).length;
  const failedCount = results.filter(r => !r.passed).length;
  const passRate = ((passedCount / results.length) * 100).toFixed(1);

  log(`\n📊 Overall Statistics:`, colors.bold + colors.cyan);
  log(`   Total Test Suites: ${results.length}`, colors.cyan);
  log(`   Passed: ${passedCount}`, colors.green);
  log(`   Failed: ${failedCount}`, failedCount > 0 ? colors.red : colors.green);
  log(`   Pass Rate: ${passRate}%`, passRate >= 90 ? colors.green : colors.yellow);
  log(`   Total Duration: ${totalDuration}s`, colors.cyan);

  log('\n' + '═'.repeat(62), colors.blue);

  if (allPassed) {
    log('\n🎉 SUCCESS! All test suites passed!', colors.bold + colors.green);
    log('✓ All fixes have been verified and are working correctly.', colors.green);
    log('\n📝 Verified Fixes:', colors.cyan);
    log('   • Issue #1: Database connection handling & error recovery', colors.green);
    log('   • Issue #2: Overdue calculation with proper validation', colors.green);
    log('   • Issue #3: Data consistency in reports', colors.green);
    log('   • Issue #4: Field validation for damaged equipment', colors.green);
    log('   • Issue #5: Field name standardization', colors.green);
    log('   • Issue #6: Error Boundary (frontend - manual test)', colors.yellow);
    log('   • Issue #7: Array safety checks (frontend - manual test)', colors.yellow);
    log('   • Issue #10: Null checks in overdue calculations', colors.green);
  } else {
    log('\n⚠ Some tests failed. Please review the errors above.', colors.red);
    log('Failed test suites:', colors.yellow);
    results.filter(r => !r.passed).forEach(r => {
      log(`   • ${r.name} (Issue ${r.issue})`, colors.red);
    });
  }

  log('\n💡 Note: Frontend tests (Error Boundary & Array Safety) require manual testing', colors.yellow);
  log('   Run the frontend application and verify:', colors.cyan);
  log('   1. Error Boundary displays friendly error screen on crashes', colors.cyan);
  log('   2. Logs page handles undefined data gracefully', colors.cyan);
  log('   3. Overdue page handles undefined data gracefully', colors.cyan);

  log('\n' + '═'.repeat(62) + '\n', colors.blue);

  process.exit(allPassed ? 0 : 1);
}

// Run all tests
runAllTests().catch(error => {
  log('\n✗ CRITICAL ERROR IN TEST RUNNER:', colors.red);
  console.error(error);
  process.exit(1);
});
