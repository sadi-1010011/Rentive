import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, ExternalLink } from 'lucide-react';

interface CalendarViewProps {
  agendaItems: any[];
  handleAgendaAction: (id: string) => void;
  onNavigate: (tab: string, params?: any) => void;
}

export default function CalendarView({ agendaItems, handleAgendaAction, onNavigate }: CalendarViewProps) {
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
        <button onClick={() => onNavigate('dashboard')} className="p-2 bg-white rounded-full border border-[#efeeeb] hover:bg-gray-50 transition-colors">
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
              <button onClick={prevMonth} className="p-1.5 rounded-lg border border-[#efeeeb] hover:bg-gray-50 transition-colors">
                <ChevronLeft className="w-5 h-5 text-[#4d4635]" />
              </button>
              <button onClick={nextMonth} className="p-1.5 rounded-lg border border-[#efeeeb] hover:bg-gray-50 transition-colors">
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
                  className={`relative aspect-square flex flex-col items-center justify-center rounded-xl text-sm font-bold transition-all border ${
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
                      onClick={() => handleAgendaAction(item.id)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        item.isCompleted 
                          ? 'bg-[#efeeeb] text-[#5f5e5e]'
                          : 'bg-[#111111] hover:bg-[#222222] text-white'
                      }`}
                    >
                      {item.isCompleted ? item.actionCompletedText : item.actionText}
                    </button>
                    <button 
                      onClick={() => onNavigate('inventory', { viewAssetId: item.assetId })}
                      className="px-2 border border-[#efeeeb] hover:bg-[#f4f3f1] text-[#1a1c1a] rounded-lg transition-colors flex items-center justify-center"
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
