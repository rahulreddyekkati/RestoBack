/**
 * Manual Test Script for Theme Preview Endpoints
 * 
 * This script tests the theme preview and publish endpoints manually.
 * Run with: node backend/tests/manual-test-theme-preview.js
 * 
 * Prerequisites:
 * - Server must be running (npm run dev)
 * - A test restaurant must exist
 */

const http = require('http');

const BASE_URL = 'http://localhost:3000';
const TEST_RESTAURANT_SLUG = 'test-restaurant';

// Helper function to make HTTP requests
function makeRequest(method, path, data = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname,
      method: method,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => {
        try {
          const response = {
            status: res.statusCode,
            headers: res.headers,
            body: body ? JSON.parse(body) : null
          };
          resolve(response);
        } catch (error) {
          reject(error);
        }
      });
    });

    req.on('error', reject);

    if (data) {
      req.write(JSON.stringify(data));
    }

    req.end();
  });
}

// Test functions
async function testPreviewEndpoint() {
  console.log('\n📝 Testing POST /api/restaurants/:slug/theme/preview');
  console.log('=' .repeat(60));

  try {
    const response = await makeRequest(
      'POST',
      `/api/restaurants/${TEST_RESTAURANT_SLUG}/theme/preview`,
      {
        primaryColor: '#ff5733',
        secondaryColor: '#33ff57',
        headingFont: 'Roboto',
        layoutStyle: 'grid'
      }
    );

    console.log(`Status: ${response.status}`);
    console.log('Response:', JSON.stringify(response.body, null, 2));

    if (response.status === 200) {
      if (response.body.isDraft === true && response.body.publishedAt === null) {
        console.log('✅ PASS: Theme saved as draft correctly');
        return true;
      } else {
        console.log('❌ FAIL: isDraft should be true and publishedAt should be null');
        return false;
      }
    } else {
      console.log(`❌ FAIL: Expected status 200, got ${response.status}`);
      return false;
    }
  } catch (error) {
    console.log('❌ ERROR:', error.message);
    return false;
  }
}

async function testPublishEndpoint() {
  console.log('\n📤 Testing POST /api/restaurants/:slug/theme/publish');
  console.log('=' .repeat(60));

  try {
    const response = await makeRequest(
      'POST',
      `/api/restaurants/${TEST_RESTAURANT_SLUG}/theme/publish`,
      {}
    );

    console.log(`Status: ${response.status}`);
    console.log('Response:', JSON.stringify(response.body, null, 2));

    if (response.status === 200) {
      if (response.body.isDraft === false && response.body.publishedAt !== null) {
        console.log('✅ PASS: Theme published correctly');
        return true;
      } else {
        console.log('❌ FAIL: isDraft should be false and publishedAt should have a timestamp');
        return false;
      }
    } else {
      console.log(`❌ FAIL: Expected status 200, got ${response.status}`);
      return false;
    }
  } catch (error) {
    console.log('❌ ERROR:', error.message);
    return false;
  }
}

async function testPublishWithUpdates() {
  console.log('\n📤 Testing POST /api/restaurants/:slug/theme/publish with updates');
  console.log('=' .repeat(60));

  try {
    // First save a preview
    await makeRequest(
      'POST',
      `/api/restaurants/${TEST_RESTAURANT_SLUG}/theme/preview`,
      {
        primaryColor: '#667eea',
        headingFont: 'Inter'
      }
    );

    // Then publish with additional updates
    const response = await makeRequest(
      'POST',
      `/api/restaurants/${TEST_RESTAURANT_SLUG}/theme/publish`,
      {
        primaryColor: '#ff0000',
        secondaryColor: '#00ff00'
      }
    );

    console.log(`Status: ${response.status}`);
    console.log('Response:', JSON.stringify(response.body, null, 2));

    if (response.status === 200) {
      if (
        response.body.isDraft === false &&
        response.body.publishedAt !== null &&
        response.body.primaryColor === '#ff0000' &&
        response.body.secondaryColor === '#00ff00'
      ) {
        console.log('✅ PASS: Theme published with updates correctly');
        return true;
      } else {
        console.log('❌ FAIL: Theme not published correctly with updates');
        return false;
      }
    } else {
      console.log(`❌ FAIL: Expected status 200, got ${response.status}`);
      return false;
    }
  } catch (error) {
    console.log('❌ ERROR:', error.message);
    return false;
  }
}

async function testValidation() {
  console.log('\n🔍 Testing validation on preview endpoint');
  console.log('=' .repeat(60));

  try {
    const response = await makeRequest(
      'POST',
      `/api/restaurants/${TEST_RESTAURANT_SLUG}/theme/preview`,
      {
        primaryColor: 'invalid-color'
      }
    );

    console.log(`Status: ${response.status}`);
    console.log('Response:', JSON.stringify(response.body, null, 2));

    if (response.status === 400) {
      console.log('✅ PASS: Validation correctly rejected invalid color');
      return true;
    } else {
      console.log(`❌ FAIL: Expected status 400, got ${response.status}`);
      return false;
    }
  } catch (error) {
    console.log('❌ ERROR:', error.message);
    return false;
  }
}

