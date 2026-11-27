import React, { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { apiClient } from '../../api/client.js';
import { formatINR } from '../../lib/money.js';
import { Store, Plus, TrendingUp, BarChart3, Loader2 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

export const SellerOverviewPage: React.FC = () => {
  const [stats, setStats] = useState<{
    totalRevenue: number;
    closedCount: number;
    soldCount: number;
    sellThroughRate: number;
    avgFinalStartingRatio: number;
    avgBidsPerAuction: number;
    dailyRevenue: Array<{ date: string; amount: number }>;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .getSellerAnalyticsOverview()
      .then((res) => setStats(res))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="py-24 text-center space-y-3">
        <Loader2 className="w-8 h-8 text-nilami-green-dark animate-spin mx-auto motion-reduce:animate-none" />
        <p className="text-xs font-semibold text-nilami-text-muted">Loading seller console...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-nilami-green-dark text-white">
            <Store className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display font-black text-2xl sm:text-3xl text-nilami-text">
              Seller Console &amp; Analytics
            </h1>
            <p className="text-xs text-nilami-text-muted">
              Track consignment GMV, conversion ratio, and live auction performance
            </p>
          </div>
        </div>
        <Link
          to="/seller/new"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-nilami-green-dark hover:bg-nilami-green-pressed text-white text-xs font-bold shadow-sm transition"
        >
          <Plus className="w-4 h-4" />
          <span>Consign New Lot</span>
        </Link>
      </div>

      {stats && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-nilami-sand-surface p-5 rounded-2xl border border-nilami-border shadow-sm space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-nilami-text-muted">
                Total Revenue
              </span>
              <p className="text-xl font-black text-nilami-text font-mono">
                {formatINR(stats.totalRevenue)}
              </p>
            </div>
            <div className="bg-nilami-sand-surface p-5 rounded-2xl border border-nilami-border shadow-sm space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-nilami-text-muted">
                Sell-Through Rate
              </span>
              <p className="text-xl font-black text-nilami-green-dark font-mono">
                {stats.sellThroughRate}%
              </p>
            </div>
            <div className="bg-nilami-sand-surface p-5 rounded-2xl border border-nilami-border shadow-sm space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-nilami-text-muted">
                Final / Start Ratio
              </span>
              <p className="text-xl font-black text-nilami-text font-mono">
                {stats.avgFinalStartingRatio}×
              </p>
            </div>
            <div className="bg-nilami-sand-surface p-5 rounded-2xl border border-nilami-border shadow-sm space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-nilami-text-muted">
                Avg Bids / Lot
              </span>
              <p className="text-xl font-black text-nilami-text font-mono">
                {stats.avgBidsPerAuction}
              </p>
            </div>
          </div>

          <div className="bg-nilami-sand-surface rounded-3xl p-6 border border-nilami-border shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-nilami-green-dark" />
                <h2 className="font-display font-bold text-base text-nilami-text">
                  Daily Settlement Revenue
                </h2>
              </div>
              <TrendingUp className="w-4 h-4 text-nilami-tan-dark" />
            </div>
            {stats.dailyRevenue.length === 0 ? (
              <div className="py-10 text-center text-xs text-nilami-text-muted">
                No settled sales yet to chart.
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.dailyRevenue} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                    <YAxis
                      width={52}
                      tickFormatter={(val: number) => {
                        const r = Math.round(val / 100);
                        return r >= 100000 ? `₹${(r / 100000).toFixed(1)}L` : r >= 1000 ? `₹${Math.round(r / 1000)}k` : `₹${r}`;
                      }}
                      tick={{ fontSize: 10 }}
                    />
                    <Tooltip
                      formatter={(val) => [formatINR(Number(val ?? 0)), 'Revenue']}
                    />
                    <Bar dataKey="amount" fill="var(--nilami-green-dark)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
