import { useState, useEffect } from 'react';
import { X, AlertCircle, Plus, Trash2 } from 'lucide-react';
import { api } from '../api';

const DEFAULT_CATEGORIES = ['Books', 'Calculators', 'Tools', 'Sports', 'Electronics'];
const CONDITIONS = ['Like New', 'Good', 'Fair'];

export const PRIORITY_POLICIES = [
  {
    value: 'fcfs',
    label: 'First-Come, First-Served (FCFS)',
    hint: 'Serves requests in chronological order of submission. Requesters only enter borrow dates.',
  },
  {
    value: 'urgency',
    label: 'Urgency-Based Priority',
    hint: 'Prioritizes critical academic/exam needs. Asks requesters for urgency level, purpose, and deadline reason.',
  },
  {
    value: 'shortest_duration',
    label: 'Shortest Duration First (SJF)',
    hint: 'Maximizes turnover by prioritizing quick borrows. Asks requesters for borrow dates and estimated usage hours.',
  },
  {
    value: 'trust_score',
    label: 'Trust Score & Reliability',
    hint: 'Prioritizes borrowers with higher trust scores and completed returns. Asks for a return commitment.',
  },
  {
    value: 'proximity',
    label: 'Hostel Block Proximity',
    hint: 'Prioritizes borrowers in the same or adjacent hostel block. Asks requesters to confirm pickup block/room.',
  },
  {
    value: 'custom',
    label: 'Custom Priority Algorithm',
    hint: 'Combine custom factor weights and add custom required questions for requesters.',
  },
];

const DEFAULT_WEIGHTS = {
  urgency: 3,
  trust_score: 2,
  shortest_duration: 1,
  proximity: 1,
  fcfs: 1,
};

