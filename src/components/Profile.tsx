/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  User, 
  Settings, 
  BellRing, 
  Lock, 
  ShieldCheck, 
  KeyRound, 
  CheckCircle2, 
  Info,
  Globe,
  Coins,
  LogOut
} from 'lucide-react';
import aigamingLogo from '../images/aigaming.png';

interface ProfileProps {
  onLogout?: () => void;
}

export default function Profile({ onLogout }: ProfileProps) {
  const [name, setName] = useState('AI Gaming');
  const [email, setEmail] = useState('info@aiminfinitegaming.com');
  const [phone, setPhone] = useState('+91 623 899 8062');
  const [company, setCompany] = useState('AIM Infinite Gaming');
  const [notifications, setNotifications] = useState({
    smsAlerts: true,
    emailAlerts: true,
    lowInventory: true,
    weeklyReports: false
  });
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8 pb-24 md:pb-6 animate-fadeIn">
      {/* Header */}
      <div className='hidden md:block'>
        <h1 className="text-3xl font-semibold text-[#1a1c1a] tracking-tight">Settings & Profile</h1>
        <p className="text-sm text-[#5f5e5e] mt-1">Configure your personal operator profile and store defaults.</p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Profile Card Summary */}
        <section className="bg-white p-6 rounded-2xl border border-[#efeeeb] shadow-sm flex flex-col md:flex-row items-center gap-6">
          <div className="w-20 h-20 rounded-full  text-white flex items-center justify-center font-bold text-2xl border-4 border-[#fff8e7] shadow-sm">
            <img
                src={aigamingLogo}
                alt="Profile"
                className="w-18 h-18 rounded-full object-cover shadow-sm border border-[#efeeeb] p-1"
              />
          </div>
          <div className="text-center md:text-left space-y-1">
            <h2 className="text-xl font-bold text-[#1a1c1a]">{name}</h2>
            <p className="text-sm text-[#735c00] font-semibold flex items-center justify-center md:justify-start gap-1">
              <ShieldCheck className="w-4 h-4" /> Operations Director (Saahil)
            </p>
            <p className="text-xs text-gray-400">Merchant Account ID: RNT-902-11A</p>
          </div>
        </section>

        {/* Basic Details Form */}
        <section className="bg-white p-6 rounded-2xl border border-[#efeeeb] shadow-sm space-y-4">
          <h3 className="text-xs uppercase tracking-widest text-[#5f5e5e] font-bold border-b border-[#f4f3f1] pb-2">
            Store Operator Information
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#4d4635]">Full Name</label>
              <input 
                type="text" 
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-[#d0c5af] focus:ring-1 focus:ring-[#735c00] outline-none text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#4d4635]">Email Address</label>
              <input 
                type="email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-[#d0c5af] focus:ring-1 focus:ring-[#735c00] outline-none text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#4d4635]">Phone Number</label>
              <input 
                type="tel" 
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-[#d0c5af] focus:ring-1 focus:ring-[#735c00] outline-none text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#4d4635]">Company Name</label>
              <input 
                type="text" 
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-[#d0c5af] focus:ring-1 focus:ring-[#735c00] outline-none text-sm"
              />
            </div>
          </div>
        </section>

        {/* Global Hub Preferences */}
        <section className="bg-white p-6 rounded-2xl border border-[#efeeeb] shadow-sm space-y-4">
          <h3 className="text-xs uppercase tracking-widest text-[#5f5e5e] font-bold border-b border-[#f4f3f1] pb-2">
            Rental Preferences
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-wider text-[#4d4635] flex items-center gap-1">
                <Coins className="w-4 h-4 text-[#735c00]" /> Currency Module
              </label>
              <select className="w-full px-4 py-3 rounded-xl border border-[#d0c5af] text-sm bg-white">
                <option value="INR">INR (₹) - Indian Rupee</option>
                <option value="EUR">EUR (€) - Euro</option>
                <option value="GBP">GBP (£) - British Pound</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className=" text-xs font-bold uppercase tracking-wider text-[#4d4635] flex items-center gap-1">
                <Globe className="w-4 h-4 text-[#735c00]" /> Timezone Location
              </label>
              <select className="w-full px-4 py-3 rounded-xl border border-[#d0c5af] text-sm bg-white">
                <option value="PST">PST - Los Angeles (UTC -8)</option>
                <option value="EST">EST - New York (UTC -5)</option>
                <option value="GMT">GMT - London (UTC +0)</option>
              </select>
            </div>
          </div>
        </section>

        {/* Notification Defaults toggles */}
        <section className="bg-white p-6 rounded-2xl border border-[#efeeeb] shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-[#f4f3f1] pb-2">
            <BellRing className="text-[#735c00] w-5 h-5" />
            <h3 className="text-xs uppercase tracking-widest text-[#5f5e5e] font-bold">
              Dispatch Notification Alerts
            </h3>
          </div>
          <div className="space-y-3">
            <label className="flex items-center justify-between p-2 rounded-lg hover:bg-gray-50 cursor-pointer">
              <div>
                <span className="font-semibold text-sm text-[#1a1c1a] block">SMS Handover Reminders</span>
                <span className="text-xs text-gray-400">Notify renters automatically 2 hours prior to checkout</span>
              </div>
              <input 
                type="checkbox" 
                checked={notifications.smsAlerts}
                onChange={(e) => setNotifications(prev => ({ ...prev, smsAlerts: e.target.checked }))}
                className="w-5 h-5 accent-[#735c00] rounded focus:ring-[#735c00]"
              />
            </label>

            <label className="flex items-center justify-between p-2 rounded-lg hover:bg-gray-50 cursor-pointer">
              <div>
                <span className="font-semibold text-sm text-[#1a1c1a] block">Daily Activity digest</span>
                <span className="text-xs text-gray-400">Receive comprehensive morning agendas via email</span>
              </div>
              <input 
                type="checkbox" 
                checked={notifications.emailAlerts}
                onChange={(e) => setNotifications(prev => ({ ...prev, emailAlerts: e.target.checked }))}
                className="w-5 h-5 accent-[#735c00] rounded focus:ring-[#735c00]"
              />
            </label>

            <label className="flex items-center justify-between p-2 rounded-lg hover:bg-gray-50 cursor-pointer">
              <div>
                <span className="font-semibold text-sm text-[#1a1c1a] block">Low Inventory / Overdue Warnings</span>
                <span className="text-xs text-gray-400">Warning alerts when stock utilization rises past 90%</span>
              </div>
              <input 
                type="checkbox" 
                checked={notifications.lowInventory}
                onChange={(e) => setNotifications(prev => ({ ...prev, lowInventory: e.target.checked }))}
                className="w-5 h-5 accent-[#735c00] rounded focus:ring-[#735c00]"
              />
            </label>
          </div>
        </section>

        {/* Actions bar */}
        <div className="flex flex-col gap-3">
          <button 
            type="submit"
            className="w-full bg-[#735c00] hover:bg-[#5a4500] text-white h-14 rounded-full font-bold flex items-center justify-center gap-2 shadow-lg transition-all active:scale-[0.98] cursor-pointer"
          >
            <KeyRound className="w-5 h-5" /> Save Profile Settings
          </button>
          
          <button 
            type="button"
            onClick={onLogout}
            className="w-full bg-white border-2 border-red-100 text-red-600 hover:bg-red-50 hover:border-red-200 h-14 rounded-full font-bold flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.98] cursor-pointer mt-1"
          >
            <LogOut className="w-5 h-5" /> Logout of Workspace
          </button>
          
          {saved && (
            <div className="p-3 bg-green-50 text-green-700 rounded-xl text-center text-sm font-bold flex items-center justify-center gap-2 border border-green-100 animate-pulse">
              <CheckCircle2 className="w-5 h-5" /> All preferences saved successfully!
            </div>
          )}
        </div>
      </form>
    </div>
  );
}
