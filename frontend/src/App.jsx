import { useState, useEffect, useCallback, useMemo } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { api } from './api';
import AuthScreen from './components/AuthScreen';
import Navbar from './components/Navbar';
import ExplorePage from './components/ExplorePage';
import DashboardPage from './components/DashboardPage';
import ListItemModal from './components/ListItemModal';
import BorrowRequestModal from './components/BorrowRequestModal';

function CampusShareShell() {
  const { user, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState('explore'); // 'explore' | 'dashboard'

  // Explore filter states
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [availableOnly, setAvailableOnly] = useState(false);

  // Centralized reactive data states
  const [items, setItems] = useState([]);
  const [allItems, setAllItems] = useState([]);
  const [incomingRequests, setIncomingRequests] = useState([]);
  const [outgoingRequests, setOutgoingRequests] = useState([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);

  // Modals & Stacked Toasts
  const [isListModalOpen, setIsListModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [borrowTargetItem, setBorrowTargetItem] = useState(null);
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  // Dynamic unique categories derived from /api/items (plus "All")
  const dynamicCategories = useMemo(() => {
    const seen = new Set();
    const ordered = ['All'];
    for (const item of allItems) {
      const cat = (item.category || '').trim();
      if (cat && !seen.has(cat.toLowerCase())) {
        seen.add(cat.toLowerCase());
        ordered.push(cat);
      }
    }
    return ordered;
  }, [allItems]);

  // If currently selected category disappears (e.g. last item in that category was deleted), reset to 'All'
  useEffect(() => {
    if (
      category !== 'All' &&
      allItems.length > 0 &&
      !dynamicCategories.some((c) => c.toLowerCase() === category.toLowerCase())
    ) {
      setCategory('All');
    }
  }, [category, allItems.length, dynamicCategories]);

  const fetchFilteredItems = useCallback(async () => {
    if (!user) return;
    setItemsLoading(true);
    try {
      const data = await api.getItems({ search, category, availableOnly });
      setItems(data);
    } catch (err) {
      showToast(err.message || 'Failed to load items', 'error');
    } finally {
      setItemsLoading(false);
    }
  }, [user, search, category, availableOnly, showToast]);

  const fetchAllData = useCallback(async () => {
    if (!user) return;
    try {
      const [unfilteredItems, incoming, outgoing] = await Promise.all([
        api.getItems(),
        api.getIncomingRequests(),
        api.getOutgoingRequests(),
      ]);
      setAllItems(unfilteredItems);
      setIncomingRequests(incoming);
      setOutgoingRequests(outgoing);
    } catch {
      // background sync errors handled per action
    }
  }, [user]);

  // Reset view state cleanly when switching users
  useEffect(() => {
    if (!user) {
      setItems([]);
      setAllItems([]);
      setIncomingRequests([]);
      setOutgoingRequests([]);
      setSearch('');
      setCategory('All');
      setAvailableOnly(false);
      setActiveTab('explore');
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => {
      fetchFilteredItems();
    }, 120);
    return () => clearTimeout(timer);
  }, [user, fetchFilteredItems]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const refreshAll = useCallback(async () => {
    setRefreshVersion((v) => v + 1);
    await Promise.all([fetchFilteredItems(), fetchAllData()]);
  }, [fetchFilteredItems, fetchAllData]);

  const handleDeleteItem = async (item) => {
    try {
      await api.deleteItem(item.id);
      showToast(`Deleted "${item.title}" from your listings.`, 'success');
      await refreshAll();
    } catch (err) {
      showToast(err.message || 'Could not delete item.', 'error');
    }
  };

  const myItems = useMemo(
    () =>
      user ? allItems.filter((i) => Number(i.owner_id) === Number(user.id)) : [],
    [allItems, user]
  );

  const pendingIncomingCount = useMemo(
    () => incomingRequests.filter((r) => r.status === 'pending').length,
    [incomingRequests]
  );

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-sm font-semibold text-slate-500 animate-pulse">
          Loading CampusShare...
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className="min-h-screen bg-[#F9FAFB] flex flex-col">
      <Navbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenListModal={() => {
          setEditingItem(null);
          setIsListModalOpen(true);
        }}
        pendingIncomingCount={pendingIncomingCount}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {activeTab === 'explore' ? (
          <ExplorePage
            items={items}
            categories={dynamicCategories}
            outgoingRequests={outgoingRequests}
            loading={itemsLoading}
            search={search}
            onSearchChange={setSearch}
            category={category}
            onCategoryChange={setCategory}
            availableOnly={availableOnly}
            onAvailableOnlyChange={setAvailableOnly}
            onRequestBorrow={(item) => setBorrowTargetItem(item)}
            onEditItem={(item) => {
              setEditingItem(item);
              setIsListModalOpen(true);
            }}
            onDeleteItem={handleDeleteItem}
            onOpenListModal={() => {
              setEditingItem(null);
              setIsListModalOpen(true);
            }}
          />
        ) : (
          <DashboardPage
            myItems={myItems}
            incomingRequests={incomingRequests}
            outgoingRequests={outgoingRequests}
            refreshVersion={refreshVersion}
            onRefreshAll={refreshAll}
            onEditItem={(item) => {
              setEditingItem(item);
              setIsListModalOpen(true);
            }}
            onDeleteItem={handleDeleteItem}
            onOpenListModal={() => {
              setEditingItem(null);
              setIsListModalOpen(true);
            }}
            onShowToast={showToast}
          />
        )}
      </main>

      {/* List / Edit Item Modal */}
      <ListItemModal
        isOpen={isListModalOpen}
        editItem={editingItem}
        existingCategories={dynamicCategories}
        onClose={() => {
          setIsListModalOpen(false);
          setEditingItem(null);
        }}
        onItemCreated={async (created) => {
          showToast(
            `Listed "${created.title}" (${created.priority_policy_label})!`,
            'success'
          );
          await refreshAll();
        }}
        onItemUpdated={async (updated) => {
          showToast(
            `Updated "${updated.title}" policy to ${updated.priority_policy_label}.`,
            'success'
          );
          await refreshAll();
        }}
        onError={(msg) => showToast(msg, 'error')}
      />

      {/* Request to Borrow Modal */}
      <BorrowRequestModal
        item={borrowTargetItem}
        onClose={() => setBorrowTargetItem(null)}
        onRequestCreated={async (req) => {
          showToast(`Borrow request sent for "${req.item_title}"!`, 'success');
          await refreshAll();
        }}
        onError={(msg) => showToast(msg, 'error')}
      />

      {/* Stacked Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start justify-between gap-2.5 px-3.5 py-2.5 rounded-xl shadow-md border text-xs font-medium transition-all bg-white ${
                t.type === 'error'
                  ? 'border-rose-200 text-rose-700'
                  : 'border-slate-200 text-slate-800'
              }`}
            >
              <div className="flex items-start gap-2">
                {t.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                )}
                <span>{t.message}</span>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-slate-400 hover:text-slate-700 shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <CampusShareShell />
    </AuthProvider>
  );
}
