import React, { useRef, useState } from 'react';
import { AppSettings, AppState, Currency, Language } from '../types';
import { useTranslation } from '../i18n';
import { GoogleGenAI } from "@google/genai";
import { 
  Trash2, 
  Download, 
  Upload, 
  User, 
  Settings2, 
  Database, 
  Globe, 
  Target, 
  EyeOff, 
  TrendingUp,
  Palette,
  Hash,
  Lock,
  Unlock,
  Type,
  FileText,
  Zap,
  CheckCircle2,
  LayoutDashboard,
  Sprout,
  CheckSquare,
  Beaker,
  Info,
  Mail,
  Cloud,
  Share2,
  Loader2,
  Bell,
  BellRing,
  BellOff,
  FileSearch,
  PieChart,
  Landmark
} from 'lucide-react';

interface Props {
  settings: AppSettings;
  onUpdate: (settings: Partial<AppSettings>) => void;
  onImport: (data: AppState) => void;
  onClear: () => void;
  state: AppState;
}

const THEME_PRESETS = [
  { name: 'Emerald', color: '#3d8e65' },
  { name: 'Ocean', color: '#0ea5e9' },
  { name: 'Berry', color: '#8b5cf6' },
  { name: 'Sunset', color: '#f59e0b' },
  { name: 'Rose', color: '#e11d48' },
  { name: 'Classic', color: '#1f2937' },
];

const DEFAULT_LOGO = "https://i.ibb.co/Cp6HkGJq/logo.png";

