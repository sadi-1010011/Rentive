/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  TrendingUp, 
  ArrowUpRight, 
  ArrowDownRight, 
  DollarSign, 
  Calendar, 
  Download, 
  Filter,
  BarChart2,
  PieChart,
  Percent,
  CheckCircle2
} from 'lucide-react';
import type { Asset } from '@/types';

interface AnalyticsProps {
  assets: Asset[];
}

export default function Analytics({ assets }: AnalyticsProps) {
  const [timeframe, setTimeframe] = useState<'7d' | '30d' | 'ytd'>('30d');
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  const handleExport = () => {
    setDownloadSuccess(true);
    setTimeout(() => setDownloadSuccess(false), 2000);
  };

  // Hardcoded premium chart datasets to match high-fidelity screens
  const revenueData = [
    { month: 'Jan', value: 4500 },
    { month: 'Feb', value: 5200 },
    { month: 'Mar', value: 6100 },
    { month: 'Apr', value: 5800 },
    { month: 'May', value: 7200 },
    { month: 'Jun', value: 8900 },
    { month: 'Jul', value: 9400 },
    { month: 'Aug', value: 8500 },
    { month: 'Sep', value: 10800 },
    { month: 'Oct', value: 12450 },
  ];

  const maxRevenue = Math.max(...revenueData.map(d => d.value));

  const categoryUtilization = [
    { name: 'Cinema Cameras', percentage: 84, color: 'bg-[#735c00]' },
    { name: 'Lighting Kits', percentage: 78, color: 'bg-[#d4af37]' },
    { name: 'Grip & Support', percentage: 55, color: 'bg-[#e4e2e1]' },
    { name: 'Audio Gear', percentage: 65, color: 'bg-stone-400' },
    { name: 'Furniture', percentage: 72, color: 'bg-[#111111]' },
  ];

  return (
    <div className="space-y-8 pb-24 md:pb-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-[#1a1c1a] tracking-tight">Analytics</h1>
          <p className="text-sm text-[#5f5e5e] mt-1">Deep insights into revenue performance and asset yield ratios.</p>
        </div>
        <div className="flex gap-2 w-full md:w-auto">
          <button 
            onClick={handleExport}
            className="flex-1 md:flex-none h-11 px-4 border border-[#d0c5af] text-[#1a1c1a] text-xs font-bold rounded-xl flex items-center justify-center gap-2 hover:bg-gray-50 transition-all bg-white cursor-pointer"
          >
            {downloadSuccess ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-green-600 animate-pulse" />
                <span>Exported CSV!</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4 text-[#735c00]" />
                <span>Export Reports</span>
              </>
            )}
          </button>
          <select 
            value={timeframe}
            onChange={(e: any) => setTimeframe(e.target.value)}
            className="h-11 px-4 border border-[#d0c5af] text-xs font-bold rounded-xl bg-white outline-none"
          >
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="ytd">Year To Date</option>
          </select>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        <div className="bg-white p-5 rounded-2xl border border-[#efeeeb] shadow-sm space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Total Profit</span>
            <span className="text-green-600 text-[10px] font-bold flex items-center bg-green-50 px-2 py-0.5 rounded">
              <ArrowUpRight className="w-3 h-3 mr-0.5" /> +14%
            </span>
          </div>
          <p className="text-2xl md:text-3xl font-bold text-[#1a1c1a] tracking-tight">$34,810</p>
          <span className="text-[10px] text-gray-400 block font-semibold uppercase">Net revenue margin</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#efeeeb] shadow-sm space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Avg. Utilization</span>
            <span className="text-green-600 text-[10px] font-bold flex items-center bg-green-50 px-2 py-0.5 rounded">
              <ArrowUpRight className="w-3 h-3 mr-0.5" /> +4.2%
            </span>
          </div>
          <p className="text-2xl md:text-3xl font-bold text-[#735c00] tracking-tight">74.8%</p>
          <span className="text-[10px] text-gray-400 block font-semibold uppercase">Active tracking fleet</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#efeeeb] shadow-sm space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Service Tickets</span>
            <span className="text-[#ba1a1a] text-[10px] font-bold flex items-center bg-red-50 px-2 py-0.5 rounded">
              <ArrowDownRight className="w-3 h-3 mr-0.5" /> -12%
            </span>
          </div>
          <p className="text-2xl md:text-3xl font-bold text-[#1a1c1a] tracking-tight">3 Active</p>
          <span className="text-[10px] text-gray-400 block font-semibold uppercase">Under maintenance</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#efeeeb] shadow-sm space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Avg. Rental Term</span>
            <span className="text-blue-600 text-[10px] font-bold flex items-center bg-blue-50 px-2 py-0.5 rounded">
              Stable
            </span>
          </div>
          <p className="text-2xl md:text-3xl font-bold text-[#1a1c1a] tracking-tight">5.2 Days</p>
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
              YTD $78,850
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
                d={`M 0 200 
                    L 0 ${200 - (revenueData[0].value / maxRevenue) * 160} 
                    L 50 ${200 - (revenueData[1].value / maxRevenue) * 160} 
                    L 100 ${200 - (revenueData[2].value / maxRevenue) * 160} 
                    L 150 ${200 - (revenueData[3].value / maxRevenue) * 160} 
                    L 200 ${200 - (revenueData[4].value / maxRevenue) * 160} 
                    L 250 ${200 - (revenueData[5].value / maxRevenue) * 160} 
                    L 300 ${200 - (revenueData[6].value / maxRevenue) * 160} 
                    L 350 ${200 - (revenueData[7].value / maxRevenue) * 160} 
                    L 400 ${200 - (revenueData[8].value / maxRevenue) * 160} 
                    L 450 ${200 - (revenueData[9].value / maxRevenue) * 160} 
                    L 500 ${200 - (revenueData[9].value / maxRevenue) * 160} 
                    L 500 200 Z`}
                fill="url(#areaGrad)"
              />

              {/* Plot line path */}
              <path 
                d={`M 0 ${200 - (revenueData[0].value / maxRevenue) * 160} 
                    L 50 ${200 - (revenueData[1].value / maxRevenue) * 160} 
                    L 100 ${200 - (revenueData[2].value / maxRevenue) * 160} 
                    L 150 ${200 - (revenueData[3].value / maxRevenue) * 160} 
                    L 200 ${200 - (revenueData[4].value / maxRevenue) * 160} 
                    L 250 ${200 - (revenueData[5].value / maxRevenue) * 160} 
                    L 300 ${200 - (revenueData[6].value / maxRevenue) * 160} 
                    L 350 ${200 - (revenueData[7].value / maxRevenue) * 160} 
                    L 400 ${200 - (revenueData[8].value / maxRevenue) * 160} 
                    L 450 ${200 - (revenueData[9].value / maxRevenue) * 160}`}
                fill="none"
                stroke="#735c00"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Glowing circles */}
              <circle cx="450" cy={200 - (revenueData[9].value / maxRevenue) * 160} r="5" fill="#735c00" stroke="white" strokeWidth="2" />
            </svg>
            <div className="absolute top-2 left-2 text-[10px] font-bold text-gray-400 bg-white px-2 py-0.5 rounded shadow-sm">
              Peak: ${maxRevenue}
            </div>
          </div>

          {/* Timeline months */}
          <div className="flex justify-between text-[10px] font-bold text-gray-400 tracking-wider uppercase px-1">
            {revenueData.map((d, i) => (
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
            {categoryUtilization.map((cat, idx) => (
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
            <Percent className="w-5 h-5 text-[#735c00] mt-0.5 flex-shrink-0" />
            <p className="text-[#5c4300] leading-relaxed">
              <strong>Optimization Insight:</strong> Cameras remain highly booked with 84% active cycles. Consider purchasing 2 more camera bodies to maximize upcoming seasonal rental volumes.
            </p>
          </div>
        </div>
      </div>

      {/* Top Yield Leaderboard */}
      <div className="bg-white rounded-2xl border border-[#efeeeb] shadow-sm overflow-hidden">
        <div className="p-6 border-b border-[#efeeeb]">
          <h3 className="font-bold text-lg text-[#1a1c1a]">Top Yielding Asset Fleet</h3>
          <p className="text-xs text-[#5f5e5e] mt-0.5">Highest financial earning equipment</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#faf9f6] text-[#5f5e5e] font-bold uppercase tracking-wider border-b border-[#efeeeb]">
                <th className="p-4 pl-6">Equipment</th>
                <th className="p-4">Util. Rate</th>
                <th className="p-4">Repl. Insurance</th>
                <th className="p-4 pr-6 text-right">Earning YTD</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efeeeb] text-[#1a1c1a]">
              <tr>
                <td className="p-4 pl-6 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-gray-50 overflow-hidden">
                    <img src="https://lh3.googleusercontent.com/aida-public/AB6AXuCWUO4Swk1nmsAWkYXbfRJPo-EKdu7z3ZmyC4FRbD2ywMahLWD-ys2Q0Vg7Anc8RbhgISppfjDZ9u4qZJey_aBioHFNe7S7Yd19c1S6mtzKgXDykICoybQrcAwctm9kTamhW6zaQu1VHMX_ipgxZZpssU4hjwQnPrpr0629NSFnfZcLCUlT-oCQcCmwxrK3aEwq9Y5hZrZyZdTJmSL0S8Y5WBT1WSP5quXmlFs1iyynWJmnoj_vX6fk" alt="Sony FX3" className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <strong className="font-bold">Sony FX3 Cinema</strong>
                    <span className="block text-[10px] text-gray-400">CAM-7829</span>
                  </div>
                </td>
                <td className="p-4 font-semibold">92.4%</td>
                <td className="p-4 text-green-700 font-semibold">Verified ($3,900)</td>
                <td className="p-4 pr-6 text-right font-bold text-[#735c00]">$8,450</td>
              </tr>
              <tr>
                <td className="p-4 pl-6 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-gray-50 overflow-hidden">
                    <img src="https://lh3.googleusercontent.com/aida-public/AB6AXuAUJwQcmAicavqzbHpj69C0Qxp5xi9iy7A-5TFCAmzGEeuRzsG81FqAxi043gH19qS9P9fjNeDgLCkZiyAglZrGX7TsPGsupfLjP3K3tUssBl3NJHwUArCvyFOn9ZWGs0QQ5GcVnS54zAzwD1JLz0diQaWZp3o9rfDIGO22oCjfZHx6nIHGJag3fcqBv0dFtjrKmXJVtoCnTZ1eSpgfVh4P4y2FlUlTe2MjEtoX5hM4un3slCs2I2qM" alt="Aputure Light" className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <strong className="font-bold">Aputure 300d Kit</strong>
                    <span className="block text-[10px] text-gray-400">CAM-7840</span>
                  </div>
                </td>
                <td className="p-4 font-semibold">88.1%</td>
                <td className="p-4 text-green-700 font-semibold">Verified ($1,800)</td>
                <td className="p-4 pr-6 text-right font-bold text-[#735c00]">$4,850</td>
              </tr>
              <tr>
                <td className="p-4 pl-6 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-gray-50 overflow-hidden">
                    <img src="https://lh3.googleusercontent.com/aida-public/AB6AXuC09OMt7Skb7OH-S2aAYY1M2Jd86L66mKzjohrbKxykohnviraR79b1sz0VEoQn9qftQmX-RSolOWQu6JBhwqFpBl9oUYwkNNDWLgQyo17QOOhjU6HrNcsB3vYdsWRVOnFhaTSlMM8UspNzo3dYdiIDi-1qBSKOPFTNxIhoEJuTZe9L5c38ewLR7xbccKAgQAdxSJrDS6feONoAsahQw-enI7tEYg4gLntr4VB4Cz5D5jom1oE39cEp" alt="Eames" className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <strong className="font-bold">Eames Lounge Chair</strong>
                    <span className="block text-[10px] text-gray-400">FUR-1044</span>
                  </div>
                </td>
                <td className="p-4 font-semibold">78.5%</td>
                <td className="p-4 text-green-700 font-semibold">Verified ($1,200)</td>
                <td className="p-4 pr-6 text-right font-bold text-[#735c00]">$2,900</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
