import React, { useState, useEffect } from 'react';
import { Upload, Search, FileText, ArrowRight, Download } from 'lucide-react';
import { differenceInDays, parseISO } from 'date-fns';
import { Receipt } from '../types';

export default function Dashboard() {
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Form State
  const [itemName, setItemName] = useState('');
  const [price, setPrice] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [warrantyMonths, setWarrantyMonths] = useState('');
  const [tags, setTags] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const [dbConnected, setDbConnected] = useState<boolean | null>(null);

  useEffect(() => {
    fetchReceipts();
    checkHealth();
  }, []);

  const checkHealth = async () => {
    try {
      const res = await fetch('/api/health');
      if (res.ok) {
        const data = await res.json();
        setDbConnected(data.dbConnected);
      }
    } catch (err) {
      console.error('Error checking system health:', err);
    }
  };

  const fetchReceipts = async () => {
    try {
      const res = await fetch('/api/receipts');
      if (!res.ok) throw new Error('Failed to fetch receipts from server.');
      const data = await res.json();
      setReceipts(data);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Error fetching receipts.');
    } finally {
      setLoading(false);
    }
  };

  const [extracting, setExtracting] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      
      // Auto-extract details
      setExtracting(true);
      setError('');
      try {
        const formData = new FormData();
        formData.append('receiptFile', selectedFile);
        
        const res = await fetch('/api/receipts/extract', {
          method: 'POST',
          body: formData,
        });

        if (res.ok) {
          const data = await res.json();
          if (data.itemName && !itemName) setItemName(data.itemName);
          if (data.price && !price) setPrice(data.price.toString());
          if (data.purchaseDate && !purchaseDate) setPurchaseDate(data.purchaseDate);
          if (data.warrantyMonths && !warrantyMonths) setWarrantyMonths(data.warrantyMonths.toString());
        }
      } catch (err: any) {
        console.error('Failed to extract data', err);
        // Don't block upload if extraction fails
      } finally {
        setExtracting(false);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a file');
      return;
    }

    setUploading(true);
    setError('');

    const formData = new FormData();
    formData.append('itemName', itemName);
    formData.append('price', price);
    formData.append('purchaseDate', purchaseDate);
    formData.append('warrantyMonths', warrantyMonths);
    formData.append('tags', tags);
    formData.append('receiptFile', file);

    try {
      const res = await fetch('/api/receipts/upload', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || 'Failed to upload receipt');
      }

      // Reset form and fetch again
      setItemName('');
      setPrice('');
      setPurchaseDate('');
      setWarrantyMonths('');
      setTags('');
      setFile(null);
      (document.getElementById('file-upload') as HTMLInputElement).value = '';
      
      fetchReceipts();
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Error uploading receipt');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this receipt?')) return;
    try {
      const res = await fetch(`/api/receipts/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete');
      fetchReceipts();
    } catch (err) {
      console.error(err);
    }
  };

  const filteredReceipts = receipts.filter(r => 
    r.itemName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const exportToCsv = () => {
    if (receipts.length === 0) return;

    const headers = ['Item Name', 'Price', 'Purchase Date', 'Warranty (Months)', 'Expiry Date', 'Tags'];
    const csvContent = [
      headers.join(','),
      ...receipts.map(r => {
        const row = [
          `"${r.itemName.replace(/"/g, '""')}"`,
          r.price,
          parseISO(r.purchaseDate).toLocaleDateString(),
          r.warrantyMonths,
          parseISO(r.expiryDate).toLocaleDateString(),
          `"${r.tags.join('; ')}"`
        ];
        return row.join(',');
      })
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `receipts_export_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex h-screen w-full bg-white text-zinc-900 font-sans overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 border-r border-zinc-200 flex flex-col p-6 hidden md:flex shrink-0">
        <div className="text-2xl font-black tracking-tighter mb-12">RECEIPT.KPR</div>
        <nav className="flex-1 space-y-1">
          <a href="#" className="flex items-center px-3 py-2 text-sm font-bold bg-zinc-900 text-white rounded-md">Dashboard</a>
          <a href="#" className="flex items-center px-3 py-2 text-sm font-medium text-zinc-500 hover:text-zinc-900">Active Warranties</a>
          <a href="#" className="flex items-center px-3 py-2 text-sm font-medium text-zinc-500 hover:text-zinc-900">Expiring Soon</a>
        </nav>
        <div className="mt-auto">
          <div className="p-4 bg-zinc-100 rounded-xl">
            <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest mb-1">Database Mode</p>
            {dbConnected === null ? (
              <p className="text-sm font-bold text-zinc-500">Checking...</p>
            ) : dbConnected ? (
              <p className="text-sm font-bold text-green-500">MongoDB Connected</p>
            ) : (
              <div>
                <p className="text-sm font-bold text-amber-500">Local Storage Mode</p>
                <p className="text-[10px] font-bold text-zinc-400 mt-1 uppercase leading-snug">Set MONGODB_URI to persist to cloud</p>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col bg-zinc-50 overflow-hidden">
        {/* Header */}
        <header className="h-20 border-b border-zinc-200 bg-white flex items-center justify-between px-8 shrink-0">
          <div className="flex items-center bg-zinc-100 rounded-full px-4 py-2 w-full max-w-md">
            <Search className="w-4 h-4 text-zinc-400" />
            <input 
              type="text" 
              placeholder="Search by item name or tags..." 
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="bg-transparent border-none text-sm focus:ring-0 ml-2 w-full outline-none font-medium"
            />
          </div>
          <div className="flex items-center space-x-4">
            <button 
              onClick={() => {
                const form = document.getElementById('upload-form');
                if (form) form.scrollIntoView({ behavior: 'smooth' });
                // Also focus the first input
                const firstInput = document.getElementById('item-name-input');
                if (firstInput) setTimeout(() => firstInput.focus(), 500);
              }}
              className="px-4 py-2 bg-zinc-900 text-white text-sm font-bold rounded-lg hidden sm:block uppercase tracking-wider"
            >
              + New Receipt
            </button>
            <div className="w-10 h-10 bg-zinc-200 rounded-full flex items-center justify-center font-bold">ME</div>
          </div>
        </header>

        {/* Content Area */}
        <div className="p-8 flex-1 flex flex-col overflow-y-auto">
          <div className="mb-8">
            <h3 className="text-3xl font-black tracking-tighter uppercase mb-1">Digital Receipt Keeper</h3>
            <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Upload receipts, tag them, and never miss a warranty expiry.</p>
          </div>

          {error && (
            <div className="mb-6 bg-red-50 border border-red-200 p-4 rounded-xl">
              <p className="text-sm font-bold text-red-500 uppercase">{error}</p>
              <p className="text-xs font-bold text-red-400 mt-1 uppercase">Check the server logs or ensure environment variables are correctly set in .env</p>
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
            {/* Upload Form */}
            <div id="upload-form" className="bg-white rounded-2xl border border-zinc-200 p-6 h-fit shrink-0 scroll-mt-24">
              <h2 className="text-xl font-black tracking-tighter uppercase mb-6 flex items-center">
                <Upload className="w-5 h-5 mr-2 text-zinc-900" /> Add New Receipt
              </h2>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">Item Name</label>
                  <input id="item-name-input" type="text" required value={itemName} onChange={e => setItemName(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:ring-2 focus:ring-zinc-900 outline-none transition text-sm font-bold"
                    placeholder="e.g. MacBook Pro" />
                </div>
                
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">Price ($)</label>
                  <input type="number" required min="0" step="0.01" value={price} onChange={e => setPrice(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:ring-2 focus:ring-zinc-900 outline-none transition text-sm font-bold font-mono"
                    placeholder="1999.99" />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">Purchase Date</label>
                    <input type="date" required value={purchaseDate} onChange={e => setPurchaseDate(e.target.value)}
                      className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:ring-2 focus:ring-zinc-900 outline-none transition text-sm font-bold font-mono" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">Warranty (Months)</label>
                    <input type="number" required min="1" value={warrantyMonths} onChange={e => setWarrantyMonths(e.target.value)}
                      className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:ring-2 focus:ring-zinc-900 outline-none transition text-sm font-bold font-mono"
                      placeholder="12" />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">Tags (comma separated)</label>
                  <input type="text" value={tags} onChange={e => setTags(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:ring-2 focus:ring-zinc-900 outline-none transition text-sm font-bold"
                    placeholder="electronics, work" />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Receipt Image/PDF</label>
                    {extracting && (
                      <span className="text-[10px] font-bold text-blue-500 uppercase tracking-widest animate-pulse">Extracting with AI...</span>
                    )}
                  </div>
                  <input type="file" id="file-upload" required onChange={handleFileChange} accept=".jpg,.jpeg,.png,.pdf"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg file:mr-4 file:py-1 file:px-3 file:rounded file:border-0 file:text-[10px] file:uppercase file:font-black file:bg-zinc-900 file:text-white hover:file:bg-zinc-800 transition text-sm font-bold cursor-pointer" />
                </div>

                <button type="submit" disabled={uploading}
                  className="w-full bg-zinc-900 hover:bg-zinc-800 text-white font-black uppercase tracking-wider text-sm py-3 rounded-lg transition mt-4 disabled:opacity-50">
                  {uploading ? 'Uploading...' : 'Save Receipt'}
                </button>
              </form>
            </div>

            {/* Receipt Grid */}
            <div className="xl:col-span-2 flex flex-col">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-2xl font-black tracking-tighter uppercase">LATEST UPLOADS</h3>
                <button 
                  onClick={exportToCsv}
                  disabled={receipts.length === 0}
                  className="flex items-center px-3 py-2 bg-white border border-zinc-200 text-zinc-900 font-bold text-[10px] uppercase tracking-widest rounded hover:bg-zinc-50 transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Download className="w-3 h-3 mr-2" />
                  Export CSV
                </button>
              </div>

              {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {[1, 2, 3, 4].map(n => (
                    <div key={n} className="bg-white border border-zinc-200 rounded-2xl flex flex-col overflow-hidden animate-pulse">
                      <div className="h-32 bg-zinc-200"></div>
                      <div className="p-4 flex-1 flex flex-col">
                        <div className="flex justify-between items-start mb-2">
                          <div className="h-5 bg-zinc-200 rounded w-3/4"></div>
                          <div className="h-4 bg-zinc-200 rounded w-12 shrink-0"></div>
                        </div>
                        <div className="flex gap-1 mb-4">
                          <div className="h-4 bg-zinc-200 rounded w-16"></div>
                          <div className="h-4 bg-zinc-200 rounded w-12"></div>
                        </div>
                        <div className="flex justify-between items-end mt-auto pt-4">
                          <div className="w-1/2">
                            <div className="h-2 bg-zinc-200 rounded w-16 mb-2"></div>
                            <div className="h-4 bg-zinc-200 rounded w-24"></div>
                          </div>
                          <div className="w-1/2 flex flex-col items-end">
                            <div className="h-2 bg-zinc-200 rounded w-16 mb-2"></div>
                            <div className="w-24 h-1.5 bg-zinc-200 rounded-full mt-1"></div>
                          </div>
                        </div>
                        <div className="mt-4 pt-4 border-t border-zinc-100 flex justify-between items-center">
                          <div className="h-2 bg-zinc-200 rounded w-24"></div>
                          <div className="flex space-x-3">
                            <div className="h-2 bg-zinc-200 rounded w-12"></div>
                            <div className="h-2 bg-zinc-200 rounded w-10"></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : filteredReceipts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-24 bg-white rounded-2xl border-2 border-dashed border-zinc-200 p-8 text-center">
                  <div className="relative mb-6">
                    <div className="absolute -inset-1 bg-zinc-100 rounded-full blur-lg opacity-50"></div>
                    <div className="relative w-20 h-20 bg-zinc-50 rounded-full border border-zinc-200 flex items-center justify-center">
                      <FileText className="w-10 h-10 text-zinc-300" />
                    </div>
                  </div>
                  <h3 className="text-2xl font-black uppercase text-zinc-900 tracking-tighter mb-2">Vault is Empty</h3>
                  <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest max-w-sm mb-8 leading-relaxed">
                    You haven't uploaded any receipts yet. Add your first purchase to start tracking warranty periods and organizing your assets.
                  </p>
                  <button 
                    onClick={() => {
                      const form = document.getElementById('upload-form');
                      if (form) form.scrollIntoView({ behavior: 'smooth' });
                      const firstInput = document.getElementById('item-name-input');
                      if (firstInput) setTimeout(() => firstInput.focus(), 500);
                    }}
                    className="flex items-center px-6 py-3 bg-zinc-900 text-white font-black text-xs uppercase tracking-widest rounded-lg hover:bg-zinc-800 transition group"
                  >
                    Add First Receipt
                    <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {filteredReceipts.map(receipt => {
                    const daysLeft = differenceInDays(parseISO(receipt.expiryDate), new Date());
                    const isExpired = daysLeft < 0;
                    const isCritical = daysLeft >= 0 && daysLeft < 30;
                    const isWarning = daysLeft >= 30 && daysLeft < 90;
                    const isGood = daysLeft >= 90;
                    
                    return (
                    <div key={receipt._id} className={`bg-white border rounded-2xl flex flex-col overflow-hidden ${isExpired || isCritical ? 'border-red-200' : 'border-zinc-200'}`}>
                      <div className="h-32 bg-zinc-200 flex items-center justify-center text-zinc-400 relative group">
                        <img 
                          src={receipt.imageUrl} 
                          alt={receipt.itemName}
                          className="w-full h-full object-cover"
                          loading="lazy"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = 'https://placehold.co/600x400/e4e4e7/a1a1aa?text=Document';
                          }}
                        />
                        {isExpired && (
                          <div className="absolute inset-0 bg-red-500/10 flex items-center justify-center">
                            <span className="px-3 py-1 bg-red-500 text-white font-black text-[10px] tracking-widest rounded-full uppercase">EXPIRED</span>
                          </div>
                        )}
                        {isCritical && (
                          <div className="absolute inset-0 bg-red-500/10 flex items-center justify-center">
                            <span className="px-3 py-1 bg-red-500 text-white font-black text-[10px] tracking-widest rounded-full uppercase">EXPIRING SOON</span>
                          </div>
                        )}
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                           <a href={receipt.imageUrl} target="_blank" rel="noopener noreferrer" className="bg-white text-zinc-900 px-4 py-2 rounded font-black text-xs uppercase hover:bg-zinc-100 transition">View Receipt Image</a>
                        </div>
                      </div>
                      
                      <div className="p-4 flex-1 flex flex-col">
                        <div className="flex justify-between items-start mb-2">
                          <h4 className="font-black text-lg leading-tight uppercase line-clamp-1 tracking-tighter">{receipt.itemName}</h4>
                          <span className="px-2 py-1 bg-zinc-100 text-[10px] font-black rounded uppercase tracking-widest ml-2 shrink-0">
                            ${receipt.price.toFixed(2)}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1 mb-4">
                          {receipt.tags.map((tag, idx) => (
                            <span key={idx} className="px-2 py-0.5 bg-zinc-100 text-[10px] font-black rounded uppercase tracking-widest">
                              {tag}
                            </span>
                          ))}
                        </div>
                        
                        <div className="flex justify-between items-end mt-auto pt-4">
                          <div>
                            <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Warranty Ends</p>
                            <p className="font-mono text-sm font-bold uppercase">{parseISO(receipt.expiryDate).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })}</p>
                          </div>
                          <div className="text-right">
                            <p className={`text-[10px] font-bold uppercase tracking-widest ${isExpired || isCritical ? 'text-red-500' : isWarning ? 'text-yellow-500' : 'text-green-500'}`}>
                              {isExpired ? 'Expired' : `${daysLeft} Days Left`}
                            </p>
                            <div className="w-24 h-1.5 bg-zinc-100 rounded-full mt-1 overflow-hidden">
                              <div 
                                className={`h-full ${isExpired || isCritical ? 'bg-red-500' : isWarning ? 'bg-yellow-500' : 'bg-green-500'}`} 
                                style={{ width: `${isExpired ? 100 : Math.max(5, Math.min(100, (daysLeft / (receipt.warrantyMonths * 30)) * 100))}%` }}
                              ></div>
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 pt-4 border-t border-zinc-100 flex justify-between items-center">
                          <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Purchased {parseISO(receipt.purchaseDate).toLocaleDateString()}</p>
                          <div className="flex space-x-3">
                            <a 
                              href={receipt.imageUrl} target="_blank" rel="noopener noreferrer"
                              className="text-[10px] font-black text-zinc-900 uppercase tracking-widest hover:text-zinc-600 transition"
                            >
                              Details
                            </a>
                            <button 
                              onClick={() => handleDelete(receipt._id)}
                              className="text-[10px] font-black text-red-500 uppercase tracking-widest hover:text-red-700 transition"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )})}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <div className="fixed bottom-4 right-6 text-[10px] font-bold text-zinc-900/30 uppercase tracking-widest pointer-events-none z-50">
        Created by Shaquib Devloper
      </div>
    </div>
  );
}
