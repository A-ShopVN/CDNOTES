// import core
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-app.js";

// 🔥 THÊM CÁI NÀY
import { getFirestore } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";

// config của bạn
const firebaseConfig = {
  apiKey: "AIzaSyDcqkKLQWq8ZLnh2n3NM10SvQFFqGwU65E",
  authDomain: "phone-f3654.firebaseapp.com",
  projectId: "phone-f3654",
  storageBucket: "phone-f3654.firebasestorage.app",
  messagingSenderId: "381672987129",
  appId: "1:381672987129:web:66488a6a6a1621089a0528",
  measurementId: "G-9WRC4WYQKZ"
};

// init
const app = initializeApp(firebaseConfig);

// 🔥 EXPORT RA NGOÀI (QUAN TRỌNG NHẤT)
export const db = getFirestore(app);
export const auth = getAuth(app);
