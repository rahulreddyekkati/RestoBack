import { useState, useEffect } from 'react';
import { Save, X, Eye, Smartphone, Monitor } from 'lucide-react';
import toast from 'react-hot-toast';

interface Theme {
  id: string;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  textColor: string;
  accentColor: string;
  headingFont: string;
  bodyFont: string;
  fontSize: 'small' | 'medium' | 'large';
  layoutStyle: 'grid' | 'list' | 'card';
  cardStyle: 'modern' | 'classic' | 'minimal';
  borderRadius: 'none' | 'small' | 'medium' | 'large';
  isDraft: boolean;
  publishedAt?: string;
}

interface ThemeCustomizationProps {
  restaurantSlug: string;
}

const FONTS = ['Inter', 'Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Poppins', 'Playfair Display', 'Merriweather', 'Raleway', 'Ubuntu'];
const LAYOUT_STYLES = ['grid', 'list', 'card'];
const CARD_STYLES = ['modern', 'classic', 'minimal'];
const BORDER_RADIUS_OPTIONS = ['none', 'small', 'medium', 'large'];
const FONT_SIZES = ['small', 'medium', 'large'];

export default function ThemeCustomization({ restaurantSlug }: ThemeCustomizationProps) {
  const [theme, setTheme] = useState<Theme | null>(null);
  const [loading, setLoading] = useState(true);
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [isDraft, setIsDraft] = useState(false);

  useEffect(() => {
    fetchTheme();
  }, [restaurantSlug]);

  const fetchTheme = async () => {
    try {
      setLoading(true);
      const response = await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}/theme`);
      if (!response.ok) throw new Error('Failed to fetch theme');
      const data = await response.json();
      setTheme(data);
      setIsDraft(data.isDraft);
    } catch (error) {
      console.error('Error fetching theme:', error);
      toast.error('Failed to load theme');
    } finally {
      setLoading(false);
    }
  };

  const handleColorChange = (field: string, value: string) => {
    if (!theme) return;
    setTheme({ ...theme, [field]: value });
    setIsDraft(true);
  };

  const handleSelectChange = (field: string, value: string) => {
    if (!theme) return;
    setTheme({ ...theme, [field]: value });
    setIsDraft(true);
  };

  const handleSaveDraft = async () => {
    if (!theme) return;

    try {
      const response = await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}/theme/preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(theme)
      });

      if (!response.ok) throw new Error('Failed to save draft');
      toast.success('Theme draft saved');
      setIsDraft(false);
    } catch (error) {
      console.error('Error saving draft:', error);
      toast.error('Failed to save draft');
    }
  };

  const handlePublish = async () => {
    if (!theme) return;

    try {
      const response = await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}/theme/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(theme)
      });

      if (!response.ok) throw new Error('Failed to publish theme');
      toast.success('Theme published successfully');
      setIsDraft(false);
      fetchTheme();
    } catch (error) {
      console.error('Error publishing theme:', error);
      toast.error('Failed to publish theme');
    }
  };

  const handleReset = async () => {
    if (!confirm('Are you sure you want to reset to the default theme?')) return;

    try {
      const response = await fetch(`http://localhost:5001/api/restaurants/${restaurantSlug}/theme/reset`, {
        method: 'POST'
      });

      if (!response.ok) throw new Error('Failed to reset theme');
      toast.success('Theme reset to default');
      fetchTheme();
    } catch (error) {
      console.error('Error resetting theme:', error);
      toast.error('Failed to reset theme');
    }
  };

  if (loading || !theme) {
    return <div className="text-center py-8">Loading theme...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Theme Customization</h2>
        <div className="flex gap-2">
          <button
            onClick={() => setPreviewMode(previewMode === 'desktop' ? 'mobile' : 'desktop')}
            className="flex items-center gap-2 px-4 py-2 border rounded-lg hover:bg-gray-50"
          >
            {previewMode === 'desktop' ? <Smartphone size={20} /> : <Monitor size={20} />}
            {previewMode === 'desktop' ? 'Mobile' : 'Desktop'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Settings Panel */}
        <div className="col-span-1 space-y-6">
          {/* Colors */}
          <div className="bg-white rounded-lg p-6 shadow">
            <h3 className="font-bold mb-4">Colors</h3>
            <div className="space-y-3">
              {[
                { label: 'Primary', field: 'primaryColor' },
                { label: 'Secondary', field: 'secondaryColor' },
                { label: 'Background', field: 'backgroundColor' },
                { label: 'Text', field: 'textColor' },
                { label: 'Accent', field: 'accentColor' }
              ].map(({ label, field }) => (
                <div key={field}>
                  <label className="block text-sm font-medium mb-1">{label}</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={theme[field as keyof Theme] as string}
                      onChange={(e) => handleColorChange(field, e.target.value)}
                      className="w-12 h-10 border rounded cursor-pointer"
                    />
                    <input
                      type="text"
                      value={theme[field as keyof Theme] as string}
                      onChange={(e) => handleColorChange(field, e.target.value)}
                      className="flex-1 border rounded px-2 py-1 text-sm"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Typography */}
          <div className="bg-white rounded-lg p-6 shadow">
            <h3 className="font-bold mb-4">Typography</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1">Heading Font</label>
                <select
                  value={theme.headingFont}
                  onChange={(e) => handleSelectChange('headingFont', e.target.value)}
                  className="w-full border rounded px-3 py-2"
                >
                  {FONTS.map((font) => (
                    <option key={font} value={font}>
                      {font}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Body Font</label>
                <select
                  value={theme.bodyFont}
                  onChange={(e) => handleSelectChange('bodyFont', e.target.value)}
                  className="w-full border rounded px-3 py-2"
                >
                  {FONTS.map((font) => (
                    <option key={font} value={font}>
                      {font}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Font Size</label>
                <select
                  value={theme.fontSize}
                  onChange={(e) => handleSelectChange('fontSize', e.target.value)}
                  className="w-full border rounded px-3 py-2"
                >
                  {FONT_SIZES.map((size) => (
                    <option key={size} value={size}>
                      {size.charAt(0).toUpperCase() + size.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Layout */}
          <div className="bg-white rounded-lg p-6 shadow">
            <h3 className="font-bold mb-4">Layout</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1">Layout Style</label>
                <select
                  value={theme.layoutStyle}
                  onChange={(e) => handleSelectChange('layoutStyle', e.target.value)}
                  className="w-full border rounded px-3 py-2"
                >
                  {LAYOUT_STYLES.map((style) => (
                    <option key={style} value={style}>
                      {style.charAt(0).toUpperCase() + style.slice(1)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Card Style</label>
                <select
                  value={theme.cardStyle}
                  onChange={(e) => handleSelectChange('cardStyle', e.target.value)}
                  className="w-full border rounded px-3 py-2"
                >
                  {CARD_STYLES.map((style) => (
                    <option key={style} value={style}>
                      {style.charAt(0).toUpperCase() + style.slice(1)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Border Radius</label>
                <select
                  value={theme.borderRadius}
                  onChange={(e) => handleSelectChange('borderRadius', e.target.value)}
                  className="w-full border rounded px-3 py-2"
                >
                  {BORDER_RADIUS_OPTIONS.map((radius) => (
                    <option key={radius} value={radius}>
                      {radius.charAt(0).toUpperCase() + radius.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="bg-white rounded-lg p-6 shadow space-y-2">
            <button
              onClick={handleSaveDraft}
              disabled={!isDraft}
              className="w-full flex items-center justify-center gap-2 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:bg-gray-400"
            >
              <Save size={18} />
              Save Draft
            </button>
            <button
              onClick={handlePublish}
              className="w-full flex items-center justify-center gap-2 bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
            >
              <Eye size={18} />
              Publish
            </button>
            <button
              onClick={handleReset}
              className="w-full flex items-center justify-center gap-2 bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700"
            >
              <X size={18} />
              Reset
            </button>
          </div>
        </div>

        {/* Preview Panel */}
        <div className="col-span-2">
          <div className="bg-white rounded-lg p-6 shadow">
            <h3 className="font-bold mb-4">Preview ({previewMode})</h3>
            <div
              className={`border rounded-lg overflow-hidden ${
                previewMode === 'mobile' ? 'max-w-sm mx-auto' : ''
              }`}
              style={{
                backgroundColor: theme.backgroundColor,
                color: theme.textColor,
                fontFamily: theme.bodyFont
              }}
            >
              <div className="p-6 space-y-4">
                <h1
                  style={{
                    fontFamily: theme.headingFont,
                    color: theme.primaryColor,
                    fontSize: theme.fontSize === 'small' ? '24px' : theme.fontSize === 'large' ? '36px' : '28px'
                  }}
                >
                  Sample Menu
                </h1>

                {/* Sample Menu Items */}
                <div className={`grid gap-4 ${
                  theme.layoutStyle === 'grid' ? 'grid-cols-2' : 'grid-cols-1'
                }`}>
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      style={{
                        backgroundColor: theme.secondaryColor,
                        borderRadius: theme.borderRadius === 'none' ? '0px' : theme.borderRadius === 'small' ? '4px' : theme.borderRadius === 'medium' ? '8px' : '16px',
                        padding: '16px'
                      }}
                      className="text-white"
                    >
                      <h3 style={{ fontFamily: theme.headingFont }} className="font-bold mb-2">
                        Item {i}
                      </h3>
                      <p className="text-sm mb-2">Sample description</p>
                      <div style={{ color: theme.accentColor }} className="font-bold">
                        $12.99
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {theme.isDraft && (
              <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded text-yellow-800 text-sm">
                This is a draft theme. Click "Publish" to apply it to your menu.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
