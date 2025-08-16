import React, { useState, useEffect } from 'react';

// Firebase Imports
import { initializeApp } from "firebase/app";
import { getFirestore, collection, onSnapshot, addDoc, deleteDoc, doc, query, orderBy } from 'firebase/firestore';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';


// Use this to display icons from Lucide
import {
  Plus,
  Calendar,
  Tag,
  ShoppingBag,
  Info,
  BadgeCheck,
  BadgeAlert,
  Download,
  Search,
  Undo, // Icon for the return button
  CalendarClock, // Icon for the "Queued" status
  Truck, // Icon for Shipping Date
  HelpCircle, // Icon for Check Status button
  Clock, // Icon for Duration
  X, // Icon for clear search
  Database, // Icon for database status
  WifiOff, // Icon for database error
  Sparkles, // Icon for Gemini feature
} from 'lucide-react';

// Master list of all available dresses. This is the permanent data.
const dressMasterList = [
  { id: 'K1', name: 'เซทลายจุด เสื้อ+กระโปรง', brand: 'Byvee.style' },
  { id: 'K2', name: 'เซทปาดไหล่ชีฟอง+กระโปรง', brand: 'Gitmonboutique' },
  { id: 'K3', name: 'เซทคล้องคอ+กางเกง (สีครีม)', brand: 'feelfree' },
  { id: 'K4', name: 'เซทติดแกรมสีดำ', brand: 'feelfree' },
  { id: 'K5', name: 'เซทคล้องคอยาว+กางเกง (สีขาว)', brand: 'feelfree' },
];

// Firebase Configuration
const firebaseConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : {};
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';

// ** NEW ** Styling Tips Modal Component
const StylingTipsModal = ({ isOpen, onClose, content, isLoading }) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-lg p-6 w-full max-w-md relative animate-fade-in-up">
                <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600">
                    <X size={24} />
                </button>
                <h2 className="text-2xl font-bold text-[#6D4C41] mb-4 flex items-center">
                    <Sparkles size={24} className="mr-2 text-[#8D6E63]" />
                    ไอเดียสไตล์ลิ่ง
                </h2>
                {isLoading ? (
                    <div className="flex flex-col items-center justify-center h-48">
                        <div className="w-8 h-8 border-4 border-[#A1887F] border-t-transparent rounded-full animate-spin"></div>
                        <p className="mt-4 text-[#5D4037]">กำลังสร้างสรรค์ไอเดีย...</p>
                    </div>
                ) : (
                    <div className="text-sm text-gray-700 whitespace-pre-wrap max-h-80 overflow-y-auto">
                        {content}
                    </div>
                )}
            </div>
        </div>
    );
};


