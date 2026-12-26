import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { useAppStore } from '@/store/useAppStore';
import { DashboardPage } from '@/pages/DashboardPage';
import { ShedsFlocksPage } from '@/pages/ShedsFlocksPage';
import { FlockDetailPage } from '@/pages/FlockDetailPage';
import { DailyRecordsPage } from '@/pages/DailyRecordsPage';
import { DailyRecordDetailPage } from '@/pages/DailyRecordDetailPage';
import { FeedSuppliesPage } from '@/pages/FeedSuppliesPage';
import { FeedDetailPage } from '@/pages/FeedDetailPage';
import { EggCollectionPage } from '@/pages/EggCollectionPage';
import { EggDetailPage } from '@/pages/EggDetailPage';
import { OrdersDispatchPage } from '@/pages/OrdersDispatchPage';
import { OrderDetailPage } from '@/pages/OrderDetailPage';
import { BatchCostPage } from '@/pages/BatchCostPage';
import { BatchDetailPage } from '@/pages/BatchDetailPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { SettingsPage } from '@/pages/SettingsPage';

export function App() {
  const theme = useAppStore((s) => s.db.settings.theme);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="sheds-flocks" element={<ShedsFlocksPage />} />
          <Route path="sheds-flocks/:id" element={<FlockDetailPage />} />
          <Route path="daily-records" element={<DailyRecordsPage />} />
          <Route path="daily-records/:id" element={<DailyRecordDetailPage />} />
          <Route path="feed-supplies" element={<FeedSuppliesPage />} />
          <Route path="feed-supplies/:id" element={<FeedDetailPage />} />
          <Route path="egg-collection" element={<EggCollectionPage />} />
          <Route path="egg-collection/:id" element={<EggDetailPage />} />
          <Route path="orders-dispatch" element={<OrdersDispatchPage />} />
          <Route path="orders-dispatch/:id" element={<OrderDetailPage />} />
          <Route path="batch-cost" element={<BatchCostPage />} />
          <Route path="batch-cost/:id" element={<BatchDetailPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      <ToastContainer />
    </BrowserRouter>
  );
}

export default App;
