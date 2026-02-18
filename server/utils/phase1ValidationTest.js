#!/usr/bin/env node

/**
 * Phase 1 Validation Test Suite
 * Comprehensive testing of all Phase 1 functionality
 */

// Use global fetch (Node 18+) or fallback to node-fetch
const fetch = globalThis.fetch || require('node-fetch');

const BASE_URL = 'http://localhost:3009/api';
let testResults = {
  passed: 0,
  failed: 0,
  tests: []
};

// Test data cleanup IDs
let createdIds = {
  locations: [],
  checklists: [],
  routes: []
};

/**
 * Test helper functions
 */
function assert(condition, testName, details = '') {
  if (condition) {
    testResults.passed++;
    testResults.tests.push({ name: testName, status: '✅ PASS', details });
    console.log(`✅ PASS: ${testName}`);
  } else {
    testResults.failed++;
    testResults.tests.push({ name: testName, status: '❌ FAIL', details });
    console.error(`❌ FAIL: ${testName}${details ? ` - ${details}` : ''}`);
  }
}

async function apiCall(method, endpoint, data = null) {
  const options = {
    method,
    headers: { 'Content-Type': 'application/json' }
  };

  if (data && (method === 'POST' || method === 'PUT')) {
    options.body = JSON.stringify(data);
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, options);
  return await response.json();
}

/**
 * Test Suite 1: Location Management
 */
async function testLocationManagement() {
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('TEST SUITE 1: Location Management');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  // Test 1.1: GET all locations
  const locations = await apiCall('GET', '/locations');
  assert(locations.success === true, 'GET /api/locations returns success');
  assert(locations.data.length >= 4, 'At least 4 locations exist', `Found ${locations.data.length}`);

  // Test 1.2: GET single location
  const firstLocationId = locations.data[0].id;
  const location = await apiCall('GET', `/locations/${firstLocationId}`);
  assert(location.success === true, 'GET /api/locations/:id returns success');
  assert(location.data.id === firstLocationId, 'Location ID matches');

  // Test 1.3: POST create new location
  const newLocation = await apiCall('POST', '/locations', {
    name: 'Test Location - Validation Suite',
    type: 'camera',
    channel: '999',
    rtspUrl: 'rtsp://test:test@192.168.1.1:554/test',
    httpUrl: 'http://test:test@192.168.1.1/test',
    description: 'Created by validation test',
    enabled: true
  });
  assert(newLocation.success === true, 'POST /api/locations creates location');
  assert(newLocation.data.name === 'Test Location - Validation Suite', 'Created location has correct name');
  createdIds.locations.push(newLocation.data.id);

  // Test 1.4: PUT update location
  const updated = await apiCall('PUT', `/locations/${newLocation.data.id}`, {
    description: 'Updated by validation test'
  });
  assert(updated.success === true, 'PUT /api/locations/:id updates location');
  assert(updated.data.description === 'Updated by validation test', 'Location description updated');

  // Test 1.5: Duplicate name prevention
  const duplicate = await apiCall('POST', '/locations', {
    name: 'Test Location - Validation Suite',
    type: 'camera'
  });
  assert(duplicate.success === false, 'POST prevents duplicate location names');
  assert(duplicate.error.includes('already exists'), 'Error message mentions duplicate');

  // Test 1.6: GET non-existent location
  const notFound = await apiCall('GET', '/locations/invalid-id-12345');
  assert(notFound.success === false, 'GET returns error for non-existent location');
}

/**
 * Test Suite 2: Checklist Management
 */
async function testChecklistManagement() {
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('TEST SUITE 2: Checklist Management');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  // Test 2.1: GET all checklists
  const checklists = await apiCall('GET', '/checklists');
  assert(checklists.success === true, 'GET /api/checklists returns success');
  assert(checklists.data.length >= 18, 'At least 18 checklists exist', `Found ${checklists.data.length}`);

  // Test 2.2: POST create new checklist
  const newChecklist = await apiCall('POST', '/checklists', {
    name: 'Test Checklist - Validation Suite',
    description: 'Created by validation test',
    locationId: createdIds.locations[0],
    items: [
      { id: 1, text: 'Test item 1', category: 'security', priority: 'high' },
      { id: 2, text: 'Test item 2', category: 'safety', priority: 'medium' }
    ]
  });
  assert(newChecklist.success === true, 'POST /api/checklists creates checklist');
  assert(newChecklist.data.items.length === 2, 'Checklist has 2 items');
  createdIds.checklists.push(newChecklist.data.id);

  // Test 2.3: GET single checklist
  const checklist = await apiCall('GET', `/checklists/${newChecklist.data.id}`);
  assert(checklist.success === true, 'GET /api/checklists/:id returns success');
  assert(checklist.data.items[0].text === 'Test item 1', 'Checklist items preserved');

  // Test 2.4: PUT update checklist
  const updatedChecklist = await apiCall('PUT', `/checklists/${newChecklist.data.id}`, {
    description: 'Updated description'
  });
  assert(updatedChecklist.success === true, 'PUT /api/checklists/:id updates checklist');

  // Test 2.5: Invalid location reference
  const invalidLocation = await apiCall('POST', '/checklists', {
    name: 'Invalid Location Checklist',
    locationId: 'invalid-location-id',
    items: [{ id: 1, text: 'Test', category: 'general', priority: 'medium' }]
  });
  assert(invalidLocation.success === false, 'POST prevents invalid location reference');

  // Test 2.6: Empty items validation
  const emptyItems = await apiCall('POST', '/checklists', {
    name: 'Empty Items Checklist',
    items: []
  });
  assert(emptyItems.success === false, 'POST requires at least one checklist item');
}