async function testContrastValidation() {
  console.log('\n🔍 Testing color contrast validation');
  console.log('=' .repeat(60));

  try {
    const response = await makeRequest(
      'POST',
      `/api/restaurants/${TEST_RESTAURANT_SLUG}/theme/preview`,
      {
        textColor: '#cccccc',
        backgroundColor: '#dddddd'
      }
    );

    console.log(`Status: ${response.status}`);
    console.log('Response:', JSON.stringify(response.body, null, 2));

    if (response.status === 400 && response.body.details) {
      const hasContrastError = response.body.details.some(
        detail => detail.includes('contrast')
      );
      if (hasContrastError) {
        console.log('✅ PASS: Contrast validation correctly rejected poor contrast');
        return true;
      }
    }
    
    console.log('❌ FAIL: Expected contrast validation error');
    return false;
  } catch (error) {
    console.log('❌ ERROR:', error.message);
    return false;
  }
}

async function testGetTheme() {
  console.log('\n📖 Testing GET /api/restaurants/:slug/theme');
  console.log('=' .repeat(60));

  try {
    const response = await makeRequest(
      'GET',
      `/api/restaurants/${TEST_RESTAURANT_SLUG}/theme`
    );

    console.log(`Status: ${response.status}`);
    console.log('Response:', JSON.stringify(response.body, null, 2));

    if (response.status === 200) {
      console.log('✅ PASS: Theme retrieved successfully');
      return true;
    } else {
      console.log(`❌ FAIL: Expected status 200, got ${response.status}`);
      return false;
    }
  } catch (error) {
    console.log('❌ ERROR:', error.message);
    return false;
  }
}

async function testWorkflow() {
  console.log('\n🔄 Testing complete preview → publish workflow');
  console.log('=' .repeat(60));

  try {
    // Step 1: Save as preview
    console.log('\nStep 1: Save theme as preview...');
    const previewResponse = await makeRequest(
      'POST',
      `/api/restaurants/${TEST_RESTAURANT_SLUG}/theme/preview`,
      {
        primaryColor: '#ff5733',
        headingFont: 'Roboto'
      }
    );

    if (previewResponse.status !== 200 || previewResponse.body.isDraft !== true) {
      console.log('❌ FAIL: Preview step failed');
      return false;
    }
    console.log('✓ Preview saved');

    // Step 2: Get theme to verify draft state
    console.log('\nStep 2: Verify draft state...');
    const getResponse = await makeRequest(
      'GET',
      `/api/restaurants/${TEST_RESTAURANT_SLUG}/theme`
    );

    if (getResponse.status !== 200 || getResponse.body.isDraft !== true) {
      console.log('❌ FAIL: Theme not in draft state');
      return false;
    }
    console.log('✓ Theme is in draft state');

    // Step 3: Publish the theme
    console.log('\nStep 3: Publish theme...');
    const publishResponse = await makeRequest(
      'POST',
      `/api/restaurants/${TEST_RESTAURANT_SLUG}/theme/publish`,
      {}
    );

    if (publishResponse.status !== 200 || publishResponse.body.isDraft !== false) {
      console.log('❌ FAIL: Publish step failed');
      return false;
    }
    console.log('✓ Theme published');

    // Step 4: Verify published state
    console.log('\nStep 4: Verify published state...');
    const finalGetResponse = await makeRequest(
      'GET',
      `/api/restaurants/${TEST_RESTAURANT_SLUG}/theme`
    );

    if (
      finalGetResponse.status !== 200 ||
      finalGetResponse.body.isDraft !== false ||
      finalGetResponse.body.publishedAt === null
    ) {
      console.log('❌ FAIL: Theme not in published state');
      return false;
    }
    console.log('✓ Theme is published');

    console.log('\n✅ PASS: Complete workflow successful');
    return true;
  } catch (error) {
    console.log('❌ ERROR:', error.message);
    return false;
  }
}

// Main test runner
async function runTests() {
  console.log('\n🧪 Theme Preview Endpoints - Manual Test Suite');
  console.log('=' .repeat(60));
  console.log(`Testing against: ${BASE_URL}`);
  console.log(`Restaurant slug: ${TEST_RESTAURANT_SLUG}`);
  console.log('\nNote: Make sure the server is running and the restaurant exists!');

  const results = {
    passed: 0,
    failed: 0,
    total: 0
  };

  const tests = [
    { name: 'Preview Endpoint', fn: testPreviewEndpoint },
    { name: 'Publish Endpoint', fn: testPublishEndpoint },
    { name: 'Publish with Updates', fn: testPublishWithUpdates },
    { name: 'Validation', fn: testValidation },
    { name: 'Contrast Validation', fn: testContrastValidation },
    { name: 'Get Theme', fn: testGetTheme },
    { name: 'Complete Workflow', fn: testWorkflow }
  ];

  for (const test of tests) {
    results.total++;
    const passed = await test.fn();
    if (passed) {
      results.passed++;
    } else {
      results.failed++;
    }
    
    // Wait a bit between tests
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  console.log('\n' + '=' .repeat(60));
  console.log('📊 Test Results Summary');
  console.log('=' .repeat(60));
  console.log(`Total Tests: ${results.total}`);
  console.log(`✅ Passed: ${results.passed}`);
  console.log(`❌ Failed: ${results.failed}`);
  console.log(`Success Rate: ${((results.passed / results.total) * 100).toFixed(1)}%`);
  console.log('=' .repeat(60));

  process.exit(results.failed > 0 ? 1 : 0);
}

// Run the tests
runTests().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
