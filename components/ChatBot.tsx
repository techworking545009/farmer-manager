import React, { useState, useRef, useEffect } from 'react';
import { X, Send, Bot, User, Loader2, Sparkles, Mic, Square, Volume2, ExternalLink, Camera, Image as ImageIcon, Trash2 } from 'lucide-react';
import { GoogleGenAI } from "@google/genai";
import { AppState, Language } from '../types';
import { useTranslation } from '../i18n';

interface Message {
  role: 'user' | 'model';
  text: string;
  isAudio?: boolean;
  hasImage?: boolean;
  groundingChunks?: any[];
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  state: AppState;
  language: Language;
}

const ChatBot: React.FC<Props> = ({ isOpen, onClose, state, language }) => {
  const { t } = useTranslation(language);
  const [messages, setMessages] = useState<Message[]>([
    { role: 'model', text: t('chat_welcome') }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  
  // Image handling
  const [selectedImage, setSelectedImage] = useState<{ data: string, mimeType: string } | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  
  const isUrdu = language === 'ur';

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  useEffect(() => {
    if (isRecording) {
      timerRef.current = window.setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
      setRecordingDuration(0);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [isRecording]);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage({
          data: (reader.result as string).split(',')[1],
          mimeType: file.type
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      alert(isUrdu ? "آپ کا براؤزر مائیکروفون کو سپورٹ نہیں کرتا۔" : "Your browser does not support microphone access.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = () => {
          const base64Audio = (reader.result as string).split(',')[1];
          handleSend(undefined, base64Audio, mimeType);
        };
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err: any) {
      setIsRecording(false);
      alert(err.message);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleSend = async (textOverride?: string, audioBase64?: string, audioMimeType?: string) => {
    const messageText = textOverride || input.trim();
    if (!messageText && !audioBase64 && !selectedImage || isLoading) return;

    const currentImage = selectedImage;
    if (!audioBase64) {
        setInput('');
        setSelectedImage(null);
    }
    
    const newUserMessage: Message = { 
      role: 'user', 
      text: audioBase64 
        ? (isUrdu ? "🎤 صوتی پیغام" : "🎤 Voice Message") 
        : currentImage 
            ? (messageText || (isUrdu ? "🖼️ تصویر کا معائنہ" : "🖼️ Image Inspection"))
            : messageText,
      isAudio: !!audioBase64,
      hasImage: !!currentImage
    };

    setMessages(prev => [...prev, newUserMessage]);
    setIsLoading(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      const totalExpenses = state.expenses.reduce((acc, curr) => acc + curr.amount, 0);
      const totalSales = state.sales.reduce((acc, curr) => acc + curr.totalAmount, 0);
      const profit = totalSales - totalExpenses;
      const targetLangName = language === 'ur' ? 'Urdu' : 'English';
      const country = state.settings.country || "General Region";

      const systemInstruction = `
        You are a world-class Agricultural Expert and Financial Advisor named "AgriAdvisor PRO". 
        Your goal is to help ${state.settings.userName} manage their farm "${state.settings.farmName}".
        Region: ${country}. Language: ${targetLangName}.

        CROP VISION CAPABILITY:
        If the user provides an image:
        1. Diagnose the health of the crop shown.
        2. Identify specific diseases, pests, or nutrient deficiencies.
        3. Recommend specific fertilizers, insecticides, or pesticides suitable for ${country}.
        4. Provide application instructions.
        5. If the image is unclear, ask for a better close-up of leaves or stems.

        FINANCIAL CONTEXT:
        - Total Crops: ${state.crops.length}
        - Expenses: ${totalExpenses}, Revenue: ${totalSales}, Profit: ${profit} ${state.settings.currency}.
      `;

      const contents: any[] = messages.slice(-6).map(m => ({
        role: m.role,
        parts: [{ text: m.text }]
      }));

      const parts: any[] = [];
      if (audioBase64) {
        parts.push({ inlineData: { data: audioBase64, mimeType: audioMimeType || 'audio/webm' } });
      }
      if (currentImage) {
        parts.push({ inlineData: { data: currentImage.data, mimeType: currentImage.mimeType } });
      }
      if (messageText) {
        parts.push({ text: messageText });
      }
      // If image only and no text override
      if (currentImage && !messageText && !audioBase64) {
        parts.push({ text: "Please analyze this crop image and suggest fertilizers or pesticides available in " + country });
      }

      contents.push({ role: 'user', parts });

      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents,
        config: {
          systemInstruction,
          tools: [{ googleSearch: {} }],
          temperature: 0.7,
        },
      });

      const botText = response.text || (isUrdu ? "معذرت، میں ابھی جواب نہیں دے سکتا۔" : "I'm sorry, I couldn't process that.");
      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];

      setMessages(prev => [...prev, { 
        role: 'model', 
        text: botText, 
        groundingChunks: groundingChunks.filter(c => c.web) 
      }]);

    } catch (error) {
      console.error('Chat error:', error);
      setMessages(prev => [...prev, { role: 'model', text: isUrdu ? "سرور سے رابطہ کرنے میں خرابی۔" : "Error connecting to service." }]);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[110] lg:z-[90]" onClick={onClose} />
      <div 
        className={`fixed top-0 bottom-0 w-full sm:w-[500px] bg-white dark:bg-zinc-900 shadow-2xl z-[120] flex flex-col transition-transform duration-500 transform ${
          isUrdu ? 'left-0' : 'right-0'
        } ${isOpen ? 'translate-x-0' : (isUrdu ? '-translate-x-full' : 'translate-x-full')} border-l dark:border-zinc-800 overflow-hidden rounded-l-[2rem] sm:rounded-none`}
      >
        {/* Header */}
        <div className="p-6 bg-gradient-to-br from-green-600 to-emerald-700 text-white flex items-center justify-between shadow-xl relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8 opacity-10 rotate-12 scale-150"><Bot size={120} /></div>
          <div className="flex items-center gap-4 relative z-10">
            <div className="p-3 bg-white/20 backdrop-blur-md rounded-2xl border border-white/30 shadow-inner group">
              <Sparkles size={24} className="group-hover:rotate-12 transition-transform duration-500" />
            </div>
            <div>
              <h2 className={`font-black text-xl tracking-tight ${isUrdu ? 'urdu-font' : ''}`}>{t('chat_title')}</h2>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse shadow-[0_0_10px_rgba(52,211,153,0.8)]" />
                <span className="text-[10px] font-black uppercase tracking-[0.2em] opacity-80">Vision Diagnostic enabled</span>
              </div>
            </div>
          </div>
          <button onClick={onClose} className="p-2.5 hover:bg-white/10 rounded-full transition-all active:scale-90 relative z-10 border border-white/10"><X size={24} /></button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-gray-50 dark:bg-zinc-950 scrollbar-hide">
          {messages.map((m, i) => (
            <div key={i} className={`flex items-start gap-4 ${m.role === 'user' ? (isUrdu ? 'flex-row' : 'flex-row-reverse') : (isUrdu ? 'flex-row-reverse' : 'flex-row')} animate-in fade-in slide-in-from-bottom-2 duration-300`}>
              <div className={`flex-shrink-0 w-10 h-10 rounded-2xl flex items-center justify-center shadow-lg border-2 ${m.role === 'model' ? 'bg-green-600 border-green-500 text-white' : 'bg-white dark:bg-zinc-800 border-gray-100 dark:border-zinc-700 text-gray-700 dark:text-zinc-200'}`}>
                {m.role === 'model' ? <Bot size={20} /> : <User size={20} />}
              </div>
              <div className={`group relative max-w-[85%] space-y-3 px-5 py-4 rounded-3xl text-sm shadow-sm transition-all hover:shadow-md ${m.role === 'model' ? 'bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100 rounded-tl-none border dark:border-zinc-800' : 'bg-gradient-to-br from-green-600 to-emerald-600 text-white rounded-tr-none shadow-green-900/10'} ${isUrdu ? 'urdu-font text-right leading-relaxed' : ''}`}>
                <div className="whitespace-pre-wrap">{m.text}</div>
                {m.groundingChunks && m.groundingChunks.length > 0 && (
                  <div className="pt-3 border-t dark:border-zinc-800 flex flex-col gap-2">
                    <p className="text-[9px] font-black uppercase tracking-widest text-gray-400">Sources & Links</p>
                    <div className="flex flex-wrap gap-2">
                      {m.groundingChunks.map((chunk, idx) => (
                        <a key={idx} href={chunk.web.uri} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 px-2 py-1 bg-gray-100 dark:bg-zinc-800 border dark:border-zinc-700 rounded-lg text-[10px] text-emerald-600 dark:text-emerald-400 font-bold hover:scale-105 transition-all truncate max-w-[140px]"><ExternalLink size={10} />{chunk.web.title || 'Source'}</a>
                      ))}
                    </div>
                  </div>
                )}
                {m.role === 'model' && (
                  <button onClick={() => { const utterance = new SpeechSynthesisUtterance(m.text); utterance.lang = language === 'ur' ? 'ur-PK' : 'en-US'; window.speechSynthesis.speak(utterance); }} className="absolute -bottom-4 right-2 p-1.5 bg-white dark:bg-zinc-800 rounded-lg border dark:border-zinc-700 opacity-0 group-hover:opacity-100 transition-all shadow-sm text-green-600"><Volume2 size={12} /></button>
                )}
              </div>
            </div>
          ))}
          {isLoading && (
            <div className={`flex items-start gap-4 ${isUrdu ? 'flex-row-reverse' : 'flex-row'} animate-pulse`}>
              <div className="w-10 h-10 rounded-2xl bg-green-600 border-2 border-green-500 text-white flex items-center justify-center"><Bot size={20} /></div>
              <div className="px-6 py-4 bg-white dark:bg-zinc-900 rounded-3xl rounded-tl-none border dark:border-zinc-800 flex flex-col gap-3 min-w-[120px]">
                <div className="flex items-center gap-3">
                  <Loader2 size={16} className="animate-spin text-green-600" />
                  <span className={`text-xs font-black uppercase tracking-widest text-gray-400 ${isUrdu ? 'urdu-font' : ''}`}>{isUrdu ? 'مشیر سوچ رہا ہے...' : 'Thinking...'}</span>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-6 bg-white dark:bg-zinc-900 border-t border-gray-100 dark:border-zinc-800 pb-safe relative">
          
          {/* Image Preview Bubble */}
          {selectedImage && (
            <div className="absolute bottom-full left-6 right-6 mb-4 animate-in slide-in-from-bottom-2 duration-300">
               <div className="bg-white dark:bg-zinc-800 p-2 rounded-2xl shadow-xl border dark:border-zinc-700 flex items-center gap-3">
                  <div className="size-16 rounded-xl overflow-hidden border dark:border-zinc-600">
                    <img src={`data:${selectedImage.mimeType};base64,${selectedImage.data}`} alt="Selected" className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1">
                    <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Ready for diagnosis</p>
                    <p className="text-xs font-bold dark:text-zinc-100">Analyzing crop image...</p>
                  </div>
                  <button onClick={() => setSelectedImage(null)} className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-xl transition-all"><Trash2 size={18} /></button>
               </div>
            </div>
          )}

          {isRecording && (
            <div className="mb-4 bg-red-500 text-white p-4 rounded-2xl flex items-center justify-between shadow-lg">
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 bg-white rounded-full animate-ping" />
                <span className="font-mono font-bold">{Math.floor(recordingDuration / 60)}:{(recordingDuration % 60).toString().padStart(2, '0')}</span>
              </div>
              <button onClick={stopRecording} className="p-2 bg-white text-red-500 rounded-full"><Square size={16} fill="currentColor" /></button>
            </div>
          )}

          <div className={`flex items-center gap-3 ${isUrdu ? 'flex-row-reverse' : 'flex-row'}`}>
            <div className="flex gap-1.5">
              <button onClick={() => imageInputRef.current?.click()} className="flex-shrink-0 w-11 h-11 rounded-xl bg-gray-100 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 flex items-center justify-center hover:bg-emerald-50 hover:text-emerald-600 transition-all active:scale-90">
                <Camera size={20} />
                <input type="file" ref={imageInputRef} onChange={handleImageSelect} accept="image/*" className="hidden" />
              </button>
              <button onClick={isRecording ? stopRecording : startRecording} className={`flex-shrink-0 w-11 h-11 rounded-xl flex items-center justify-center transition-all active:scale-90 ${isRecording ? 'bg-red-500 text-white' : 'bg-gray-100 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400'}`}>
                {isRecording ? <Square size={18} fill="currentColor" /> : <Mic size={20} />}
              </button>
            </div>

            <div className={`flex-1 flex items-center gap-2 bg-gray-50 dark:bg-zinc-950 p-1 rounded-xl border border-gray-200 dark:border-zinc-800 focus-within:ring-2 focus-within:ring-emerald-500 transition-all ${isUrdu ? 'flex-row-reverse' : ''}`}>
              <input type="text" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSend()} placeholder={isUrdu ? 'سوال پوچھیں یا تصویر بھیجیں...' : 'Ask or send crop photo...'} className={`flex-1 bg-transparent px-4 py-2.5 text-sm outline-none text-gray-700 dark:text-zinc-100 ${isUrdu ? 'urdu-font text-right' : ''}`} disabled={isRecording} />
              <button onClick={() => handleSend()} disabled={isLoading || isRecording || (!input.trim() && !selectedImage)} className="w-10 h-10 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-30 transition-all active:scale-95 flex items-center justify-center shadow-lg"><Send size={18} /></button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default ChatBot;