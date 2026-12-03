import { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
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

  // Data states
  const [items, setItems] = useState([]);
  const [allItemsForOwner, setAllItemsForOwner] = useState([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [pendingIncomingCount, setPendingIncomingCount] = useState(0);

  // Modals & Toast
  const [isListModalOpen, setIsListModalOpen] = useState(false);
  const [borrowTargetItem, setBorrowTargetItem] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  }, []);

  const fetchItems = useCallback(async () => {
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

  const fetchMetaCounts = useCallback(async () => {
    if (!user) return;
    try {
      const [all, incoming] = await Promise.all([
        api.getItems(),
        api.getIncomingRequests(),
      ]);
      setAllItemsForOwner(all.filter((i) => Number(i.owner_id) === Number(user.id)));
      setPendingIncomingCount(incoming.filter((r) => r.status === 'pending').length);
    } catch {
      // ignore background badge errors
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => {
      fetchItems();
    }, 150);
    return () => clearTimeout(timer);
  }, [user, fetchItems]);

  useEffect(() => {
    fetchMetaCounts();
  }, [fetchMetaCounts]);

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchItems(), fetchMetaCounts()]);
  }, [fetchItems, fetchMetaCounts]);

  const handleDeleteItem = async (item) => {
    try {
      await api.deleteItem(item.id);
      showToast(`Removed "${item.title}" from listings.`);
      await refreshAll();
    } catch (err) {
      showToast(err.message || 'Could not delete item', 'error');
    }
  };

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
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenListModal={() => setIsListModalOpen(true)}
        pendingIncomingCount={pendingIncomingCount}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {activeTab === 'explore' ? (
          <ExplorePage
            items={items}
            loading={itemsLoading}
            search={search}
            onSearchChange={setSearch}
            category={category}
            onCategoryChange={setCategory}
            availableOnly={availableOnly}
            onAvailableOnlyChange={setAvailableOnly}
            onRequestBorrow={(item) => setBorrowTargetItem(item)}
            onDeleteItem={handleDeleteItem}
            onOpenListModal={() => setIsListModalOpen(true)}
          />
        ) : (
          <DashboardPage
            myItems={allItemsForOwner}
            onRefreshAll={refreshAll}
            onDeleteItem={handleDeleteItem}
            onOpenListModal={() => setIsListModalOpen(true)}
            onShowToast={showToast}
          />
        )}
      </main>

      {/* List an Item Modal */}
      <ListItemModal
        isOpen={isListModalOpen}
        onClose={() => setIsListModalOpen(false)}
        onItemCreated={async (created) => {
          showToast(`Listed "${created.title}" on CampusShare!`);
          await refreshAll();
        }}
      />

      {/* Borrow Request Modal */}
      <BorrowRequestModal
        item={borrowTargetItem}
        onClose={() => setBorrowTargetItem(null)}
        onRequestCreated={async (req) => {
          showToast(`Borrow request sent for "${req.item_title}"!`);
          await refreshAll();
        }}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm animate-in fade-in slide-in-from-bottom-3">
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-sm font-semibold ${
              toast.type === 'error'
                ? 'bg-rose-600 text-white border-rose-700'
                : 'bg-slate-900 text-white border-slate-800'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-200" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            )}
            <span>{toast.message}</span>
          </div>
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
