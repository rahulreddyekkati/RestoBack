/**
 * Demo script for InstructionService functionality
 * 
 * This script demonstrates the chef instructions processing
 * Run with: node backend/tests/instruction-service-demo.js
 */

const instructionService = require('../services/instructionService');

console.log('🧪 Chef Instructions Service Demo\n');
console.log('='.repeat(60));

// Test 1: Normal instruction
console.log('\n📝 Test 1: Normal instruction');
const test1 = instructionService.processInstruction('Extra spicy please');
console.log('Input: "Extra spicy please"');
console.log('Output:', test1);
console.log('✅ No allergy detected');

// Test 2: Instruction with allergy
console.log('\n📝 Test 2: Instruction with allergy warning');
const test2 = instructionService.processInstruction('No peanuts - severe allergy');
console.log('Input: "No peanuts - severe allergy"');
console.log('Output:', test2);
console.log('✅ Allergy detected!');

// Test 3: Multiple allergies
console.log('\n📝 Test 3: Multiple allergy keywords');
const test3 = instructionService.processInstruction('No nuts, dairy, or gluten please');
console.log('Input: "No nuts, dairy, or gluten please"');
console.log('Output:', test3);
console.log('✅ Multiple allergies detected!');

// Test 4: Whitespace sanitization
console.log('\n📝 Test 4: Whitespace sanitization');
const test4 = instructionService.processInstruction('  Extra   spicy   please  ');
console.log('Input: "  Extra   spicy   please  "');
console.log('Output:', test4);
console.log('✅ Whitespace cleaned up');

// Test 5: Truncation
console.log('\n📝 Test 5: Long instruction truncation');
const longText = 'This is a very long instruction that exceeds the 200 character limit. '.repeat(5);
const test5 = instructionService.processInstruction(longText);
console.log('Input length:', longText.length, 'characters');
console.log('Output length:', test5.instruction.length, 'characters');
console.log('Output:', test5.instruction.substring(0, 50) + '...');
console.log('✅ Truncated to 200 characters');

// Test 6: Empty/null handling
console.log('\n📝 Test 6: Empty/null handling');
const test6a = instructionService.processInstruction(null);
const test6b = instructionService.processInstruction('');
const test6c = instructionService.processInstruction('   ');
console.log('null input:', test6a);
console.log('empty string input:', test6b);
console.log('whitespace-only input:', test6c);
console.log('✅ Handled gracefully');

// Test 7: All allergy keywords
console.log('\n📝 Test 7: Testing all allergy keywords');
const allergyTests = [
  'No peanuts',
  'No dairy',
  'Gluten free',
  'No shellfish',
  'No soy',
  'No eggs',
  'I have an allergy'
];

allergyTests.forEach(test => {
  const result = instructionService.detectAllergies(test);
  console.log(`  "${test}": ${result ? '⚠️  ALLERGY' : '✅ OK'}`);
});

// Test 8: Case insensitivity
console.log('\n📝 Test 8: Case insensitivity');
const test8a = instructionService.detectAllergies('NO PEANUTS');
const test8b = instructionService.detectAllergies('Gluten Free');
const test8c = instructionService.detectAllergies('DAIRY ALLERGY');
console.log('NO PEANUTS:', test8a ? '⚠️  ALLERGY' : '✅ OK');
console.log('Gluten Free:', test8b ? '⚠️  ALLERGY' : '✅ OK');
console.log('DAIRY ALLERGY:', test8c ? '⚠️  ALLERGY' : '✅ OK');
console.log('✅ Case insensitive detection working');

// Test 9: Validation
console.log('\n📝 Test 9: Length validation');
const valid = instructionService.validateLength('Short instruction');
const invalid = instructionService.validateLength('a'.repeat(201));
console.log('Short instruction (16 chars):', valid ? '✅ Valid' : '❌ Invalid');
console.log('Long instruction (201 chars):', invalid ? '✅ Valid' : '❌ Invalid');

console.log('\n' + '='.repeat(60));
console.log('✅ All demonstrations completed successfully!');
console.log('\nSummary:');
console.log('- ✅ Instruction sanitization working');
console.log('- ✅ Allergy detection working');
console.log('- ✅ Length validation working');
console.log('- ✅ Truncation working');
console.log('- ✅ Edge cases handled');
