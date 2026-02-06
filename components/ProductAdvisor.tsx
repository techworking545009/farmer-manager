import React, { useState, useRef, useEffect } from 'react';
import { AppState, Product } from '../types';
import { useTranslation } from '../i18n';
import { GoogleGenAI, Type } from "@google/genai";
import { 
  Beaker, Search, Plus, Trash2, Volume2, Loader2, ShieldAlert, Droplets, Bug, Zap, X, Sparkles, Info, Globe, Stethoscope, Printer, CheckSquare, Square, RefreshCcw, Landmark, Mic, Send, Camera, Image as ImageIcon, ChevronRight
} from 'lucide-react';

interface Props {
  state: AppState;
  onUpdateProducts: (products: Product[]) => void;
}

const ProductAdvisor: React.FC<Props> = ({ state, onUpdateProducts }) => {
  const { t } = useTranslation(state.settings.language);
  const isUrdu = ['ur', 'ar'].includes(state.settings.language);
  
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newProduct, setNewProduct] = useState<Partial<Product>>({ type: 'Fertilizer' });
  const [researchingId, setResearchingId] = useState<string | null>(null);
  const [probeInput, setProbeInput] = useState('');
  const [solution, setSolution] = useState<{ text: string; speaking: boolean } | null>(null);
  const [isSolving, setIsSolving] = useState(false);

  // Vision Diagnostic States
  const [diagnosisImage, setDiagnosisImage] = useState<{ data: string; mimeType: string } | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // Voice Recording States
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (isRecording) {
      timerRef.current = window.setInterval(() => setRecordingDuration(p => p + 1), 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
      setRecordingDuration(0);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [isRecording]);

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const selectAll = () => {
    if (selectedIds.size === state.products.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(state.products.map(p => p.id)));
  };

  const handleBulkDelete = () => {
    if (window.confirm(t('confirm_delete_bulk', { count: selectedIds.size }))) {
      onUpdateProducts(state.products.filter(p => !selectedIds.has(p.id)));
      setSelectedIds(new Set());
    }
  };

  const handleDeleteOne = (id: string) => {
    if (window.confirm(t('confirm_delete'))) {
      onUpdateProducts(state.products.filter(p => p.id !== id));
      const next = new Set(selectedIds);
      next.delete(id);
      setSelectedIds(next);
    }
  };

  const speak = (text: string) => {
    window.speechSynthesis.cancel();
    if (solution) setSolution({ ...solution, speaking: true });
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = isUrdu ? 'ur-PK' : 'en-US';
    utterance.rate = 0.9;
    utterance.onend = () => { if (solution) setSolution({ ...solution, speaking: false }); };
    window.speechSynthesis.speak(utterance);
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setDiagnosisImage({
          data: (reader.result as string).split(',')[1],
          mimeType: file.type
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => { if (e.data.size > 0) audioChunksRef.current.push(e.data); };
      recorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = () => {
          const base64 = (reader.result as string).split(',')[1];
          handleProbe(undefined, base64, mimeType);
        };
        stream.getTracks().forEach(t => t.stop());
      };
      recorder.start();
      setIsRecording(true);
    } catch (err) {
      alert("Microphone error: " + err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const researchProduct = async (product: Product) => {
    setResearchingId(product.id);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const prompt = `Comprehensive agricultural research for: "${product.name}" (${product.type}) in ${state.settings.country || 'Pakistan'}.
      Language: ${isUrdu ? 'Urdu' : 'English'}.
      Provide detailed but clear instructions. For usage, give a step-by-step list. For advantages, list key benefits for crops like Wheat, Cotton, or Rice.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: { 
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING, description: "Short intro and regional names" },
              howToUse: { 
                type: Type.ARRAY, 
                items: { type: Type.STRING },
                description: "Step by step application and dosage" 
              },
              advantages: { 
                type: Type.ARRAY, 
                items: { type: Type.STRING },
                description: "Key benefits/pros" 
              },
              estimatedPrice: { type: Type.STRING, description: "Market price estimate" }
            },
            required: ["summary", "howToUse", "advantages", "estimatedPrice"]
          }
        }
      });

      const data = JSON.parse(response.text || "{}");
      
      const updated = state.products.map(p => p.id === product.id ? {
        ...p,
        aiResearch: {
          summary: data.summary || "No data",
          howToUse: Array.isArray(data.howToUse) ? data.howToUse.join('\n') : "Consult label",
          advantages: Array.isArray(data.advantages) ? data.advantages.join('\n') : "Protection",
          estimatedPrice: data.estimatedPrice || "Check local market",
          lastUpdated: new Date().toLocaleDateString()
        }
      } : p);
      onUpdateProducts(updated);
    } catch (e) {
      console.error(e);
    } finally {
      setResearchingId(null);
    }
  };

  const handleAddProduct = () => {
    if (!newProduct.name) return;
    const p: Product = {
      id: Date.now().toString(),
      name: newProduct.name,
      type: newProduct.type as any || 'Fertilizer'
    };
    onUpdateProducts([...state.products, p]);
    setNewProduct({ type: 'Fertilizer' });
    setIsModalOpen(false);
    setTimeout(() => researchProduct(p), 500);
  };

  const handleProbe = async (textOverride?: string, audioBase64?: string, mimeType?: string) => {
    const inputMsg = textOverride || probeInput.trim();
    if (!inputMsg && !audioBase64 && !diagnosisImage || isSolving) return;
    
    setIsSolving(true);
    setSolution(null);
    if (!audioBase64) setProbeInput('');

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const inventory = state.products.map(p => ({
        name: p.name,
        type: p.type,
        info: p.aiResearch
      }));

      const contents: any[] = [];
      const parts: any[] = [];
      
      if (diagnosisImage) {
        parts.push({ inlineData: { data: diagnosisImage.data, mimeType: diagnosisImage.mimeType } });
      }
      if (audioBase64) parts.push({ inlineData: { data: audioBase64, mimeType } });
      if (inputMsg) parts.push({ text: inputMsg });
      
      parts.push({ text: `
        Analyze the farm problem. Use user's inventory: ${JSON.stringify(inventory)}.
        IF AN IMAGE IS PROVIDED:
        1. Diagnose potential diseases, pests, or deficiencies visible in the crop image.
        2. Specifically identify the issue in context of ${state.settings.country || 'Pakistan'}.
        3. Recommend exactly which product from the user's inventory to use (if applicable) or what specific product to buy locally.
        4. Provide clear application instructions and dosage per acre.
        5. List advantages of the recommended treatment and estimated price in ${state.settings.currency}.
        Keep it extremely brief, point-wise and clear in ${isUrdu ? 'Urdu' : 'English'}.
      `});

      contents.push({ role: 'user', parts });

      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents,
        config: { tools: [{ googleSearch: {} }] }
      });

      const resultText = response.text || "No solution.";
      setSolution({ text: resultText, speaking: false });
      setDiagnosisImage(null); // Clear image after solution
      speak(resultText);
    } catch (e) {
      setSolution({ text: "Error connecting to AI.", speaking: false });
    } finally {
      setIsSolving(false);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'Fertilizer': return <Zap className="text-amber-500" />;
      case 'Pesticide': return <Bug className="text-rose-500" />;
      case 'Insecticide': return <Droplets className="text-blue-500" />;
      default: return <Beaker className="text-gray-500" />;
    }
  };

  return (
    <div className="space-y-8 animate-reveal">
      <div className={`flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 ${isUrdu ? 'flex-row-reverse' : ''}`}>
        <div className={isUrdu ? 'text-right' : ''}>
          <h1 className={`text-3xl font-black dark:text-white tracking-tight ${isUrdu ? 'urdu-font text-4xl' : ''}`}>
            {isUrdu ? 'زرعی مشیر و اسٹاک' : 'AI Product Advisor'}
          </h1>
          <p className="text-gray-500 dark:text-gray-400 font-medium text-sm">Vision, Voice & Chat Problem Solver</p>
        </div>
        <div className="flex gap-2 w-full sm:w-auto no-print">
          {selectedIds.size > 0 && (
            <button onClick={handleBulkDelete} className="bg-rose-500 text-white px-5 py-3.5 rounded-2xl shadow-lg active:scale-95 flex items-center justify-center gap-2 font-black uppercase tracking-widest text-[10px]">
              <Trash2 size={18} /> {t('delete_selected')} ({selectedIds.size})
            </button>
          )}
          <button onClick={() => setIsModalOpen(true)} className="flex-1 sm:flex-none bg-brand-500 text-white px-6 py-3.5 rounded-2xl shadow-lg hover:bg-brand-600 active:scale-95 flex items-center justify-center gap-2 font-black uppercase tracking-widest text-[10px]">
            <Plus size={18} /> {isUrdu ? 'اسٹاک شامل کریں' : 'Add Stock'}
          </button>
        </div>
      </div>

      {/* Advanced Solver Section */}
      <div className="card-premium p-6 sm:p-8 bg-gradient-to-br from-indigo-50 to-white dark:from-zinc-900 dark:to-zinc-950 border-indigo-100 dark:border-zinc-800 no-print relative overflow-hidden">
         <div className={`flex items-center gap-3 mb-6 ${isUrdu ? 'flex-row-reverse' : ''}`}>
            <div className="size-12 bg-indigo-600 text-white rounded-2xl flex items-center justify-center shadow-lg"><Stethoscope size={24} /></div>
            <div className={isUrdu ? 'text-right' : ''}>
              <h2 className={`text-xl font-black dark:text-white ${isUrdu ? 'urdu-font' : ''}`}>{isUrdu ? 'فوری تشخیصی رپورٹ' : 'Visual & Voice Diagnostic'}</h2>
              <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Upload crop photo, speak or type</p>
            </div>
         </div>

         {diagnosisImage && (
           <div className="mb-6 animate-in slide-in-from-top-4 duration-300">
             <div className="relative inline-block group">
               <img 
                 src={`data:${diagnosisImage.mimeType};base64,${diagnosisImage.data}`} 
                 alt="Diagnosis Preview" 
                 className="h-32 w-32 object-cover rounded-2xl border-4 border-white dark:border-zinc-800 shadow-xl"
               />
               <button 
                onClick={() => setDiagnosisImage(null)}
                className="absolute -top-2 -right-2 p-1.5 bg-rose-500 text-white rounded-full shadow-lg hover:scale-110 transition-transform"
               >
                 <X size={14}/>
               </button>
             </div>
           </div>
         )}
         
         <div className={`flex flex-col sm:flex-row gap-3 ${isUrdu ? 'flex-row-reverse' : ''}`}>
            <div className="flex-1 flex gap-2">
               <button 
                onClick={() => imageInputRef.current?.click()}
                className="w-14 h-14 rounded-2xl flex items-center justify-center bg-gray-100 dark:bg-zinc-800 text-indigo-600 hover:bg-indigo-50 transition-all"
               >
                 <Camera size={24} />
                 <input type="file" ref={imageInputRef} onChange={handleImageSelect} accept="image/*" className="hidden" />
               </button>
               <button 
                onClick={isRecording ? stopRecording : startRecording}
                className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all ${isRecording ? 'bg-rose-500 text-white animate-pulse' : 'bg-gray-100 dark:bg-zinc-800 text-indigo-600 hover:bg-indigo-50'}`}
               >
                 {isRecording ? <Square size={20} fill="currentColor" /> : <Mic size={24} />}
               </button>
               <div className="flex-1 relative">
                  <input 
                    type="text" 
                    value={probeInput}
                    onChange={e => setProbeInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleProbe()}
                    placeholder={isRecording ? (isUrdu ? 'ریکارڈ ہو رہا ہے...' : 'Recording...') : (isUrdu ? 'مسئلہ یا تصویر کی وضاحت کریں...' : 'Describe issue or photo...')} 
                    className={`w-full h-14 px-5 rounded-2xl border dark:bg-zinc-800 dark:border-zinc-700 outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-bold ${isUrdu ? 'urdu-font text-right' : ''}`}
                    disabled={isRecording}
                  />
                  {isRecording && (
                    <div className={`absolute top-1/2 -translate-y-1/2 ${isUrdu ? 'left-4' : 'right-4'} flex items-center gap-2`}>
                       <span className="text-[10px] font-mono font-bold text-rose-500">{recordingDuration}s</span>
                    </div>
                  )}
               </div>
            </div>
            <button 
              onClick={() => handleProbe()}
              disabled={isSolving || isRecording || (!probeInput.trim() && !isRecording && !diagnosisImage)}
              className="h-14 bg-indigo-600 text-white px-8 rounded-2xl font-black shadow-lg hover:bg-indigo-700 active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isSolving ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />} 
              {isUrdu ? 'رپورٹ حاصل کریں' : 'Run Diagnostic'}
            </button>
         </div>

         {solution && (
           <div className="mt-6 p-6 bg-white dark:bg-zinc-900 rounded-3xl border border-indigo-100 dark:border-zinc-800 shadow-sm animate-reveal">
              <div className={`flex justify-between items-start mb-4 ${isUrdu ? 'flex-row-reverse' : ''}`}>
                <div className={`flex items-center gap-2 text-indigo-600 ${isUrdu ? 'flex-row-reverse' : ''}`}>
                  <Sparkles size={16} />
                  <span className="text-[10px] font-black uppercase tracking-widest">AI Oral & Written Analysis</span>
                </div>
                <button 
                  onClick={() => speak(solution.text)}
                  className={`p-2 rounded-xl bg-indigo-50 dark:bg-zinc-800 text-indigo-600 hover:bg-indigo-100 transition-all ${solution.speaking ? 'animate-pulse' : ''}`}
                >
                  <Volume2 size={20} />
                </button>
              </div>
              <div className={`text-sm font-medium leading-relaxed dark:text-zinc-200 whitespace-pre-wrap ${isUrdu ? 'urdu-font text-right text-lg' : ''}`}>
                {solution.text}
              </div>
           </div>
         )}
      </div>

      {/* Inventory Display */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {state.products.length > 0 && (
          <div className={`col-span-full flex items-center gap-2 no-print ${isUrdu ? 'flex-row-reverse' : ''}`}>
            <button onClick={selectAll} className="text-xs font-bold text-brand-600 flex items-center gap-1.5 hover:bg-brand-50 px-3 py-1.5 rounded-lg transition-all">
              {selectedIds.size === state.products.length ? <CheckSquare size={16} /> : <Square size={16} />}
              {t('select_all')}
            </button>
          </div>
        )}

        {state.products.length === 0 ? (
          <div className="col-span-full py-20 text-center card-premium border-2 border-dashed flex flex-col items-center">
            <Beaker size={48} className="text-gray-200 mb-4" />
            <p className="text-gray-400 font-bold">{isUrdu ? 'گائیڈ خالی ہے' : 'No products stored'}</p>
          </div>
        ) : [...state.products].reverse().map(product => (
          <div 
            key={product.id} 
            onClick={() => toggleSelect(product.id)}
            className={`card-premium p-6 group transition-all relative cursor-pointer ${selectedIds.has(product.id) ? 'ring-2 ring-brand-500 bg-brand-50/10' : 'hover:shadow-xl'}`}
          >
            <div className={`absolute top-4 ${isUrdu ? 'left-4' : 'right-4'} no-print`}>
              {selectedIds.has(product.id) ? <CheckSquare size={18} className="text-brand-600" /> : <Square size={18} className="text-gray-300 opacity-0 group-hover:opacity-100 transition-opacity" />}
            </div>
            
            <div className={`flex justify-between items-start mb-6 ${isUrdu ? 'flex-row-reverse' : ''}`}>
              <div className={`flex items-center gap-4 ${isUrdu ? 'flex-row-reverse' : ''}`}>
                <div className="size-12 bg-gray-50 dark:bg-zinc-800 rounded-2xl flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform">
                  {getIcon(product.type)}
                </div>
                <div className={isUrdu ? 'text-right' : ''}>
                  <h3 className={`text-lg font-black dark:text-white ${isUrdu ? 'urdu-font' : ''}`}>{product.name}</h3>
                  <span className="text-[10px] font-black uppercase text-gray-400 tracking-widest">{product.type}</span>
                </div>
              </div>
              <button 
                onClick={(e) => { e.stopPropagation(); handleDeleteOne(product.id); }}
                className="p-2 text-gray-300 hover:text-rose-500 transition-colors no-print"
              >
                <Trash2 size={18} />
              </button>
            </div>

            {product.aiResearch ? (
              <div className="space-y-4 animate-reveal" onClick={e => e.stopPropagation()}>
                <div className="p-4 bg-emerald-50/30 dark:bg-emerald-950/20 rounded-2xl border border-emerald-100/50 dark:border-zinc-800">
                  <div className={`flex items-center justify-between mb-2 ${isUrdu ? 'flex-row-reverse' : ''}`}>
                    <span className="text-[8px] font-black uppercase text-emerald-600 tracking-widest">Scientific Overview</span>
                    <button onClick={() => speak(`${product.aiResearch?.summary}`)} className="text-emerald-600 no-print"><Volume2 size={14}/></button>
                  </div>
                  <p className={`text-xs font-bold dark:text-zinc-300 mb-3 ${isUrdu ? 'urdu-font text-right text-base leading-relaxed' : ''}`}>
                    {product.aiResearch.summary}
                  </p>
                  
                  <div className="space-y-2">
                    <p className={`text-[9px] font-black uppercase text-emerald-600 tracking-wider ${isUrdu ? 'text-right' : ''}`}>Usage Steps:</p>
                    <ul className={`space-y-1.5 ${isUrdu ? 'text-right' : ''}`}>
                      {product.aiResearch.howToUse.split('\n').map((step, i) => (
                        <li key={i} className={`text-[10px] text-gray-600 dark:text-zinc-400 italic flex gap-2 ${isUrdu ? 'flex-row-reverse' : ''}`}>
                           <ChevronRight size={10} className={`shrink-0 mt-1 ${isUrdu ? 'rotate-180' : ''}`} />
                           <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-2">
                   <div className="p-2 bg-gray-50 dark:bg-white/5 rounded-xl border dark:border-white/5">
                      <p className="text-[8px] font-black text-gray-400 uppercase mb-0.5">Price Est.</p>
                      <p className="text-[10px] font-bold dark:text-zinc-200">{product.aiResearch.estimatedPrice}</p>
                   </div>
                   <div className="p-2 bg-gray-50 dark:bg-white/5 rounded-xl border dark:border-white/5 flex flex-col">
                      <p className="text-[8px] font-black text-gray-400 uppercase mb-1">Key Advantages</p>
                      <div className="flex flex-col gap-1">
                        {product.aiResearch.advantages.split('\n').slice(0, 3).map((adv, i) => (
                          <div key={i} className={`flex items-center gap-1.5 text-[9px] font-bold text-emerald-600 dark:text-emerald-400 ${isUrdu ? 'flex-row-reverse' : ''}`}>
                             <div className="size-1 bg-emerald-500 rounded-full shrink-0" />
                             <span className="truncate">{adv}</span>
                          </div>
                        ))}
                      </div>
                   </div>
                </div>
                
                <div className="flex justify-between items-center text-[7px] font-black text-gray-400 uppercase tracking-widest pt-2">
                  <span>Synced: {product.aiResearch.lastUpdated}</span>
                  <button onClick={() => researchProduct(product)} className="text-brand-600 hover:underline flex items-center gap-1 no-print">
                    <RefreshCcw size={8}/> Update
                  </button>
                </div>
              </div>
            ) : (
              <button 
                onClick={(e) => { e.stopPropagation(); researchProduct(product); }}
                disabled={researchingId === product.id}
                className="w-full py-4 bg-gray-50 dark:bg-zinc-800 rounded-2xl border dark:border-zinc-700 flex items-center justify-center gap-3 text-brand-600 font-black text-xs uppercase tracking-widest hover:bg-brand-50 transition-all no-print"
              >
                {researchingId === product.id ? <Loader2 size={18} className="animate-spin" /> : <Globe size={18} />}
                {isUrdu ? 'ڈیٹا اسٹور کریں' : 'Store AI Data'}
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Add Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in no-print">
          <div className="bg-white dark:bg-zinc-900 rounded-[2.5rem] w-full max-w-md p-8 shadow-2xl border dark:border-zinc-800 animate-slide-up">
            <div className={`flex justify-between items-center mb-8 ${isUrdu ? 'flex-row-reverse' : ''}`}>
              <h2 className={`text-2xl font-black ${isUrdu ? 'urdu-font text-3xl pt-2' : ''}`}>{isUrdu ? 'نیا اسٹاک شامل کریں' : 'Store New Product'}</h2>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-zinc-800 rounded-full transition-all"><X size={24}/></button>
            </div>
            <div className="space-y-6">
              <div className="space-y-2">
                <label className={`block text-[10px] font-black uppercase text-gray-400 tracking-widest ${isUrdu ? 'text-right' : ''}`}>Chemical/Product Name</label>
                <input 
                  type="text" 
                  value={newProduct.name || ''} 
                  onChange={e => setNewProduct({...newProduct, name: e.target.value})}
                  className={`w-full px-5 py-4 rounded-2xl border dark:bg-zinc-800 dark:border-zinc-700 outline-none font-bold ${isUrdu ? 'text-right' : ''}`} 
                  placeholder="e.g. Urea, Lambda, Coragen..." 
                />
              </div>
              <div className="space-y-2">
                <label className={`block text-[10px] font-black uppercase text-gray-400 tracking-widest ${isUrdu ? 'text-right' : ''}`}>Category</label>
                <select 
                  value={newProduct.type} 
                  onChange={e => setNewProduct({...newProduct, type: e.target.value as any})}
                  className={`w-full px-5 py-4 rounded-2xl border dark:bg-zinc-800 font-bold outline-none ${isUrdu ? 'text-right' : ''}`}
                >
                  <option value="Fertilizer">Fertilizer (کھاد)</option>
                  <option value="Pesticide">Pesticide (کیڑے مار)</option>
                  <option value="Insecticide">Insecticide (حشرات کش)</option>
                  <option value="Other">Other (دیگر)</option>
                </select>
              </div>
              <button 
                onClick={handleAddProduct}
                className="w-full bg-brand-500 text-white py-5 rounded-full font-black text-lg shadow-xl hover:bg-brand-600 transition-all active:scale-95"
              >
                {isUrdu ? 'ڈیٹا محفوظ کریں' : 'Save & Store Data'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductAdvisor;