import React, { useState, useEffect, useRef } from 'react';
import { Routes, Route, Link, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Sprout, 
  FileSearch, 
  TrendingUp, 
  Menu,
  X,
  Sun,
  Moon,
  FileText,
  PieChart,
  Sparkles,
  CheckSquare,
  Bell,
  Info,
  Beaker,
  Settings as SettingsIcon,
  Home,
  Bot
} from 'lucide-react';
import { AppSettings, AppState, Task } from './types';
import { useTranslation } from './i18n';

// Import View Components
import Dashboard from './components/Dashboard';
import CropManager from './components/CropManager';
import ExpenseManager from './components/ExpenseManager';
import SalesManager from './components/SalesManager';
import Reports from './components/Reports';
import Analytics from './components/Analytics';
import Settings from './components/Settings';
import ChatBot from './components/ChatBot';
import TaskManager from './components/TaskManager';
import About from './components/About';
import ProductAdvisor from './components/ProductAdvisor';

const DEFAULT_LOGO = "https://i.ibb.co/Cp6HkGJq/logo.png";

const DEFAULT_SETTINGS: AppSettings = {
  userName: 'Farmer',
  farmName: 'AgriExpense',
  currency: 'USD',
  language: 'en',
  theme: 'light',
  themeColor: '#3d8e65',
  appName: 'AgriCommand',
  appLogo: DEFAULT_LOGO,
  defaultAreaUnit: 'Acre',
  defaultWeightUnit: 'Kg',
  privacyMode: false,
  readOnlyMode: false,
  targetProfit: 0,
  country: '',
  quickAccessEnabled: false,
  quickAccessItems: ['/', '/crops', '/advisor', '/settings'],
  backupDriveEnabled: false,
  notificationsEnabled: false
};

const adjustColor = (hex: string, amt: number) => {
  let r = parseInt(hex.slice(1, 3), 16);
  let g = parseInt(hex.slice(3, 5), 16);
  let b = parseInt(hex.slice(5, 7), 16);
  r = Math.max(0, Math.min(255, r + amt));
  g = Math.max(0, Math.min(255, g + amt));
  b = Math.max(0, Math.min(255, b + amt));
  return `#${(r << 16 | g << 8 | b).toString(16).padStart(6, '0')}`;
};

