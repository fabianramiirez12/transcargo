import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyB7Sqgwyo3maKfqwrVaGYVrO3QQLGFF2sI",
  authDomain: "empresa-transporte-71042.firebaseapp.com",
  projectId: "empresa-transporte-71042",
  storageBucket: "empresa-transporte-71042.firebasestorage.app",
  messagingSenderId: "823189133462",
  appId: "1:823189133462:web:acd371634add9daa058ab7",
  measurementId: "G-DZJF5YJMNH",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