const Settings: React.FC<Props> = ({ settings, onUpdate, onImport, onClear, state }) => {
  const { t } = useTranslation(settings.language);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [exportTarget, setExportTarget] = useState<'all' | string>('all');
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const isUrdu = ['ur', 'ar'].includes(settings.language);

  const [hexInput, setHexInput] = useState(settings.themeColor || '#3d8e65');

  const navOptions = [
    { id: '/', label: t('nav_dashboard'), icon: LayoutDashboard },
    { id: '/crops', label: t('nav_add_crop'), icon: Sprout },
    { id: '/tasks', label: t('nav_tasks'), icon: CheckSquare },
    { id: '/advisor', label: isUrdu ? 'زرعی مشیر' : 'AI Advisor', icon: Beaker },
    { id: '/expenses', label: t('nav_add_expense'), icon: FileSearch },
    { id: '/sales', label: t('nav_crop_sales'), icon: TrendingUp },
    { id: '/reports', label: t('nav_reports'), icon: FileText },
    { id: '/analytics', label: t('nav_analytics'), icon: PieChart },
    { id: '/settings', label: t('settings_title'), icon: Settings2 },
    { id: '/about', label: t('nav_about'), icon: Info },
  ];

  const handleToggleNotifications = async () => {
    if (!settings.notificationsEnabled) {
      if ('Notification' in window) {
        const permission = await Notification.requestPermission();
        if (permission === 'granted') {
          onUpdate({ notificationsEnabled: true });
          const registration = await navigator.serviceWorker.ready;
          // Fix: Cast options to any to allow 'vibrate' property which is missing in standard NotificationOptions TS definition
          registration.showNotification(isUrdu ? "اطلاعات فعال ہو گئی ہیں" : "Notifications Enabled", {
            body: isUrdu ? "اب آپ کو کاموں کی مستقل یاد دہانی ملے گی۔" : "You will now receive persistent task reminders.",
            icon: settings.appLogo,
            vibrate: [200, 100, 200],
            requireInteraction: true
          } as any);
        } else {
          alert(isUrdu ? "اطلاعات کے لیے براؤزر کی اجازت درکار ہے۔" : "Notification permission is required to enable this feature.");
        }
      } else {
        alert(isUrdu ? "آپ کا براؤزر اطلاعات کو سپورٹ نہیں کرتا۔" : "Your browser does not support web notifications.");
      }
    } else {
      onUpdate({ notificationsEnabled: false });
    }
  };

  const handleTestNotification = async () => {
    if (Notification.permission === 'granted') {
      const registration = await navigator.serviceWorker.ready;
      // Fix: Cast options to any to allow 'vibrate' property
      registration.showNotification(settings.appName, {
        body: isUrdu ? "یہ ایک مستقل اطلاع ہے۔ جب تک آپ اسے ہٹا نہ دیں، یہ یہیں رہے گی۔" : "This is a persistent notification. It stays until you dismiss it.",
        icon: settings.appLogo,
        vibrate: [500, 100, 500],
        requireInteraction: true,
        data: { url: '/tasks' }
      } as any);
    }
  };

  const handleExport = () => {
    const fullDataStr = localStorage.getItem('farm_manager_state');
    if (!fullDataStr) return;
    let dataToExport = JSON.parse(fullDataStr);
    if (exportTarget !== 'all') {
      dataToExport = {
        ...dataToExport,
        crops: dataToExport.crops.filter((c: any) => c.id === exportTarget),
        expenses: dataToExport.expenses.filter((e: any) => e.cropId === exportTarget),
        sales: dataToExport.sales.filter((s: any) => s.cropId === exportTarget)
      };
    }
    const blob = new Blob([JSON.stringify(dataToExport, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `farm_data_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
  };

  const handleEmailBackup = async () => {
    if (!settings.backupEmail) {
      alert(isUrdu ? "براہ کرم پہلے اپنا ای میل درج کریں۔" : "Please enter your email first.");
      return;
    }
    setIsSendingEmail(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const summaryPrompt = `Generate a detailed financial and activity summary for an email backup of a farm named "${settings.farmName}". 
      Farmer Name: ${settings.userName}. 
      Stats: ${state.crops.length} crops, Total Sales: ${state.settings.currency} ${state.sales.reduce((a, b) => a + b.totalAmount, 0)}, Total Expenses: ${state.settings.currency} ${state.expenses.reduce((a, b) => a + b.amount, 0)}.
      Current Active Crops: ${state.crops.map(c => c.name).join(', ')}.
      Language: ${isUrdu ? 'Urdu' : 'English'}.
      Keep it professional and concise.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: summaryPrompt
      });

      const body = encodeURIComponent(`${response.text}\n\n--- DATA BACKUP ---\n${JSON.stringify(state, null, 2)}`);
      const subject = encodeURIComponent(`Farm Backup: ${settings.farmName} - ${new Date().toLocaleDateString()}`);
      window.location.href = `mailto:${settings.backupEmail}?subject=${subject}&body=${body}`;
    } catch (e) {
      alert("Failed to generate backup summary.");
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleReadableExport = () => {
    let doc = `FARM SUMMARY: ${settings.farmName}\nOwner: ${settings.userName}\nDate: ${new Date().toLocaleDateString()}\n==========================================\n\n`;
    const totalExp = state.expenses.reduce((a, b) => a + b.amount, 0);
    const totalSale = state.sales.reduce((a, b) => a + b.totalAmount, 0);
    doc += `FINANCIAL OVERVIEW\nTotal Expenses: ${settings.currency} ${totalExp.toLocaleString()}\nTotal Sales: ${settings.currency} ${totalSale.toLocaleString()}\nNet Position: ${settings.currency} ${(totalSale - totalExp).toLocaleString()}\n\n`;
    doc += `ACTIVE CROPS (${state.crops.length})\n`;
    state.crops.forEach(c => { doc += `- ${c.name}: ${c.area} ${c.areaUnit} (Start: ${c.startDate})\n`; });
    const blob = new Blob([doc], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `farm_summary_${settings.farmName}.txt`;
    link.click();
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
        try {
            const json = JSON.parse(event.target?.result as string);
            onImport(json);
            alert(t('import_success'));
        } catch (err) {
            alert(t('import_error'));
        }
    };
    reader.readAsText(file);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => onUpdate({ appLogo: reader.result as string });
      reader.readAsDataURL(file);
    }
  };

  const handleHexChange = (val: string) => {
    setHexInput(val);
    if (/^#[0-9A-F]{6}$/i.test(val)) onUpdate({ themeColor: val });
  };

  const toggleQuickAccessItem = (id: string) => {
    let current = [...(settings.quickAccessItems || [])];
    if (current.includes(id)) {
      current = current.filter(x => x !== id);
    } else {
      if (current.length >= 4) {
        alert(isUrdu ? "زیادہ سے زیادہ 4 آئٹمز منتخب کیے جا سکتے ہیں۔" : "Maximum 4 items can be selected.");
        return;
      }
      current.push(id);
    }
    onUpdate({ quickAccessItems: current });
  };

  const labelStyle = `block text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1.5 ${isUrdu ? 'urdu-font text-xs' : ''}`;
  const inputStyle = "w-full px-4 py-3.5 rounded-2xl border dark:bg-zinc-800 dark:border-zinc-700 outline-none transition-all font-bold focus:ring-2 focus:ring-brand-500 shadow-inner bg-white dark:bg-zinc-900";

  return (
    <div className="max-w-4xl mx-auto space-y-6 sm:space-y-8 animate-reveal">
      <div className="flex items-center justify-between">
        <h1 className={`text-3xl font-black tracking-tight ${isUrdu ? 'urdu-font text-4xl pt-2' : ''}`}>{t('settings_title')}</h1>
        <p className="hidden sm:block text-[10px] font-black text-gray-400 uppercase tracking-widest bg-black/5 dark:bg-white/5 px-4 py-2 rounded-full border dark:border-white/5">{settings.appName} v3.1 PRO</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="card-premium p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3 border-b dark:border-zinc-800 pb-4">
            <div className="size-10 bg-brand-50 dark:bg-brand-900/20 text-brand-600 rounded-xl flex items-center justify-center shadow-inner"><User size={20} /></div>
            <h2 className={`text-xl font-black ${isUrdu ? 'urdu-font pt-1' : ''}`}>{t('user_profile')}</h2>
          </div>
          <div className="space-y-4">
            <div>
              <label className={labelStyle}>{t('user_name')}</label>
              <input type="text" value={settings.userName} onChange={e => onUpdate({ userName: e.target.value })} className={inputStyle} />
            </div>
            <div>
              <label className={labelStyle}>{t('farm_name')}</label>
              <input type="text" value={settings.farmName} onChange={e => onUpdate({ farmName: e.target.value })} className={inputStyle} />
            </div>
          </div>
        </section>

        {/* App Branding Section */}
        <section className="card-premium p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3 border-b dark:border-zinc-800 pb-4">
            <div className="size-10 bg-purple-500 text-white rounded-xl flex items-center justify-center shadow-lg"><Palette size={20} /></div>
            <h2 className={`text-xl font-black ${isUrdu ? 'urdu-font pt-1' : ''}`}>{t('app_branding')}</h2>
          </div>
          <div className="space-y-5">
             <div className="flex items-center gap-4">
                <div className="relative group shrink-0">
                   <div className="size-20 rounded-2xl border-2 border-dashed border-gray-300 dark:border-zinc-700 flex items-center justify-center overflow-hidden bg-gray-50 dark:bg-zinc-800">
                      <img src={settings.appLogo} alt="App Logo" className="w-full h-full object-contain p-1" />
                   </div>
                   <button onClick={() => logoInputRef.current?.click()} className="absolute -bottom-2 -right-2 p-2 bg-brand-500 text-white rounded-full shadow-lg hover:scale-110 transition-transform">
                     <Upload size={14} />
                   </button>
                   <input type="file" ref={logoInputRef} onChange={handleLogoUpload} accept="image/*" className="hidden" />
                </div>
                <div className="flex-1 space-y-2">
                   <label className={labelStyle}>{t('app_name')}</label>
                   <input type="text" value={settings.appName} onChange={e => onUpdate({ appName: e.target.value })} className={inputStyle} placeholder="AgriCommand" />
                </div>
             </div>
             <p className="text-[10px] text-gray-400 font-bold uppercase">
               {isUrdu ? 'بہترین نتائج کے لیے شفاف پس منظر والی تصویر استعمال کریں۔' : 'Use a transparent PNG for best results.'}
             </p>
          </div>
        </section>

        {/* Real-time Notifications Configuration */}
        <section className="card-premium p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3 border-b dark:border-zinc-800 pb-4">
            <div className="size-10 bg-rose-500 text-white rounded-xl flex items-center justify-center shadow-lg"><BellRing size={20} /></div>
            <h2 className={`text-xl font-black ${isUrdu ? 'urdu-font pt-1' : ''}`}>{isUrdu ? 'اطلاعات' : 'Notifications'}</h2>
          </div>
          <div className="space-y-5">
            <div className="flex items-center justify-between p-4 bg-rose-50 dark:bg-rose-950/20 rounded-2xl border border-rose-100 dark:border-rose-900/30">
               <div className="flex items-center gap-3">
                 {settings.notificationsEnabled ? <Bell className="text-rose-500" size={20}/> : <BellOff className="text-gray-400" size={20}/>}
                 <div>
                    <p className="text-xs font-black uppercase tracking-tight dark:text-white">{isUrdu ? 'سمارٹ الرٹس' : 'Smart Alerts'}</p>
                    <p className="text-[9px] text-gray-500 font-bold uppercase">{isUrdu ? 'ٹاسک ریمائنڈرز' : 'Task Reminders'}</p>
                 </div>
               </div>
               <button 
                onClick={handleToggleNotifications}
                className={`relative w-12 h-7 rounded-full transition-colors duration-300 ${settings.notificationsEnabled ? 'bg-rose-500' : 'bg-gray-300 dark:bg-zinc-700'}`}
               >
                 <div className={`absolute top-1 size-5 bg-white rounded-full transition-transform duration-300 shadow-sm ${settings.notificationsEnabled ? (isUrdu ? 'left-1' : 'left-6') : (isUrdu ? 'left-6' : 'left-1')}`} />
               </button>
            </div>
            {settings.notificationsEnabled && (
              <button 
                onClick={handleTestNotification}
                className="w-full py-3 bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-gray-300 rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-gray-200 transition-all active:scale-95 shadow-sm"
              >
                {isUrdu ? 'ٹیسٹ اطلاع بھیجیں' : 'Send Test Notification'}
              </button>
            )}
            <div className="p-3 bg-amber-50 dark:bg-amber-900/10 rounded-xl border border-amber-100 dark:border-amber-900/20">
              <p className="text-[9px] text-amber-700 dark:text-amber-400 font-black uppercase leading-relaxed">
                {isUrdu 
                  ? "اہم: پس منظر میں اطلاعات کے لیے ایپ کو 'ہوم اسکرین پر شامل' (Install) کریں اور تمام اجازتیں دیں۔"
                  : "Important: For reliable background alerts, 'Install App' (Add to Home Screen) and allow all permission prompts."}
              </p>
            </div>
          </div>
        </section>

        {/* Security / Lock Mode */}
        <section className="card-premium p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3 border-b dark:border-zinc-800 pb-4">
            <div className="size-10 bg-amber-500 text-white rounded-xl flex items-center justify-center shadow-lg"><Lock size={20} /></div>
            <h2 className={`text-xl font-black ${isUrdu ? 'urdu-font pt-1' : ''}`}>{isUrdu ? 'ایپ لاک' : 'App Security'}</h2>
          </div>
          <div className="space-y-5">
            <div className="flex items-center justify-between p-4 bg-amber-50 dark:bg-amber-950/20 rounded-2xl border border-amber-100 dark:border-amber-900/30">
               <div className="flex items-center gap-3">
                 {settings.readOnlyMode ? <Lock className="text-amber-600" size={20}/> : <Unlock className="text-gray-400" size={20}/>}
                 <div>
                    <p className="text-xs font-black uppercase tracking-tight dark:text-white">{isUrdu ? 'ریڈ اونلی موڈ' : 'Read-Only Mode'}</p>
                    <p className="text-[9px] text-gray-500 font-bold uppercase">{isUrdu ? 'تبدیلیاں روکیں' : 'Prevent changes'}</p>
                 </div>
               </div>
               <button 
                onClick={() => onUpdate({ readOnlyMode: !settings.readOnlyMode })}
                className={`relative w-12 h-7 rounded-full transition-colors duration-300 ${settings.readOnlyMode ? 'bg-amber-500' : 'bg-gray-300 dark:bg-zinc-700'}`}
               >
                 <div className={`absolute top-1 size-5 bg-white rounded-full transition-transform duration-300 shadow-sm ${settings.readOnlyMode ? (isUrdu ? 'left-1' : 'left-6') : (isUrdu ? 'left-6' : 'left-1')}`} />
               </button>
            </div>
            <p className="text-[9px] text-gray-400 font-bold uppercase leading-relaxed">
              {isUrdu 
                ? "اسے آن کرنے سے آپ صرف ڈیٹا دیکھ سکیں گے، کوئی تبدیلی نہیں کر سکیں گے۔"
                : "Enable this to lock all editing features. You will only be able to view data."}
            </p>
          </div>
        </section>

        <section className="card-premium p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3 border-b dark:border-zinc-800 pb-4">
            <div className="size-10 bg-blue-500 text-white rounded-xl flex items-center justify-center shadow-lg"><Cloud size={20} /></div>
            <h2 className={`text-xl font-black ${isUrdu ? 'urdu-font pt-1' : ''}`}>Cloud Backup</h2>
          </div>
          <div className="space-y-5">
            <div>
              <label className={labelStyle}>Backup Email Address</label>
              <div className="relative group">
                <input type="email" value={settings.backupEmail || ''} onChange={e => onUpdate({ backupEmail: e.target.value })} className={`${inputStyle} pl-11`} placeholder="farmer@example.com" />
                <Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-brand-500" />
              </div>
            </div>
            <div className="flex items-center justify-between p-4 bg-blue-50/50 dark:bg-blue-900/10 rounded-2xl border border-blue-100 dark:border-blue-900/20">
               <div className="flex items-center gap-3">
                 <div className="size-8 bg-blue-100 dark:bg-blue-800 rounded-lg flex items-center justify-center text-blue-600 dark:text-blue-300"><Landmark size={18} /></div>
                 <div>
                    <p className="text-xs font-black uppercase tracking-tight dark:text-white">Google Drive Sync</p>
                    <p className="text-[9px] text-gray-500 font-bold uppercase">Cloud Storage Preference</p>
                 </div>
               </div>
               <button onClick={() => onUpdate({ backupDriveEnabled: !settings.backupDriveEnabled })} className={`relative w-12 h-7 rounded-full transition-colors duration-300 ${settings.backupDriveEnabled ? 'bg-blue-500' : 'bg-gray-300 dark:bg-zinc-700'}`}><div className={`absolute top-1 size-5 bg-white rounded-full transition-transform duration-300 shadow-sm ${settings.backupDriveEnabled ? (isUrdu ? 'left-1' : 'left-6') : (isUrdu ? 'left-6' : 'left-1')}`} /></button>
            </div>
            <button onClick={handleEmailBackup} disabled={isSendingEmail} className="w-full py-4 bg-brand-500 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-lg flex items-center justify-center gap-2 hover:bg-brand-600 transition-all active:scale-95 disabled:opacity-50">
              {isSendingEmail ? <Loader2 size={16} className="animate-spin" /> : <Share2 size={16} />}
              {isUrdu ? 'ای میل بیک اپ بھیجیں' : 'Send Email Backup'}
            </button>
          </div>
        </section>

        <section className="card-premium p-6 sm:p-8 space-y-6 md:row-span-2">
          <div className="flex items-center gap-3 border-b dark:border-zinc-800 pb-4">
            <div className="size-10 bg-indigo-500 text-white rounded-xl flex items-center justify-center shadow-lg"><Zap size={20} /></div>
            <h2 className={`text-xl font-black ${isUrdu ? 'urdu-font pt-1' : ''}`}>Quick Access</h2>
          </div>
          <div className="space-y-6">
            <div className="flex items-center justify-between p-4 bg-brand-50 dark:bg-brand-900/20 rounded-2xl border border-brand-100 dark:border-brand-900/30">
               <div><p className="text-sm font-black dark:text-white uppercase tracking-tight">Enable Quick Access</p><p className="text-[10px] text-gray-500 font-bold uppercase">Custom Bottom Navigation</p></div>
               <button onClick={() => onUpdate({ quickAccessEnabled: !settings.quickAccessEnabled })} className={`relative w-14 h-8 rounded-full transition-colors duration-300 ${settings.quickAccessEnabled ? 'bg-brand-500' : 'bg-gray-300 dark:bg-zinc-700'}`}><div className={`absolute top-1 size-6 bg-white rounded-full transition-transform duration-300 shadow-md ${settings.quickAccessEnabled ? (isUrdu ? 'left-1' : 'left-7') : (isUrdu ? 'left-7' : 'left-1')}`} /></button>
            </div>
            {settings.quickAccessEnabled && (
              <div className="space-y-4 animate-reveal">
                 <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest text-center">Select up to 4 items for your footer</p>
                 <div className="grid grid-cols-2 gap-3">
                   {navOptions.map(opt => {
                     const selected = settings.quickAccessItems?.includes(opt.id);
                     return (
                       <button key={opt.id} onClick={() => toggleQuickAccessItem(opt.id)} className={`flex items-center gap-3 p-3 rounded-2xl border transition-all text-left ${selected ? 'bg-brand-500 border-brand-500 text-white shadow-lg' : 'bg-white dark:bg-zinc-800 border-gray-100 dark:border-zinc-700 text-gray-600 dark:text-gray-400'}`}>
                         <opt.icon size={18} /><span className={`text-[10px] font-black uppercase tracking-tighter truncate ${isUrdu ? 'urdu-font text-xs' : ''}`}>{opt.label}</span>
                         {selected && <CheckCircle2 size={12} className="ml-auto" />}
                       </button>
                     );
                   })}
                 </div>
              </div>
            )}
          </div>
        </section>

        <section className="card-premium p-6 sm:p-8 space-y-6 border-red-500/10">
          <div className="flex items-center gap-3 border-b dark:border-zinc-800 pb-4">
            <div className="size-10 bg-red-50 dark:bg-red-900/20 text-red-600 rounded-xl flex items-center justify-center shadow-inner"><Database size={20} /></div>
            <h2 className={`text-xl font-black text-red-600 ${isUrdu ? 'urdu-font pt-1' : ''}`}>{t('data_management')}</h2>
          </div>
          <div className="space-y-4">
             <div className="flex gap-2">
               <select value={exportTarget} onChange={e => setExportTarget(e.target.value)} className="flex-1 px-4 py-3 rounded-2xl border dark:bg-zinc-800 font-bold outline-none shadow-inner">
                 <option value="all">Full Backup</option>
                 {state.crops.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
               </select>
               <button onClick={handleExport} className="px-5 py-3.5 bg-brand-500 text-white rounded-2xl shadow-lg active:scale-95 transition-all"><Download size={20}/></button>
               <button onClick={handleReadableExport} className="px-5 py-3.5 bg-indigo-500 text-white rounded-2xl shadow-lg active:scale-95 transition-all"><FileText size={20}/></button>
             </div>
             {!settings.readOnlyMode && (
               <div className="grid grid-cols-2 gap-3">
                  <button onClick={() => fileInputRef.current?.click()} className="flex items-center justify-center gap-2 py-4 rounded-2xl border-2 border-dashed border-gray-300 dark:border-zinc-700 hover:border-brand-500 font-bold text-gray-500 transition-all text-xs">
                    <Upload size={18} /> {isUrdu ? 'درآمد کریں' : 'Import'}
                    <input type="file" ref={fileInputRef} onChange={handleImport} accept=".json" className="hidden" />
                  </button>
                  <button onClick={() => window.confirm(t('confirm_clear_data')) && onClear()} className="flex items-center justify-center gap-2 py-4 rounded-2xl bg-red-500 text-white font-black text-xs uppercase shadow-lg shadow-red-900/20 active:scale-95 transition-all">
                    <Trash2 size={18} /> {isUrdu ? 'صاف کریں' : 'Clear'}
                  </button>
               </div>
             )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default Settings;