// Main App component
export default function App() {
  const [rentals, setRentals] = useState([]); 
  const [newRental, setNewRental] = useState({
    id: '',
    name: '',
    brand: '',
    shippingDate: '',
    rentDate: '',
    returnDate: '',
    duration: '', 
  });

  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  
  const [searchQuery, setSearchQuery] = useState('');
  const [displayedRentals, setDisplayedRentals] = useState([]);

  const [db, setDb] = useState(null);
  const [userId, setUserId] = useState(null);
  
  const [dbStatus, setDbStatus] = useState({ status: 'connecting', message: 'กำลังเชื่อมต่อฐานข้อมูล...' });

  // ** NEW ** State for Gemini Styling Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalContent, setModalContent] = useState('');
  const [isModalLoading, setIsModalLoading] = useState(false);


  // Initialize Firebase and Auth
  useEffect(() => {
    try {
      const app = initializeApp(firebaseConfig);
      const firestoreDb = getFirestore(app);
      const firestoreAuth = getAuth(app);
      setDb(firestoreDb);

      onAuthStateChanged(firestoreAuth, (user) => {
        if (user) {
          setUserId(user.uid);
          setDbStatus({ status: 'connected', message: 'เชื่อมต่อสำเร็จ' });
        } else {
          signInAnonymously(firestoreAuth).catch((error) => {
            console.error("Error signing in anonymously", error);
            setDbStatus({ status: 'error', message: 'การเชื่อมต่อล้มเหลว' });
          });
        }
      });
    } catch (error) {
        console.error("Firebase initialization error:", error);
        setDbStatus({ status: 'error', message: 'การตั้งค่า Firebase ผิดพลาด' });
    }
  }, []);

  // Fetch data from Firestore in real-time
  useEffect(() => {
    if (db && userId && dbStatus.status === 'connected') {
      const rentalsCollectionPath = `artifacts/${appId}/users/${userId}/rentals`;
      const rentalsCollection = collection(db, rentalsCollectionPath);
      
      const unsubscribe = onSnapshot(rentalsCollection, (snapshot) => {
        const rentalsData = snapshot.docs.map(doc => ({
          ...doc.data(),
          docId: doc.id 
        }));
        setRentals(rentalsData);
      }, (error) => {
          console.error("Error fetching data from Firestore:", error);
          setDbStatus({ status: 'error', message: 'ไม่สามารถดึงข้อมูลได้' });
      });

      return () => unsubscribe();
    }
  }, [db, userId, dbStatus.status]);


  // Function to clear messages after a delay
  const clearMessages = () => {
    setTimeout(() => {
        setErrorMessage('');
        setSuccessMessage('');
    }, 5000);
  };

  useEffect(() => {
    const filtered = rentals.filter(rental =>
      rental.id.toUpperCase().includes(searchQuery.toUpperCase())
    );
    setDisplayedRentals(filtered);
  }, [searchQuery, rentals]);

  useEffect(() => {
    if (newRental.rentDate && newRental.duration) {
      const rentDate = new Date(newRental.rentDate);
      const duration = parseInt(newRental.duration, 10);
      if (!isNaN(duration) && duration > 0) {
        rentDate.setDate(rentDate.getDate() + duration);
        const returnDateString = rentDate.toISOString().split('T')[0];
        setNewRental(prev => ({ ...prev, returnDate: returnDateString }));
      } else {
        setNewRental(prev => ({ ...prev, returnDate: '' }));
      }
    }
  }, [newRental.rentDate, newRental.duration]);


  const handleIdChange = (e) => {
    const id = e.target.value.toUpperCase();
    const dress = dressMasterList.find(d => d.id === id);
    
    if (dress) {
      setNewRental({ ...newRental, id: dress.id, name: dress.name, brand: dress.brand });
    } else {
      setNewRental({ ...newRental, id: id, name: '', brand: '' });
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNewRental({ ...newRental, [name]: value });
  };

  const isDressAvailable = (dressId, shippingDate, returnDate) => {
    const newBookingStart = new Date(shippingDate);
    const newBookingEnd = new Date(returnDate);

    const conflictingRentals = rentals.filter((rental) => {
      if (rental.id === dressId) {
        const existingBookingStart = new Date(rental.shippingDate);
        const existingBookingEnd = new Date(rental.returnDate);
        return newBookingStart <= existingBookingEnd && newBookingEnd >= existingBookingStart;
      }
      return false;
    });

    return conflictingRentals.length === 0;
  };

  const handleCheckAvailability = () => {
    setErrorMessage('');
    setSuccessMessage('');
    const { id, rentDate, duration } = newRental;

    if (!id || !rentDate || !duration) {
      setErrorMessage('กรุณากรอกรหัสชุด, วันที่เช่า และจำนวนวันเพื่อตรวจสอบ');
      clearMessages();
      return;
    }

    const dur = parseInt(duration, 10);
    if (isNaN(dur) || dur <= 0) {
        setErrorMessage('จำนวนวันเช่าไม่ถูกต้อง');
        clearMessages();
        return;
    }
    
    const tempShippingDate = rentDate;
    const tempReturnDate = new Date(rentDate);
    tempReturnDate.setDate(tempReturnDate.getDate() + dur);
    const tempReturnDateString = tempReturnDate.toISOString().split('T')[0];

    const isAvailable = isDressAvailable(id, tempShippingDate, tempReturnDateString);

    if (!isAvailable) {
      setErrorMessage(`ชุดรหัส ${id} "ไม่ว่าง" ในช่วงวันที่ที่เลือก`);
    } else {
      setSuccessMessage(`ชุดรหัส ${id} "ว่าง" ในช่วงวันที่ที่เลือก`);
    }
    clearMessages();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (dbStatus.status !== 'connected') {
        setErrorMessage("ฐานข้อมูลยังไม่พร้อมใช้งาน กรุณาลองใหม่อีกครั้ง");
        clearMessages();
        return;
    }

    if (!newRental.id || !newRental.shippingDate || !newRental.rentDate || !newRental.returnDate || !newRental.duration) {
      setErrorMessage('กรุณากรอกข้อมูลให้ครบทุกช่องเพื่อบันทึก');
      clearMessages();
      return;
    }
    
    if (!newRental.name) {
        setErrorMessage(`ไม่พบชุดที่มีรหัส "${newRental.id}" ในระบบ`);
        clearMessages();
        return;
    }

    const shipDate = new Date(newRental.shippingDate);
    const rentDateObj = new Date(newRental.rentDate);
    const returnDateObj = new Date(newRental.returnDate);

    if (shipDate > rentDateObj || rentDateObj >= returnDateObj) {
      setErrorMessage('ลำดับวันที่ไม่ถูกต้อง (ส่ง -> เช่า -> คืน)');
      clearMessages();
      return;
    }

    if (!isDressAvailable(newRental.id, newRental.shippingDate, newRental.returnDate)) {
      setErrorMessage(`ชุดรหัส ${newRental.id} ไม่ว่างในช่วงวันที่ที่เลือก (รวมวันส่ง)`);
      clearMessages();
      return;
    }

    try {
        const rentalsCollectionPath = `artifacts/${appId}/users/${userId}/rentals`;
        await addDoc(collection(db, rentalsCollectionPath), {
            id: newRental.id,
            shippingDate: newRental.shippingDate,
            rentDate: newRental.rentDate,
            returnDate: newRental.returnDate,
            duration: newRental.duration,
            bookingId: `${newRental.id}_${Date.now()}`
        });
        setSuccessMessage('บันทึกข้อมูลการเช่าเรียบร้อยแล้ว');
        setNewRental({ id: '', name: '', brand: '', shippingDate: '', rentDate: '', returnDate: '', duration: '' });
    } catch (error) {
        console.error("Error adding document: ", error);
        setErrorMessage("ไม่สามารถบันทึกข้อมูลได้");
    }
    clearMessages();
  };
  
  const handleReturn = async (docIdToRemove) => {
    if (dbStatus.status !== 'connected') {
        setErrorMessage("ฐานข้อมูลยังไม่พร้อมใช้งาน กรุณาลองใหม่อีกครั้ง");
        clearMessages();
        return;
    }
    try {
        const docPath = `artifacts/${appId}/users/${userId}/rentals/${docIdToRemove}`;
        await deleteDoc(doc(db, docPath));
        setSuccessMessage('ยกเลิกการจองเรียบร้อยแล้ว');
    } catch (error) {
        console.error("Error removing document: ", error);
        setErrorMessage("ไม่สามารถลบข้อมูลได้");
    }
    clearMessages();
  };

  // ** NEW ** Gemini API Call for Styling Tips
  const handleGetStylingTips = async (dressName, brand) => {
      setIsModalOpen(true);
      setIsModalLoading(true);
      setModalContent('');

      const prompt = `ช่วยแนะนำไอเดียการแต่งตัว (styling tips) สำหรับชุดที่ชื่อว่า "${dressName}" ของแบรนด์ "${brand}" หน่อย แนะนำแบบละเอียดทั้งเครื่องประดับ รองเท้า กระเป๋า และโอกาสที่เหมาะจะใส่ไป ตอบเป็นภาษาไทย`;

      let chatHistory = [{ role: "user", parts: [{ text: prompt }] }];
      const payload = { contents: chatHistory };
      const apiKey = "";
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;
      
      try {
          // Implementing exponential backoff for retries
          let response;
          let attempts = 0;
          const maxAttempts = 5;
          let delay = 1000;

          while (attempts < maxAttempts) {
              response = await fetch(apiUrl, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(payload)
              });

              if (response.ok) {
                  break; // Success
              }

              attempts++;
              if (attempts >= maxAttempts) {
                  throw new Error(`API request failed after ${maxAttempts} attempts.`);
              }
              
              await new Promise(resolve => setTimeout(resolve, delay));
              delay *= 2; // Double the delay for the next retry
          }
          
          const result = await response.json();
          if (result.candidates && result.candidates.length > 0 && result.candidates[0].content.parts.length > 0) {
              const text = result.candidates[0].content.parts[0].text;
              setModalContent(text);
          } else {
              setModalContent("ขออภัยค่ะ ไม่สามารถสร้างไอเดียได้ในขณะนี้");
          }
      } catch (error) {
          console.error("Error calling Gemini API:", error);
          setModalContent("เกิดข้อผิดพลาดในการเชื่อมต่อกับ AI กรุณาลองใหม่อีกครั้ง");
      } finally {
          setIsModalLoading(false);
      }
  };

  const getRentalStatus = (shippingDate) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const shipStart = new Date(shippingDate);
    shipStart.setHours(0, 0, 0, 0);
    
    if (today >= shipStart) {
      return { text: 'ไม่ว่าง', colorClasses: 'bg-red-100 text-red-800', Icon: BadgeAlert };
    }
    return { text: 'ติดคิว', colorClasses: 'bg-yellow-100 text-yellow-800', Icon: CalendarClock };
  };

  const isReturnDue = (returnDate) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const returnDay = new Date(returnDate);
    returnDay.setHours(0, 0, 0, 0);
    return today >= returnDay;
  };

  const isShippingDue = (shippingDate) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const shipDay = new Date(shippingDate);
    shipDay.setHours(0, 0, 0, 0);
    return today.getTime() === shipDay.getTime();
  };

  const exportToCSV = () => {
    if (rentals.length === 0) {
      setErrorMessage('ไม่มีข้อมูลให้ส่งออก');
      clearMessages();
      return;
    }
    const headers = ['ชื่อชุด', 'แบรนด์', 'รหัสชุด', 'วันที่ส่ง', 'วันที่เช่า', 'วันที่คืน', 'จำนวนวันเช่า'];
    
    const sortedData = [...rentals].sort((a, b) => {
        const dateA = new Date(a.shippingDate);
        const dateB = new Date(b.shippingDate);
        return dateA - dateB;
    });

    const rows = sortedData.map(rental => {
      const dressInfo = dressMasterList.find(d => d.id === rental.id) || {};
      return [`"${dressInfo.name || 'N/A'}"`, `"${dressInfo.brand || 'N/A'}"`, `"${rental.id}"`, rental.shippingDate, rental.rentDate, rental.returnDate, rental.duration].join(',');
    });
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'ข้อมูลการเช่าชุด.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const sortedDisplayedRentals = [...displayedRentals].sort((a, b) => {
    const dateA = new Date(a.shippingDate);
    const dateB = new Date(b.shippingDate);
    return dateA - dateB;
  });

  const isFormDisabled = dbStatus.status !== 'connected';

  return (
    <div className="bg-[#F8F0E9] min-h-screen p-4 sm:p-8 font-sans">
      <StylingTipsModal 
          isOpen={isModalOpen} 
          onClose={() => setIsModalOpen(false)} 
          content={modalContent} 
          isLoading={isModalLoading} 
      />
      <div className="max-w-7xl mx-auto">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#5D4037] mb-6 text-center">
          LN.RENTSHOP
        </h1>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 bg-white p-6 rounded-2xl shadow-lg border border-[#D7CCC8]">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-[#6D4C41] flex items-center">
                  <Plus size={24} className="mr-2 text-[#8D6E63]" />
                  เพิ่มข้อมูลการเช่าชุดใหม่
                </h2>
            </div>
            
            <div className={`flex items-center p-2 rounded-lg mb-4 text-sm ${
                dbStatus.status === 'connected' ? 'bg-green-100 text-green-800' : 
                dbStatus.status === 'connecting' ? 'bg-blue-100 text-blue-800' : 'bg-red-100 text-red-800'
            }`}>
                {dbStatus.status === 'connected' ? <Database size={16} className="mr-2" /> : 
                 dbStatus.status === 'connecting' ? <div className="w-4 h-4 border-2 border-blue-800 border-t-transparent rounded-full animate-spin mr-2"></div> : 
                 <WifiOff size={16} className="mr-2" />}
                {dbStatus.message}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#5D4037]">รหัสชุด</label>
                <div className="mt-1 relative"><Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input type="text" name="id" value={newRental.id} onChange={handleIdChange} disabled={isFormDisabled} className="pl-10 block w-full rounded-md border-[#BCAAA4] bg-white shadow-sm focus:ring-[#8D6E63] focus:border-[#8D6E63] disabled:bg-gray-200" placeholder="กรอกรหัสชุด เช่น K1" /></div>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#5D4037]">ชื่อชุด</label>
                <div className="mt-1 relative"><ShoppingBag size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input type="text" name="name" value={newRental.name} readOnly className="pl-10 block w-full rounded-md border-[#BCAAA4] shadow-sm bg-[#EFEBE9] cursor-not-allowed" placeholder="จะแสดงอัตโนมัติ" /></div>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#5D4037]">แบรนด์</label>
                <div className="mt-1 relative"><Tag size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input type="text" name="brand" value={newRental.brand} readOnly className="pl-10 block w-full rounded-md border-[#BCAAA4] shadow-sm bg-[#EFEBE9] cursor-not-allowed" placeholder="จะแสดงอัตโนมัติ" /></div>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#5D4037]">วันที่ส่ง</label>
                <div className="mt-1 relative"><Truck size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input type="date" name="shippingDate" value={newRental.shippingDate} onChange={handleInputChange} disabled={isFormDisabled} className="pl-10 block w-full rounded-md border-[#BCAAA4] bg-white shadow-sm focus:ring-[#8D6E63] focus:border-[#8D6E63] disabled:bg-gray-200" /></div>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#5D4037]">วันที่เช่า</label>
                <div className="mt-1 relative"><Calendar size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input type="date" name="rentDate" value={newRental.rentDate} onChange={handleInputChange} disabled={isFormDisabled} className="pl-10 block w-full rounded-md border-[#BCAAA4] bg-white shadow-sm focus:ring-[#8D6E63] focus:border-[#8D6E63] disabled:bg-gray-200" /></div>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#5D4037]">จำนวนวันเช่า</label>
                <div className="mt-1 relative"><Clock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input type="number" name="duration" value={newRental.duration} onChange={handleInputChange} disabled={isFormDisabled} className="pl-10 block w-full rounded-md border-[#BCAAA4] bg-white shadow-sm focus:ring-[#8D6E63] focus:border-[#8D6E63] disabled:bg-gray-200" placeholder="เช่น 3" /></div>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#5D4037]">วันที่คืน (คำนวณอัตโนมัติ)</label>
                <div className="mt-1 relative"><Calendar size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input type="date" name="returnDate" value={newRental.returnDate} readOnly className="pl-10 block w-full rounded-md border-[#BCAAA4] shadow-sm bg-[#EFEBE9] cursor-not-allowed" /></div>
              </div>
              
              {errorMessage && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-xl" role="alert"><strong className="font-bold">ผิดพลาด! </strong><span>{errorMessage}</span></div>}
              {successMessage && <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded-xl" role="alert"><strong className="font-bold">สำเร็จ! </strong><span>{successMessage}</span></div>}
              
              <div className="flex flex-col sm:flex-row gap-2">
                <button type="button" onClick={handleCheckAvailability} disabled={isFormDisabled} className="w-full flex justify-center items-center py-2 px-4 border border-[#A1887F] rounded-full shadow-sm text-sm font-medium text-[#5D4037] bg-[#D7CCC8] hover:bg-[#BCAAA4] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#8D6E63] disabled:opacity-50 disabled:cursor-not-allowed"><HelpCircle size={18} className="mr-2" />ตรวจสอบสถานะ</button>
                <button type="submit" disabled={isFormDisabled} className="w-full flex justify-center items-center py-2 px-4 border border-transparent rounded-full shadow-sm text-sm font-medium text-white bg-[#4E342E] hover:bg-[#3E2723] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#5D4037] disabled:opacity-50 disabled:cursor-not-allowed"><Plus size={18} className="mr-2" />บันทึกการเช่า</button>
              </div>
            </form>
          </div>
          <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-lg border border-[#D7CCC8]">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-4">
              <h2 className="text-2xl font-bold text-[#6D4C41] flex items-center"><Calendar size={24} className="mr-2 text-[#8D6E63]" />รายการชุดที่ถูกจอง</h2>
              <button onClick={exportToCSV} className="w-full sm:w-auto flex items-center justify-center py-2 px-4 border border-transparent rounded-full shadow-sm text-sm font-medium text-white bg-[#6D4C41] hover:bg-[#5D4037] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#795548]"><Download size={16} className="mr-2" />ส่งออกเป็น Excel</button>
            </div>
            
            <div className="flex flex-col sm:flex-row gap-2 mb-6">
                <div className="relative flex-grow">
                    <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="ค้นหาด้วยรหัสชุด..."
                        className="pl-10 w-full rounded-full border-[#BCAAA4] bg-white shadow-sm focus:ring-[#8D6E63] focus:border-[#8D6E63] py-2"
                    />
                </div>
                <button 
                    onClick={() => setSearchQuery('')}
                    className="w-full sm:w-auto flex items-center justify-center py-2 px-4 border border-transparent rounded-full shadow-sm text-sm font-medium text-white bg-[#A1887F] hover:bg-[#8D6E63] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#A1887F]"
                >
                    <X size={16} className="mr-2" /> ล้าง
                </button>
            </div>

            {displayedRentals.length === 0 ? <p className="text-[#6D4C41] text-center py-8">{searchQuery ? 'ไม่พบผลการค้นหา' : 'ยังไม่มีข้อมูลการเช่าชุด'}</p> : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {sortedDisplayedRentals.map((rental) => {
                  const dressInfo = dressMasterList.find(d => d.id === rental.id) || { name: 'ไม่พบข้อมูลชุด', brand: 'N/A' };
                  const status = getRentalStatus(rental.shippingDate);
                  const isReturnTime = isReturnDue(rental.returnDate);
                  const isShipTime = isShippingDue(rental.shippingDate);
                  
                  const rentEndDate = new Date(rental.rentDate);
                  const duration = parseInt(rental.duration, 10);
                  if (!isNaN(duration) && duration > 0) {
                    rentEndDate.setDate(rentEndDate.getDate() + duration - 1);
                  }

                  return (
                    <div key={rental.bookingId} className={`bg-[#F5F5F5] p-4 rounded-xl shadow-sm flex flex-col gap-3 transition-all duration-300 ${isReturnTime || isShipTime ? 'border-2 border-red-500 ring-2 ring-red-200' : 'border border-[#D7CCC8]'}`}>
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-bold text-[#5D4037]">{dressInfo.name}</h3>
                        <span className={`inline-flex items-center px-2.5 py-0-5 rounded-full text-xs font-medium ${status.colorClasses}`}><status.Icon size={16} className="mr-1" />{status.text}</span>
                      </div>
                      <p className="text-sm text-gray-600"><strong className="text-gray-900">แบรนด์:</strong> {dressInfo.brand}</p>
                      <p className="text-sm text-gray-600"><strong className="text-gray-900">รหัสชุด:</strong> {rental.id}</p>
                      <p className="text-sm text-gray-600"><strong className="text-gray-900">วันที่ส่ง:</strong> {new Date(rental.shippingDate).toLocaleDateString('th-TH')}</p>
                      <p className="text-sm text-gray-600"><strong className="text-gray-900">วันที่เช่า:</strong> {`${new Date(rental.rentDate).toLocaleDateString('th-TH')} - ${rentEndDate.toLocaleDateString('th-TH')}`}</p>
                      <p className="text-sm text-gray-600"><strong className="text-gray-900">วันที่คืน:</strong> {new Date(rental.returnDate).toLocaleDateString('th-TH')}</p>
                      <p className="text-sm text-gray-600"><strong className="text-gray-900">จำนวนวันเช่า:</strong> {rental.duration} วัน</p>
                      <div className="flex flex-col sm:flex-row gap-2 mt-2">
                          <button onClick={() => handleGetStylingTips(dressInfo.name, dressInfo.brand)} className="w-full flex justify-center items-center py-2 px-4 border border-transparent rounded-full shadow-sm text-sm font-medium text-white bg-gradient-to-r from-[#8D6E63] to-[#A1887F] hover:from-[#6D4C41] hover:to-[#8D6E63] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#A1887F]"><Sparkles size={16} className="mr-2" />แนะนำสไตล์ลิ่ง</button>
                          <button onClick={() => handleReturn(rental.docId)} className="w-full flex justify-center items-center py-2 px-4 border border-transparent rounded-full shadow-sm text-sm font-medium text-white bg-[#A1887F] hover:bg-[#8D6E63] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#A1887F]"><Undo size={16} className="mr-2" />ส่งคืนแล้ว</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
