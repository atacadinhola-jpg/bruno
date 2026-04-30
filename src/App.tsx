import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Store, Zap, ShoppingCart, Settings, Edit, PlusCircle, Video, Square } from 'lucide-react';
import { collection, query, orderBy, onSnapshot, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from './lib/firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import AdminPanel from './components/AdminPanel';

const TEAR_DURATION = 0.8;
const SLIDE_DURATION = 5;

interface Product {
  id: string;
  name: string;
  price: string;
  image: string;
  order: number;
  imageScale?: number;
}

export default function App() {
  const [isPreview, setIsPreview] = useState(false);
  const [isAdminView, setIsAdminView] = useState(false);
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [marqueeText, setMarqueeText] = useState('APROVEITE AGORA • PREÇO DE RASGAR • SÓ NESTE FINAL DE SEMANA • OFERTAS VÁLIDAS ENQUANTO DURAREM OS ESTOQUES • ');
  const [phoneNumber, setPhoneNumber] = useState('16 991874-046');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isTearing, setIsTearing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editTargetId, setEditTargetId] = useState<string | null>(null);
  const [isEditingMarquee, setIsEditingMarquee] = useState(false);
  const [isEditingPhone, setIsEditingPhone] = useState(false);
  const [tempMarquee, setTempMarquee] = useState('');
  const [tempPhone, setTempPhone] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30 } },
        audio: true
      });
      
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'video/webm;codecs=vp9'
      });
      
      mediaRecorderRef.current = mediaRecorder;
      const chunks: Blob[] = [];
      
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      
      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `atacadinho-ofertas-${new Date().getTime()}.webm`;
        a.click();
        URL.revokeObjectURL(url);
        stream.getTracks().forEach(track => track.stop());
        setIsRecording(false);
      };
      
      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      console.error("Erro ao gravar:", err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
    }
  };

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (u) => setUser(u));
    
    const settingsUnsub = onSnapshot(doc(db, 'settings', 'global'), (doc) => {
      if (doc.exists()) {
        const data = doc.data();
        const text = data.marqueeText || 'APROVEITE AGORA • PREÇO DE RASGAR • SÓ NESTE FINAL DE SEMANA • OFERTAS VÁLIDAS ENQUANTO DURAREM OS ESTOQUES • ';
        const phone = data.phoneNumber || '16 991874-046';
        
        setMarqueeText(text);
        setPhoneNumber(phone);
      }
    });

    const q = query(collection(db, 'products'), orderBy('order', 'asc'));
    const unsubProducts = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
      setProducts(docs);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'products');
      setLoading(false);
    });

    return () => {
      unsubAuth();
      unsubProducts();
      settingsUnsub();
    };
  }, []);

  useEffect(() => {
    if (products.length <= 1 || isAdminView) return;

    const timer = setInterval(() => {
      // Play transition sound (paper tear/quick click)
      const audio = new Audio('https://cdn.pixabay.com/audio/2022/03/10/audio_5023901b0b.mp3');
      audio.volume = 0.3;
      audio.play().catch(() => {}); // Browsers require user interaction first
      
      setIsTearing(true);
      
      setTimeout(() => {
        setCurrentIndex((prev) => (prev + 1) % products.length);
        setTimeout(() => {
          setIsTearing(false);
        }, 500); 
      }, TEAR_DURATION * 1000);
    }, SLIDE_DURATION * 1000);

    return () => clearInterval(timer);
  }, [products, isAdminView]);

  const isAdmin = user?.email === 'atacadinhola@gmail.com';

  const handleSavePhone = async () => {
    if (!isAdmin || !tempPhone.trim()) return;
    try {
      await setDoc(doc(db, 'settings', 'global'), {
        phoneNumber: tempPhone.trim(),
        updatedAt: serverTimestamp()
      }, { merge: true });
      setIsEditingPhone(false);
    } catch (err: any) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/global');
    }
  };

  const handleSaveMarquee = async () => {
    if (!isAdmin || !tempMarquee.trim()) return;
    try {
      await setDoc(doc(db, 'settings', 'global'), {
        marqueeText: tempMarquee.trim(),
        updatedAt: serverTimestamp()
      }, { merge: true });
      setIsEditingMarquee(false);
    } catch (err: any) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/global');
    }
  };

  if (isAdminView) {
    return (
      <AdminPanel 
        onBack={() => {
          setIsAdminView(false);
          setEditTargetId(null);
          setIsAddingNew(false);
        }} 
        initialEditId={editTargetId}
        autoOpenAdd={isAddingNew}
      />
    );
  }

  if (loading) {
    return (
      <div className="h-screen bg-[#FFD700] flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#A00000]"></div>
      </div>
    );
  }

  // Fallback if no products
  if (products.length === 0) {
    return (
      <div className="h-screen bg-[#FFD700] flex flex-col items-center justify-center p-8 text-center aspect-[9/16] h-full max-h-screen mx-auto shadow-2xl">
        <ShoppingCart className="w-20 h-20 text-[#A00000] mb-4 fill-[#A00000]/10" />
        <h2 className="text-3xl font-black mb-4">Nenhuma oferta ativa</h2>
        <p className="mb-6 font-bold text-red-800">Clique para adicionar suas primeiras ofertas!</p>
        <button 
          onClick={() => {
            setIsAddingNew(true);
            setIsAdminView(true);
          }}
          className="bg-[#A00000] text-white px-8 py-3 rounded-2xl font-bold flex items-center gap-2 shadow-xl hover:scale-105 transition-transform"
        >
          <PlusCircle className="w-6 h-6" />
          Começar Agora
        </button>
      </div>
    );
  }

  const product = products[currentIndex];

  return (
    <div className="h-screen bg-black flex justify-center items-center overflow-hidden">
      <div className="bg-[#FFD700] font-sans overflow-hidden flex flex-col relative aspect-[9/16] h-full max-h-screen shadow-2xl" id="app-container">
      {/* TEAR PANELS OVERLAY */}
      <AnimatePresence>
        {isTearing && (
          <div className="absolute inset-0 z-[100] flex">
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: "0%" }}
              exit={{ x: "-100%", transition: { duration: TEAR_DURATION, ease: "easeInOut" } }}
              className="w-1/2 h-full bg-black border-r-8 border-dashed border-red-600 shadow-2xl relative"
            >
               {/* Serrated edge effect */}
               <div className="absolute top-0 right-0 bottom-0 w-4 bg-[radial-gradient(circle,transparent_50%,black_50%)] bg-[length:16px_16px]" />
            </motion.div>
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: "0%" }}
              exit={{ x: "100%", transition: { duration: TEAR_DURATION, ease: "easeInOut" } }}
              className="w-1/2 h-full bg-black border-l-8 border-dashed border-red-600 shadow-2xl relative"
            >
               {/* Serrated edge effect */}
               <div className="absolute top-0 left-0 bottom-0 w-4 bg-[radial-gradient(circle,transparent_50%,black_50%)] bg-[length:16px_16px] scale-x-[-1]" />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Admin Controls Overlay */}
      {isAdmin && !isPreview && (
        <div className="absolute top-2 right-2 z-[60] flex flex-col gap-1 scale-75 origin-top-right">
          <button 
            onClick={() => setIsPreview(true)}
            className="bg-blue-600 text-white p-2 rounded-full shadow-xl flex items-center gap-2 hover:scale-105 transition-transform border-2 border-blue-400"
            title="Visualizar sem botões"
          >
            <Zap className="w-3.5 h-3.5" />
            <span className="text-[9px] font-black pr-1">PREVIEW</span>
          </button>
          <button 
            onClick={() => {
              setEditTargetId(product.id);
              setIsAdminView(true);
              setIsAddingNew(false);
            }}
            className="bg-white text-blue-600 p-2 rounded-full shadow-xl flex items-center gap-2 hover:scale-105 transition-transform border-2 border-blue-100"
            title="Editar esta oferta"
          >
            <Edit className="w-3.5 h-3.5" />
            <span className="text-[9px] font-black pr-1">EDITAR ESTE</span>
          </button>
          <button 
            onClick={() => {
              setEditTargetId(null);
              setIsAddingNew(true);
              setIsAdminView(true);
            }}
            className="bg-[#A00000] text-white p-2 rounded-full shadow-xl flex items-center gap-2 hover:scale-105 transition-transform border-2 border-red-400"
            title="Adicionar Novo"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span className="text-[9px] font-black pr-1">NOVO PRODUTO</span>
          </button>
          <button 
            onClick={isRecording ? stopRecording : startRecording}
            className={`${isRecording ? 'bg-red-600 animate-pulse' : 'bg-gray-800'} text-white p-2 rounded-full shadow-xl flex items-center gap-2 hover:scale-105 transition-transform border-2 border-white/20`}
            title={isRecording ? "Parar Gravação" : "Gravar Vídeo"}
          >
            {isRecording ? <Square className="w-3.5 h-3.5 fill-white" /> : <Video className="w-3.5 h-3.5" />}
            <span className="text-[9px] font-black pr-1 tracking-tighter">
              {isRecording ? 'PARAR' : 'GRAVAR'}
            </span>
          </button>
        </div>
      )}

      {/* Exit Preview Button - Hidden by default, visible on hover */}
      {isPreview && (
        <div className="absolute top-0 right-0 w-32 h-24 z-[110] group/preview">
          <button 
            onClick={() => setIsPreview(false)}
            className="absolute top-4 right-4 bg-white text-black px-3 py-1.5 rounded-full text-xs font-black shadow-2xl flex items-center gap-2 opacity-0 group-hover/preview:opacity-100 transition-all duration-300 hover:scale-105 border-2 border-yellow-400 whitespace-nowrap pointer-events-none group-hover/preview:pointer-events-auto"
          >
            <Settings className="w-4 h-4" />
            SAIR
          </button>
        </div>
      )}

      {/* Guest Gear Button */}
      {!isAdmin && !isPreview && (
        <button 
          onClick={() => setIsAdminView(true)}
          className="absolute top-8 right-4 z-[60] bg-white/20 p-2 rounded-full hover:bg-white/40 transition-colors"
        >
          <Settings className="w-6 h-6 text-white" />
        </button>
      )}

      {/* Top Banner / Progress Bar */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-black/10 z-50 flex gap-1 px-1 pt-1">
        {products.map((_, i) => (
          <div key={i} className="h-full flex-1 bg-white/30 rounded-full overflow-hidden">
            {i === currentIndex && (
              <motion.div 
                key={`${product.id}-progress`}
                initial={{ width: "0%" }}
                animate={{ width: "100%" }}
                transition={{ duration: SLIDE_DURATION, ease: "linear" }}
                className="h-full bg-white"
              />
            )}
            {i < currentIndex && <div className="h-full w-full bg-white" />}
          </div>
        ))}
      </div>

      {/* Header */}
      <header className="bg-[#A00000] text-white p-4 py-6 flex flex-col items-center justify-center z-50 shrink-0 border-b-4 border-yellow-400 relative">
        <div className="flex items-center gap-2 mb-1 -ml-6">
          <ShoppingCart className="w-10 h-10 text-yellow-400 fill-yellow-400 shrink-0" />
          <div className="flex flex-col items-center">
            <h1 className="text-4xl font-display uppercase tracking-tighter italic leading-none text-white">ATACADINHO</h1>
            <p className="text-[10px] font-bold tracking-[0.4em] uppercase text-yellow-400 -mt-1">SUPERMERCADO</p>
          </div>
        </div>
        <div className="relative group/phone">
          <p className="text-[13px] font-black tracking-[0.2em] uppercase opacity-90">{phoneNumber}</p>
          {isAdmin && !isPreview && (
            <button 
              onClick={() => {
                setTempPhone(phoneNumber);
                setIsEditingPhone(true);
              }}
              className="absolute -top-1 -right-6 p-1 bg-yellow-400 text-black rounded-full opacity-0 group-hover/phone:opacity-100 transition-opacity shadow-lg"
              title="Editar telefone"
            >
              <Edit className="w-3 h-3" />
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 relative overflow-hidden flex flex-col bg-white">
        <AnimatePresence mode="wait">
          <motion.div
            key={product.id}
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -50 }}
            transition={{ duration: 0.4 }}
            className="flex-1 flex flex-col"
          >
            {/* Image Area */}
            <div className="flex-1 bg-white p-4 pb-0 flex items-center justify-center relative overflow-hidden">
              <motion.img
                initial={{ scale: 0.8 }}
                animate={{ scale: (product.imageScale || 100) / 100 }}
                src={product.image}
                alt={product.name}
                className="max-w-[90%] max-h-[85%] object-contain relative z-10"
                referrerPolicy="no-referrer"
              />
              
              {/* Floating Badge */}
              <div className="absolute top-10 right-6 rotate-[15deg] z-20">
                <div className="bg-yellow-400 text-[#A00000] px-6 py-2 rounded-lg font-black text-2xl shadow-xl border-2 border-white uppercase italic">
                  Oferta!
                </div>
              </div>
            </div>

            {/* Price Area (Where the tear happens) */}
            <div className="bg-[#A00000] p-4 pb-6 flex flex-col items-center justify-center relative shrink-0">
              <h2 className="text-2xl font-display italic uppercase leading-none tracking-tighter mb-2 text-white text-center px-4">
                {product.name}
              </h2>

              <div className="w-full relative bg-yellow-400 py-1 rounded-[1.2rem] border-4 border-yellow-500 shadow-xl overflow-hidden min-h-[110px] flex items-center justify-center">
                <motion.div 
                  animate={{ 
                    scale: [1, 1.05, 1],
                    filter: ["brightness(1)", "brightness(1.2)", "brightness(1)"],
                  }}
                  transition={{ 
                    duration: 0.8, 
                    repeat: Infinity, 
                    ease: "easeInOut" 
                  }}
                  className="text-center px-2 relative z-10"
                >
                  {product.price !== '0,00' ? (
                    <div className="flex items-start justify-center">
                      <span className="text-[#A00000] text-3xl font-black italic mt-4 mr-2 leading-none">R$</span>
                      <span className="text-[#A00000] text-9xl font-black italic leading-[0.75] tracking-tight">
                        {product.price.split(',')[0]}
                      </span>
                      <div className="flex flex-col mt-4 ml-1">
                        <span className="text-[#A00000] text-5xl font-black italic leading-none border-b-8 border-[#A00000]">
                          ,{product.price.split(',')[1]}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-3">
                      <ShoppingCart className="w-16 h-16 text-[#A00000]" />
                      <p className="text-[#A00000] text-2xl font-display uppercase italic text-center">
                        E MUITO MAIS!
                      </p>
                    </div>
                  )}
                </motion.div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Scrolling Ticker */}
      <footer className="bg-black text-[#FFD700] py-3 overflow-hidden whitespace-nowrap z-50 shrink-0 border-t-2 border-white/20 relative group flex items-center">
        <motion.div
          animate={{ x: ["0%", "-50%"] }}
          transition={{ 
            duration: Math.max(10, marqueeText.length * 0.15), 
            repeat: Infinity, 
            ease: "linear" 
          }}
          className="flex whitespace-nowrap text-2xl font-display uppercase italic items-center"
        >
          <div className="flex shrink-0 px-4">
            <span className="pr-12">{marqueeText}</span>
            <span className="pr-12">{marqueeText}</span>
            <span className="pr-12">{marqueeText}</span>
          </div>
          <div className="flex shrink-0 px-4">
            <span className="pr-12">{marqueeText}</span>
            <span className="pr-12">{marqueeText}</span>
            <span className="pr-12">{marqueeText}</span>
          </div>
        </motion.div>

        {isAdmin && !isPreview && (
          <button 
            onClick={() => {
              setTempMarquee(marqueeText);
              setIsEditingMarquee(true);
            }}
            className="absolute right-0 top-0 bottom-0 px-3 bg-yellow-400/80 text-black shadow-lg hover:bg-yellow-400 transition-all flex items-center justify-center z-50 border-l border-black/10"
            title="Editar texto do rodapé"
          >
            <Edit className="w-5 h-5" />
          </button>
        )}
      </footer>

      {/* Marquee Edit Modal */}
      <AnimatePresence>
        {isEditingMarquee && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsEditingMarquee(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white w-full max-w-sm rounded-[2.5rem] p-8 shadow-2xl relative z-10 border-4 border-yellow-400"
            >
              <h3 className="text-2xl font-display italic uppercase mb-4 text-[#A00000]">Editar Rodapé</h3>
              <textarea
                value={tempMarquee}
                onChange={(e) => setTempMarquee(e.target.value)}
                className="w-full bg-gray-50 border-2 border-gray-200 rounded-2xl p-4 font-bold text-lg focus:border-red-500 outline-none transition-all mb-6"
                rows={4}
                placeholder="Digite o texto de oferta..."
                autoFocus
              />
              <div className="flex gap-3">
                <button 
                  onClick={() => setIsEditingMarquee(false)}
                  className="flex-1 py-3 font-black uppercase text-gray-500 hover:text-gray-700"
                >
                  Cancelar
                </button>
                <button 
                  onClick={handleSaveMarquee}
                  className="flex-[2] bg-[#A00000] text-white py-3 rounded-xl font-black uppercase italic shadow-lg hover:bg-red-700 transition-colors"
                >
                  Confirmar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Phone Edit Modal */}
      <AnimatePresence>
        {isEditingPhone && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsEditingPhone(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white w-full max-w-sm rounded-[2.5rem] p-8 shadow-2xl relative z-10 border-4 border-yellow-400"
            >
              <h3 className="text-2xl font-display italic uppercase mb-4 text-[#A00000]">Editar Telefone</h3>
              <input
                type="text"
                value={tempPhone}
                onChange={(e) => setTempPhone(e.target.value)}
                className="w-full bg-gray-50 border-2 border-gray-200 rounded-2xl p-4 font-bold text-lg focus:border-red-500 outline-none transition-all mb-6"
                placeholder="Digite o telefone..."
                autoFocus
              />
              <div className="flex gap-3">
                <button 
                  onClick={() => setIsEditingPhone(false)}
                  className="flex-1 py-3 font-black uppercase text-gray-500 hover:text-gray-700"
                >
                  Cancelar
                </button>
                <button 
                  onClick={handleSavePhone}
                  className="flex-[2] bg-[#A00000] text-white py-3 rounded-xl font-black uppercase italic shadow-lg hover:bg-red-700 transition-colors"
                >
                  Confirmar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* No more decorative corner flash to keep white pure */}
      </div>
    </div>
  );
}

