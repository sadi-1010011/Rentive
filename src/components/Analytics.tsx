/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  TrendingUp, 
  ArrowUpRight, 
  ArrowDownRight, 
  Download, 
  Percent,
  CheckCircle2
} from 'lucide-react';
import { PageHeader, Button, SkeletonMetric, SkeletonCard } from '@/components/ui';
import { toast } from '@/hooks/useToast';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';

export default function Analytics() {
  const [timeframe, setTimeframe] = useState<'7d' | '30d' | 'ytd'>('30d');
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['analytics', timeframe],
    queryFn: async () => {
      const response = await api.get('/analytics', { params: { timeframe } });
      return response.data;
    }
  });

  const handleExport = () => {
    const rows = [
      ['Metric', 'Value'],
      ['Total Profit', data?.summary?.totalProfit || '0'],
      ['Avg Utilization', data?.summary?.avgUtil || '0%'],
      ['Service Tickets', data?.summary?.serviceTickets || '0 Active'],
      ['Avg Rental Term', data?.summary?.avgRentalTerm || '0 Days'],
      ['YTD Revenue', data?.summary?.ytdRevenue || '0'],
      [],
      ['Month', 'Revenue'],
      ...revenueData.map((r: any) => [r.month, String(r.value)]),
      [],
      ['Top Asset', 'ID', 'Utilization', 'Earnings'],
      ...topYieldingAssetsData.map((a: any) => [a.name, a.id, a.utilization, a.earnings]),
    ];
    const csv = rows.map(r => r.map((c: string) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rentive-analytics-${timeframe}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setDownloadSuccess(true);
    toast.success(`Analytics report (${timeframe.toUpperCase()}) exported!`);
    setTimeout(() => setDownloadSuccess(false), 2000);
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fadeIn">
        <PageHeader title="Analytics" subtitle="Deep insights into revenue performance and asset yield ratios." hideTitleOnMobile />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          <SkeletonMetric />
          <SkeletonMetric />
          <SkeletonMetric />
          <SkeletonMetric />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    );
  }

  // Fallback to empty arrays if data is somehow undefined
  const revenueData = data?.revenueData || [];
  const categoryUtilization = data?.categoryUtilization || [];
  const paymentMethodsData = data?.paymentMethodsData || [];
  const momRevenueData = data?.momRevenueData || [];
  const topYieldingAssetsData = data?.topYieldingAssetsData || [];

  const maxRevenue = revenueData.length > 0 ? Math.max(...revenueData.map((d: any) => d.value)) : 0;

  const xStep = revenueData.length > 1 ? 500 / (revenueData.length - 1) : 0;
  const points = revenueData.map((d: any, i: number) => {
    const y = maxRevenue > 0 ? 200 - (d.value / maxRevenue) * 160 : 200;
    return `${i * xStep} ${y}`;
  });

  const areaPath = points.length > 0 
    ? `M 0 200 ${points.map((p: any) => `L ${p}`).join(' ')} L 500 200 Z` 
    : 'M 0 200 L 500 200 Z';

  const linePath = points.length > 0 
    ? `M ${points[0]} ${points.slice(1).map((p: any) => `L ${p}`).join(' ')}` 
    : 'M 0 200 L 500 200';
  
  const lastPoint = points.length > 0 ? points[points.length - 1].split(' ') : ['500', '200'];

  return (
    <div className="space-y-6 animate-fadeIn">
      <PageHeader
        title="Analytics"
        subtitle="Deep insights into revenue performance and asset yield ratios."
        hideTitleOnMobile
        actions={
          <div className="flex items-center gap-2.5">
            <Button
              variant="secondary"
              size="md"
              onClick={handleExport}
              icon={downloadSuccess ? <CheckCircle2 className="w-4 h-4 text-green-600" /> : <Download className="w-4 h-4" />}
            >
              {downloadSuccess ? 'Exported CSV!' : 'Export Reports'}
            </Button>
            <select
              value={timeframe}
              onChange={(e: any) => setTimeframe(e.target.value)}
              className="h-10 px-3.5 border border-[#d0c5af] text-xs font-bold rounded-xl bg-white outline-none focus:border-[#735c00]"
            >
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="ytd">Year To Date</option>
            </select>
          </div>
        }
      />

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        <div className="bg-white p-5 rounded-2xl border border-[#efeeeb] shadow-sm space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold capitalize tracking-wider text-gray-400">Total Profit</span>
            {data?.summary?.trends?.profit && (
              <span className={`text-[10px] font-bold flex items-center px-2 py-0.5 rounded ${data.summary.trends.profit.positive ? 'bg-green-50 text-green-600' : 'bg-red-50 text-[#ba1a1a]'}`}>
                {data.summary.trends.profit.positive ? <ArrowUpRight className="w-3 h-3 mr-0.5" /> : <ArrowDownRight className="w-3 h-3 mr-0.5" />}
                {data.summary.trends.profit.value}
              </span>
            )}
          </div>
          <p className="text-2xl md:text-3xl font-bold text-[#1a1c1a] tracking-tight">{data?.summary?.totalProfit || '₹0'}</p>
          <span className="text-[10px] text-gray-400 block font-semibold uppercase">Net revenue margin</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#efeeeb] shadow-sm space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold capitalize tracking-wider text-gray-400">Avg. Util</span>
            {data?.summary?.trends?.utilization && (
              <span className={`text-[10px] font-bold flex items-center px-2 py-0.5 rounded ${data.summary.trends.utilization.positive ? 'bg-green-50 text-green-600' : 'bg-red-50 text-[#ba1a1a]'}`}>
                {data.summary.trends.utilization.positive ? <ArrowUpRight className="w-3 h-3 mr-0.5" /> : <ArrowDownRight className="w-3 h-3 mr-0.5" />}
                {data.summary.trends.utilization.value}
              </span>
            )}
          </div>
          <p className="text-2xl md:text-3xl font-bold text-[#735c00] tracking-tight">{data?.summary?.avgUtil || '0%'}</p>
          <span className="text-[10px] text-gray-400 block font-semibold uppercase">Active tracking fleet</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#efeeeb] shadow-sm space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold capitalize tracking-wider text-gray-400">Service Tickets</span>
            {data?.summary?.trends?.serviceTickets && (
              <span className={`text-[10px] font-bold flex items-center px-2 py-0.5 rounded ${data.summary.trends.serviceTickets.positive ? 'bg-blue-50 text-blue-600' : 'bg-red-50 text-[#ba1a1a]'}`}>
                {data.summary.trends.serviceTickets.value}
              </span>
            )}
          </div>
          <p className="text-2xl md:text-3xl font-bold text-[#1a1c1a] tracking-tight">{data?.summary?.serviceTickets || '0 Active'}</p>
          <span className="text-[10px] text-gray-400 block font-semibold uppercase">Under maintenance</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#efeeeb] shadow-sm space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold capitalize tracking-wider text-gray-400">Avg. Rental Term</span>
            {data?.summary?.trends?.avgRentalTerm && (
              <span className={`text-[10px] font-bold flex items-center px-2 py-0.5 rounded ${data.summary.trends.avgRentalTerm.positive ? 'bg-blue-50 text-blue-600' : 'bg-red-50 text-[#ba1a1a]'}`}>
                {data.summary.trends.avgRentalTerm.value === 'Stable' ? null : (data.summary.trends.avgRentalTerm.positive ? <ArrowUpRight className="w-3 h-3 mr-0.5" /> : <ArrowDownRight className="w-3 h-3 mr-0.5" />)}
                {data.summary.trends.avgRentalTerm.value}
              </span>
            )}
          </div>
          <p className="text-2xl md:text-3xl font-bold text-[#1a1c1a] tracking-tight">{data?.summary?.avgRentalTerm || '0 Days'}</p>
          <span className="text-[10px] text-gray-400 block font-semibold uppercase">Average loop cycle</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue Timeline Area Chart */}
        <div className="bg-white p-6 rounded-2xl border border-[#efeeeb] shadow-sm lg:col-span-2 space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="font-bold text-lg text-[#1a1c1a]">Revenue Stream Index</h3>
              <p className="text-xs text-[#5f5e5e] mt-0.5">Gross collections monthly timeline</p>
            </div>
            <span className="bg-[#fff8e7] text-[#735c00] border border-[#735c00]/10 text-xs font-bold px-3 py-1 rounded-full">
              {data?.summary?.ytdRevenue || 'YTD ₹0'}
            </span>
          </div>

          {/* Render Premium Vector Line Chart */}
          <div className="h-64 relative w-full pt-4">
            <svg viewBox="0 0 500 200" className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#735c00" stopOpacity="0.15" />
                  <stop offset="100%" stopColor="#735c00" stopOpacity="0" />
                </linearGradient>
              </defs>
              
              {/* Horizontal helper lines */}
              <line x1="0" y1="50" x2="500" y2="50" stroke="#f4f3f1" strokeWidth="1" strokeDasharray="3 3" />
              <line x1="0" y1="100" x2="500" y2="100" stroke="#f4f3f1" strokeWidth="1" strokeDasharray="3 3" />
              <line x1="0" y1="150" x2="500" y2="150" stroke="#f4f3f1" strokeWidth="1" strokeDasharray="3 3" />
              
              {/* Plot area path */}
              <path 
                d={areaPath}
                fill="url(#areaGrad)"
              />

              {/* Plot line path */}
              <path 
                d={linePath}
                fill="none"
                stroke="#735c00"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Glowing circles */}
              <circle cx={lastPoint[0]} cy={lastPoint[1]} r="5" fill="#735c00" stroke="white" strokeWidth="2" />
            </svg>
            <div className="absolute top-2 left-2 text-[10px] font-bold text-gray-400 bg-white px-2 py-0.5 rounded shadow-sm">
              Peak: ₹{maxRevenue}
            </div>
          </div>

          {/* Timeline months */}
          <div className="flex justify-between text-[10px] font-bold text-gray-400 tracking-wider uppercase px-1">
            {revenueData.map((d: any, i: number) => (
              <span key={i}>{d.month}</span>
            ))}
          </div>
        </div>

        {/* Category Utilization Progress */}
        <div className="bg-white p-6 rounded-2xl border border-[#efeeeb] shadow-sm space-y-6">
          <div>
            <h3 className="font-bold text-lg text-[#1a1c1a]">Asset Class Allocation</h3>
            <p className="text-xs text-[#5f5e5e] mt-0.5">Fleet distribution yield indicators</p>
          </div>

          <div className="space-y-4">
            {categoryUtilization.map((cat: any, idx: number) => (
              <div key={idx} className="space-y-1">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-[#4d4635]">{cat.name}</span>
                  <span className="text-[#735c00] font-bold">{cat.percentage}%</span>
                </div>
                <div className="w-full bg-[#efeeeb] rounded-full h-2 overflow-hidden">
                  <div 
                    className={`h-2 rounded-full transition-all duration-500 ${cat.color}`}
                    style={{ width: `${cat.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="p-4 bg-[#fff8e7] rounded-xl border border-[#735c00]/10 flex items-start gap-3 text-xs">
            <Percent className="w-5 h-5 text-[#735c00] mt-0.5 shrink-0" />
            <p className="text-[#5c4300] leading-relaxed">
              <strong>{data?.optimizationInsight?.split(':')[0]}:</strong> {data?.optimizationInsight?.split(':')[1]}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Payment Methods Breakdown */}
        <div className="bg-white p-6 rounded-2xl border border-[#efeeeb] shadow-sm flex flex-col h-full hover:shadow-md transition-shadow">
          <div>
            <h3 className="font-bold text-lg text-[#1a1c1a]">Payment Methods</h3>
            <p className="text-xs text-[#5f5e5e] mt-0.5">Revenue distribution by channel</p>
          </div>
          <div className="mt-8 space-y-6 flex-1 flex flex-col justify-center">
            {paymentMethodsData.map((pm: any, idx: number) => (
              <div key={idx} className="space-y-2 group cursor-default">
                <div className="flex justify-between items-end text-sm">
                  <span className="font-semibold text-[#1a1c1a] flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full shadow-sm ${pm.color}`}></span>
                    {pm.method}
                  </span>
                  <div className="text-right flex items-baseline gap-3">
                    <span className="font-bold text-[#1a1c1a]">{pm.amount}</span>
                    <span className="text-[11px] font-bold text-gray-400 w-8 inline-block text-right">{pm.percentage}%</span>
                  </div>
                </div>
                <div className="w-full bg-[#f4f3f1] rounded-full h-2 overflow-hidden shadow-inner">
                  <div 
                    className={`h-full rounded-full transition-all duration-1000 ease-out ${pm.color} group-hover:scale-y-110 shadow-sm`}
                    style={{ width: `${pm.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* MoM Revenue Representation */}
        <div className="bg-white p-6 rounded-2xl border border-[#efeeeb] shadow-sm flex flex-col h-full hover:shadow-md transition-shadow">
          <div className="flex justify-between items-start">
            <div>
              <h3 className="font-bold text-lg text-[#1a1c1a]">Period over Period</h3>
              <p className="text-xs text-[#5f5e5e] mt-0.5">Month-over-month revenue growth</p>
            </div>
            <div className={`border px-3 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1.5 shadow-sm ${data?.summary?.avgMomGrowth?.includes('+') ? 'bg-[#fff8e7] text-[#735c00] border-[#735c00]/20' : 'bg-red-50 text-[#ba1a1a] border-[#ba1a1a]/20'}`}>
              <TrendingUp className={`w-3.5 h-3.5 ${!data?.summary?.avgMomGrowth?.includes('+') && 'rotate-180'}`} /> {data?.summary?.avgMomGrowth || '+0% Avg'}
            </div>
          </div>
          
          <div className="mt-8 flex items-end justify-between h-44 gap-3">
            {momRevenueData.map((data: any, idx: number, arr: any[]) => {
              const max = Math.max(...arr.map((d: any) => d.revenue));
              const height = max > 0 ? (data.revenue / max) * 100 : 0;
              const isCurrent = idx === arr.length - 1;
              return (
                <div key={idx} className="flex flex-col items-center flex-1 group cursor-default relative h-full justify-end">
                  {/* Tooltip style label */}
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 mb-2 bg-[#111111] text-white text-[10px] font-bold py-1 px-2 rounded absolute top-0 pointer-events-none z-10 whitespace-nowrap shadow-md">
                    ₹{data.label}
                  </div>
                  
                  {/* Bar container */}
                  <div className="w-full max-w-12 bg-[#f9f8f6] rounded-t-xl relative flex items-end justify-center overflow-hidden h-[85%] border-b-2 border-[#efeeeb] group-hover:bg-[#f4f3f1] transition-colors">
                    <div 
                      className={`w-full rounded-t-xl transition-all duration-1000 ease-out group-hover:opacity-90 shadow-sm ${isCurrent ? 'bg-[#735c00]' : 'bg-[#e4e2e1] group-hover:bg-[#d4af37]'}`}
                      style={{ height: `${height}%` }}
                    />
                  </div>
                  <span className={`text-[10px] font-bold mt-3 uppercase tracking-widest ${isCurrent ? 'text-[#735c00]' : 'text-gray-400'}`}>{data.month}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>
      

      {/* Top Yield Leaderboard */}
      <div className="bg-white rounded-2xl border border-[#efeeeb] shadow-sm overflow-hidden">
        <div className="p-6 border-b border-[#efeeeb]">
          <h3 className="font-bold text-lg text-[#1a1c1a]">Top Yielding Asset Fleet</h3>
          <p className="text-xs text-[#5f5e5e] mt-0.5">Highest financial earning equipment</p>
        </div>
        <div className="overflow-x-auto pb-2">
          <table className="w-full text-left border-collapse text-xs whitespace-nowrap min-w-150">
            <thead>
              <tr className="bg-[#faf9f6] text-[#5f5e5e] font-bold uppercase tracking-wider border-b border-[#efeeeb]">
                <th className="p-4 pl-6">Equipment</th>
                <th className="p-4">Util. Rate</th>
                <th className="p-4">Repl. Insurance</th>
                <th className="p-4 pr-6 text-right">Earning YTD</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efeeeb] text-[#1a1c1a]">
              {topYieldingAssetsData.map((asset: any, idx: number) => (
                <tr key={idx}>
                  <td className="p-4 pl-6 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-gray-50 overflow-hidden">
                      <img src={asset.image} alt={asset.name} className="w-full h-full object-cover" />
                    </div>
                    <div>
                      <strong className="font-bold">{asset.name}</strong>
                      <span className="block text-[10px] text-gray-400">{asset.id}</span>
                    </div>
                  </td>
                  <td className="p-4 font-semibold">{asset.utilization}</td>
                  <td className="p-4 text-green-700 font-semibold">{asset.insurance}</td>
                  <td className="p-4 pr-6 text-right font-bold text-[#735c00]">{asset.earnings}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