export default function ListItemModal({
  isOpen,
  editItem = null, // optional existing item when updating policy/details
  existingCategories = [],
  onClose,
  onItemCreated,
  onItemUpdated,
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

  // Priority policy states
  const [priorityPolicy, setPriorityPolicy] = useState('fcfs');
  const [minPreferredTrust, setMinPreferredTrust] = useState('4.5');
  const [weights, setWeights] = useState(DEFAULT_WEIGHTS);
  const [customQuestions, setCustomQuestions] = useState([]);
  const [newQuestionDraft, setNewQuestionDraft] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (editItem) {
      setTitle(editItem.title || '');
      setCategory(editItem.category || 'Books');
      setCustomCategory('');
      setCondition(editItem.condition || 'Like New');
      setDescription(editItem.description || '');
      setPriorityPolicy(editItem.priority_policy || 'fcfs');
      const cfg = editItem.priority_config || {};
      setMinPreferredTrust(
        cfg.min_preferred_trust !== undefined ? String(cfg.min_preferred_trust) : '4.5'
      );
      setWeights(cfg.weights ? { ...DEFAULT_WEIGHTS, ...cfg.weights } : DEFAULT_WEIGHTS);
      setCustomQuestions(
        Array.isArray(cfg.custom_questions)
          ? cfg.custom_questions.map((q) => q.label || q)
          : []
      );
      setNewQuestionDraft('');
    } else {
      setTitle('');
      setCategory('Books');
      setCustomCategory('');
      setCondition('Like New');
      setDescription('');
      setPriorityPolicy('fcfs');
      setMinPreferredTrust('4.5');
      setWeights(DEFAULT_WEIGHTS);
      setCustomQuestions([]);
      setNewQuestionDraft('');
    }
  }, [isOpen, editItem]);

  if (!isOpen) return null;

  const selectedPolicyInfo =
    PRIORITY_POLICIES.find((p) => p.value === priorityPolicy) || PRIORITY_POLICIES[0];

  const handleAddCustomQuestion = () => {
    const trimmed = newQuestionDraft.trim();
    if (!trimmed) return;
    if (customQuestions.length >= 5) {
      setError('You can add up to 5 custom requester questions.');
      return;
    }
    if (!customQuestions.includes(trimmed)) {
      setCustomQuestions((prev) => [...prev, trimmed]);
    }
    setNewQuestionDraft('');
  };

  const handleRemoveCustomQuestion = (idx) => {
    setCustomQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const buildPriorityConfig = () => {
    if (priorityPolicy === 'trust_score') {
      return { min_preferred_trust: Number(minPreferredTrust) || 4.0 };
    }
    if (priorityPolicy === 'custom') {
      const pendingDraft = newQuestionDraft.trim();
      const allQs =
        pendingDraft && !customQuestions.includes(pendingDraft)
          ? [...customQuestions, pendingDraft]
          : customQuestions;
      return {
        weights,
        custom_questions: allQs.map((label) => ({ label, required: true })),
      };
    }
    return {};
  };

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

    if (priorityPolicy === 'custom') {
      const totalWeight = Object.values(weights).reduce((acc, v) => acc + Number(v || 0), 0);
      if (totalWeight <= 0) {
        setError('Please set at least one priority factor weight greater than 0.');
        return;
      }
    }

    const payload = {
      title: title.trim(),
      category: finalCategory,
      condition,
      description: description.trim(),
      priority_policy: priorityPolicy,
      priority_config: buildPriorityConfig(),
    };

    setSubmitting(true);
    try {
      if (editItem) {
        const updated = await api.updateItem(editItem.id, payload);
        onItemUpdated?.(updated);
      } else {
        const created = await api.createItem(payload);
        onItemCreated?.(created);
      }
      onClose();
    } catch (err) {
      const msg = err.message || 'Failed to save item';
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
        className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
          <h2 className="text-sm font-semibold text-slate-900">
            {editItem ? 'Edit listing & priority policy' : 'List an item'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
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

          {/* Request Priority Algorithm Selection */}
          <div className="rounded-xl bg-[#F9FAFB] border border-slate-200 p-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                Request serving policy (Priority algorithm)
              </label>
              <select
                value={priorityPolicy}
                onChange={(e) => setPriorityPolicy(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 outline-none transition"
              >
                {PRIORITY_POLICIES.map((pol) => (
                  <option key={pol.value} value={pol.value}>
                    {pol.label}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                {selectedPolicyInfo.hint}
              </p>
            </div>

            {/* Extra config for Trust Score Policy */}
            {priorityPolicy === 'trust_score' && (
              <div className="pt-2 border-t border-slate-200/70">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Preferred minimum borrower trust score
                </label>
                <select
                  value={minPreferredTrust}
                  onChange={(e) => setMinPreferredTrust(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white outline-none"
                >
                  <option value="3.5">3.5★ and above</option>
                  <option value="4.0">4.0★ and above</option>
                  <option value="4.5">4.5★ and above</option>
                  <option value="4.8">4.8★ and above</option>
                </select>
              </div>
            )}

            {/* Extra config for Custom Priority Policy */}
            {priorityPolicy === 'custom' && (
              <div className="pt-2 border-t border-slate-200/70 space-y-3">
                <div>
                  <div className="text-xs font-medium text-slate-700 mb-2">
                    Factor weights (0 = ignore, 5 = highest importance)
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    {[
                      { key: 'urgency', label: 'Urgency level' },
                      { key: 'trust_score', label: 'Trust score' },
                      { key: 'shortest_duration', label: 'Short duration' },
                      { key: 'proximity', label: 'Block proximity' },
                      { key: 'fcfs', label: 'Submission order' },
                    ].map(({ key, label }) => (
                      <div
                        key={key}
                        className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5"
                      >
                        <span className="text-slate-600">{label}</span>
                        <select
                          value={weights[key]}
                          onChange={(e) =>
                            setWeights((prev) => ({
                              ...prev,
                              [key]: Number(e.target.value),
                            }))
                          }
                          className="font-semibold text-slate-900 bg-transparent outline-none cursor-pointer"
                        >
                          {[0, 1, 2, 3, 4, 5].map((w) => (
                            <option key={w} value={w}>
                              {w}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Custom Requester Parameter Questions */}
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Custom parameters required from requester{' '}
                    <span className="text-slate-400 font-normal">(optional)</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newQuestionDraft}
                      onChange={(e) => setNewQuestionDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomQuestion();
                        }
                      }}
                      placeholder="e.g. Course code or exam slot"
                      className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white placeholder:text-slate-400 focus:border-indigo-600 outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomQuestion}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </div>

                  {customQuestions.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      {customQuestions.map((q, idx) => (
                        <div
                          key={`${q}-${idx}`}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-700"
                        >
                          <span className="truncate">{q}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveCustomQuestion(idx)}
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Description <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <textarea
              rows={2}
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
              {submitting
                ? 'Saving...'
                : editItem
                  ? 'Save changes'
                  : 'Publish listing'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