const App: React.FC = () => {
  const location = useLocation();
  
  const [state, setState] = useState<AppState>(() => {
    const saved = localStorage.getItem('farm_manager_state');
    if (saved) {
        try {
          const parsed = JSON.parse(saved);
          return {
              ...parsed,
              settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
              tasks: parsed.tasks || [],
              products: parsed.products || [],
              categoryBudgets: parsed.categoryBudgets || {}
          };
        } catch (e) { console.error("Parse Error", e); }
    }
    return { crops: [], expenses: [], sales: [], tasks: [], products: [], settings: DEFAULT_SETTINGS, categoryBudgets: {} };
  });

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  // --- Background Notification Engine ---
  useEffect(() => {
    if (!state.settings.notificationsEnabled) return;

    const checkTasks = async () => {
      const now = new Date();
      const todayStr = now.toISOString().split('T')[0];
      
      const registration = await navigator.serviceWorker.ready;

      state.tasks.forEach(task => {
        if (task.status === 'Completed') return;

        const dueDate = new Date(task.dueDate);
        const isOverdue = dueDate < now && task.dueDate !== todayStr;
        const isDueToday = task.dueDate === todayStr;

        const lastNotified = task.lastNotified ? new Date(task.lastNotified) : null;
        // Notify if not notified in the last 12 hours
        const notifiedRecently = lastNotified && (now.getTime() - lastNotified.getTime() < 12 * 60 * 60 * 1000);

        if ((isOverdue || isDueToday) && !notifiedRecently) {
          const title = isOverdue ? `⚠️ Task Overdue: ${task.title}` : `🚜 Task Due Today: ${task.title}`;
          const body = isOverdue 
            ? `Immediate attention required! This task was due on ${task.dueDate}.`
            : `Scheduled operation: "${task.title}" is set for today.`;

          if (Notification.permission === 'granted') {
            registration.showNotification(title, {
              body,
              icon: state.settings.appLogo,
              badge: state.settings.appLogo,
              tag: `task-${task.id}`,
              vibrate: [200, 100, 200, 100, 200],
              requireInteraction: true, 
              data: { url: '/tasks' }
            } as any);

            setState(prev => ({
              ...prev,
              tasks: prev.tasks.map(t => t.id === task.id ? { ...t, lastNotified: now.toISOString() } : t)
            }));
          }
        }
      });
    };

    const interval = setInterval(checkTasks, 600000); // Check every 10 mins
    checkTasks();

    return () => clearInterval(interval);
  }, [state.tasks, state.settings.notificationsEnabled, state.settings.appLogo]);

  useEffect(() => {
    localStorage.setItem('farm_manager_state', JSON.stringify(state));
  }, [state]);

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.toggle('dark', state.settings.theme === 'dark');
    const isRtl = ['ur', 'ar'].includes(state.settings.language);
    root.dir = isRtl ? 'rtl' : 'ltr';
    root.setAttribute('data-lang', state.settings.language);

    const color = state.settings.themeColor || '#3d8e65';
    root.style.setProperty('--brand-500', color);
    root.style.setProperty('--brand-50', adjustColor(color, 200));
    root.style.setProperty('--brand-100', adjustColor(color, 160));
    root.style.setProperty('--brand-200', adjustColor(color, 120));
    root.style.setProperty('--brand-300', adjustColor(color, 80));
    root.style.setProperty('--brand-400', adjustColor(color, 40));
    root.style.setProperty('--brand-600', adjustColor(color, -20));
    root.style.setProperty('--brand-700', adjustColor(color, -40));
    root.style.setProperty('--brand-800', adjustColor(color, -60));
    root.style.setProperty('--brand-900', adjustColor(color, -80));
  }, [state.settings.theme, state.settings.language, state.settings.themeColor]);

  const { t } = useTranslation(state.settings.language);
  const isUrdu = ['ur', 'ar'].includes(state.settings.language);

  const navItems = [
    { label: t('nav_dashboard'), icon: LayoutDashboard, path: '/' },
    { label: t('nav_add_crop'), icon: Sprout, path: '/crops' },
    { label: t('nav_tasks'), icon: CheckSquare, path: '/tasks' },
    { label: isUrdu ? 'زرعی مشیر' : 'Advisor', icon: Bot, path: '/advisor' },
    { label: t('nav_add_expense'), icon: FileSearch, path: '/expenses' },
    { label: t('nav_crop_sales'), icon: TrendingUp, path: '/sales' },
    { label: t('nav_reports'), icon: FileText, path: '/reports' },
    { label: t('nav_analytics'), icon: PieChart, path: '/analytics' },
    { label: t('settings_title'), icon: SettingsIcon, path: '/settings' },
    { label: t('nav_about'), icon: Info, path: '/about' },
  ];

  const updateSettings = (n: Partial<AppSettings>) => setState(p => ({ ...p, settings: { ...p.settings, ...n } }));
  const isDefaultLogo = state.settings.appLogo === DEFAULT_LOGO;
  
  // Logic to split footer items for the curved design
  const footerNavItems = state.settings.quickAccessEnabled 
    ? navItems.filter(item => state.settings.quickAccessItems.includes(item.path)).slice(0, 4)
    : [navItems[0], navItems[1], navItems[2], navItems[8]]; 
    // Default: Dashboard, Crops, Tasks, Settings

  const gridItems = [
    { ...footerNavItems[0], index: 0 },
    { ...footerNavItems[1], index: 1 },
    { label: isUrdu ? 'مشیر' : 'AI Bot', icon: Bot, path: 'chat', index: 2 }, // Center item is now Chat
    { ...footerNavItems[2], index: 3 },
    { ...footerNavItems[3], index: 4 },
  ];

  // Robust active item detection (handles sub-routes)
  const getActiveIndex = () => {
    if (isChatOpen) return 2;

    const exact = gridItems.find(i => i.path === location.pathname);
    if (exact) return exact.index;

    const prefix = gridItems.find(i => i.path !== '/' && i.path !== 'chat' && location.pathname.startsWith(i.path));
    if (prefix) return prefix.index;

    return location.pathname === '/' ? 0 : -1;
  };

  const activeIndex = getActiveIndex();

  return (
    <div className="h-screen fixed inset-0 flex flex-col bg-md-background overflow-hidden">
      <header className="fixed top-0 left-0 right-0 h-16 sm:h-20 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md z-[100] px-4 flex items-center justify-between no-print pt-safe shadow-sm border-b border-black/5 dark:border-white/5">
        <div className="flex items-center gap-2 sm:gap-4">
          <button onClick={() => setIsSidebarOpen(true)} className="p-3 rounded-full hover:bg-black/5 dark:hover:bg-white/5 active:scale-90 transition-all" aria-label="Menu">
            <Menu size={24} className="text-md-on-surface" />
          </button>
          <Link to="/" className="flex items-center gap-2 sm:gap-3">
            <div className={`size-10 sm:size-12 rounded-2xl flex items-center justify-center shadow-lg overflow-hidden border border-black/5 dark:border-white/10 ${isDefaultLogo ? 'bg-brand-500 p-2' : 'bg-white p-1'}`}>
              <img src={state.settings.appLogo} alt="Logo" className={`w-full h-full object-contain ${isDefaultLogo ? 'brightness-0 invert' : ''}`} />
            </div>
            <span className={`text-lg sm:text-xl font-black tracking-tight ${isUrdu ? 'urdu-font text-2xl pt-1' : ''}`}>{state.settings.appName}</span>
          </Link>
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
           <button onClick={() => updateSettings({ theme: state.settings.theme === 'light' ? 'dark' : 'light' })} className="p-3 rounded-full text-gray-500 hover:bg-black/5 transition-all">
             {state.settings.theme === 'light' ? <Moon size={22} /> : <Sun size={22} />}
           </button>
           <button onClick={() => setIsNotificationsOpen(!isNotificationsOpen)} className="p-3 rounded-full text-gray-500 relative hover:bg-black/5 transition-all">
             <Bell size={22} />
             {state.tasks.some(t => t.status === 'Pending' && new Date(t.dueDate) <= new Date()) && (
                <span className="absolute top-3 right-3 size-2 bg-red-500 rounded-full border-2 border-white dark:border-zinc-900" />
             )}
           </button>
        </div>
      </header>

      <aside className={`fixed top-0 bottom-0 z-[120] w-[300px] bg-white dark:bg-zinc-900 shadow-2xl lg:translate-x-0 transition-transform duration-300 ease-in-out pt-safe ${isSidebarOpen ? 'translate-x-0' : (isUrdu ? 'translate-x-full' : '-translate-x-full')} ${isUrdu ? 'right-0 rounded-l-3xl' : 'left-0 rounded-r-3xl'}`}>
        <div className="flex flex-col h-full">
          <div className="h-24 flex items-center justify-between px-6 border-b dark:border-white/5">
            <div className="flex items-center gap-3">
               <div className={`size-14 rounded-2xl flex items-center justify-center shadow-md overflow-hidden border border-black/5 dark:border-white/10 ${isDefaultLogo ? 'bg-brand-500 p-2.5' : 'bg-gray-50 p-1.5'}`}>
                  <img src={state.settings.appLogo} alt="Logo" className={`w-full h-full object-contain ${isDefaultLogo ? 'brightness-0 invert' : ''}`} />
               </div>
               <span className="text-lg font-black text-brand-600 uppercase tracking-widest truncate max-w-[150px]">{state.settings.appName}</span>
            </div>
            <button onClick={() => setIsSidebarOpen(false)} className="p-3 rounded-full hover:bg-gray-100 dark:hover:bg-zinc-800 transition-all">
              <X size={24} className="text-gray-400" />
            </button>
          </div>
          <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto scrollbar-hide">
            {navItems.map((item) => {
              const active = location.pathname === item.path;
              return (
                <Link key={item.path} to={item.path} onClick={() => setIsSidebarOpen(false)} className={`flex items-center gap-4 px-4 py-3.5 rounded-full font-bold transition-all ${active ? 'bg-brand-100 dark:bg-brand-900/30 text-brand-700 dark:text-brand-300' : 'text-gray-600 dark:text-gray-400 hover:bg-black/5'} ${isUrdu ? 'flex-row-reverse text-right' : ''}`}>
                  <item.icon size={22} className={active ? 'text-brand-600' : ''} />
                  <span className={`text-sm ${isUrdu ? 'urdu-font text-base pt-1' : ''}`}>{item.label}</span>
                </Link>
              );
            })}
          </nav>
          <div className="p-6 border-t dark:border-white/5">
            <button onClick={() => { setIsChatOpen(true); setIsSidebarOpen(false); }} className="w-full flex items-center justify-center gap-3 py-4 bg-brand-500 text-white rounded-full font-black shadow-lg hover:bg-brand-600 transition-all active:scale-95">
              <Sparkles size={20} />
              <span className={isUrdu ? 'urdu-font' : 'text-xs uppercase tracking-widest'}>AI Advisor</span>
            </button>
          </div>
        </div>
      </aside>

      <div className={`fixed inset-0 bg-black/40 backdrop-blur-sm z-[115] transition-opacity duration-300 ${isSidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} onClick={() => setIsSidebarOpen(false)} />

      <main className={`flex-1 pt-16 sm:pt-20 lg:pl-[300px] rtl:lg:pl-0 rtl:lg:pr-[300px] overflow-y-auto transition-all duration-300`}>
        <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 animate-reveal pb-32">
          <Routes>
            <Route path="/" element={<Dashboard state={state} />} />
            <Route path="/crops" element={<CropManager crops={state.crops} readOnlyMode={state.settings.readOnlyMode} onAdd={c=>setState(p=>({...p, crops:[...p.crops, c]}))} onUpdate={c=>setState(p=>({...p, crops:p.crops.map(x=>x.id===c.id?c:x)}))} onDelete={id=>setState(p=>({...p, crops:p.crops.filter(x=>x.id!==id)}))} language={state.settings.language} defaultAreaUnit={state.settings.defaultAreaUnit} state={state} />} />
            <Route path="/tasks" element={<TaskManager state={state} onAdd={t=>setState(p=>({...p, tasks:[...p.tasks, t]}))} onUpdate={t=>setState(p=>({...p, tasks:p.tasks.map(x=>x.id===t.id?t:x)}))} onDelete={id=>setState(p=>({...p, tasks:p.tasks.filter(x=>x.id!==id)}))} onToggle={id=>!state.settings.readOnlyMode && setState(p=>({...p, tasks:p.tasks.map(x=>x.id===id?{...x, status:x.status==='Pending'?'Completed':'Pending'}:x)}))} />} />
            <Route path="/advisor" element={<ProductAdvisor state={state} onUpdateProducts={products=>setState(p=>({...p, products}))} />} />
            <Route path="/expenses" element={<ExpenseManager state={state} onAdd={e=>setState(p=>({...p, expenses:[...p.expenses, e]}))} onUpdate={e=>setState(p=>({...p, expenses:p.expenses.map(x=>x.id===e.id?e:x)}))} onDelete={id=>setState(p=>({...p, expenses:p.expenses.filter(x=>x.id!==id)}))} language={state.settings.language} currency={state.settings.currency} />} />
            <Route path="/sales" element={<SalesManager state={state} onAdd={s=>setState(p=>({...p, sales:[...p.sales, s]}))} onDelete={id=>setState(p=>({...p, sales:p.sales.filter(x=>x.id!==id)}))} language={state.settings.language} currency={state.settings.currency} defaultWeightUnit={state.settings.defaultWeightUnit} />} />
            <Route path="/reports" element={<Reports state={state} onSetBudget={(c,a)=>setState(p=>({...p, categoryBudgets:{...p.categoryBudgets, [c]:a}}))} />} />
            <Route path="/analytics" element={<Analytics state={state} />} />
            <Route path="/settings" element={<Settings settings={state.settings} onUpdate={updateSettings} onImport={setState} onClear={()=>setState({crops:[],expenses:[],sales:[],tasks:[],products:[],settings:DEFAULT_SETTINGS})} state={state} />} />
            <Route path="/about" element={<About language={state.settings.language} />} />
          </Routes>
        </div>
      </main>

      {/* Spotlight / Light Beam Footer */}
      <div className="fixed bottom-4 left-4 right-4 z-[110] lg:hidden flex justify-center">
         <nav className="w-full max-w-lg bg-[#18181b]/95 backdrop-blur-xl shadow-2xl rounded-[2.5rem] h-[75px] relative flex items-center justify-around border border-white/5 overflow-hidden">
            
            {/* The Active Light Beam Indicator */}
            <div 
                className="absolute top-0 left-0 h-full w-[20%] transition-transform duration-300 ease-out flex justify-center pointer-events-none"
                style={{ transform: `translateX(${activeIndex === -1 ? 0 : activeIndex * 100}%)`, opacity: activeIndex === -1 ? 0 : 1 }}
            >
               {/* Top Glowing Line */}
               <div className="w-10 h-1 bg-brand-500 rounded-b-full shadow-[0_0_15px_#10b981] z-20" />
               
               {/* Conical Light Beam */}
               <div className="absolute top-0 w-20 h-full bg-gradient-to-b from-brand-500/20 via-brand-500/5 to-transparent blur-md z-0" />
            </div>

            {/* Nav Items */}
            {gridItems.map((item, index) => {
                const isActive = activeIndex === index;
                const Icon = item.icon;
                
                return (
                    <Link
                        key={index}
                        to={item.path === 'chat' ? location.pathname : item.path}
                        onClick={(e) => {
                            if (item.path === 'chat') { 
                                e.preventDefault(); 
                                setIsChatOpen(true); 
                            }
                        }}
                        className="w-[20%] h-full flex flex-col items-center justify-center relative z-10 group outline-none touch-manipulation gap-1"
                    >
                        <div className={`transition-all duration-300 relative ${isActive ? '-translate-y-0.5' : ''}`}>
                           <Icon 
                               size={26} 
                               strokeWidth={isActive ? 2.5 : 2}
                               className={`transition-all duration-300 ${isActive ? 'text-brand-400 drop-shadow-[0_0_10px_rgba(52,211,153,0.5)] scale-110' : 'text-gray-500'}`}
                           />
                        </div>
                        
                        <span 
                            className={`text-[9px] font-bold transition-all duration-300 ${isActive ? 'text-white opacity-100 translate-y-0' : 'text-gray-500 opacity-0 translate-y-2'}`}
                        >
                            {item.label}
                        </span>
                    </Link>
                )
            })}
         </nav>
      </div>

      <ChatBot isOpen={isChatOpen} onClose={() => setIsChatOpen(false)} state={state} language={state.settings.language} />
    </div>
  );
};

export default App;