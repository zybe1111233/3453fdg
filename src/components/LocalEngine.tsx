import { useState } from 'react';
import { Copy, Check, Terminal, Cpu, Database } from 'lucide-react';
import { pythonEngineCode } from '../pythonEngineCode';
import { motion } from 'motion/react';

export default function LocalEngine() {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(pythonEngineCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="max-w-5xl mx-auto p-8">
      <div className="mb-8">
        <h2 className="text-3xl font-bold text-zinc-100 tracking-tight">本地引擎设置</h2>
        <p className="text-zinc-400 mt-2">
          为了安全高效地使用本地 GPU 处理视频，您需要运行 Python 引擎。
          这将启用 O(log N) Faiss 索引并直接访问您的剪映草稿文件夹。
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
            <h3 className="text-lg font-semibold text-zinc-100 flex items-center gap-2 mb-4">
              <Terminal className="w-5 h-5 text-emerald-500" />
              1. 准备工作
            </h3>
            <ul className="space-y-3 text-sm text-zinc-400">
              <li className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-zinc-600 mt-1.5" />
                已安装 Python 3.9 或更高版本。
              </li>
              <li className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-zinc-600 mt-1.5" />
                推荐使用 NVIDIA GPU (CUDA) 以实现快速的 ResNet50 特征提取。
              </li>
              <li className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-zinc-600 mt-1.5" />
                Windows 电脑上已安装剪映专业版。
              </li>
            </ul>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
            <h3 className="text-lg font-semibold text-zinc-100 flex items-center gap-2 mb-4">
              <Database className="w-5 h-5 text-emerald-500" />
              2. 安装依赖
            </h3>
            <div className="bg-zinc-950 rounded-xl p-4 font-mono text-xs text-emerald-400 overflow-x-auto border border-zinc-800">
              pip install fastapi uvicorn opencv-python numpy torch torchvision faiss-gpu pydantic python-multipart
            </div>
            <p className="text-xs text-zinc-500 mt-3">
              注意：如果没有 NVIDIA GPU，请使用 <code className="text-zinc-300">faiss-cpu</code>。
            </p>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
            <h3 className="text-lg font-semibold text-zinc-100 flex items-center gap-2 mb-4">
              <Cpu className="w-5 h-5 text-emerald-500" />
              3. 运行引擎
            </h3>
            <p className="text-sm text-zinc-400 mb-4">
              将右侧代码保存为名为 <code className="text-zinc-300">engine.py</code> 的文件并运行：
            </p>
            <div className="bg-zinc-950 rounded-xl p-4 font-mono text-xs text-emerald-400 overflow-x-auto border border-zinc-800">
              python engine.py
            </div>
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden flex flex-col h-[700px]">
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800 bg-zinc-900/50">
              <div className="flex gap-2">
                <div className="w-3 h-3 rounded-full bg-red-500/20 border border-red-500/50" />
                <div className="w-3 h-3 rounded-full bg-yellow-500/20 border border-yellow-500/50" />
                <div className="w-3 h-3 rounded-full bg-green-500/20 border border-green-500/50" />
              </div>
              <span className="text-xs font-medium text-zinc-500 font-mono">engine.py</span>
              <button
                onClick={handleCopy}
                className="flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-200 transition-colors bg-zinc-800 hover:bg-zinc-700 px-2.5 py-1.5 rounded-lg"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                {copied ? '已复制！' : '复制代码'}
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-[#0d0d0d] p-4">
              <pre className="text-xs font-mono text-zinc-300">
                <code>{pythonEngineCode}</code>
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