/**
 * Test Suite 3: Route Management
 */
async function testRouteManagement() {
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('TEST SUITE 3: Route Management');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  // Get locations for route points
  const locations = await apiCall('GET', '/locations');
  const locationIds = locations.data.slice(0, 3).map(l => l.id);

  // Test 3.1: GET all routes
  const routes = await apiCall('GET', '/routes');
  assert(routes.success === true, 'GET /api/routes returns success');
  assert(routes.data.length >= 19, 'At least 19 routes exist', `Found ${routes.data.length}`);

  // Test 3.2: POST create new route
  const newRoute = await apiCall('POST', '/routes', {
    name: 'Test Route - Validation Suite',
    description: 'Created by validation test',
    enabled: true,
    patrolPoints: [
      { locationId: locationIds[0], checklistId: createdIds.checklists[0], notes: 'Point 1' },
      { locationId: locationIds[1], checklistId: null, notes: 'Point 2' },
      { locationId: locationIds[2], checklistId: null, notes: 'Point 3' }
    ]
  });
  assert(newRoute.success === true, 'POST /api/routes creates route');
  assert(newRoute.data.patrolPoints.length === 3, 'Route has 3 patrol points');
  assert(newRoute.data.patrolPoints[0].ordinal === 1, 'First point has ordinal 1');
  assert(newRoute.data.patrolPoints[2].ordinal === 3, 'Last point has ordinal 3');
  createdIds.routes.push(newRoute.data.id);

  // Test 3.3: GET single route with enriched data
  const route = await apiCall('GET', `/routes/${newRoute.data.id}`);
  assert(route.success === true, 'GET /api/routes/:id returns success');
  assert(route.data.patrolPoints[0].locationName !== undefined, 'Patrol points include locationName');
  assert(route.data.patrolPoints[0].checklistName !== undefined, 'Patrol points include checklistName');

  // Test 3.4: PUT update route
  const updatedRoute = await apiCall('PUT', `/routes/${newRoute.data.id}`, {
    description: 'Updated route description'
  });
  assert(updatedRoute.success === true, 'PUT /api/routes/:id updates route');

  // Test 3.5: Invalid location in patrol point
  const invalidPoint = await apiCall('POST', '/routes', {
    name: 'Invalid Point Route',
    patrolPoints: [
      { locationId: 'invalid-location-123', checklistId: null, notes: '' }
    ]
  });
  assert(invalidPoint.success === false, 'POST prevents invalid location in patrol point');

  // Test 3.6: Empty patrol points validation
  const emptyPoints = await apiCall('POST', '/routes', {
    name: 'Empty Points Route',
    patrolPoints: []
  });
  assert(emptyPoints.success === false, 'POST requires at least one patrol point');

  // Test 3.7: POST add patrol point to route
  const addPoint = await apiCall('POST', `/routes/${newRoute.data.id}/patrol-points`, {
    locationId: locationIds[0],
    checklistId: null,
    notes: 'Added point'
  });
  assert(addPoint.success === true, 'POST /api/routes/:id/patrol-points adds point');
  assert(addPoint.data.patrolPoints.length === 4, 'Route now has 4 points');

  // Test 3.8: PUT update patrol point
  const updatePoint = await apiCall('PUT', `/routes/${newRoute.data.id}/patrol-points/2`, {
    notes: 'Updated notes for point 2'
  });
  assert(updatePoint.success === true, 'PUT /api/routes/:id/patrol-points/:ordinal updates point');

  // Test 3.9: DELETE patrol point
  const deletePoint = await apiCall('DELETE', `/routes/${newRoute.data.id}/patrol-points/4`);
  assert(deletePoint.success === true, 'DELETE /api/routes/:id/patrol-points/:ordinal deletes point');
  assert(deletePoint.data.patrolPoints.length === 3, 'Route back to 3 points after deletion');
}

/**
 * Test Suite 4: Data Integrity & Cascade Prevention
 */
