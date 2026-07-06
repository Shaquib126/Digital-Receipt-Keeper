import React, { useState, useEffect } from 'react';
import { Upload, Search } from 'lucide-react';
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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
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
            <div className="bg-white rounded-2xl border border-zinc-200 p-6 h-fit">
              <h2 className="text-xl font-black tracking-tighter uppercase mb-6 flex items-center">
                <Upload className="w-5 h-5 mr-2 text-zinc-900" /> Add New Receipt
              </h2>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">Item Name</label>
                  <input type="text" required value={itemName} onChange={e => setItemName(e.target.value)}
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
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">Receipt Image/PDF</label>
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
              <h3 className="text-2xl font-black tracking-tighter uppercase mb-4">LATEST UPLOADS</h3>

              {loading ? (
                <div className="text-center py-12 text-zinc-500 font-bold uppercase tracking-widest text-sm">Loading receipts...</div>
              ) : filteredReceipts.length === 0 ? (
                <div className="text-center py-16 bg-white rounded-2xl border border-zinc-200">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-zinc-100 mb-4">
                    <Upload className="w-6 h-6 text-zinc-400" />
                  </div>
                  <h3 className="text-lg font-black uppercase text-zinc-900 tracking-tighter">No receipts found</h3>
                  <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mt-1">Upload your first receipt to get started.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {filteredReceipts.map(receipt => {
                    const daysLeft = differenceInDays(parseISO(receipt.expiryDate), new Date());
                    const isCritical = daysLeft < 30;
                    const isWarning = daysLeft >= 30 && daysLeft < 90;
                    
                    return (
                    <div key={receipt._id} className={`bg-white border rounded-2xl flex flex-col overflow-hidden ${isCritical ? 'border-red-200' : 'border-zinc-200'}`}>
                      <div className="h-32 bg-zinc-200 flex items-center justify-center text-zinc-400 relative group">
                        <img 
                          src={receipt.imageUrl} 
                          alt={receipt.itemName}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = 'https://placehold.co/600x400/e4e4e7/a1a1aa?text=Document';
                          }}
                        />
                        {isCritical && (
                          <div className="absolute inset-0 bg-red-500/10 flex items-center justify-center">
                            <span className="px-3 py-1 bg-red-500 text-white font-black text-[10px] tracking-widest rounded-full uppercase">CRITICAL ALERT</span>
                          </div>
                        )}
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                           <a href={receipt.imageUrl} target="_blank" rel="noopener noreferrer" className="bg-white text-zinc-900 px-4 py-2 rounded font-black text-xs uppercase hover:bg-zinc-100 transition">View Full Receipt</a>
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
                            <p className={`text-[10px] font-bold uppercase tracking-widest ${isCritical ? 'text-red-500' : isWarning ? 'text-yellow-500' : 'text-green-500'}`}>
                              {daysLeft < 0 ? 'Expired' : `${daysLeft} Days Left`}
                            </p>
                            <div className="w-24 h-1.5 bg-zinc-100 rounded-full mt-1 overflow-hidden">
                              <div 
                                className={`h-full ${isCritical ? 'bg-red-500' : isWarning ? 'bg-yellow-500' : 'bg-green-500'}`} 
                                style={{ width: `${Math.max(5, Math.min(100, (daysLeft / (receipt.warrantyMonths * 30)) * 100))}%` }}
                              ></div>
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 pt-4 border-t border-zinc-100 flex justify-between items-center">
                          <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Purchased {parseISO(receipt.purchaseDate).toLocaleDateString()}</p>
                          <button 
                            onClick={() => handleDelete(receipt._id)}
                            className="text-[10px] font-black text-red-500 uppercase tracking-widest hover:text-red-700 transition"
                          >
                            Delete
                          </button>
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
    </div>
  );
}
