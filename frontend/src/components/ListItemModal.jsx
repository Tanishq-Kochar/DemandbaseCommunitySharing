import { useState } from 'react';
import { X, AlertCircle } from 'lucide-react';
import { api } from '../api';

const DEFAULT_CATEGORIES = ['Books', 'Calculators', 'Tools', 'Sports', 'Electronics'];
const CONDITIONS = ['Like New', 'Good', 'Fair'];

export default function ListItemModal({
  isOpen,
  existingCategories = [],
  onClose,
  onItemCreated,
  onError,
}) {
  const mergedCategories = Array.from(
    new Set([
      ...DEFAULT_CATEGORIES,
      ...existingCategories.filter((c) => c && c !== 'All'),
    ])
  );

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Books');
  const [customCategory, setCustomCategory] = useState('');
  const [condition, setCondition] = useState('Like New');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const finalCategory =
      category === '__custom__' ? customCategory.trim() : category.trim();

    if (!title.trim()) {
      setError('Please enter an item title.');
      return;
    }

    if (!finalCategory) {
      setError('Please enter a category name.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await api.createItem({
        title: title.trim(),
        category: finalCategory,
        condition,
        description: description.trim(),
      });
      setTitle('');
      setCategory('Books');
      setCustomCategory('');
      setCondition('Like New');
      setDescription('');
      onItemCreated(created);
      onClose();
    } catch (err) {
      const msg = err.message || 'Failed to list item';
      setError(msg);
      onError?.(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/30 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="text-sm font-semibold text-slate-900">List an item</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-lg bg-rose-50/80 border border-rose-200 px-3 py-2 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Casio FX-991CW Scientific Calculator"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 outline-none transition"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 outline-none transition"
              >
                {mergedCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value="__custom__">+ Custom...</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Condition
              </label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 outline-none transition"
              >
                {CONDITIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {cond}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {category === '__custom__' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Custom category
              </label>
              <input
                type="text"
                required
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                placeholder="e.g. Lab Gear"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 outline-none transition"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Description <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Included accessories, condition details, or pickup timing..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 outline-none transition resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Publishing...' : 'Publish listing'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
