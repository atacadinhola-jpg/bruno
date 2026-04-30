import { useState, useEffect } from 'react';
import { 
  collection, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  query, 
  orderBy, 
  serverTimestamp 
} from 'firebase/firestore';
import { db, auth, loginWithGoogle, handleFirestoreError, OperationType } from '../lib/firebase';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { Plus, Trash2, Edit2, Save, LogOut, ChevronUp, ChevronDown, Store, Zap, ShoppingCart } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface Product {
  id: string;
  name: string;
  price: string;
  image: string;
  order: number;
  imageScale?: number;
}

export default function AdminPanel({ onBack, initialEditId, autoOpenAdd }: { onBack: () => void, initialEditId?: string | null, autoOpenAdd?: boolean }) {
  const [user, setUser] = useState<User | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [isAdding, setIsAdding] = useState(autoOpenAdd || false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(initialEditId || null);
  const [formData, setFormData] = useState({ name: '', price: '', image: '', order: 0, imageScale: 100 });
  const [marqueeText, setMarqueeText] = useState('');
  const [isUpdatingMarquee, setIsUpdatingMarquee] = useState(false);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (u) => setUser(u));
    
    // Fetch Settings
    const unsubSettings = onSnapshot(doc(db, 'settings', 'global'), (doc) => {
      if (doc.exists()) {
        setMarqueeText(doc.data().marqueeText);
      }
    });

    const q = query(collection(db, 'products'), orderBy('order', 'asc'));
    const unsubProducts = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
      setProducts(docs);
      
      // Handle initial edit target or auto-add
      if (initialEditId && docs.length > 0) {
        const target = docs.find(p => p.id === initialEditId);
        if (target) {
          setEditingId(target.id);
          setFormData({ 
            name: target.name, 
            price: target.price, 
            image: target.image, 
            order: target.order,
            imageScale: target.imageScale || 100
          });
          setIsAdding(false);
        }
      } else if (autoOpenAdd) {
        setIsAdding(true);
        setEditingId(null);
        setFormData({ name: '', price: '', image: '', order: docs.length, imageScale: 100 });
      }
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'products');
    });

    return () => {
      unsubAuth();
      unsubProducts();
      unsubSettings();
    };
  }, [initialEditId, autoOpenAdd]);

  const isAdmin = user?.email === 'atacadinhola@gmail.com';

  const handleSave = async () => {
    if (!isAdmin || isSaving) return;
    if (!formData.name || !formData.price || !formData.image) {
      setError("Por favor, preencha todos os campos.");
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      const data = {
        name: formData.name,
        price: formData.price,
        image: formData.image,
        imageScale: Number(formData.imageScale) || 100,
        order: Number(formData.order),
        updatedAt: serverTimestamp()
      };

      if (editingId) {
        await updateDoc(doc(db, 'products', editingId), data);
        setEditingId(null);
      } else {
        await addDoc(collection(db, 'products'), data);
        setIsAdding(false);
      }
      setFormData({ name: '', price: '', image: '', order: products.length + 1, imageScale: 100 });
    } catch (err) {
      setError("Erro ao salvar. Verifique se todos os campos estão corretos.");
      handleFirestoreError(err, OperationType.WRITE, 'products');
    } finally {
      setIsSaving(false);
    }
  };
  const handleSaveMarquee = async () => {
    if (!isAdmin || isUpdatingMarquee || !marqueeText.trim()) return;
    setIsUpdatingMarquee(true);
    try {
      const { setDoc } = await import('firebase/firestore');
      await setDoc(doc(db, 'settings', 'global'), {
        marqueeText: marqueeText.trim(),
        updatedAt: serverTimestamp()
      });
      alert('Texto do rodapé atualizado com sucesso!');
    } catch (err: any) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/global');
    } finally {
      setIsUpdatingMarquee(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!isAdmin || !window.confirm('Tem certeza que deseja excluir esta oferta?')) return;
    try {
      await deleteDoc(doc(db, 'products', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${id}`);
    }
  };

  const handleMove = async (index: number, direction: 'up' | 'down') => {
    if (!isAdmin) return;
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= products.length) return;

    const p1 = products[index];
    const p2 = products[newIndex];

    try {
      await updateDoc(doc(db, 'products', p1.id), { order: p2.order, updatedAt: serverTimestamp() });
      await updateDoc(doc(db, 'products', p2.id), { order: p1.order, updatedAt: serverTimestamp() });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'products');
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-100 flex flex-col items-center justify-center p-4">
        <div className="bg-white p-10 rounded-[2.5rem] shadow-2xl max-w-sm w-full text-center border-4 border-[#E60000]">
          <ShoppingCart className="w-16 h-16 text-[#A00000] mx-auto mb-4 fill-[#A00000]/10" />
          <h2 className="text-2xl font-black mb-6 uppercase italic">Acesso Restrito</h2>
          <button 
            onClick={loginWithGoogle}
            className="w-full bg-[#A00000] text-white py-4 rounded-2xl font-black flex items-center justify-center gap-2 hover:bg-red-700 transition-all shadow-lg active:scale-95"
          >
            Login com Google
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-gray-100 flex flex-col items-center justify-center p-4">
        <div className="bg-white p-10 rounded-[2.5rem] shadow-xl text-center border-4 border-yellow-400">
          <p className="text-red-600 font-black text-2xl mb-4 italic uppercase">Acesso Negado</p>
          <p className="text-gray-600 mb-6 font-medium">Apenas o administrador <b>atacadinhola@gmail.com</b> pode gerenciar as ofertas.</p>
          <button onClick={() => signOut(auth)} className="bg-gray-100 px-8 py-3 rounded-xl font-bold text-gray-500 hover:bg-gray-200">Sair da Conta</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4 pb-24">
      <div className="max-w-xl mx-auto">
        <div className="flex justify-between items-center mb-8 bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
          <div>
            <h1 className="text-3xl font-display uppercase italic tracking-tighter text-[#A00000]">Painel de Ofertas</h1>
            <p className="text-gray-500 font-bold text-xs uppercase tracking-widest">{products.length} Itens no Catálogo</p>
          </div>
          <div className="flex gap-2">
            <button 
               onClick={onBack}
               className="bg-yellow-400 text-[#A00000] px-4 py-2 rounded-xl font-black shadow-sm text-sm uppercase italic"
            >
              Voltar Story
            </button>
            <button 
               onClick={() => signOut(auth)}
               className="bg-gray-100 text-gray-400 p-2 rounded-xl hover:text-red-500"
               title="Sair"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Marquee Settings Section */}
        <div className="bg-white p-6 rounded-[2rem] shadow-sm border border-gray-100 mb-8">
          <h2 className="text-xl font-black uppercase italic mb-4 flex items-center gap-2">
            <Zap className="w-5 h-5 text-yellow-500" />
            Configurações do Layout
          </h2>
          <div>
            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">Texto do Rodapé (Marquee)</label>
            <div className="flex gap-2">
              <textarea 
                value={marqueeText} 
                onChange={e => setMarqueeText(e.target.value)}
                rows={2}
                className="flex-1 bg-gray-50 border-2 border-gray-100 rounded-2xl p-4 focus:border-red-500 outline-none transition-all font-bold text-sm"
                placeholder="Digite o texto que vai passar no rodapé..."
              />
              <button 
                onClick={handleSaveMarquee}
                disabled={isUpdatingMarquee}
                className="bg-[#E60000] text-white px-4 rounded-2xl font-black hover:bg-red-700 transition-all flex items-center justify-center disabled:opacity-50"
              >
                {isUpdatingMarquee ? (
                  <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                ) : (
                  <Edit2 className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Form Overlay / Section */}
        <AnimatePresence>
          {(isAdding || editingId) && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-white p-6 rounded-[2rem] shadow-2xl border-4 border-[#E60000] mb-8 sticky top-4 z-30"
            >
              <h2 className="text-xl font-black uppercase italic mb-4 flex items-center gap-2">
                {editingId ? <Edit2 className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
                {editingId ? 'Editar Oferta' : 'Cadastrar Nova Oferta'}
              </h2>

              {error && (
                <div className="bg-red-50 text-red-600 p-3 rounded-xl mb-4 text-sm font-bold border border-red-100">
                  {error}
                </div>
              )}

              <div className="space-y-4 mb-6">
                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1 ml-1">Nome do Produto</label>
                  <input 
                    type="text" 
                    value={formData.name} 
                    onChange={e => setFormData({...formData, name: e.target.value})}
                    className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl p-4 focus:border-red-500 outline-none transition-all font-bold"
                    placeholder="Ex: Coca-Cola 2L"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1 ml-1">Preço (Ex: 5,99)</label>
                  <input 
                    type="text" 
                    value={formData.price} 
                    onChange={e => setFormData({...formData, price: e.target.value})}
                    className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl p-4 focus:border-red-500 outline-none transition-all font-black text-xl text-red-600"
                    placeholder="0,00"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1 ml-1">Link da Foto (URL)</label>
                  <input 
                    type="text" 
                    value={formData.image} 
                    onChange={e => setFormData({...formData, image: e.target.value})}
                    className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl p-4 focus:border-red-500 outline-none transition-all text-xs"
                    placeholder="https://suaimagem.com/foto.jpg"
                  />
                </div>
                <div>
                  <div className="flex justify-between items-center mb-1 ml-1">
                    <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest">Tamanho da Imagem ({formData.imageScale}%)</label>
                  </div>
                  <input 
                    type="range" 
                    min="30" 
                    max="150" 
                    step="5"
                    value={formData.imageScale} 
                    onChange={e => setFormData({...formData, imageScale: Number(e.target.value)})}
                    className="w-full accent-[#E60000] h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                  />
                  <div className="flex justify-between text-[8px] font-black text-gray-300 uppercase mt-1 px-1">
                    <span>Pequeno</span>
                    <span>Normal (100)</span>
                    <span>Grande</span>
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button 
                  onClick={() => { setIsAdding(false); setEditingId(null); setError(null); }}
                  className="flex-1 px-6 py-4 rounded-2xl font-black text-gray-400 uppercase tracking-widest text-xs hover:bg-gray-50"
                  disabled={isSaving}
                >
                  Cancelar
                </button>
                <button 
                  onClick={handleSave}
                  disabled={isSaving}
                  className="flex-[2] bg-[#A00000] text-white px-8 py-4 rounded-2xl font-black shadow-xl hover:bg-red-700 transition-all flex items-center justify-center gap-2 uppercase italic tracking-widest"
                >
                  {isSaving ? (
                    <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                  ) : (
                    <>
                      <Save className="w-5 h-5" />
                      Salvar Alterações
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Product List */}
        <div className="space-y-3">
          {products.map((p, index) => (
            <motion.div 
              key={p.id}
              layout
              className={`bg-white p-4 rounded-[1.5rem] shadow-sm border transition-all flex items-center gap-4 group ${editingId === p.id ? 'ring-2 ring-red-500 border-transparent shadow-lg' : 'hover:border-gray-300'}`}
            >
              <div className="flex flex-col gap-1">
                <button 
                  onClick={() => handleMove(index, 'up')}
                  disabled={index === 0}
                  className="p-1 hover:bg-gray-100 rounded-lg disabled:opacity-10"
                >
                  <ChevronUp className="w-5 h-5 text-gray-400" />
                </button>
                <button 
                  onClick={() => handleMove(index, 'down')}
                  disabled={index === products.length - 1}
                  className="p-1 hover:bg-gray-100 rounded-lg disabled:opacity-10"
                >
                  <ChevronDown className="w-5 h-5 text-gray-400" />
                </button>
              </div>

              <div className="w-16 h-16 bg-white rounded-xl overflow-hidden flex-shrink-0 border border-gray-100 p-1">
                <img src={p.image} className="w-full h-full object-contain" alt="" />
              </div>

              <div className="flex-1">
                <h3 className="font-black text-gray-900 leading-tight uppercase italic">{p.name}</h3>
                <p className="text-[#A00000] font-black text-xl italic tracking-tighter">R$ {p.price}</p>
              </div>

              <div className="flex gap-1 md:opacity-0 group-hover:opacity-100 transition-opacity">
                <button 
                  onClick={() => {
                    setEditingId(p.id);
                    setFormData({ 
                      name: p.name, 
                      price: p.price, 
                      image: p.image, 
                      order: p.order,
                      imageScale: p.imageScale || 100
                    });
                    setIsAdding(false);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="p-3 text-blue-600 hover:bg-blue-50 rounded-xl"
                  title="Editar"
                >
                  <Edit2 className="w-5 h-5" />
                </button>
                <button 
                  onClick={() => handleDelete(p.id)}
                  className="p-3 text-red-600 hover:bg-red-50 rounded-xl"
                  title="Excluir"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Floating Add Button */}
        {!isAdding && !editingId && (
          <button 
            onClick={() => { 
              setIsAdding(true); 
              setFormData({ name: '', price: '', image: '', order: products.length + 1, imageScale: 100 });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="fixed bottom-8 right-8 bg-[#A00000] text-white p-5 rounded-full shadow-[0_10px_40px_rgba(160,0,0,0.4)] hover:scale-110 transition-all flex items-center gap-3 group border-4 border-white z-20"
          >
            <Plus className="w-8 h-8 font-black" />
            <span className="max-w-0 group-hover:max-w-xs transition-all duration-300 font-black uppercase italic overflow-hidden whitespace-nowrap pr-0 group-hover:pr-2">Nova Oferta</span>
          </button>
        )}
      </div>
    </div>
  );
}
