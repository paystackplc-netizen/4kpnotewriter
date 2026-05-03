import React, { useState, useRef, useEffect } from "react";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Copy, Send, Check } from "lucide-react";

const queryClient = new QueryClient();

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

function Home() {
  const [messages, setMessages] = useState<Message[]>([
    { id: "msg-0", role: "assistant", content: "hey... what's on your mind?" },
  ]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleTextareaInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    if (textareaRef.current) {
      textareaRef.current.style.height = "52px";
      const scrollHeight = textareaRef.current.scrollHeight;
      textareaRef.current.style.height = `${Math.min(Math.max(scrollHeight, 52), 120)}px`;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || isStreaming) return;

    setInput("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "52px";
    }

    const userMessage: Message = { id: `msg-${Date.now()}`, role: "user", content: text };
    setMessages((prev) => [...prev, userMessage]);
    
    const assistantId = `msg-${Date.now() + 1}`;
    setMessages((prev) => [...prev, { id: assistantId, role: "assistant", content: "" }]);
    setIsStreaming(true);

    try {
      const history = messages.map(m => ({ role: m.role, content: m.content }));
      const response = await fetch('/api/humanize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, history }),
      });

      if (!response.body) throw new Error("No response body");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const parsed = JSON.parse(line.slice(6));
              if (parsed.content) {
                setMessages(prev => prev.map(m => 
                  m.id === assistantId ? { ...m, content: m.content + parsed.content } : m
                ));
              }
              if (parsed.done) {
                // Finalize
              }
            } catch (e) {
              // Ignore parse errors for incomplete chunks
            }
          }
        }
      }
    } catch (error) {
      console.error("Streaming error:", error);
    } finally {
      setIsStreaming(false);
    }
  };

  return (
    <div className="flex flex-col h-[100dvh] w-full bg-[#0a0a0a] text-gray-200 overflow-hidden">
      {/* Header */}
      <header className="flex-none p-6 border-b border-[#262626] flex flex-col justify-center items-center text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-white mb-1">
          <span className="text-[#4ade80]">4</span>kpnote
        </h1>
        <p className="text-xs text-gray-500 uppercase tracking-widest font-mono">human communication engine</p>
      </header>

      {/* Chat Area */}
      <main className="flex-1 overflow-y-auto hide-scrollbar p-6 space-y-6">
        <div className="max-w-2xl mx-auto w-full space-y-8 pb-4">
          {messages.map((message, i) => (
            <div 
              key={message.id} 
              className={`flex ${message.role === "user" ? "justify-end" : "justify-start"} animate-fade-in-up`}
              style={{ animationDelay: `${i === 0 ? 0 : 0.05}s` }}
            >
              <div 
                className={`relative group max-w-[85%] sm:max-w-[75%] px-5 py-4 rounded-2xl ${
                  message.role === "user" 
                    ? "bg-[#262626] text-white rounded-br-sm" 
                    : "bg-[#141414] border border-[#262626] text-gray-300 rounded-bl-sm"
                }`}
              >
                <div className="whitespace-pre-wrap leading-relaxed text-[15px]">
                  {message.content}
                  {isStreaming && message.role === "assistant" && i === messages.length - 1 && (
                    <span className="pulsing-cursor"></span>
                  )}
                </div>

                {message.role === "assistant" && message.content && (
                  <button
                    onClick={() => handleCopy(message.id, message.content)}
                    className="absolute -right-10 top-2 p-2 rounded-full text-gray-600 hover:text-white hover:bg-[#262626] transition-all opacity-0 group-hover:opacity-100"
                    title="Copy to clipboard"
                  >
                    {copiedId === message.id ? <Check size={14} className="text-[#4ade80]" /> : <Copy size={14} />}
                  </button>
                )}
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
      </main>

      {/* Input Area */}
      <footer className="flex-none p-4 pb-6 sm:p-6 sm:pb-8 bg-gradient-to-t from-[#0a0a0a] to-transparent">
        <div className="max-w-2xl mx-auto w-full relative flex items-end gap-3">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={handleTextareaInput}
            onKeyDown={handleKeyDown}
            placeholder="What needs to be said?"
            disabled={isStreaming}
            className="flex-1 w-full bg-[#141414] border border-[#262626] rounded-2xl px-5 py-3.5 text-[15px] text-white placeholder-gray-600 focus:outline-none focus:border-[#4ade80] transition-colors resize-none overflow-y-auto hide-scrollbar disabled:opacity-50 min-h-[52px]"
            style={{ height: "52px" }}
          />
          <button
            onClick={sendMessage}
            disabled={!input.trim() || isStreaming}
            className="flex-none w-[52px] h-[52px] rounded-full bg-[#4ade80] hover:bg-[#3bca6b] text-black flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:scale-105 active:scale-95"
          >
            <Send size={20} className="ml-1" />
          </button>
        </div>
        <div className="max-w-2xl mx-auto mt-3 text-center">
          <p className="text-xs text-gray-600">Shift + Enter for new line</p>
        </div>
      </footer>
    </div>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route component={Home} />
    </Switch>
  );
}

function App() {
  // Check if we're in dark mode, but actually enforce our theme regardless via CSS
  useEffect(() => {
    document.documentElement.classList.add("dark");
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
