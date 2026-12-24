import type { AnalyticsTopAsset } from '@/types/api';

interface TopYieldLeaderboardProps {
  topYieldingAssetsData: AnalyticsTopAsset[];
  timeframe?: '7d' | '30d' | 'ytd';
}

export function TopYieldLeaderboard({
  topYieldingAssetsData,
  timeframe = 'ytd',
}: TopYieldLeaderboardProps) {
  const earningsColumnLabel =
    timeframe === '7d' ? 'Earnings (7d)' : timeframe === '30d' ? 'Earnings (30d)' : 'Earning YTD';
  return (
    <div className="bg-surface border-edge overflow-hidden rounded-2xl border shadow-sm">
      <div className="border-edge border-b p-6">
        <h3 className="text-ink text-lg font-bold">Top Yielding Asset Fleet</h3>
        <p className="text-ink-subtle mt-0.5 text-xs">Highest financial earning equipment</p>
      </div>

      <div className="divide-edge divide-y md:hidden">
        {topYieldingAssetsData.length === 0 ? (
          <p className="text-ink-muted p-6 text-center text-xs italic">
            No asset earnings recorded in this period yet.
          </p>
        ) : (
          topYieldingAssetsData.map((asset) => (
            <div key={asset.id} className="flex items-center gap-3.5 p-4">
              <div className="dark:bg-surface-muted border-edge h-12 w-12 shrink-0 overflow-hidden rounded-xl border bg-gray-50">
                <img src={asset.image} alt={asset.name} className="h-full w-full object-cover" />
              </div>
              <div className="min-w-0 flex-1">
                <strong className="text-ink block truncate text-sm font-bold">{asset.name}</strong>
                <span className="text-ink-muted block font-mono text-[11px]">{asset.id}</span>
                <span className="text-[11px] font-semibold text-green-700 dark:text-green-400">
                  {asset.insurance}
                </span>
              </div>
              <div className="shrink-0 text-right">
                <strong className="text-brand block text-sm font-bold tabular-nums">
                  {asset.earnings}
                </strong>
                <span className="text-ink-subtle text-[11px] font-semibold">
                  Util: {asset.utilization}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="hidden overflow-x-auto pb-2 md:block">
        {topYieldingAssetsData.length === 0 ? (
          <p className="text-ink-muted p-8 text-center text-xs italic">
            No asset earnings recorded in this period yet.
          </p>
        ) : (
          <table className="w-full min-w-150 border-collapse text-left text-xs whitespace-nowrap">
            <thead>
              <tr className="bg-surface-field text-ink-subtle border-edge border-b font-bold tracking-wider uppercase">
                <th className="p-4 pl-6">Equipment</th>
                <th className="p-4">Util. Rate</th>
                <th className="p-4">Repl. Insurance</th>
                <th className="p-4 pr-6 text-right">{earningsColumnLabel}</th>
              </tr>
            </thead>
            <tbody className="divide-edge text-ink divide-y">
              {topYieldingAssetsData.map((asset) => (
                <tr key={asset.id}>
                  <td className="p-4 pl-6">
                    <div className="flex items-center gap-3">
                      <div className="dark:bg-surface-muted h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-gray-50">
                        <img
                          src={asset.image}
                          alt={asset.name}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <strong className="block max-w-[260px] truncate font-bold">
                          {asset.name}
                        </strong>
                        <span className="dark:text-ink-muted block text-[10px] text-gray-400">
                          {asset.id}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 font-semibold">{asset.utilization}</td>
                  <td className="p-4 font-semibold text-green-700 dark:text-green-400">
                    {asset.insurance}
                  </td>
                  <td className="text-brand p-4 pr-6 text-right font-bold">{asset.earnings}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