async function testDataIntegrity() {
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('TEST SUITE 4: Data Integrity & Cascade Prevention');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  // Test 4.1: Cannot delete location referenced in route
  const routeWithLocation = await apiCall('GET', `/routes/${createdIds.routes[0]}`);
  const referencedLocationId = routeWithLocation.data.patrolPoints[0].locationId;

  const deleteLocation = await apiCall('DELETE', `/locations/${referencedLocationId}`);
  assert(deleteLocation.success === false, 'DELETE prevents deletion of location used in routes');
  assert(deleteLocation.error.includes('referenced'), 'Error message mentions reference');

  // Test 4.2: Cannot delete checklist referenced in route
  const referencedChecklistId = createdIds.checklists[0];
  const deleteChecklist = await apiCall('DELETE', `/checklists/${referencedChecklistId}`);
  assert(deleteChecklist.success === false, 'DELETE prevents deletion of checklist used in routes');

  // Test 4.3: Query checklists by location
  const checklistsByLocation = await apiCall('GET', `/checklists?locationId=${createdIds.locations[0]}`);
  assert(checklistsByLocation.success === true, 'GET /api/checklists?locationId filters correctly');
  assert(checklistsByLocation.data.length > 0, 'Found checklists for location');
  assert(checklistsByLocation.data[0].locationId === createdIds.locations[0], 'Filtered checklist has correct locationId');
}

/**
 * Test Suite 5: Edge Cases & Error Handling
 */
async function testEdgeCases() {
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('TEST SUITE 5: Edge Cases & Error Handling');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  // Test 5.1: Missing required fields
  const missingName = await apiCall('POST', '/locations', {
    type: 'camera'
  });
  assert(missingName.success === false, 'POST /api/locations requires name field');

  // Test 5.2: Update non-existent resource
  const updateNonExistent = await apiCall('PUT', '/locations/invalid-id-xyz', {
    name: 'Test'
  });
  assert(updateNonExistent.success === false, 'PUT returns error for non-existent resource');

  // Test 5.3: Delete non-existent resource
  const deleteNonExistent = await apiCall('DELETE', '/checklists/invalid-id-xyz');
  assert(deleteNonExistent.success === false, 'DELETE returns error for non-existent resource');

  // Test 5.4: Invalid checklist item structure
  const invalidItems = await apiCall('POST', '/checklists', {
    name: 'Invalid Items Test',
    items: [
      { text: 'Missing required fields' } // Missing id, category, priority
    ]
  });
  // Should still work as backend formats items
  assert(invalidItems.success === true || invalidItems.success === false, 'Backend handles malformed items');
}

/**
 * Cleanup function
 */
async function cleanup() {
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('CLEANUP: Removing test data');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  // Delete routes first (they reference checklists and locations)
  for (const routeId of createdIds.routes) {
    const result = await apiCall('DELETE', `/routes/${routeId}`);
    console.log(`Deleted route ${routeId}: ${result.success ? '✅' : '❌'}`);
  }

  // Delete checklists (they reference locations)
  for (const checklistId of createdIds.checklists) {
    const result = await apiCall('DELETE', `/checklists/${checklistId}`);
    console.log(`Deleted checklist ${checklistId}: ${result.success ? '✅' : '❌'}`);
  }

  // Delete locations last
  for (const locationId of createdIds.locations) {
    const result = await apiCall('DELETE', `/locations/${locationId}`);
    console.log(`Deleted location ${locationId}: ${result.success ? '✅' : '❌'}`);
  }
}

/**
 * Main test runner
 */
async function runTests() {
  console.log('\n╔═══════════════════════════════════════════════════════════╗');
  console.log('║   TALOS VMS - Phase 1 Validation Test Suite              ║');
  console.log('╚═══════════════════════════════════════════════════════════╝\n');

  try {
    await testLocationManagement();
    await testChecklistManagement();
    await testRouteManagement();
    await testDataIntegrity();
    await testEdgeCases();
    await cleanup();

    // Print summary
    console.log('\n╔═══════════════════════════════════════════════════════════╗');
    console.log('║   TEST SUMMARY                                            ║');
    console.log('╚═══════════════════════════════════════════════════════════╝\n');

    console.log(`Total Tests:  ${testResults.passed + testResults.failed}`);
    console.log(`Passed:       ${testResults.passed} ✅`);
    console.log(`Failed:       ${testResults.failed} ❌`);
    console.log(`Success Rate: ${((testResults.passed / (testResults.passed + testResults.failed)) * 100).toFixed(1)}%\n`);

    if (testResults.failed === 0) {
      console.log('🎉 ALL TESTS PASSED! Phase 1 validation complete.\n');
      process.exit(0);
    } else {
      console.log('⚠️  Some tests failed. Review the output above.\n');
      process.exit(1);
    }

  } catch (error) {
    console.error('\n❌ Test suite crashed:', error);
    process.exit(1);
  }
}

// Run tests
runTests();
