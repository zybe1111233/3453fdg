import { Film, Settings, TerminalSquare, Video } from 'lucide-react';
import { clsx } from 'clsx';
import { useState, useEffect } from 'react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export default function Sidebar({ activeTab, setActiveTab }: SidebarProps) {
  const [engineStatus, setEngineStatus] = useState<'checking' | 'online' | 'offline'>('checking');

  useEffect(() => {
    const checkEngine = async () => {
      try {
        const res = await fetch('http://127.0.0.1:8000/');
        if (res.ok) {
          setEngineStatus('online');
        } else {
          setEngineStatus('offline');
        }
      } catch (e) {
        setEngineStatus('offline');
      }
    };

    checkEngine();
    const interval = setInterval(checkEngine, 5000);
    return () => clearInterval(interval);
  }, []);
  const tabs = [
    { id: 'matcher', label: '视频匹配器', icon: Video },
    { id: 'engine', label: '本地引擎设置', icon: TerminalSquare },
    { id: 'settings', label: '设置', icon: Settings },
  ];

  return (
    <div className="w-64 bg-zinc-900 border-r border-zinc-800 h-screen flex flex-col">
      <div className="p-6 flex items-center gap-3">
        <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center">
          <Film className="w-5 h-5 text-zinc-900" />
        </div>
        <h1 className="text-lg font-semibold text-zinc-100">匹配大师 Pro</h1>
      </div>

      <nav className="flex-1 px-4 py-4 space-y-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={clsx(
                'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                isActive
                  ? 'bg-emerald-500/10 text-emerald-400'
                  : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'
              )}
            >
              <Icon className="w-5 h-5" />
              {tab.label}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-zinc-800">
        <div className="bg-zinc-800/50 rounded-lg p-3">
          <div className="flex items-center gap-2 mb-1">
            <div className={clsx(
              "w-2 h-2 rounded-full",
              engineStatus === 'checking' && "bg-yellow-500 animate-pulse",
              engineStatus === 'online' && "bg-emerald-500",
              engineStatus === 'offline' && "bg-red-500"
            )} />
            <span className="text-xs font-medium text-zinc-300">引擎状态</span>
          </div>
          <p className="text-[10px] text-zinc-500">
            {engineStatus === 'checking' && '正在检查本地连接...'}
            {engineStatus === 'online' && '已连接到本地 GPU 引擎'}
            {engineStatus === 'offline' && '未连接。请运行 engine.py'}
          </p>
        </div>
      </div>
    </div>
  );
}
