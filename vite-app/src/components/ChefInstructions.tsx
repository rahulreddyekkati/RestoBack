import { useState } from 'react';
import { AlertCircle } from 'lucide-react';

interface ChefInstructionsProps {
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
}

const MAX_LENGTH = 200;

export default function ChefInstructions({
  value,
  onChange,
  maxLength = MAX_LENGTH
}: ChefInstructionsProps) {
  const [isFocused, setIsFocused] = useState(false);
  const charCount = value.length;
  const percentUsed = (charCount / maxLength) * 100;

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newValue = e.target.value;
    if (newValue.length <= maxLength) {
      onChange(newValue);
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-gray-700">
        Special Instructions for Chef
      </label>
      <p className="text-xs text-gray-500">
        Add any special requests, dietary restrictions, or preparation preferences
      </p>

      <div className="relative">
        <textarea
          value={value}
          onChange={handleChange}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          placeholder="e.g., No onions, extra spicy, gluten-free..."
          className={`w-full px-4 py-3 border rounded-lg resize-none focus:outline-none focus:ring-2 transition ${
            isFocused
              ? 'border-blue-500 focus:ring-blue-200'
              : 'border-gray-300 focus:ring-gray-200'
          }`}
          rows={4}
        />

        {/* Character Counter */}
        <div className="absolute bottom-3 right-3 text-xs text-gray-500">
          {charCount}/{maxLength}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-gray-200 rounded-full h-2">
        <div
          className={`h-2 rounded-full transition-all ${
            percentUsed > 90
              ? 'bg-red-500'
              : percentUsed > 70
              ? 'bg-yellow-500'
              : 'bg-green-500'
          }`}
          style={{ width: `${percentUsed}%` }}
        />
      </div>

      {/* Warnings */}
      {charCount > maxLength * 0.9 && (
        <div className="flex items-start gap-2 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
          <AlertCircle size={16} className="text-yellow-600 mt-0.5 flex-shrink-0" />
          <p className="text-sm text-yellow-700">
            You're using {Math.round(percentUsed)}% of available space
          </p>
        </div>
      )}

      {/* Allergy Keywords Info */}
      <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
        <p className="text-xs font-medium text-blue-900 mb-1">
          🚨 Allergy Keywords Detected:
        </p>
        <p className="text-xs text-blue-800">
          Mentions of nuts, dairy, gluten, shellfish, soy, or eggs will be highlighted for kitchen staff
        </p>
      </div>
    </div>
  );
}
