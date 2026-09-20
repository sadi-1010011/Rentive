import React, { useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Camera, ArrowRight, CheckCircle2, Rocket, Briefcase, Plus, ImageIcon } from 'lucide-react';
import api from '@/lib/api';
import { supabase } from '@/lib/supabase';

export default function Onboarding() {
  const { user, updateUser } = useAppStore();
  const [step, setStep] = useState(1);
  
  // Step 1 State
  const [businessName, setBusinessName] = useState('');
  const [businessType, setBusinessType] = useState('Gaming & Tech');
  
  // Step 2 State
  const [assetName, setAssetName] = useState('');
  const [assetRate, setAssetRate] = useState('');
  const [assetCategory, setAssetCategory] = useState('');

  const [isSaving, setIsSaving] = useState(false);

  const handleNext = async () => {
    if (!user?.id) return;
    setIsSaving(true);
    
    try {
      if (step === 1) {
        const finalBusinessName = businessName || `${user.name?.split(' ')[0]}'s Rentals`;
        await supabase.from('profiles').upsert({
          id: user.id,
          business_name: finalBusinessName,
          industry: businessType
        });
        
        updateUser({
          businessName: finalBusinessName,
          businessType,
          avatar: '', // default for demo
        });
        setStep(2);
      } else if (step === 2) {
        if (assetName && assetRate && assetCategory) {
          api.post('/assets', {
            name: assetName,
            category: assetCategory,
            rate: parseFloat(assetRate),
            image: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=2940&auto=format&fit=crop',
            sku: `NEW-${Math.floor(Math.random() * 9000) + 1000}`,
            replacementValue: parseFloat(assetRate) * 100,
            healthScore: 100,
            status: 'Available',
            utilization: 0,
          }).catch(err => console.error(err));
        }
        setStep(3);
      } else if (step === 3) {
        await supabase.from('profiles').update({
          onboarding_completed: true
        }).eq('id', user.id);
        
        updateUser({ hasCompletedOnboarding: true });
      }
    } catch (err) {
      console.error('Error saving onboarding state:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const skipAsset = () => {
    setStep(3);
  };

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#1a1c1a] font-sans flex items-center justify-center p-4 relative overflow-hidden">
      {/* Decorative Background Elements */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-[#d4af37]/10 blur-3xl opacity-50 pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-[#735c00]/5 blur-3xl opacity-50 pointer-events-none" />

      <div className="w-full max-w-2xl bg-white rounded-3xl shadow-xl shadow-[#1a1c1a]/5 border border-[#efeeeb] p-8 md:p-12 z-10 animate-slideUp">
        
        {/* Progress indicator */}
        <div className="flex items-center justify-center gap-2 mb-10">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-2">
              <div className={`w-8 h-1 rounded-full transition-colors ${step >= i ? 'bg-[#d4af37]' : 'bg-[#efeeeb]'}`} />
            </div>
          ))}
        </div>

        {step === 1 && (
          <div className="animate-fadeIn">
            <div className="flex flex-col items-center mb-10">
              <div className="w-16 h-16 rounded-full bg-[#faf9f6] flex items-center justify-center shadow-sm border border-[#e3e2e0] mb-4">
                <Rocket className="text-[#d4af37] w-8 h-8 stroke-[1.5]" />
              </div>
              <h1 className="font-display text-3xl font-bold text-[#1a1c1a] tracking-tight text-center">
                Welcome to Rentive
              </h1>
              <p className="text-sm text-[#7f7663] mt-3 text-center max-w-sm mx-auto leading-relaxed">
                Let's set up your workspace. What's the name of your rental business?
              </p>
            </div>

            <div className="space-y-6 max-w-sm mx-auto">
              <div className="flex flex-col items-center justify-center space-y-3 mb-4">
                <div className="w-20 h-20 rounded-full bg-[#faf9f6] border border-dashed border-[#d0c5af] flex items-center justify-center hover:bg-gray-50 transition-colors cursor-pointer group">
                  <Camera className="w-6 h-6 text-[#a39d91] group-hover:text-[#735c00]" />
                </div>
                <span className="text-[10px] uppercase font-bold text-[#a39d91] tracking-widest">Upload Logo</span>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#7f7663] ml-1">
                  Business Name
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <Briefcase className="h-5 w-5 text-[#a39d91]" />
                  </div>
                  <input
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="w-full pl-11 pr-4 py-3 bg-[#faf9f6] border border-[#efeeeb] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[#d4af37]/30 focus:border-[#d4af37] transition-all outline-none"
                    placeholder="e.g. Pixel Perfect Rentals"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#7f7663] ml-1">
                  Primary Industry
                </label>
                <select 
                  value={businessType}
                  onChange={(e) => setBusinessType(e.target.value)}
                  className="w-full px-4 py-3 bg-[#faf9f6] border border-[#efeeeb] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[#d4af37]/30 focus:border-[#d4af37] transition-all outline-none text-[#1a1c1a]"
                >
                  <option>Gaming & Tech</option>
                  <option>Audio & Visual</option>
                  <option>Properties & Real Estate</option>
                  <option>Vehicles</option>
                  <option>Other</option>
                </select>
              </div>

              <button
                onClick={handleNext}
                className="w-full flex items-center justify-center gap-2 py-3.5 bg-[#1a1c1a] text-white rounded-xl text-sm font-semibold hover:bg-[#2a2d2a] active:scale-[0.98] transition-all shadow-md shadow-[#1a1c1a]/10 mt-6 cursor-pointer"
              >
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="animate-fadeIn">
            <div className="flex flex-col items-center mb-8">
              <div className="w-16 h-16 rounded-full bg-[#fff8e7] flex items-center justify-center shadow-sm border border-[#f3ead3] mb-4">
                <Plus className="text-[#735c00] w-8 h-8 stroke-[1.5]" />
              </div>
              <h1 className="font-display text-3xl font-bold text-[#1a1c1a] tracking-tight text-center">
                Add your first asset
              </h1>
              <p className="text-sm text-[#7f7663] mt-3 text-center max-w-sm mx-auto leading-relaxed">
                Start building your inventory right away. What's the first thing you want to rent out?
              </p>
            </div>

            <div className="space-y-4 max-w-sm mx-auto">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#7f7663] ml-1">
                  Asset Name
                </label>
                <input
                  type="text"
                  value={assetName}
                  onChange={(e) => setAssetName(e.target.value)}
                  className="w-full px-4 py-3 bg-[#faf9f6] border border-[#efeeeb] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[#d4af37]/30 focus:border-[#d4af37] transition-all outline-none"
                  placeholder="e.g. Sony A7 III Camera"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#7f7663] ml-1">
                    Daily Rate (₹)
                  </label>
                  <input
                    type="number"
                    value={assetRate}
                    onChange={(e) => setAssetRate(e.target.value)}
                    className="w-full px-4 py-3 bg-[#faf9f6] border border-[#efeeeb] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[#d4af37]/30 focus:border-[#d4af37] transition-all outline-none"
                    placeholder="e.g. 1500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#7f7663] ml-1">
                    Category
                  </label>
                  <input
                    type="text"
                    value={assetCategory}
                    onChange={(e) => setAssetCategory(e.target.value)}
                    className="w-full px-4 py-3 bg-[#faf9f6] border border-[#efeeeb] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[#d4af37]/30 focus:border-[#d4af37] transition-all outline-none"
                    placeholder="e.g. Cameras"
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-8">
                <button
                  onClick={skipAsset}
                  className="flex-1 flex items-center justify-center py-3.5 bg-white border border-[#efeeeb] text-[#4d4635] rounded-xl text-sm font-semibold hover:bg-[#faf9f6] active:scale-[0.98] transition-all cursor-pointer"
                >
                  Skip for now
                </button>
                <button
                  onClick={handleNext}
                  disabled={!assetName || !assetRate || !assetCategory}
                  className="flex-1 flex items-center justify-center gap-2 py-3.5 bg-[#1a1c1a] text-white rounded-xl text-sm font-semibold hover:bg-[#2a2d2a] active:scale-[0.98] transition-all shadow-md shadow-[#1a1c1a]/10 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  Add Asset
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="animate-fadeIn text-center space-y-6 py-6">
            <div className="w-24 h-24 rounded-full bg-[#f8fdf8] flex items-center justify-center mx-auto shadow-sm border border-[#e2f0e3]">
              <CheckCircle2 className="w-12 h-12 text-[#2e6b34] stroke-[1.5]" />
            </div>
            
            <div>
              <h1 className="font-display text-3xl font-bold text-[#1a1c1a] tracking-tight">
                You're all set!
              </h1>
              <p className="text-sm text-[#7f7663] mt-3 max-w-sm mx-auto leading-relaxed">
                Your workspace is ready. Let's head over to your dashboard and start managing your rentals.
              </p>
            </div>

            <button
              onClick={handleNext}
              className="flex items-center justify-center mx-auto gap-2 px-10 py-3.5 bg-[#735c00] text-white rounded-xl text-sm font-semibold hover:bg-[#5a4500] active:scale-[0.98] transition-all shadow-md shadow-[#735c00]/20 cursor-pointer"
            >
              Go to Dashboard <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
