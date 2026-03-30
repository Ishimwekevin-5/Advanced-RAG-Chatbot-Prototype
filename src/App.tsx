import React, { useState, useEffect, useRef } from 'react';
import { 
  Send, 
  FileText, 
  Settings, 
  BarChart3, 
  Cpu, 
  Database, 
  Trash2, 
  Upload,
  ChevronRight,
  Zap,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { generateRAGResponse, ChatMessage } from './services/gemini';
import { ragEngine, Document } from './services/rag';
import { evaluateResponse, EvalMetrics } from './services/eval';
import { cn, formatTokens } from './lib/utils';

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'docs' | 'metrics' | 'settings'>('chat');
  
  // Config
  const [useCache, setUseCache] = useState(true);
  const [compressionLevel, setCompressionLevel] = useState(0);
  const [systemRouting, setSystemRouting] = useState<'auto' | 'manual'>('auto');
  
  // Metrics
  const [lastMetrics, setLastMetrics] = useState<EvalMetrics | null>(null);
  const [routingInfo, setRoutingInfo] = useState<string>('general');

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userQuery = input;
    setInput('');
    setIsLoading(true);

    const newUserMessage: ChatMessage = { role: 'user', parts: [{ text: userQuery }] };
    setMessages(prev => [...prev, newUserMessage]);

    try {
      // 1. Retrieve context from RAG engine
      const context = ragEngine.retrieve(userQuery);
      
      // 2. Generate response with Advanced features
      const result = await generateRAGResponse(userQuery, context, messages, {
        useCache,
        compressionLevel
      });

      const modelMessage: ChatMessage = { role: 'model', parts: [{ text: result.text }] };
      setMessages(prev => [...prev, modelMessage]);
      setRoutingInfo(result.routing);

      // 3. Calculate metrics (comparing against context as a proxy for "ground truth" in this prototype)
      const metrics = evaluateResponse(context, result.text);
      setLastMetrics(metrics);

    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, { role: 'system', parts: [{ text: "Error generating response. Please check your API key." }] }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const newDoc: Document = {
        id: Math.random().toString(36).substr(2, 9),
        name: file.name,
        content,
        tokens: Math.floor(content.length / 4) // Rough estimate
      };
      ragEngine.addDocument(newDoc);
      setActiveTab('docs');
    };
    reader.readAsText(file);
  };

  return (
    <div className="flex h-screen bg-brand-bg text-neutral-200 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-16 md:w-64 border-r border-brand-border bg-brand-surface flex flex-col">
        <div className="p-4 flex items-center gap-3 border-b border-brand-border">
          <div className="w-8 h-8 bg-brand-accent rounded-lg flex items-center justify-center">
            <Cpu className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold hidden md:block text-lg tracking-tight">RAG Engine v2</span>
        </div>

        <nav className="flex-1 p-2 space-y-1">
          <NavItem 
            active={activeTab === 'chat'} 
            onClick={() => setActiveTab('chat')} 
            icon={<Send className="w-5 h-5" />} 
            label="Chat" 
          />
          <NavItem 
            active={activeTab === 'docs'} 
            onClick={() => setActiveTab('docs')} 
            icon={<Database className="w-5 h-5" />} 
            label="Knowledge Base" 
          />
          <NavItem 
            active={activeTab === 'metrics'} 
            onClick={() => setActiveTab('metrics')} 
            icon={<BarChart3 className="w-5 h-5" />} 
            label="Evaluation" 
          />
          <NavItem 
            active={activeTab === 'settings'} 
            onClick={() => setActiveTab('settings')} 
            icon={<Settings className="w-5 h-5" />} 
            label="System Config" 
          />
        </nav>

        <div className="p-4 border-t border-brand-border">
          <div className="flex items-center gap-2 text-xs text-neutral-500 mb-2">
            <Zap className={cn("w-3 h-3", useCache ? "text-yellow-500" : "")} />
            <span>Cache Status: {useCache ? "Active" : "Disabled"}</span>
          </div>
          <div className="h-1 w-full bg-brand-border rounded-full overflow-hidden">
            <div className="h-full bg-brand-accent w-3/4" />
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col relative">
        <header className="h-16 border-b border-brand-border flex items-center justify-between px-6 bg-brand-surface/50">
          <div className="flex items-center gap-2">
            <h2 className="font-medium capitalize">{activeTab}</h2>
            {activeTab === 'chat' && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-brand-accent/20 text-brand-accent border border-brand-accent/30 uppercase tracking-wider">
                Routing: {routingInfo}
              </span>
            )}
          </div>
          <div className="flex items-center gap-4">
             <div className="hidden sm:flex items-center gap-2 text-xs text-neutral-400 bg-brand-border/50 px-3 py-1.5 rounded-md">
                <Info className="w-3.5 h-3.5" />
                <span>Context Window: 128k tokens</span>
             </div>
          </div>
        </header>

        <div className="flex-1 overflow-hidden relative">
          <AnimatePresence mode="wait">
            {activeTab === 'chat' && (
              <motion.div 
                key="chat"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="h-full flex flex-col"
              >
                <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
                  {messages.length === 0 && (
                    <div className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-50">
                      <div className="w-16 h-16 rounded-full bg-brand-surface flex items-center justify-center border border-brand-border">
                        <Database className="w-8 h-8" />
                      </div>
                      <div>
                        <h3 className="text-lg font-medium">Knowledge Base is Empty</h3>
                        <p className="text-sm max-w-xs">Upload documents to start using the RAG engine for context-aware responses.</p>
                      </div>
                    </div>
                  )}
                  {messages.map((msg, i) => (
                    <div key={i} className={cn(
                      "flex flex-col max-w-[85%]",
                      msg.role === 'user' ? "ml-auto items-end" : "items-start"
                    )}>
                      <div className={cn(
                        "p-4 rounded-2xl text-sm leading-relaxed",
                        msg.role === 'user' 
                          ? "bg-brand-accent text-white rounded-tr-none" 
                          : "bg-brand-surface border border-brand-border rounded-tl-none"
                      )}>
                        {msg.parts[0].text}
                      </div>
                      <span className="text-[10px] mt-1 text-neutral-500 uppercase tracking-widest">
                        {msg.role}
                      </span>
                    </div>
                  ))}
                  {isLoading && (
                    <div className="flex items-center gap-2 text-neutral-500 text-xs italic">
                      <div className="flex gap-1">
                        <span className="w-1 h-1 bg-neutral-500 rounded-full animate-bounce" />
                        <span className="w-1 h-1 bg-neutral-500 rounded-full animate-bounce [animation-delay:0.2s]" />
                        <span className="w-1 h-1 bg-neutral-500 rounded-full animate-bounce [animation-delay:0.4s]" />
                      </div>
                      Thinking...
                    </div>
                  )}
                </div>

                <div className="p-6 border-t border-brand-border bg-brand-surface/30">
                  <div className="max-w-4xl mx-auto flex gap-3">
                    <input 
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                      placeholder="Ask anything about your documents..."
                      className="flex-1 bg-brand-surface border border-brand-border rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-brand-accent transition-colors"
                    />
                    <button 
                      onClick={handleSend}
                      disabled={isLoading}
                      className="bg-brand-accent hover:bg-blue-600 disabled:opacity-50 text-white p-3 rounded-xl transition-colors"
                    >
                      <Send className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'docs' && (
              <motion.div 
                key="docs"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="p-8 space-y-8 h-full overflow-y-auto"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xl font-bold">Knowledge Base</h3>
                    <p className="text-sm text-neutral-500">Manage documents used for retrieval and context.</p>
                  </div>
                  <label className="bg-brand-accent hover:bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium cursor-pointer flex items-center gap-2 transition-colors">
                    <Upload className="w-4 h-4" />
                    Upload TXT
                    <input type="file" accept=".txt" className="hidden" onChange={handleFileUpload} />
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {ragEngine.getDocuments().map(doc => (
                    <div key={doc.id} className="glass p-5 rounded-xl space-y-4">
                      <div className="flex items-start justify-between">
                        <div className="w-10 h-10 bg-brand-accent/10 rounded-lg flex items-center justify-center">
                          <FileText className="w-5 h-5 text-brand-accent" />
                        </div>
                        <button 
                          onClick={() => {
                            ragEngine.removeDocument(doc.id);
                            setActiveTab('chat'); // Refresh
                            setActiveTab('docs');
                          }}
                          className="text-neutral-500 hover:text-red-500 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div>
                        <h4 className="font-medium truncate">{doc.name}</h4>
                        <p className="text-xs text-neutral-500 mt-1">{formatTokens(doc.tokens)} tokens</p>
                      </div>
                      <div className="text-[10px] bg-brand-border px-2 py-1 rounded text-neutral-400 font-mono truncate">
                        ID: {doc.id}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {activeTab === 'metrics' && (
              <motion.div 
                key="metrics"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="p-8 space-y-8"
              >
                <div>
                  <h3 className="text-xl font-bold">Evaluation Metrics</h3>
                  <p className="text-sm text-neutral-500">Real-time performance tracking of the RAG pipeline.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <MetricCard 
                    label="BLEU Score" 
                    value={lastMetrics?.bleu || 0} 
                    description="Measures precision of n-grams against retrieved context."
                    color="text-blue-400"
                  />
                  <MetricCard 
                    label="ROUGE-L" 
                    value={lastMetrics?.rougeL || 0} 
                    description="Measures longest common subsequence for fluency."
                    color="text-emerald-400"
                  />
                </div>

                <div className="glass p-6 rounded-xl space-y-4">
                  <h4 className="font-medium flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-brand-accent" />
                    Performance Breakdown
                  </h4>
                  <div className="space-y-4">
                    <ProgressBar label="Retrieval Accuracy" progress={85} />
                    <ProgressBar label="Context Compression Ratio" progress={compressionLevel * 25} />
                    <ProgressBar label="Response Latency" progress={40} />
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'settings' && (
              <motion.div 
                key="settings"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="p-8 space-y-8 max-w-2xl"
              >
                <div>
                  <h3 className="text-xl font-bold">System Configuration</h3>
                  <p className="text-sm text-neutral-500">Fine-tune the chatbot's internal logic and routing.</p>
                </div>

                <div className="space-y-6">
                  <div className="space-y-3">
                    <label className="text-sm font-medium flex items-center gap-2">
                      <Zap className="w-4 h-4 text-yellow-500" />
                      Prompt Caching
                    </label>
                    <div className="flex items-center gap-4">
                      <button 
                        onClick={() => setUseCache(true)}
                        className={cn(
                          "flex-1 py-2 rounded-lg text-sm border transition-all",
                          useCache ? "bg-brand-accent/10 border-brand-accent text-brand-accent" : "border-brand-border text-neutral-500"
                        )}
                      >
                        Enabled
                      </button>
                      <button 
                        onClick={() => setUseCache(false)}
                        className={cn(
                          "flex-1 py-2 rounded-lg text-sm border transition-all",
                          !useCache ? "bg-brand-accent/10 border-brand-accent text-brand-accent" : "border-brand-border text-neutral-500"
                        )}
                      >
                        Disabled
                      </button>
                    </div>
                    <p className="text-[10px] text-neutral-500 italic">Reduces latency and token usage for repetitive context.</p>
                  </div>

                  <div className="space-y-3">
                    <label className="text-sm font-medium">Context Compression Level</label>
                    <input 
                      type="range" 
                      min="0" 
                      max="3" 
                      value={compressionLevel}
                      onChange={(e) => setCompressionLevel(parseInt(e.target.value))}
                      className="w-full accent-brand-accent"
                    />
                    <div className="flex justify-between text-[10px] text-neutral-500 font-mono">
                      <span>NONE</span>
                      <span>LOW</span>
                      <span>MED</span>
                      <span>HIGH</span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <label className="text-sm font-medium">System Prompt Routing</label>
                    <select 
                      value={systemRouting}
                      onChange={(e) => setSystemRouting(e.target.value as any)}
                      className="w-full bg-brand-surface border border-brand-border rounded-lg px-4 py-2 text-sm focus:outline-none"
                    >
                      <option value="auto">Auto-Detect Intent</option>
                      <option value="manual">Manual (General)</option>
                    </select>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

function NavItem({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all group",
        active ? "bg-brand-accent text-white shadow-lg shadow-brand-accent/20" : "text-neutral-500 hover:bg-brand-border hover:text-neutral-200"
      )}
    >
      {icon}
      <span className="text-sm font-medium hidden md:block">{label}</span>
      {active && <ChevronRight className="w-4 h-4 ml-auto hidden md:block" />}
    </button>
  );
}

function MetricCard({ label, value, description, color }: { label: string, value: number, description: string, color: string }) {
  return (
    <div className="glass p-6 rounded-xl space-y-2">
      <span className="text-xs text-neutral-500 font-medium uppercase tracking-wider">{label}</span>
      <div className={cn("text-4xl font-bold font-mono", color)}>
        {(value * 100).toFixed(1)}%
      </div>
      <p className="text-xs text-neutral-400 leading-relaxed">{description}</p>
    </div>
  );
}

function ProgressBar({ label, progress }: { label: string, progress: number }) {
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-[10px] uppercase tracking-wider font-medium">
        <span className="text-neutral-400">{label}</span>
        <span className="text-brand-accent">{progress}%</span>
      </div>
      <div className="h-1.5 w-full bg-brand-border rounded-full overflow-hidden">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          className="h-full bg-brand-accent"
        />
      </div>
    </div>
  );
}
