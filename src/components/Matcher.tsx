import React, { useState, useEffect, useRef } from 'react';
import { Upload, Play, CheckCircle2, AlertCircle, Loader2, FolderOpen, Edit2, Trash2, Plus, FileVideo, ServerOff, Server } from 'lucide-react';
import { motion } from 'motion/react';

interface Material {
  id: string;
  name: string;
  video_path: string;
  created_at: number;
}

export default function Matcher() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [selectedMaterialIds, setSelectedMaterialIds] = useState<Set<string>>(new Set());
  const [commentaryPath, setCommentaryPath] = useState('');
  
  const [status, setStatus] = useState<'idle' | 'processing' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [draftPath, setDraftPath] = useState('');
  
  const [isUploadingMat, setIsUploadingMat] = useState(false);
  const [matUploadProgress, setMatUploadProgress] = useState(0);
  const [matUploadPhase, setMatUploadPhase] = useState<'idle' | 'uploading' | 'processing'>('idle');

  const [isUploadingComm, setIsUploadingComm] = useState(false);
  const [commUploadProgress, setCommUploadProgress] = useState(0);
  const [commUploadPhase, setCommUploadPhase] = useState<'idle' | 'uploading' | 'processing'>('idle');

  const [editingMatId, setEditingMatId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  
  const [isEngineConnected, setIsEngineConnected] = useState<boolean | null>(null);

  const matInputRef = useRef<HTMLInputElement>(null);
  const commInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchMaterials();
    // Poll engine status every 3 seconds
    const interval = setInterval(fetchMaterials, 3000);
    return () => clearInterval(interval);
  }, []);

  const fetchMaterials = async () => {
    try {
      const res = await fetch('http://127.0.0.1:8000/api/materials');
      if (res.ok) {
        const data = await res.json();
        setMaterials(data);
        setIsEngineConnected(true);
      } else {
        setIsEngineConnected(false);
      }
    } catch (e) {
      setIsEngineConnected(false);
    }
  };

  const handleUploadMaterial = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    
    setIsUploadingMat(true);
    setStatus('processing');
    setMessage('正在处理素材...');
    
    for (let i = 0; i < e.target.files.length; i++) {
      const file = e.target.files[i];
      const formData = new FormData();
      formData.append('file', file);
      formData.append('name', file.name.split('.')[0]); // Default name is filename without ext
      
      setMatUploadPhase('uploading');
      setMatUploadProgress(0);
      setMessage(`正在上传素材 (${i + 1}/${e.target.files.length}): ${file.name}`);
      
      try {
        await new Promise((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', 'http://127.0.0.1:8000/api/materials/upload');
          
          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable) {
              const percent = Math.round((event.loaded / event.total) * 100);
              setMatUploadProgress(percent);
              if (percent === 100) {
                setMatUploadPhase('processing');
                setMessage(`正在提取特征 (${i + 1}/${e.target.files.length}): ${file.name}，这可能需要一些时间...`);
              }
            }
          };
          
          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve(JSON.parse(xhr.responseText));
            } else {
              try {
                const err = JSON.parse(xhr.responseText);
                reject(new Error(err.detail || '上传失败'));
              } catch (e) {
                reject(new Error('上传失败'));
              }
            }
          };
          
          xhr.onerror = () => reject(new Error('网络错误，上传失败'));
          xhr.send(formData);
        });
      } catch (err) {
        setStatus('error');
        setMessage(err instanceof Error ? err.message : '上传发生错误');
        setIsUploadingMat(false);
        setMatUploadPhase('idle');
        return;
      }
    }
    
    await fetchMaterials();
    setIsUploadingMat(false);
    setMatUploadPhase('idle');
    setStatus('idle');
    setMessage('素材特征提取完成！');
    if (matInputRef.current) matInputRef.current.value = '';
  };

  const handleUploadCommentary = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    
    setIsUploadingComm(true);
    setStatus('processing');
    setCommUploadPhase('uploading');
    setCommUploadProgress(0);
    setMessage('正在上传解说视频...');
    
    const formData = new FormData();
    formData.append('file', file);
    
    try {
      const data = await new Promise<any>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', 'http://127.0.0.1:8000/api/upload_commentary');
        
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            const percent = Math.round((event.loaded / event.total) * 100);
            setCommUploadProgress(percent);
            if (percent === 100) {
              setCommUploadPhase('processing');
              setMessage('正在处理解说视频...');
            }
          }
        };
        
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(JSON.parse(xhr.responseText));
          } else {
            try {
              const err = JSON.parse(xhr.responseText);
              reject(new Error(err.detail || '上传失败'));
            } catch (e) {
              reject(new Error('上传失败'));
            }
          }
        };
        
        xhr.onerror = () => reject(new Error('网络错误，上传失败'));
        xhr.send(formData);
      });
      
      setCommentaryPath(data.path);
      setStatus('idle');
      setMessage('解说视频上传成功！');
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : '上传发生错误');
    } finally {
      setIsUploadingComm(false);
      setCommUploadPhase('idle');
      if (commInputRef.current) commInputRef.current.value = '';
    }
  };

  const handleDeleteMaterial = async (id: string) => {
    if (!confirm('确定要删除这个素材特征吗？')) return;
    try {
      await fetch(`http://127.0.0.1:8000/api/materials/${id}`, { method: 'DELETE' });
      setMaterials(materials.filter(m => m.id !== id));
      const newSelected = new Set(selectedMaterialIds);
      newSelected.delete(id);
      setSelectedMaterialIds(newSelected);
    } catch (e) {
      alert('删除失败');
    }
  };

  const handleRenameMaterial = async (id: string) => {
    try {
      await fetch(`http://127.0.0.1:8000/api/materials/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: editName }),
      });
      setMaterials(materials.map(m => m.id === id ? { ...m, name: editName } : m));
      setEditingMatId(null);
    } catch (e) {
      alert('重命名失败');
    }
  };

  const toggleMaterialSelection = (id: string) => {
    const newSelected = new Set(selectedMaterialIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedMaterialIds(newSelected);
  };

  const handleMatch = async () => {
    if (selectedMaterialIds.size === 0) {
      setStatus('error');
      setMessage('请至少选择一个原素材。');
      return;
    }
    if (!commentaryPath) {
      setStatus('error');
      setMessage('请上传解说视频。');
      return;
    }

    setStatus('processing');
    setMessage('正在匹配多段素材并生成剪映草稿...');

    try {
      const response = await fetch('http://127.0.0.1:8000/api/match_multi', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          material_ids: Array.from(selectedMaterialIds),
          commentary_video: commentaryPath,
        }),
      });

      if (!response.ok) {
        let errorDetail = '';
        try {
          const errorData = await response.json();
          errorDetail = errorData.detail ? `: ${errorData.detail}` : '';
        } catch (e) {}
        throw new Error(`引擎处理失败${errorDetail}`);
      }

      const data = await response.json();
      setStatus('success');
      setMessage('匹配完成！草稿生成成功。');
      setDraftPath(data.draft_path);
    } catch (err) {
      setStatus('error');
      if (err instanceof TypeError && err.message === 'Failed to fetch') {
        setMessage('无法连接到本地引擎 (Failed to fetch)。请确保 Python 引擎已在后台运行。');
      } else {
        setMessage(err instanceof Error ? err.message : '发生未知错误。');
      }
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-8">
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold text-zinc-100 tracking-tight">智能视频匹配器</h2>
            <p className="text-zinc-400 mt-2">
              上传您的原素材建立特征库，支持多选原素材进行匹配，特征自动缓存方便下次复用。
            </p>
          </div>
          <div className={`flex items-center gap-2 px-4 py-2 rounded-full border ${isEngineConnected ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
            {isEngineConnected ? <Server className="w-4 h-4" /> : <ServerOff className="w-4 h-4" />}
            <span className="text-sm font-medium">{isEngineConnected ? '引擎已连接' : '引擎未连接'}</span>
          </div>
        </div>
      </div>

      {isEngineConnected === false && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 bg-red-500/10 border border-red-500/20 rounded-2xl p-6 flex items-start gap-4"
        >
          <AlertCircle className="w-6 h-6 text-red-400 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-lg font-semibold text-red-400 mb-2">无法连接到本地 Python 引擎</h3>
            <p className="text-zinc-300 text-sm mb-4">
              系统检测到本地引擎未运行或发生错误。请按照以下步骤检查：
            </p>
            <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-400">
              <li>确保您已经在终端（黑框）中运行了 <code className="bg-black/30 px-1.5 py-0.5 rounded text-red-300">python engine.py</code>。</li>
              <li>确保您已经安装了最新的依赖包：<code className="bg-black/30 px-1.5 py-0.5 rounded text-red-300">pip install python-multipart</code>。</li>
              <li>检查终端中是否有报错信息（例如缺少模块、路径不存在等）。</li>
            </ol>
          </div>
        </motion.div>
      )}

      <div className={`transition-opacity duration-300 ${isEngineConnected === false ? 'opacity-50 pointer-events-none' : 'opacity-100'}`}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* 素材库区域 */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 flex flex-col h-[400px]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-zinc-100 flex items-center gap-2">
                <FolderOpen className="w-5 h-5 text-emerald-500" />
                原素材特征库
              </h3>
              <button
                onClick={() => matInputRef.current?.click()}
                disabled={isUploadingMat}
                className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
              >
                {isUploadingMat ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                上传新素材
              </button>
              <input
                type="file"
                multiple
                accept="video/*"
                className="hidden"
                ref={matInputRef}
                onChange={handleUploadMaterial}
              />
            </div>
            
            {isUploadingMat && (
              <div className="mb-4 bg-zinc-950 border border-zinc-800 rounded-xl p-4 shrink-0">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-zinc-300">
                    {matUploadPhase === 'uploading' ? '正在上传...' : '正在提取特征...'}
                  </span>
                  <span className="text-emerald-400 font-medium">{matUploadProgress}%</span>
                </div>
                <div className="w-full bg-zinc-800 rounded-full h-2 overflow-hidden">
                  <motion.div 
                    className={`h-full ${matUploadPhase === 'uploading' ? 'bg-emerald-500' : 'bg-blue-500'}`}
                    initial={{ width: 0 }}
                    animate={{ width: `${matUploadProgress}%` }}
                    transition={{ duration: 0.2 }}
                  />
                </div>
                {matUploadPhase === 'processing' && (
                  <p className="text-xs text-zinc-500 mt-2 flex items-center gap-1">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    AI 正在分析视频画面，请耐心等待
                  </p>
                )}
              </div>
            )}

            <div className="flex-1 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
              {materials.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-zinc-500">
                  <FileVideo className="w-12 h-12 mb-2 opacity-20" />
                  <p className="text-sm">暂无素材，请先上传</p>
                </div>
              ) : (
                materials.map(mat => (
                  <div 
                    key={mat.id}
                    className={`flex items-center justify-between p-3 rounded-xl border transition-colors ${selectedMaterialIds.has(mat.id) ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'}`}
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <input 
                        type="checkbox" 
                        checked={selectedMaterialIds.has(mat.id)}
                        onChange={() => toggleMaterialSelection(mat.id)}
                        className="w-4 h-4 rounded border-zinc-700 bg-zinc-900 text-emerald-500 focus:ring-emerald-500/20"
                      />
                      {editingMatId === mat.id ? (
                        <input
                          type="text"
                          value={editName}
                          onChange={e => setEditName(e.target.value)}
                          onBlur={() => handleRenameMaterial(mat.id)}
                          onKeyDown={e => e.key === 'Enter' && handleRenameMaterial(mat.id)}
                          className="flex-1 bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-sm text-zinc-100 focus:outline-none focus:border-emerald-500"
                          autoFocus
                        />
                      ) : (
                        <span className="text-sm text-zinc-300 truncate" title={mat.name}>{mat.name}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 ml-4">
                      <button 
                        onClick={() => { setEditingMatId(mat.id); setEditName(mat.name); }}
                        className="p-1.5 text-zinc-500 hover:text-zinc-300 transition-colors"
                        title="重命名"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button 
                        onClick={() => handleDeleteMaterial(mat.id)}
                        className="p-1.5 text-zinc-500 hover:text-red-400 transition-colors"
                        title="删除"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* 解说视频区域 */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 flex flex-col h-[400px]">
            <h3 className="text-lg font-semibold text-zinc-100 flex items-center gap-2 mb-4">
              <Play className="w-5 h-5 text-emerald-500" />
              解说视频
            </h3>
            
            <div className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-zinc-800 rounded-xl bg-zinc-950/50 p-6 text-center">
              {isUploadingComm ? (
                <div className="w-full max-w-xs">
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-zinc-300">
                      {commUploadPhase === 'uploading' ? '正在上传...' : '正在处理...'}
                    </span>
                    <span className="text-emerald-400 font-medium">{commUploadProgress}%</span>
                  </div>
                  <div className="w-full bg-zinc-800 rounded-full h-2 overflow-hidden mb-4">
                    <motion.div 
                      className={`h-full ${commUploadPhase === 'uploading' ? 'bg-emerald-500' : 'bg-blue-500'}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${commUploadProgress}%` }}
                      transition={{ duration: 0.2 }}
                    />
                  </div>
                  <p className="text-xs text-zinc-500 flex items-center justify-center gap-1">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    {commUploadPhase === 'uploading' ? '正在传输文件' : '正在解析音频'}
                  </p>
                </div>
              ) : commentaryPath ? (
                <div className="flex flex-col items-center">
                  <div className="w-16 h-16 rounded-full bg-emerald-500/20 flex items-center justify-center mb-4">
                    <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                  </div>
                  <p className="text-zinc-300 font-medium mb-2">解说视频已准备就绪</p>
                  <p className="text-xs text-zinc-500 break-all max-w-[250px] mb-6">{commentaryPath}</p>
                  <button
                    onClick={() => setCommentaryPath('')}
                    className="text-sm text-zinc-400 hover:text-zinc-200 underline"
                  >
                    重新上传
                  </button>
                </div>
              ) : (
                <>
                  <div className="w-16 h-16 rounded-full bg-zinc-900 flex items-center justify-center mb-4">
                    <Upload className="w-8 h-8 text-zinc-500" />
                  </div>
                  <p className="text-zinc-400 text-sm mb-6">上传包含解说声音的视频文件</p>
                  <button
                    onClick={() => commInputRef.current?.click()}
                    disabled={isUploadingComm}
                    className="flex items-center gap-2 px-6 py-2.5 bg-zinc-100 text-zinc-900 hover:bg-white rounded-xl font-medium transition-colors disabled:opacity-50"
                  >
                    {isUploadingComm ? <Loader2 className="w-5 h-5 animate-spin" /> : '选择文件'}
                  </button>
                  <input
                    type="file"
                    accept="video/*"
                    className="hidden"
                    ref={commInputRef}
                    onChange={handleUploadCommentary}
                  />
                </>
              )}
            </div>
          </div>
        </div>

        {/* 状态与操作区域 */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex-1 w-full">
              {status !== 'idle' && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex items-start gap-3 p-4 rounded-xl ${
                    status === 'processing' ? 'bg-blue-500/10 border border-blue-500/20' :
                    status === 'success' ? 'bg-emerald-500/10 border border-emerald-500/20' :
                    'bg-red-500/10 border border-red-500/20'
                  }`}
                >
                  {status === 'processing' && <Loader2 className="w-5 h-5 text-blue-400 animate-spin shrink-0 mt-0.5" />}
                  {status === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />}
                  {status === 'error' && <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />}
                  
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium ${
                      status === 'processing' ? 'text-blue-400' :
                      status === 'success' ? 'text-emerald-400' :
                      'text-red-400'
                    }`}>
                      {message}
                    </p>
                    {status === 'success' && draftPath && (
                      <div className="mt-2 p-2 bg-black/20 rounded-lg border border-emerald-500/10">
                        <p className="text-xs text-emerald-500/70 mb-1">草稿已保存至：</p>
                        <p className="text-xs text-emerald-400 font-mono break-all select-all">{draftPath}</p>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </div>

            <button
              onClick={handleMatch}
              disabled={status === 'processing' || isUploadingMat || isUploadingComm || selectedMaterialIds.size === 0 || !commentaryPath}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-8 py-4 bg-emerald-500 hover:bg-emerald-400 disabled:bg-zinc-800 disabled:text-zinc-500 text-zinc-950 rounded-xl font-bold transition-all shrink-0"
            >
              {status === 'processing' ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  处理中...
                </>
              ) : (
                <>
                  <Play className="w-5 h-5" />
                  开始多素材匹配
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
