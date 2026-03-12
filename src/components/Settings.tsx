import { HardDrive, Save } from 'lucide-react';

export default function Settings() {
  return (
    <div className="max-w-4xl mx-auto p-8">
      <div className="mb-8">
        <h2 className="text-3xl font-bold text-zinc-100 tracking-tight">设置</h2>
        <p className="text-zinc-400 mt-2">
          配置特征缓存和剪映草稿生成的本地路径。
        </p>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-8 shadow-sm">
        <div className="space-y-8">
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-2 flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-emerald-500" />
              特征缓存目录
            </label>
            <input
              type="text"
              readOnly
              value="H:\program\bbb\feature_cache"
              className="block w-full px-4 py-3 border border-zinc-700 rounded-xl bg-zinc-950 text-zinc-400 cursor-not-allowed focus:outline-none"
            />
            <p className="text-xs text-zinc-500 mt-2">
              这里存储了 Faiss 索引文件 (.index) 和时间戳元数据 (.npy)，用于 O(log N) 快速检索。
              要更改此设置，请编辑本地 Python 引擎中的 <code className="text-zinc-400">CACHE_DIR</code> 变量。
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-2 flex items-center gap-2">
              <Save className="w-4 h-4 text-emerald-500" />
              剪映草稿目录
            </label>
            <input
              type="text"
              readOnly
              value="G:\剪影草稿\JianyingPro Drafts"
              className="block w-full px-4 py-3 border border-zinc-700 rounded-xl bg-zinc-950 text-zinc-400 cursor-not-allowed focus:outline-none"
            />
            <p className="text-xs text-zinc-500 mt-2">
              匹配结果将作为新的剪映项目导出到此处。
              要更改此设置，请编辑本地 Python 引擎中的 <code className="text-zinc-400">DRAFT_DIR</code> 变量。
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
