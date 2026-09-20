import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/store/useAppStore';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, ExternalLink } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';

export default function CalendarView() {
  const navigate = useNavigate();

  const queryClient = useQueryClient();
  const { data: bookings = [] } = useQuery<any[]>({
    queryKey: ['bookings'],
    queryFn: async () => {
      const { data } = await api.get('/bookings');
      return data || [];
    },
    select: (data) => data.map((b: any) => ({
      id: b.id,
      customerName: b.customers?.name || 'Unknown',
      assetName: b.booking_assets?.[0]?.assets?.name || 'Multiple Items',
      assetId: b.booking_assets?.[0]?.assets?.id || '',
      rawStartDate: b.start_date,
      rawEndDate: b.end_date,
      status: b.status,
      deliveryType: 'Pickup',
    }))
  });

  const updateBookingMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string, updates: any }) => {
      return api.put(`/bookings/${id}`, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });

  // Dynamically generate all agenda items
  const agendaItems = React.useMemo(() => {
    const items: any[] = [];
    bookings.forEach(b => {
      const startStr = b.rawStartDate ? new Date(b.rawStartDate).toISOString().split('T')[0] : '';
      const endStr = b.rawEndDate ? new Date(b.rawEndDate).toISOString().split('T')[0] : '';
      
      if (startStr) {
        items.push({
          id: `start-${b.id}`,
          bookingId: b.id,
          actionType: 'start',
          time: '10:00 AM',
          date: startStr,
          type: 'HANDOVER',
          assetId: b.assetId,
          assetName: b.assetName,
          renter: b.customerName,
          status: b.status,
          statusColor: 'bg-blue-100 text-blue-800',
          actionText: 'Complete Handover',
          actionCompletedText: 'Handover Completed',
          isCompleted: ['Active', 'Completed', 'Cancelled'].includes(b.status)
        });
      }
      
      if (endStr) {
        items.push({
          id: `end-${b.id}`,
          bookingId: b.id,
          actionType: 'end',
          time: '04:00 PM',
          date: endStr,
          type: 'RETURN',
          assetId: b.assetId,
          assetName: b.assetName,
          renter: b.customerName,
          status: b.status,
          statusColor: 'bg-purple-100 text-purple-800',
          actionText: 'Complete Return',
          actionCompletedText: 'Return Completed',
          isCompleted: ['Completed', 'Cancelled'].includes(b.status)
        });
      }
    });
    return items;
  }, [bookings]);

  const handleAgendaAction = (itemId: string, bookingId: string, actionType: string) => {
     if (actionType === 'start') {
        updateBookingMutation.mutate({ id: bookingId, updates: { status: 'Active' }});
     } else if (actionType === 'end') {
        updateBookingMutation.mutate({ id: bookingId, updates: { status: 'Completed' }});
     }
  };

  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();

  const prevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const days = [];
  for (let i = 0; i < firstDayOfMonth; i++) {
    days.push(null);
  }
  for (let i = 1; i <= daysInMonth; i++) {
    // Format YYYY-MM-DD
    const y = currentDate.getFullYear();
    const m = String(currentDate.getMonth() + 1).padStart(2, '0');
    const d = String(i).padStart(2, '0');
    days.push(`${y}-${m}-${d}`);
  }

  const selectedItems = agendaItems.filter(item => item.date === selectedDate);

  return (
    <div className="space-y-6 animate-fadeIn pb-24 md:pb-6">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/dashboard')} className="p-2 bg-white rounded-full border border-[#efeeeb] hover:bg-gray-50 transition-colors cursor-pointer">
          <ChevronLeft className="w-5 h-5 text-[#4d4635]" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-[#1a1c1a] tracking-tight">Calendar</h1>
          <p className="text-sm text-[#4d4635]">Manage your daily agenda and schedules.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 bg-white rounded-2xl p-6 shadow-sm border border-[#efeeeb]">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-lg font-bold text-[#1a1c1a]">
              {currentDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
            </h2>
            <div className="flex gap-2">
              <button onClick={prevMonth} className="p-1.5 rounded-lg border border-[#efeeeb] hover:bg-gray-50 transition-colors cursor-pointer">
                <ChevronLeft className="w-5 h-5 text-[#4d4635]" />
              </button>
              <button onClick={nextMonth} className="p-1.5 rounded-lg border border-[#efeeeb] hover:bg-gray-50 transition-colors cursor-pointer">
                <ChevronRight className="w-5 h-5 text-[#4d4635]" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-[#7f7663] mb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
              <div key={day} className="py-2">{day}</div>
            ))}
          </div>
          
          <div className="grid grid-cols-7 gap-2">
            {days.map((date, index) => {
              if (!date) return <div key={index} className="aspect-square"></div>;
              
              const dayItems = agendaItems.filter(item => item.date === date);
              const isSelected = selectedDate === date;
              // Format today correctly
              const todayObj = new Date();
              const todayY = todayObj.getFullYear();
              const todayM = String(todayObj.getMonth() + 1).padStart(2, '0');
              const todayD = String(todayObj.getDate()).padStart(2, '0');
              const isToday = date === `${todayY}-${todayM}-${todayD}`;

              return (
                <button
                  key={date}
                  onClick={() => setSelectedDate(date)}
                  className={`relative aspect-square flex flex-col items-center justify-center rounded-xl text-sm font-bold transition-all border cursor-pointer ${
                    isSelected 
                      ? 'bg-[#735c00] text-white border-[#735c00] shadow-md' 
                      : isToday
                        ? 'bg-[#fff8e7] text-[#735c00] border-[#d0c5af]'
                        : 'bg-white text-[#1a1c1a] border-[#efeeeb] hover:border-[#d0c5af]'
                  }`}
                >
                  <span>{parseInt(date.split('-')[2], 10)}</span>
                  {dayItems.length > 0 && (
                    <div className="absolute bottom-1.5 flex gap-0.5">
                      {dayItems.slice(0, 3).map((_, i) => (
                        <div key={i} className={`w-1 h-1 rounded-full ${isSelected ? 'bg-white' : 'bg-[#d4af37]'}`} />
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#efeeeb] h-fit">
          <h3 className="text-sm font-bold text-[#1a1c1a] mb-4 flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-[#735c00]" />
            Agenda for {new Date(selectedDate).toLocaleDateString('default', { month: 'short', day: 'numeric', year: 'numeric' })}
          </h3>

          <div className="space-y-3 max-h-150 overflow-y-auto pr-1">
            {selectedItems.length === 0 ? (
              <p className="text-sm text-gray-500 italic p-4 text-center bg-gray-50 rounded-xl border border-dashed border-[#efeeeb]">No agenda items for this day.</p>
            ) : (
              selectedItems.map(item => (
                <div key={item.id} className={`p-4 rounded-xl border ${item.isCompleted ? 'bg-gray-50 border-transparent opacity-70' : 'bg-white border-[#efeeeb] hover:border-[#d0c5af]'} transition-all`}>
                  <div className="flex justify-between items-start mb-2">
                    <span className="text-[10px] text-[#735c00] font-bold tracking-wide uppercase">
                      {item.time} • {item.type}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${item.isCompleted ? 'bg-gray-100 text-gray-500' : item.statusColor}`}>
                      {item.isCompleted ? 'Completed' : item.status}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-[#1a1c1a] mb-1">{item.assetName}</h4>
                  <p className="text-xs text-[#4d4635] mb-3">Renter: {item.renter}</p>
                  
                  <div className="flex gap-2">
                    <button 
                      onClick={() => handleAgendaAction(item.id, item.bookingId, item.actionType)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        item.isCompleted 
                          ? 'bg-[#efeeeb] text-[#5f5e5e]'
                          : 'bg-[#111111] hover:bg-[#222222] text-white'
                      }`}
                    >
                      {item.isCompleted ? item.actionCompletedText : item.actionText}
                    </button>
                    <button 
                      onClick={() => navigate(`/inventory/asset/${item.assetId}`)}
                      className="px-2 border border-[#efeeeb] hover:bg-[#f4f3f1] text-[#1a1c1a] rounded-lg transition-colors flex items-center justify-center cursor-pointer"
                      title="View Asset"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
