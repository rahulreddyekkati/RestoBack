/**
 * InstructionService - Validates and processes chef instructions
 * 
 * Handles validation, sanitization, and allergy detection for customer
 * chef instructions in orders.
 */
class InstructionService {
  constructor() {
    this.allergyKeywords = [
      'nut', 'peanut', 'almond', 'cashew', 'walnut',
      'dairy', 'milk', 'lactose', 'cheese',
      'gluten', 'wheat', 'celiac',
      'shellfish', 'shrimp', 'crab', 'lobster',
      'soy', 'soya', 'egg', 'allergy', 'allergic'
    ];
    this.maxLength = 200;
  }
  
  /**
   * Validate instruction length
   * @param {string} instruction - The chef instruction text
   * @returns {boolean} True if valid length, false otherwise
   */
  validateLength(instruction) {
    if (!instruction) return true;
    return instruction.length <= this.maxLength;
  }
  
  /**
   * Detect allergy mentions in instruction
   * @param {string} instruction - The chef instruction text
   * @returns {boolean} True if allergy keywords detected, false otherwise
   */
  detectAllergies(instruction) {
    if (!instruction) return false;
    
    const lowerInstruction = instruction.toLowerCase();
    return this.allergyKeywords.some(keyword => 
      lowerInstruction.includes(keyword)
    );
  }
  
  /**
   * Sanitize instruction input
   * @param {string} instruction - The chef instruction text
   * @returns {string|null} Sanitized instruction or null if empty
   */
  sanitize(instruction) {
    if (!instruction) return null;
    
    // Remove excessive whitespace
    let sanitized = instruction.trim().replace(/\s+/g, ' ');
    
    // Return null if empty after trimming
    if (sanitized.length === 0) return null;
    
    // Truncate if too long
    if (sanitized.length > this.maxLength) {
      sanitized = sanitized.substring(0, this.maxLength);
    }
    
    return sanitized;
  }
  
  /**
   * Process instruction for storage
   * @param {string} instruction - The chef instruction text
   * @returns {Object} Object with sanitized instruction and allergy warning flag
   */
  processInstruction(instruction) {
    const sanitized = this.sanitize(instruction);
    const hasAllergy = this.detectAllergies(sanitized);
    
    return {
      instruction: sanitized,
      hasAllergyWarning: hasAllergy
    };
  }
}

module.exports = new InstructionService();
