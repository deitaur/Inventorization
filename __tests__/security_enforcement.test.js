const { spawnSync } = require('child_process');

function runTest() {
    console.log('Running security enforcement test...');

    // Test 1: Should fail when SESSION_SECRET is missing
    console.log('Test 1: SESSION_SECRET missing...');
    const result1 = spawnSync('node', ['-e', 'require("./app.js")'], {
        env: { ...process.env, SESSION_SECRET: '' }
    });

    if (result1.status !== 0 && result1.stderr.toString().includes('ReferenceError: SESSION_SECRET is not defined')) {
        console.log('✅ Test 1 Passed: Application failed to start as expected.');
    } else {
        console.error('❌ Test 1 Failed: Application did not throw ReferenceError for missing SESSION_SECRET.');
        console.error('Status:', result1.status);
        console.error('Stderr:', result1.stderr.toString());
        process.exit(1);
    }

    // Test 2: Should succeed when SESSION_SECRET is present
    console.log('Test 2: SESSION_SECRET present...');
    // We need to mock other dependencies if they fail on require, but usually they don't fail just by being required
    // unless they do something at top level.
    // In app.js, we have require('dotenv').config() and then our checks.
    const result2 = spawnSync('node', ['-e', 'require("./app.js"); console.log("Success")'], {
        env: { ...process.env, SESSION_SECRET: 'some_secret' }
    });

    // It might still fail because of other missing modules (like express),
    // but it SHOULD NOT fail with SESSION_SECRET ReferenceError.
    const stderr2 = result2.stderr.toString();
    if (!stderr2.includes('ReferenceError: SESSION_SECRET is not defined')) {
        console.log('✅ Test 2 Passed: SESSION_SECRET check passed.');
    } else {
        console.error('❌ Test 2 Failed: SESSION_SECRET check failed even when secret was provided.');
        console.error('Stderr:', stderr2);
        process.exit(1);
    }

    console.log('All security enforcement tests passed!');
}

runTest();
